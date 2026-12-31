total = 10
log = []


def outer(n):
    total = n

    def inner(k):
        nonlocal total
        total += k
        log.append(total)
        return lambda z: z + total + k

    f = inner(1)
    g = inner(2)
    return f(0), g(0), total


def reads():
    return total + len(log)


def loops():
    for i in range(3):
        for j in range(3):
            if j == 1:
                continue
            if i == 1:
                break
            log.append((i, j))
        else:
            log.append("else")
    return [i, j]


print(outer(5), reads(), loops(), total)
squares = [lambda x: x + i for i in range(3)]
print([f(10) for f in squares])
if (n := len(log)) > 3:
    print("many", n)
x = 1 if total > 5 else 2
ok = 0 < x < 5 and total or log
word = ("one "
        "two")
result = max(
    total,
    n,
)
print(ok, word, result)
