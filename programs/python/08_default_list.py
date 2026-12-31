# Idea: a default list is made only once.
def add(item, basket=[]):
    basket.append(item)
    return basket


first = add("pen")
second = add("cap")
print(first, second)
