# Idea: a + [..] makes a new list, but a += [..] changes the old one.
a = [1, 2]
b = a
a = a + [3]
c = b
c += [9]
print(a, b, c)
