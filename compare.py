"""The comparison engine: checks what a student thinks a line does to memory.

    question = make_question(trace_result, step_index)
    report = check(question, {row key: what the student typed, ...})

Everything here is ordinary code working on the trace. No AI is used.
"""
import math
import re
from dataclasses import dataclass, field

from layout import leaves
from misconceptions import find_misconception

UNSET_INT = -16843010       # four 0xFE bytes, see "Unset variables" in README


class AnswerError(Exception):
    """The student typed something we cannot read."""


@dataclass
class Row:
    """One box the student fills in."""
    key: tuple              # (place, label), e.g. ((0, "main"), "p")
    title: str              # "main()", "Global variables" or "Heap"
    label: str
    kind: str               # int, char, float or pointer
    before: str             # shown first; empty for a variable that is new


@dataclass
class Difference:
    row: Row
    predicted: str
    actual: str


@dataclass
class Report:
    differences: list
    misconception: object = None    # a misconceptions.Misconception, or None

    @property
    def correct(self):
        return not self.differences


# ---------- memory as {key: value} ----------

class Memory:
    """The single values in one step, in a form that can be compared.

    Values are small tuples: ("number", 5), ("at", address), ("null",),
    ("unset",), ("freed",), ("outside",) or ("gone",).
    """

    def __init__(self, step):
        self.depth = len(step["stack"]) - 1
        self.nodes = {}         # key -> node, single values only
        self.addresses = {}     # key -> address, also whole arrays and structs
        self.functions = [f["function"] for f in step["stack"]]
        for node in step["globals"]:
            self.add("globals", node)
        for depth, frame in enumerate(step["stack"]):
            for node in frame["variables"]:
                self.add((depth, frame["function"]), node)
        for block in step["heap"]:
            if not block["freed"]:
                self.addresses["heap", block["label"]] = int(block["address"], 16)
                for node in block["elements"]:
                    self.add("heap", node)
        self.values = {key: self.value(node) for key, node in self.nodes.items()}

    def add(self, place, node):
        for leaf in leaves(node):
            self.nodes[place, leaf["label"]] = leaf
        waiting = [node]
        while waiting:
            part = waiting.pop()
            if part["address"]:
                self.addresses[place, part["label"]] = int(part["address"], 16)
            waiting += part.get("elements") or part.get("fields") or []

    @staticmethod
    def value(node):
        """The value of a node, or None if we do not ask about it."""
        if not node["initialised"]:
            return ("unset",)
        if node["kind"] == "pointer":
            status = node["target"]["status"]
            if status == "valid":
                return ("at", int(node["value"], 16))
            return {"null": ("null",), "freed": ("freed",), "past_end": ("outside",),
                    "finished_function": ("gone",)}.get(status)
        if node["kind"] == "int" and node["size"] == 4 \
                and abs(node["value"] - UNSET_INT) < 1000000:
            return ("unset",)       # calculated from an unset variable
        if node["kind"] in ("int", "char"):
            return ("number", node["value"])
        if node["kind"] == "float" and isinstance(node["value"], float):
            return ("number", node["value"])
        return None

    # ----- names of places -----

    def function_name(self, depth):
        """main, or fact#2 when the same function is running more than once."""
        name = self.functions[depth]
        if self.functions.count(name) > 1:
            return f"{name}#{self.functions[:depth + 1].count(name)}"
        return name

    def full_name(self, key, seen_from):
        """How to write a variable from inside another place: a or main.a"""
        place, label = key
        if place in (seen_from, "heap"):
            return label
        if place == "globals":
            return f"global.{label}"
        return f"{self.function_name(place[0])}.{label}"

    def find(self, name, seen_from):
        """The address of a name the student typed."""
        for key, address in self.addresses.items():
            if name == self.full_name(key, seen_from):
                return address
        # A short name is fine if only one variable has it.
        same = {a for (_, label), a in self.addresses.items() if label == name}
        return same.pop() if len(same) == 1 else None

    def show(self, key):
        """A value the way a student would type it."""
        node, value = self.nodes[key], self.values[key]
        words = {"unset": "?", "null": "NULL", "freed": "freed",
                 "outside": "outside", "gone": "gone"}
        if value[0] in words:
            return words[value[0]]
        if value[0] == "at":
            target = node["target"]
            start = value[1] - target["offset"]
            for other, address in self.addresses.items():
                if address == start and other[1] == target["label"]:
                    extra = f" + {target['offset']} bytes" if target["offset"] else ""
                    return f"-> {self.full_name(other, key[0])}{extra}"
        if node["kind"] == "char":
            return f"'{node['char']}'"
        return str(node["value"])


# ---------- questions ----------

@dataclass
class Question:
    source: str             # the line of C code
    line: int
    end: int                # index of the step after the line has run
    before: Memory
    after: Memory
    rows: list
    new_blocks: list        # labels of heap blocks this line creates
    during: list = field(default_factory=list)  # steps inside called functions


def make_question(result, index):
    """Ask what memory looks like after the line at this step has run.

    Function calls on the line are run completely. Returns None if there is
    nothing to ask, e.g. the line crashes, or leaves the function.
    """
    steps = result["steps"]
    step = steps[index]
    if step["event"] != "line":
        return None
    depth = len(step["stack"])
    end = next((i for i in range(index + 1, len(steps))
                if len(steps[i]["stack"]) <= depth), None)
    if end is None or steps[end]["event"] != "line" \
            or len(steps[end]["stack"]) != depth:
        return None

    before, after = Memory(step), Memory(steps[end])
    rows = []
    for key, value in after.values.items():
        place, label = key
        known = key in before.values
        if value is None or (known and before.values[key] is None):
            continue
        if place == "heap" and not known:
            continue
        title = {"globals": "Global variables", "heap": "Heap"}.get(place) \
            or f"{after.function_name(place[0])}()"
        rows.append(Row(key, title, label, after.nodes[key]["kind"],
                        before.show(key) if known else ""))
    old = {b["label"] for b in step["heap"]}
    return Question(result["source"][step["line"] - 1].strip(), step["line"], end,
                    before, after, rows,
                    [b["label"] for b in steps[end]["heap"] if b["label"] not in old],
                    steps[index + 1:end])


# ---------- reading and checking answers ----------

def read_answer(typed, row, question):
    """Turn what the student typed into a value, e.g. "-> a" or "NULL"."""
    typed = typed.strip()
    if typed == "?":
        return ("unset",)
    if row.kind == "pointer":
        word = re.sub(r"^(->|→|&)\s*", "", typed)
        special = {"null": ("null",), "0": ("null",), "freed": ("freed",),
                   "dangling": ("freed",), "outside": ("outside",), "gone": ("gone",)}
        if word.lower() in special:
            return special[word.lower()]
        found = re.fullmatch(r"(.+?)(?:\s*\+\s*(\d+)\s*bytes?)?", word)
        address = None
        if found:
            # A block freed by this line can still be named: that is a wrong
            # answer, not an unreadable one. So look in both memories.
            for memory in (question.after, question.before):
                address = memory.find(found.group(1).strip(), row.key[0])
                if address is not None:
                    break
        if address is None:
            raise AnswerError(f"{row.label}: there is no variable called '{word}'. "
                              "Write for example -> a, NULL, freed or ?")
        return ("at", address + int(found.group(2) or 0))
    if row.kind == "char":
        inside = re.fullmatch(r"'(.+)'", typed)
        word = inside.group(1) if inside else typed
        if len(word) == 1:
            return ("number", ord(word))
        if word == "\\n":
            return ("number", 10)
        if re.fullmatch(r"\\?\d+", word):
            code = int(word.lstrip("\\"))
            return ("number", code - 256 if code > 127 else code)
        raise AnswerError(f"{row.label}: write one letter, such as 'x' or '\\0'")
    try:
        number = float(typed) if row.kind == "float" else int(typed)
    except ValueError:
        raise AnswerError(f"{row.label}: '{typed}' is not a number") from None
    return ("number", number)


def same(a, b, kind):
    if kind == "float" and a[0] == b[0] == "number":
        return math.isclose(a[1], b[1], rel_tol=1e-4, abs_tol=1e-6)
    if kind == "char" and a[0] == b[0] == "number":
        return a[1] % 256 == b[1] % 256
    return a == b


def check(question, typed):
    """Compare the student's answers with the real memory."""
    predicted, differences = {}, []
    for row in question.rows:
        answer = typed.get(row.key, "").strip()
        value = read_answer(answer, row, question) if answer else None
        predicted[row.key] = value
        if value is None or not same(value, question.after.values[row.key], row.kind):
            differences.append(Difference(row, answer or "(empty)",
                                          question.after.show(row.key)))
    report = Report(differences)
    if differences:
        report.misconception = find_misconception(question, predicted)
    return report
