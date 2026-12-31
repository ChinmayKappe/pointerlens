a = [3, 1, 2]
a.append(5)
a.insert(1, 9)
last = a.pop()
one = a.pop(0)
a.extend([7, 8])
a.remove(9)
a.sort(reverse=True)
a.reverse()
a[0] = 100
a[1:3] = [4, 5, 6]
del a[0]
b = sorted(a, key=lambda x: -x)
where = b.index(5)
t = (1, "two", 3.0)
x, y, *rest = [1, 2, 3, 4]
x, y = y, x
d = {"a": 1}
d["b"] = [1, 2]
d["b"].append(3)
d.update({"c": 3})
got = d.get("zz", 0)
gone = d.pop("a")
for key, value in d.items():
    print(key, value)
for i, v in enumerate(["p", "q"], 1):
    print(i, v)
for p, q in zip([1, 2], "ab"):
    print(p, q)
s = {3, 1, 2, 3}
s.add(10)
s.discard(1)
both = s & {2, 3, 4}
squares = [n * n for n in range(5) if n % 2 == 0]
pairs = {n: n + 1 for n in range(3)}
total = sum(n for n in squares)
table = [[r * c for c in range(3)] for r in range(2)]
flat = [v for row in table for v in row]
print(s, both, squares, pairs, total, flat, list(range(10, 0, -3)), t, (5,), set(), {})
print(any([0, 1]), all([]), list(map(str, [1, 2])), list(reversed([1, 2])), list(filter(None, [0, 5])))
print([1, 2] == [1, 2], [1, 2] < [1, 3], (1,) + (2,), [0] * 3, 2 in [1, 2], a is a)
