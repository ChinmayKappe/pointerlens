i = 0
while True:
    i += 1
    if i == 2:
        continue
    if i > 3:
        break
for n in range(2, 6):
    for d in range(2, n):
        if n % d == 0:
            break
    else:
        print(n, "prime")
k = 3
while k:
    k -= 1
else:
    print("done")
if k > 0:
    a = 1
elif k == 0:
    a = 2
else:
    a = 3
x = [
    1,
    2,
]
for c in "ab":
    pass
y = 1; z = 2
