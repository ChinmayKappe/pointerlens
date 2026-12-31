# Idea: dictionaries are shared in the same way as lists.
stock = {"pen": 10, "book": 4}
backup = stock
stock["pen"] -= 1
stock["ruler"] = 7
for item in stock:
    print(item, backup[item])
print(backup["bag"])
