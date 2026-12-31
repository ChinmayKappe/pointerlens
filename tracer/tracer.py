"""Runs INSIDE GDB (trace.py starts it). Steps through the program and records
the memory before every line, as plain dictionaries that become JSON.

For each stop:
  1. track which variables have been declared so far     (update_activations)
  2. turn every variable into a "node" dictionary        (Snapshot.node)
  3. work out what each pointer points to                (Snapshot.resolve)
"""
import json
import math
import os
import struct

import gdb

SOURCE = os.path.realpath(os.environ["PL_SOURCE"])
OUTPUT = os.environ["PL_STDOUT"]
INPUT = os.environ["PL_STDIN"]
RESULT = os.environ["PL_RESULT"]
MAX_STEPS = int(os.environ["PL_MAX_STEPS"])

MAX_ELEMENTS = 100      # longest array shown in full
UNSET = 0xFE            # unset memory is filled with this byte (see helper.c)
GAP = 64                # same as GAP in helper.c

INT_CODES = (gdb.TYPE_CODE_INT, gdb.TYPE_CODE_BOOL, gdb.TYPE_CODE_ENUM,
             gdb.TYPE_CODE_CHAR)


# ---------- small helpers ----------

def number(expression):
    return int(gdb.parse_and_eval(expression))


def read(address, size):
    """Bytes at an address, or None if that memory cannot be read."""
    try:
        return bytes(gdb.selected_inferior().read_memory(address, size))
    except (gdb.error, OverflowError):
        return None


def in_source(frame):
    sal = frame.find_sal()
    return bool(frame.function() and sal.symtab
                and os.path.realpath(sal.symtab.fullname()) == SOURCE)


def first_statement(frame):
    """Address where the body of a function starts, after its setup code."""
    block = frame.block()
    while block.function is None:
        block = block.superblock
    table = frame.find_sal().symtab.linetable()
    return min((entry.pc for entry in table if entry.pc > block.start),
               default=None)


def user_frames():
    """The student's own functions on the call stack, main() first."""
    frames, frame = [], gdb.newest_frame()
    while frame is not None:
        if in_source(frame):
            frames.append(frame)
        frame = frame.older()
    return frames[::-1]


def read_blocks():
    """The heap table kept by helper.c: a list of (address, size, freed)."""
    count = number("*(unsigned long *)&pl_count")
    if count == 0:
        return []
    raw = read(number("(unsigned long)&pl_blocks"), 24 * count)
    return [struct.unpack_from("<QQQ", raw, 24 * i) for i in range(count)]


def output_so_far():
    with open(OUTPUT, "rb") as f:
        return f.read().decode("utf-8", "replace")


# ---------- one picture of memory ----------

class Snapshot:
    def __init__(self, heap_info):
        self.heap_info = heap_info
        self.pointers = []      # (node, address, target type) to resolve later
        self.roots = []         # top-level nodes: variables and heap blocks

    def node(self, value, label):
        """Describe one variable, array element or struct member."""
        kind = value.type.strip_typedefs()
        node = {"label": label, "type": str(value.type),
                "address": None, "size": kind.sizeof}
        if value.address is not None:
            node["address"] = hex(int(value.address))
            raw = read(int(value.address), kind.sizeof)
        else:
            raw = None

        if kind.code == gdb.TYPE_CODE_ARRAY:
            node["kind"] = "array"
            low, high = kind.range()
            shown = min(high - low + 1, MAX_ELEMENTS)
            node["length"] = high - low + 1
            node["elements"] = [self.node(value[low + i], f"{label}[{i}]")
                                for i in range(shown)]
            return node

        if kind.code == gdb.TYPE_CODE_STRUCT:
            node["kind"] = "struct"
            node["fields"] = []
            for f in kind.fields():
                if f.name:
                    field = self.node(value[f], f"{label}.{f.name}")
                    field["name"] = f.name
                    node["fields"].append(field)
            return node

        node["kind"] = "other"
        node["value"] = None
        if kind.code == gdb.TYPE_CODE_PTR:
            node["kind"] = "pointer"
        elif kind.code == gdb.TYPE_CODE_FLT:
            node["kind"] = "float"
        elif kind.code in INT_CODES:
            is_char = kind.sizeof == 1 and kind.code != gdb.TYPE_CODE_BOOL
            node["kind"] = "char" if is_char else "int"

        if raw and all(byte == UNSET for byte in raw):
            node["initialised"] = False
            if node["kind"] == "pointer":
                node["target"] = {"status": "uninitialised", "label": None}
            return node
        node["initialised"] = True

        if node["kind"] == "pointer":
            node["value"] = hex(int(value))
            self.pointers.append((node, int(value), kind.target()))
        elif node["kind"] == "float":
            n = float(value)
            node["value"] = n if math.isfinite(n) else str(n)
        elif node["kind"] in ("int", "char"):
            node["value"] = int(value)
            if node["kind"] == "char":
                n = int(value) & 0xFF
                node["char"] = chr(n) if 32 <= n < 127 else f"\\{n}"
        else:
            node["value"] = str(value)
        return node

    def variable(self, name, value):
        node = self.node(value, name)
        node["name"] = name
        self.roots.append(node)
        return node

    def heap(self, blocks):
        """Describe heap blocks. A block has no type of its own, so we use the
        type of the pointers to it. Blocks can hold pointers to more blocks (a
        linked list), so repeat until nothing new is learned."""
        described = {}
        while True:
            for _, address, target in self.pointers:
                self.learn_type(blocks, address, target)
            new = [i for i, (_, _, freed) in enumerate(blocks)
                   if not freed and i not in described
                   and self.heap_info[i]["type"] is not None]
            if not new:
                break
            for i in new:
                described[i] = self.block_elements(i, blocks[i])

        result = []
        for i, (address, size, freed) in enumerate(blocks):
            info = self.heap_info[i]
            block = {"label": f"heap#{i + 1}", "address": hex(address),
                     "size": size, "freed": bool(freed),
                     "allocated_line": info["allocated_line"],
                     "freed_line": info["freed_line"],
                     "elements": described.get(i, [])}
            result.append(block)
            if not freed:
                self.roots.append(block)
        return result

    def learn_type(self, blocks, address, target):
        plain = target.strip_typedefs()
        if plain.code in (gdb.TYPE_CODE_VOID, gdb.TYPE_CODE_FUNC) or not plain.sizeof:
            return
        for i, (start, size, _) in enumerate(blocks):
            if address == start and size >= plain.sizeof \
                    and self.heap_info[i]["type"] is None:
                self.heap_info[i]["type"] = target.unqualified()

    def block_elements(self, i, block):
        address, size, _ = block
        kind = self.heap_info[i]["type"]
        first = gdb.Value(address).cast(kind.pointer())
        count = size // kind.sizeof
        name = f"heap#{i + 1}"
        return [self.node((first + k).dereference(),
                          f"{name}[{k}]" if count > 1 else name)
                for k in range(min(count, MAX_ELEMENTS))]

    # ----- pointers -----

    def resolve(self, blocks, stack_pointer, stack_top):
        for node, address, target in self.pointers:
            node["target"] = self.target_of(address, target, blocks,
                                            stack_pointer, stack_top)

    def target_of(self, address, target, blocks, stack_pointer, stack_top):
        plain = target.strip_typedefs()
        if address == 0:
            return {"status": "null", "label": None}
        if plain.code == gdb.TYPE_CODE_FUNC:
            block = gdb.block_for_pc(address)
            name = block.function.name if block and block.function else None
            return {"status": "function", "label": name}

        for root in self.roots:
            start = int(root["address"], 16)
            if start <= address < start + root["size"]:
                return self.inside(root, address, plain)

        for i, (start, size, freed) in enumerate(blocks):
            if start <= address < start + size + GAP and freed:
                return {"status": "freed", "label": f"heap#{i + 1}"}
            if start + size <= address < start + size + GAP:
                return {"status": "past_end", "label": f"heap#{i + 1}"}

        if stack_pointer - 1000000 <= address < stack_pointer:
            return {"status": "finished_function", "label": None}
        if stack_pointer <= address < stack_top:
            return {"status": "stray", "label": None}

        is_char = plain.code in INT_CODES and plain.sizeof == 1
        if is_char and number("*(unsigned long *)&pl_program_start") <= address \
                < number("*(unsigned long *)&pl_program_end"):
            text = gdb.Value(address).cast(target.pointer()).string(
                errors="replace", length=-1)
            return {"status": "text", "label": None, "text": text[:200]}
        return {"status": "unknown", "label": None}

    @staticmethod
    def inside(node, address, plain):
        """Go down from a variable to the element or member pointed at. An
        int* to the start of int a[5] means a[0], not the whole array."""
        wanted = plain.sizeof if plain.code != gdb.TYPE_CODE_VOID else math.inf
        while True:
            start = int(node["address"], 16)
            if start == address and node["size"] <= wanted:
                break
            for child in node.get("elements") or node.get("fields") or []:
                if child["address"] is None:
                    continue
                low = int(child["address"], 16)
                if low <= address < low + child["size"]:
                    node = child
                    break
            else:
                break
        return {"status": "valid", "label": node["label"],
                "offset": address - int(node["address"], 16)}


# ---------- stepping ----------

class Tracer:
    def __init__(self):
        self.steps = []
        self.activations = []   # one per running function call, main() first
        self.previous = None    # activation of the previous stop
        self.heap_info = []     # type and line numbers of each heap block
        self.last_line = None
        self.signal = None
        self.exit_code = None
        gdb.events.stop.connect(self.on_stop)
        gdb.events.exited.connect(self.on_exit)

    def on_stop(self, event):
        self.signal = getattr(event, "stop_signal", None)

    def on_exit(self, event):
        self.exit_code = getattr(event, "exit_code", None)

    def update_activations(self, frames):
        """GDB lists a local variable even before its declaration has run. We
        remember which lines each call has finished and hide the rest."""
        depth = len(frames)
        self.activations = self.activations[:depth]
        for frame in frames[len(self.activations):]:
            self.activations.append({"done": set(), "line": None})
        top = frames[-1]
        if top.pc() == first_statement(top):       # a fresh call
            self.activations[-1] = {"done": set(), "line": None}
        now, line = self.activations[-1], top.find_sal().line
        if now["line"] is not None and (now is self.previous or now["line"] != line):
            now["done"].add(now["line"])
        if now["line"] is not None and line < now["line"]:
            # Back to the top of a loop: variables made inside it are gone.
            now["done"] = {n for n in now["done"] if n <= line}
        now["line"] = line
        self.previous = now

    def locals_of(self, frame, activation, snapshot):
        found, names = [], set()
        block = frame.block()
        while block is not None:
            for symbol in block:
                if not (symbol.is_variable or symbol.is_argument) \
                        or symbol.name in names:
                    continue
                static = symbol.addr_class == gdb.SYMBOL_LOC_STATIC
                if not (symbol.is_argument or static
                        or symbol.line in activation["done"]):
                    continue
                names.add(symbol.name)
                node = snapshot.variable(symbol.name, symbol.value(frame))
                node["parameter"] = symbol.is_argument
                found.append((symbol.line, node))
            if block.function is not None:
                break
            block = block.superblock
        found.sort(key=lambda item: (not item[1]["parameter"], item[0]))
        return [node for _, node in found]

    def globals_of(self, frame, snapshot):
        table = frame.find_sal().symtab
        return [snapshot.variable(symbol.name, symbol.value())
                for block in (table.global_block(), table.static_block())
                for symbol in block if symbol.is_variable]

    def update_heap_info(self, blocks):
        """A block that appeared or was freed since the last stop belongs to
        the line that has just run."""
        for i, (_, _, freed) in enumerate(blocks):
            if i == len(self.heap_info):
                self.heap_info.append({"type": None, "freed_line": None,
                                       "allocated_line": self.last_line})
            if freed and self.heap_info[i]["freed_line"] is None:
                self.heap_info[i]["freed_line"] = self.last_line

    def record(self, event, **extra):
        blocks = read_blocks()
        self.update_heap_info(blocks)
        snapshot = Snapshot(self.heap_info)
        step = {"step": len(self.steps), "event": event, "line": None,
                "function": None, "globals": [], "stack": [], **extra}
        frames = [] if event == "exit" else user_frames()
        if frames:
            self.update_activations(frames)
            step["line"] = frames[-1].find_sal().line
            step["function"] = frames[-1].function().name
            step["globals"] = self.globals_of(frames[-1], snapshot)
            for frame, activation in zip(frames, self.activations):
                step["stack"].append({
                    "function": frame.function().name,
                    "line": frame.find_sal().line,
                    "variables": self.locals_of(frame, activation, snapshot)})
        step["heap"] = snapshot.heap(blocks)
        stack_pointer = int(gdb.newest_frame().read_register("rsp"))
        snapshot.resolve(blocks, stack_pointer, stack_pointer + 8000000)
        step["output"] = output_so_far()
        self.steps.append(step)
        self.last_line = step["line"] or self.last_line

    def at_end(self):
        return gdb.newest_frame().name() == "pl_finish"

    def finish(self):
        """main() has returned or exit() was called."""
        while self.exit_code is None and not self.at_end() and not self.signal:
            gdb.execute("continue", to_string=True)
        if self.exit_code is None and not self.signal:
            self.record("exit")
            gdb.execute("continue", to_string=True)
        self.steps[-1]["exit_code"] = self.exit_code
        return "finished"

    def run(self):
        gdb.execute("break main", to_string=True)
        gdb.execute("break pl_finish", to_string=True)
        gdb.execute(f"run < '{INPUT}' > '{OUTPUT}'", to_string=True)
        self.signal = None
        while True:
            if self.exit_code is not None or self.at_end():
                return self.finish()
            if self.signal == "SIGXCPU":
                self.record("time_limit")
                return "time_limit"
            if self.signal:
                reason = {1: "double_free", 2: "invalid_free"}.get(
                    number("*(unsigned long *)&pl_bad_free"))
                self.record("crash", signal=self.signal, reason=reason)
                return "crashed"
            if not user_frames():
                return self.finish()
            if len(self.steps) >= MAX_STEPS:
                return "step_limit"
            self.record("line")
            gdb.execute("step", to_string=True)


try:
    tracer = Tracer()
    status = tracer.run()
    answer = {"status": status, "steps": tracer.steps}
except Exception:                 # trace.py reports it
    import traceback
    answer = {"status": "tracer_error", "error": traceback.format_exc()}
with open(RESULT, "w") as f:
    json.dump(answer, f)
gdb.execute("set confirm off")
gdb.execute("quit")
