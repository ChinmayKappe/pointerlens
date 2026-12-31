# Idea: * repeats the same inner list. It does not copy it.
row = [0, 0]
grid = [row] * 3
grid[0][1] = 5
print(grid)
good = [[0, 0] for i in range(3)]
good[0][1] = 5
print(good)
