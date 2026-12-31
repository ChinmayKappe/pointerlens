class Low(Exception):
    pass


def take(balance, amount):
    if amount > balance:
        raise Low(f"need {amount - balance} more")
    return balance - amount


def risky(n):
    try:
        return 10 // n
    except ZeroDivisionError as e:
        print("caught", e)
        return -1
    finally:
        print("finally", n)


a = risky(2)
b = risky(0)
try:
    take(5, 8)
except (ValueError, Low) as e:
    message = str(e)
try:
    v = int("12x")
except ValueError as e:
    print(e)
else:
    print("no")
finally:
    print("end")
try:
    d = {}
    d["k"]
except KeyError as e:
    print("key", e)
try:
    assert a == 1, "a is not 1"
except AssertionError as e:
    print(e)
for bad in ["5" + "5", 3]:
    try:
        print(bad + "x")
    except TypeError as e:
        print(e)
