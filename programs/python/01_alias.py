# Idea: b = a does not copy the list. Both names point to one list.
a = [1, 2, 3]
b = a
b.append(4)
print(a)
print(b)
