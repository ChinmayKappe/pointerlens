# Idea: every call has its own names.
def fact(n):
    if n <= 1:
        return 1
    smaller = fact(n - 1)
    return n * smaller


answer = fact(4)
print(answer)
