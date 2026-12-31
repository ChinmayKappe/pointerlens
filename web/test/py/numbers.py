a = 7 // 2
b = -7 // 2
c = -7 % 3
d = 7 / 2
e = 2 ** 100
f = 2 ** -1
g = 7.5 // 2
h = -7.5 % 2
i = 10 % 3.5
j = 0.1 + 0.2
k = 1e16
m = 1.5e-7
n = 100000000000000.0
p = round(2.5) + round(3.5)
q = round(2.675, 2)
r = int("42") + int(3.99) + int(-3.99) + int("ff", 16)
s = float("2.50")
t = True + True
u = 5 & 3 | 8 ^ 1
v = ~5 << 2
w = abs(-3) + max(1, 5, 2) + min([4, 2, 8]) + sum([1, 2, 3])
x = divmod(17, 5)
y = 1 < 2 < 3 and not 3 < 2
z = 1 == 1.0
print(a, b, c, d, e, f, g, h, i, j, k, m, n, p, q, r, s, t, u, v, w, x, y, z)
print(3 or 4, 0 or "x", "" and 5, None is None, 5 if a > 3 else 6, 1_000, 0xFF, 0b101)
print(round(0.5), round(1.5), round(1234.5678, 2), round(-2.5), 1 / 3, 2 / 1, 1e300 * 1e10, 5e-324, 123456789.123)
