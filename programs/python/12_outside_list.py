# Idea: the last index is len(marks) - 1.
marks = [60, 72, 85]
total = 0
i = 0
while i <= len(marks):
    total += marks[i]
    i += 1
print(total)
