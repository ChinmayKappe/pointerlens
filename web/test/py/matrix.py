def multiply(a, b):
    result = [[0] * len(b[0]) for _ in range(len(a))]
    for i in range(len(a)):
        for j in range(len(b[0])):
            for k in range(len(b)):
                result[i][j] += a[i][k] * b[k][j]
    return result


m = [[1, 2], [3, 4]]
p = multiply(m, [[0, 1], [1, 0]])
t = [list(row) for row in zip(*m)]
for row in p:
    print(" ".join(f"{x:3}" for x in row))
diagonal = [m[i][i] for i in range(2)]
total = sum(map(sum, m))
big = max(max(row) for row in m)
print(t, diagonal, total, big, m == t, [row[::-1] for row in m])
