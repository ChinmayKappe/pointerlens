import copy
from math import sqrt, pi


def grow(items, extra=None):
    if extra is None:
        extra = []
    items = items + extra
    items.append(len(extra))
    return items


base = [1, [2, 3], {"k": (4, 5)}]
flat = base.copy()
deep = copy.deepcopy(base)
base[1].append(6)
base[2]["k"] = flat
del base[0]
new = grow(flat, [7])
same = grow(flat)
x = y = []
x += [1]
y = y + [2]
a, (b, c), *d = 1, [2, 3], 4, 5
me = []
me.append(me)
print(me, base[0] is flat[1], deep, x, y, d)
u = (1, [2])
u[1].append(3)
i = 0
nums = [10, 20, 30]
i, nums[i] = 2, 99
print(nums, round(sqrt(2) * pi, 3))
nums[1:1] = [5, 6]
nums[::2] = [0, 0, 0]
del nums[-2:]
v = nums
v *= 2
print(nums, v is nums, u)
