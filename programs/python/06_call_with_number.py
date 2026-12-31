# Idea: giving a parameter a new value does not change the caller's name.
def double(n):
    n = n * 2


x = 5
double(x)
print(x)
