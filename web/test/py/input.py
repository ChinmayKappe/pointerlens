name = input("Name? ")
marks = [int(x) for x in input().split()]
print("Hello", name, sum(marks) / len(marks))
