def balanced(text):
    pairs = {")": "(", "]": "["}
    stack = []
    for ch in text:
        if ch in pairs.values():
            stack.append(ch)
        elif ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
    return not stack


def hanoi(n, a, b, c, moves):
    if n == 0:
        return
    hanoi(n - 1, a, c, b, moves)
    moves.append((a, c))
    hanoi(n - 1, c, b, a, moves)


print(balanced("([])"), balanced("(]"), balanced("("))
moves = []
hanoi(2, "A", "B", "C", moves)
print(len(moves), moves)
queue = [1, 2, 3]
while queue:
    first = queue.pop(0)
    if first == 1:
        queue.append(9)
graph = {"a": ["b", "c"], "b": ["d"], "c": ["d"], "d": []}
seen, todo = [], ["a"]
while todo:
    node = todo.pop()
    if node in seen:
        continue
    seen.append(node)
    todo.extend(graph[node])
print(seen)
