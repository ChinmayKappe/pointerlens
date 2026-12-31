count = 0


def add(a, b=10, *more, **named):
    """Adds."""
    total = a + b + sum(more)
    return total + len(named)


def bump():
    global count
    count += 1


def counter():
    n = 0

    def step():
        nonlocal n
        n += 1
        return n

    return step


def nothing():
    pass


def even(n):
    if n == 0:
        return True
    return odd(n - 1)


def odd(n):
    if n == 0:
        return False
    return even(n - 1)


r1 = add(1)
r2 = add(1, 2, 3, 4)
r3 = add(b=5, a=1, z=1)
bump()
bump()
c = counter()
c()
d = c()
e = nothing()
f = even(3)
g = add(*[1, 2], **{"k": 1})
twice = lambda x: x * 2
h = twice(4)
print(r1, r2, r3, count, d, e, f, g, h)
