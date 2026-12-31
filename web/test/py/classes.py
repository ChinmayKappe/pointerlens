class Shape:
    sides = 0

    def __init__(self, name):
        self.name = name

    def area(self):
        return 0

    def __str__(self):
        return f"{self.name}: {self.area()}"


class Square(Shape):
    sides = 4

    def __init__(self, size):
        super().__init__("square")
        self.size = size

    def area(self):
        return self.size ** 2


class Vec:
    def __init__(self, x, y):
        self.x, self.y = x, y

    def __add__(self, other):
        return Vec(self.x + other.x, self.y + other.y)

    def __eq__(self, other):
        return self.x == other.x and self.y == other.y

    def __repr__(self):
        return f"Vec({self.x}, {self.y})"

    def __len__(self):
        return 2


s = Square(3)
t = s
t.size += 1
print(s, s.sides, isinstance(s, Shape), type(s).__name__)
v = Vec(1, 2) + Vec(3, 4)
print(v, v == Vec(4, 6), len(v), [v])
shapes = [Shape("dot"), s]
for x in shapes:
    print(x)
s.tags = {"big": [1]}
s.tags["big"].append(s.size)
