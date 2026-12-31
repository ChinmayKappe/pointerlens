"""Rules that recognise the wrong idea behind a wrong prediction.

Each rule looks at the line of C code, the real memory before and after it, and
the student's prediction. It returns a Misconception, or None if it does not
fit. To add a rule, write a function and put it in RULES.

A rule must be sure: it checks that the prediction is exactly what the wrong
idea would produce. Any other mistake stays unclassified.
"""
import re
from dataclasses import dataclass


@dataclass
class Misconception:
    name: str               # stays the same, for counting in the class heatmap
    message: str


NAME = r"[A-Za-z_]\w*"


def here(question, label):
    """The key of a variable as seen from the running function, or None."""
    depth = question.before.depth
    function = question.before.functions[depth]
    for key in (((depth, function), label), ("globals", label)):
        if key in question.before.values:
            return key
    return None


def key_at(memory, address):
    """The single variable stored at an address."""
    for key, start in memory.addresses.items():
        if start == address and key in memory.values:
            return key
    return None


def value_copy_moves_pointer(question, predicted):
    """*p = *q  or  *p = b : the student moved the arrow of p."""
    found = re.fullmatch(rf"\*\s*({NAME})\s*=\s*(\*?)\s*({NAME})\s*;.*", question.source)
    if not found:
        return None
    p, star, other = found.groups()
    p_key, other_key = here(question, p), here(question, other)
    if p_key is None or other_key is None:
        return None
    before = question.before
    moved_to = before.values[other_key] if star else ("at", before.addresses[other_key])
    if before.values[p_key] == moved_to or predicted.get(p_key) != moved_to:
        return None
    return Misconception(
        "value_copy_moves_pointer",
        f"You moved the arrow of {p}. This line copies a value into the box that "
        f"{p} points to. It does not change where {p} points.")


def pointer_copy_copies_value(question, predicted):
    """p = q  or  p = &b : the student copied the value and left the arrow."""
    found = re.fullmatch(rf"({NAME})\s*=\s*(&?)\s*({NAME})\s*;.*", question.source)
    if not found:
        return None
    p, address_of, other = found.groups()
    p_key, other_key = here(question, p), here(question, other)
    if p_key is None or other_key is None:
        return None
    before = question.before
    old = before.values[p_key]
    new = ("at", before.addresses[other_key]) if address_of else before.values[other_key]
    if old is None or new is None or old[0] != "at" or new[0] != "at" or old == new:
        return None
    old_box, new_box = key_at(before, old[1]), key_at(before, new[1])
    if old_box is None or new_box is None:
        return None
    copied = before.values[new_box]
    if predicted.get(p_key) != old or before.values[old_box] == copied \
            or predicted.get(old_box) != copied:
        return None
    return Misconception(
        "pointer_copy_copies_value",
        f"You changed the value that {p} points to. There is no * before {p} in this "
        f"line, so the arrow of {p} moves and the values stay the same.")


def call_changes_arguments(question, predicted):
    """swap(a, b) : the student changed a and b of the caller."""
    depth = question.before.depth
    calls = {}      # function called directly by this line -> (first, last) step
    for step in question.during:
        frame = step["stack"][depth + 1]
        first = calls.get(frame["function"], (frame,))[0]
        calls[frame["function"]] = (first, frame)
    for function, (first, last) in calls.items():
        found = re.search(rf"\b{function}\s*\(([^()]*)\)", question.source)
        if not found:
            continue
        arguments = [a.strip() for a in found.group(1).split(",")]
        start = [v for v in first["variables"] if v["parameter"]]
        end = [v for v in last["variables"] if v["parameter"]]
        changed = []
        for argument, old, new in zip(arguments, start, end):
            key = here(question, argument) if re.fullmatch(NAME, argument) else None
            if key is None or old["kind"] not in ("int", "char", "float"):
                continue
            real = question.after.values.get(key)
            if real != question.before.values[key] or old["value"] == new["value"]:
                continue
            guess = predicted.get(key)
            if guess and guess != real and guess == ("number", new["value"]):
                changed.append(argument)
        if changed:
            names = " and ".join(changed)
            return Misconception(
                "call_changes_arguments",
                f"You changed {names} in the calling function. {function}() gets "
                f"copies of the values, so changing the copies leaves {names} as "
                f"before.")
    return None


RULES = [value_copy_moves_pointer, pointer_copy_copies_value, call_changes_arguments]


def find_misconception(question, predicted):
    for rule in RULES:
        found = rule(question, predicted)
        if found:
            return found
    return None
