"""Decides where everything in the memory diagram goes.

draw_step() turns one step of a trace into a Drawing: plain lists of boxes,
words and arrows with x, y positions. It does not use Tkinter, so any screen
(the desktop window now, a web page later) can draw the result.

The stack is the left column, main() at the top. The heap is the right column.
"""
from dataclasses import dataclass, field

from trace import text

CELL_H = 28
CHAR_W = 8          # width of one letter in the diagram font
PAD = 12            # space inside a panel
ROW_GAP = 16        # space between variables; arrows need some room
PER_ROW = 8         # array elements side by side before starting a new row
TITLE_H = 28
COLUMN_GAP = 110    # between stack and heap, for the arrows


@dataclass
class Box:
    x: float
    y: float
    w: float
    h: float
    style: str              # panel, freed, cell, changed, unset, bad, outline, ghost
    text: str = ""
    left: bool = True       # can an arrow reach this side without crossing a cell?
    right: bool = True


@dataclass
class Word:
    x: float
    y: float
    text: str
    style: str              # title, bad_title, name, small
    anchor: str = "w"


@dataclass
class Arrow:
    points: list
    bad: bool


@dataclass
class Drawing:
    boxes: list = field(default_factory=list)
    words: list = field(default_factory=list)
    arrows: list = field(default_factory=list)
    width: float = 0
    height: float = 0


BAD_TARGETS = ("freed", "past_end", "finished_function", "stray")


def leaves(node):
    """The single values inside a node: itself, or its elements or fields."""
    parts = node.get("elements") or node.get("fields")
    if parts:
        for part in parts:
            yield from leaves(part)
    elif node["kind"] not in ("array", "struct"):
        yield node


def values_of(step):
    """Every single value in a step, as {(place, label): text}."""
    found = {}
    if step is None:
        return found
    groups = [("globals", step["globals"])]
    groups += [((depth, frame["function"]), frame["variables"])
               for depth, frame in enumerate(step["stack"])]
    groups += [("heap", block["elements"]) for block in step["heap"]]
    for place, nodes in groups:
        for node in nodes:
            for leaf in leaves(node):
                found[place, leaf["label"]] = text(leaf)
    return found


def cell_text(node):
    """What is written in a box. A pointer drawn as an arrow only gets a dot."""
    if node["kind"] != "pointer" or not node["initialised"]:
        return text(node)
    target = node["target"]
    if target["status"] in ("valid", "freed", "past_end"):
        return "●"
    if target["status"] == "text":
        words = target["text"]
        return '"' + (words if len(words) <= 20 else words[:19] + "…") + '"'
    return {"null": "NULL", "finished_function": "gone", "stray": "stray",
            "function": f"{target['label']}()", "unknown": "other"}[target["status"]]


class Layout:
    def __init__(self, step, previous, addresses):
        self.step = step
        self.before = values_of(previous)
        self.first = previous is None
        self.addresses = addresses
        self.out = Drawing()
        self.places = {}        # (address, label) -> Box, to find arrow targets
        self.ghosts = {}        # heap label -> box just past the end of the block
        self.sources = []       # (Box of a pointer, its node)
        self.past_end = {n["target"]["label"] for n in self.pointers()
                         if n["target"]["status"] == "past_end"}

    def pointers(self):
        groups = [self.step["globals"]]
        groups += [f["variables"] for f in self.step["stack"]]
        groups += [b["elements"] for b in self.step["heap"]]
        for nodes in groups:
            for node in nodes:
                for leaf in leaves(node):
                    if leaf["kind"] == "pointer":
                        yield leaf

    # ----- boxes -----

    def word(self, *args, **kwargs):
        self.out.words.append(Word(*args, **kwargs))

    def cell_width(self, nodes):
        longest = max((len(cell_text(n)) for n in nodes), default=1)
        return max(44, longest * CHAR_W + 16)

    def cell(self, node, place, x, y, w, left=True, right=True):
        shown = cell_text(node)
        style = "cell"
        key = (place, node["label"])
        if not self.first and self.before.get(key) != text(node):
            style = "changed"
        if not node["initialised"]:
            style = "unset"
        if node["kind"] == "pointer" and node["target"]["status"] in BAD_TARGETS:
            style = "bad"
        box = Box(x, y, w, CELL_H, style, shown, left, right)
        self.out.boxes.append(box)
        self.places[node["address"], node["label"]] = box
        if shown == "●":
            self.sources.append((box, node))

    def node(self, node, place, x, y):
        """Lay out one variable. Returns the width and height it needed."""
        if node["kind"] == "array":
            return self.array(node["elements"], node, place, x, y)
        if node["kind"] == "struct":
            return self.struct(node, place, x, y)
        w = self.cell_width([node])
        self.cell(node, place, x, y, w)
        return w, CELL_H

    def array(self, elements, whole, place, x, y):
        if any(e["kind"] in ("array", "struct") for e in elements):
            return self.nested(elements, whole, place, x, y)
        w = self.cell_width(elements)
        cut = whole["length"] > len(elements)
        for i, element in enumerate(elements):
            row, column = divmod(i, PER_ROW)
            cx, cy = x + column * w, y + row * (CELL_H + ROW_GAP + 6)
            self.cell(element, place, cx, cy, w, left=column == 0,
                      right=column == PER_ROW - 1 or i == len(elements) - 1)
            self.word(cx + w / 2, cy + CELL_H + 7, str(i), "small", "center")
        rows = (len(elements) - 1) // PER_ROW + 1
        height = rows * (CELL_H + ROW_GAP + 6) - 8
        width = min(len(elements), PER_ROW) * w
        if cut:
            self.word(x, y + height + 6, f"... {whole['length']} in total", "small")
            height += 14
        self.remember(whole, x, y, width, height)
        return width, height

    def nested(self, elements, whole, place, x, y):
        """Arrays of arrays or structs: one element below the other."""
        cy, width = y, 0
        for i, element in enumerate(elements):
            self.word(x, cy + CELL_H / 2, f"[{i}]", "small")
            w, h = self.node(element, place, x + 34, cy)
            width, cy = max(width, w + 34), cy + h + 8
        self.remember(whole, x, y, width, cy - 8 - y)
        return width, cy - 8 - y

    def struct(self, node, place, x, y):
        names = max((len(f["name"]) for f in node["fields"]), default=0) * CHAR_W + 10
        cy, width = y + 6, 0
        outline = Box(x, y, 0, 0, "outline")
        self.out.boxes.append(outline)
        for part in node["fields"]:
            self.word(x + 8, cy + CELL_H / 2, part["name"], "name")
            w, h = self.node(part, place, x + 8 + names, cy)
            width, cy = max(width, w), cy + h + 6
        outline.w, outline.h = names + width + 16, cy - y
        self.places[node["address"], node["label"]] = outline
        return outline.w, outline.h

    def remember(self, node, x, y, w, h):
        self.places[node["address"], node["label"]] = Box(x, y, w, h, "outline")

    # ----- panels -----

    def frame(self, title, variables, place, x, y):
        panel = Box(x, y, 0, 0, "panel")
        self.out.boxes.append(panel)
        self.word(x + PAD, y + TITLE_H / 2 + 2, title, "title")
        widest = max([len(v["name"]) for v in variables] +
                     ([5] if self.addresses else [0]))
        names = widest * CHAR_W + 14
        cy, width = y + TITLE_H + 6, 0
        for variable in variables:
            up = 6 if self.addresses else 0
            self.word(x + PAD, cy + CELL_H / 2 - up, variable["name"], "name")
            if self.addresses:
                self.word(x + PAD, cy + CELL_H / 2 + 8,
                          "…" + variable["address"][-4:], "small")
            w, h = self.node(variable, place, x + PAD + names, cy)
            width, cy = max(width, w), cy + h + ROW_GAP
        if not variables:
            self.word(x + PAD, cy + 6, "no variables yet", "small")
            cy += 20
        panel.w = max(names + width, len(title) * CHAR_W, 130) + 2 * PAD
        panel.h = cy - y
        return panel.w, panel.h

    def block(self, block, x, y):
        panel = Box(x, y, 0, 0, "freed" if block["freed"] else "panel")
        self.out.boxes.append(panel)
        title, style = f"{block['label']}  {block['size']} bytes", "title"
        if self.step["event"] == "exit" and not block["freed"]:
            title, style = title + "  LEAK: never freed", "bad_title"
        self.word(x + PAD, y + TITLE_H / 2 + 2, title, style)
        note = f"malloc at line {block['allocated_line']}"
        if block["freed"]:
            note += f", freed at line {block['freed_line']}"
        if self.addresses:
            note += f", address …{block['address'][-4:]}"
        self.word(x + PAD, y + TITLE_H + 6, note, "small")
        cx, cy = x + PAD, y + TITLE_H + 18
        w, h = 0, 0
        elements = block["elements"]
        whole = {"address": block["address"], "label": block["label"]}
        if block["freed"]:
            h = -10
        elif not elements:
            w, h = 110, CELL_H
            box = Box(cx, cy, w, h, "unset", "no type yet")
            self.out.boxes.append(box)
            self.places[block["address"], block["label"]] = box
        elif len(elements) == 1:
            w, h = self.node(elements[0], "heap", cx, cy)
        else:
            unit = elements[0]["size"]
            w, h = self.array(elements, dict(whole, length=block["size"] // unit),
                              "heap", cx, cy)
        if block["label"] in self.past_end and not block["freed"]:
            ghost = Box(cx + w + 6, cy + max(h - CELL_H - (14 if len(elements) > 1 else 0), 0),
                        74, CELL_H, "ghost", "outside", left=False)
            self.out.boxes.append(ghost)
            self.ghosts[block["label"]] = ghost
            w += 80
        panel.w = max(w, len(title) * CHAR_W, len(note) * 7) + 2 * PAD
        panel.h = cy + h + PAD - y
        if block["freed"]:
            self.places[block["address"], block["label"]] = panel
        return panel.w, panel.h

    # ----- arrows -----

    def target_box(self, node):
        target, address = node["target"], int(node["value"], 16)
        if target["status"] == "valid":
            return self.places.get((hex(address - target["offset"]), target["label"]))
        if target["status"] == "past_end" and target["label"] in self.ghosts:
            return self.ghosts[target["label"]]
        for (_, label), box in self.places.items():     # a freed block
            if label == target["label"]:
                return box
        return None

    def clear_side(self, source, target):
        """An x to the right of every cell between two boxes."""
        top = min(source.y, target.y)
        bottom = max(source.y + source.h, target.y + target.h)
        left = min(source.x, target.x)
        return max([source.x + source.w, target.x + target.w] +
                   [b.x + b.w for b in self.out.boxes
                    if b.style not in ("panel", "freed") and b.y < bottom
                    and b.y + b.h > top and b.x >= left
                    and (b.x >= self.heap_x) == (left >= self.heap_x)])

    def arrow(self, source, node, number):
        target = self.target_box(node)
        if target is None:
            return
        sx, sy = source.x + source.w / 2, source.y + source.h / 2
        middle = target.y + min(target.h, CELL_H) / 2
        bend = 26 + 12 * (number % 6)       # keeps several arrows apart
        to_heap = target.x >= self.heap_x > source.x
        if to_heap:
            lane = self.heap_x - bend       # go up or down between the columns
        else:
            lane = self.clear_side(source, target) + bend
        if to_heap and target.left:
            points = [(sx, sy), (lane, sy), (lane, middle), (target.x, middle)]
        elif target.right and not to_heap:
            points = [(sx, sy), (lane, sy), (lane, middle),
                      (target.x + target.w, middle)]
        else:                               # a cell in the middle of an array
            tx = target.x + target.w / 2
            if sy < target.y:
                edge, near = target.y, target.y - 10
            else:
                edge, near = target.y + target.h, target.y + target.h + 14
            points = [(sx, sy), (lane, sy), (lane, near), (tx, near), (tx, edge)]
        self.out.arrows.append(Arrow(points, node["target"]["status"] != "valid"))

    # ----- everything -----

    def run(self):
        x, y, stack_w = 16, 16, 0
        if self.step["globals"]:
            w, h = self.frame("Global variables", self.step["globals"], "globals", x, y)
            stack_w, y = w, y + h + 14
        for depth, frame in enumerate(self.step["stack"]):
            w, h = self.frame(f"{frame['function']}()", frame["variables"],
                              (depth, frame["function"]), x, y)
            stack_w, y = max(stack_w, w), y + h + 14
        # Frames of equal width look like a stack.
        for box in self.out.boxes:
            if box.style == "panel":
                box.w = stack_w
        hx = x + stack_w + COLUMN_GAP if stack_w else x
        self.heap_x = hx
        hy, heap_w = 16, 0
        for block in self.step["heap"]:
            w, h = self.block(block, hx, hy)
            heap_w, hy = max(heap_w, w), hy + h + 14
        for number, (box, node) in enumerate(self.sources):
            self.arrow(box, node, number)
        ends = [px for a in self.out.arrows for px, _ in a.points]
        self.out.width = max([hx + heap_w] + ends) + 16
        self.out.height = max(y, hy) + 4
        return self.out


def draw_step(step, previous=None, addresses=False):
    return Layout(step, previous, addresses).run()


def problems(step):
    """Plain sentences about the pointers that are not safe to use."""
    found = []
    groups = [step["globals"]] + [f["variables"] for f in step["stack"]] \
        + [b["elements"] for b in step["heap"]]
    freed = {b["label"]: b["freed_line"] for b in step["heap"]}
    for nodes in groups:
        for node in nodes:
            for leaf in leaves(node):
                if leaf["kind"] != "pointer":
                    continue
                name, target = leaf["label"], leaf["target"]
                line = {
                    "freed": f"{name} is dangling: {target['label']} was freed at "
                             f"line {freed.get(target['label'])}.",
                    "past_end": f"{name} points past the end of {target['label']}.",
                    "finished_function": f"{name} is dangling: it points to a "
                                         "variable of a function that has ended.",
                    "stray": f"{name} does not point to any variable.",
                }.get(target["status"])
                if line and line not in found:
                    found.append(line)
    return found
