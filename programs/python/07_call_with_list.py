# Idea: a function can change a list that the caller also uses.
def add_end(items):
    items.append(0)


def replace(items):
    items = [9, 9]


data = [1, 2]
add_end(data)
replace(data)
print(data)
