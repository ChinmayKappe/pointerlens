class Tree:
    def __init__(self, key):
        self.key = key
        self.left = None
        self.right = None

    def insert(self, key):
        if key < self.key:
            if self.left:
                self.left.insert(key)
            else:
                self.left = Tree(key)
        elif self.right:
            self.right.insert(key)
        else:
            self.right = Tree(key)

    def walk(self):
        left = self.left.walk() if self.left else []
        right = self.right.walk() if self.right else []
        return left + [self.key] + right


root = Tree(5)
for k in [2, 8, 3]:
    root.insert(k)
print(root.walk())
