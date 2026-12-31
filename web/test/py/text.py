name = "Asha Rao"
low, up = name.lower(), name.upper()
parts = name.split()
joined = "-".join(parts)
back = name[::-1]
some = name[1:6:2] + name[-3:]
n = name.count("a") + name.find("R") + name.find("zz")
line = f"{name!r:>12}|{3.14159:.2f}|{42:05d}|{1234567:,}|{0.5:.0%}|{'mid':^9}|{255:x}|{7:>4}|{2.0}|{1e20}|{-3.5:+.1e}"
print(line)
print("%s scored %d (%.1f%%) %5s|%-5s|" % (low, 42, 88.123, "ab", "cd"))
print("{} and {1} {x:>4}".format("a", 5, x=2) if False else "{0} {1} {x:>4}".format("a", 5, x=2))
print("tab\tquote\"s 'it' \\", repr("it's\n"), repr('a"b'))
print(some, back, n, joined, up, "a" in name, "7".isdigit(), "x1".isalpha(), " pad ".strip() + "|")
print("a,b,,c".split(","), "a  b".split(" "), "one two three".split(None, 1), "title case".title(), "hELLO".capitalize())
print("x".zfill(3), "-5".zfill(4), "ab".center(7, "*"), "ab".ljust(4) + "|", "banana".replace("a", "o", 2), "banana".rfind("a"))
print("multi", "args", sep="-", end="!\n")
text = """two
lines"""
print(text)
word = "level"
same = word == word[::-1]
