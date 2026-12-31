// Made by build.mjs from ../programs. Do not edit.
export const SAMPLES = [
 {
  "id": "01",
  "title": "Copy a value: *p = *q",
  "source": "#include <stdio.h>\n\nint main(void)\n{\n    int a = 5, b = 9;\n    int *p = &a;\n    int *q = &b;\n    *p = *q;\n    printf(\"%d %d\\n\", a, b);\n    return 0;\n}\n"
 },
 {
  "id": "02",
  "title": "Copy a pointer: p = q",
  "source": "#include <stdio.h>\n\nint main(void)\n{\n    int a = 5, b = 9;\n    int *p = &a;\n    int *q = &b;\n    p = q;\n    printf(\"%d %d %d\\n\", a, b, *p);\n    return 0;\n}\n"
 },
 {
  "id": "03",
  "title": "Swap by value",
  "source": "#include <stdio.h>\n\nvoid swap(int x, int y)\n{\n    int temp = x;\n    x = y;\n    y = temp;\n}\n\nint main(void)\n{\n    int a = 3, b = 7;\n    swap(a, b);\n    printf(\"%d %d\\n\", a, b);\n    return 0;\n}\n"
 },
 {
  "id": "04",
  "title": "Swap by pointer",
  "source": "#include <stdio.h>\n\nvoid swap(int *x, int *y)\n{\n    int temp = *x;\n    *x = *y;\n    *y = temp;\n}\n\nint main(void)\n{\n    int a = 3, b = 7;\n    swap(&a, &b);\n    printf(\"%d %d\\n\", a, b);\n    return 0;\n}\n"
 },
 {
  "id": "05",
  "title": "Pointer arithmetic",
  "source": "#include <stdio.h>\n\nint main(void)\n{\n    int marks[4] = {40, 55, 70, 85};\n    int *p = marks;\n    p = p + 1;\n    *p = 60;\n    p += 2;\n    printf(\"%d %d\\n\", marks[1], *p);\n    return 0;\n}\n"
 },
 {
  "id": "06",
  "title": "Arrays and pointers",
  "source": "#include <stdio.h>\n\nint main(void)\n{\n    int arr[3] = {1, 2, 3};\n    int *p;\n    p = arr;\n    p[2] = 30;\n    printf(\"%d\\n\", arr[2]);\n    return 0;\n}\n"
 },
 {
  "id": "07",
  "title": "Variable never set",
  "source": "#include <stdio.h>\n\nint main(void)\n{\n    int marks[3] = {10, 20, 30};\n    int sum;\n    int i;\n    for (i = 0; i < 3; i++)\n        sum = sum + marks[i];\n    printf(\"Total = %d\\n\", sum);\n    return 0;\n}\n"
 },
 {
  "id": "08",
  "title": "Pointer never set",
  "source": "#include <stdio.h>\n\nint main(void)\n{\n    int *p;\n    *p = 10;\n    printf(\"%d\\n\", *p);\n    return 0;\n}\n"
 },
 {
  "id": "09",
  "title": "NULL pointer crash",
  "source": "#include <stdio.h>\n\nint *find(int *arr, int n, int key)\n{\n    for (int i = 0; i < n; i++) {\n        if (arr[i] == key)\n            return &arr[i];\n    }\n    return NULL;\n}\n\nint main(void)\n{\n    int arr[3] = {4, 8, 15};\n    int *p = find(arr, 3, 16);\n    printf(\"Found %d\\n\", *p);\n    return 0;\n}\n"
 },
 {
  "id": "10",
  "title": "malloc and free",
  "source": "#include <stdio.h>\n#include <stdlib.h>\n\nint main(void)\n{\n    int n = 3;\n    int *squares = malloc(n * sizeof(int));\n    if (squares == NULL)\n        return 1;\n    for (int i = 0; i < n; i++)\n        squares[i] = i * i;\n    printf(\"%d\\n\", squares[2]);\n    free(squares);\n    squares = NULL;\n    return 0;\n}\n"
 },
 {
  "id": "11",
  "title": "Use after free",
  "source": "#include <stdio.h>\n#include <stdlib.h>\n\nint main(void)\n{\n    int *p = malloc(sizeof(int));\n    *p = 42;\n    free(p);\n    if (p != NULL)\n        *p = 99;\n    printf(\"done\\n\");\n    return 0;\n}\n"
 },
 {
  "id": "12",
  "title": "Memory leak",
  "source": "#include <stdio.h>\n#include <stdlib.h>\n\nint main(void)\n{\n    int *p = malloc(sizeof(int));\n    *p = 1;\n    p = malloc(sizeof(int));\n    *p = 2;\n    printf(\"%d\\n\", *p);\n    free(p);\n    return 0;\n}\n"
 },
 {
  "id": "13",
  "title": "Double free",
  "source": "#include <stdio.h>\n#include <stdlib.h>\n\nint main(void)\n{\n    char *a = malloc(8);\n    char *b = a;\n    a[0] = 'H';\n    a[1] = '\\0';\n    printf(\"%s\\n\", b);\n    free(a);\n    free(b);\n    return 0;\n}\n"
 },
 {
  "id": "14",
  "title": "Outside the array",
  "source": "#include <stdio.h>\n#include <stdlib.h>\n\nint main(void)\n{\n    int n = 3;\n    int *arr = malloc(n * sizeof(int));\n    int *p = arr;\n    for (int i = 0; i <= n; i++) {\n        *p = i;\n        p++;\n    }\n    printf(\"%d\\n\", arr[0]);\n    free(arr);\n    return 0;\n}\n"
 },
 {
  "id": "15",
  "title": "Linked list",
  "source": "#include <stdio.h>\n#include <stdlib.h>\n\nstruct Node {\n    int data;\n    struct Node *next;\n};\n\nstruct Node *add(struct Node *head, int data)\n{\n    struct Node *node = malloc(sizeof(struct Node));\n    node->data = data;\n    node->next = head;\n    return node;\n}\n\nint length(struct Node *node)\n{\n    if (node == NULL)\n        return 0;\n    return 1 + length(node->next);\n}\n\nint main(void)\n{\n    struct Node *head = NULL;\n    head = add(head, 10);\n    head = add(head, 20);\n    printf(\"%d\\n\", length(head));\n    while (head != NULL) {\n        struct Node *next = head->next;\n        free(head);\n        head = next;\n    }\n    return 0;\n}\n"
 },
 {
  "id": "sort",
  "title": "Bubble sort",
  "source": "#include <stdio.h>\nvoid bubble(int a[], int n) {\n    for (int i = 0; i < n - 1; i++) {\n        for (int j = 0; j < n - 1 - i; j++) {\n            if (a[j] > a[j + 1]) {\n                int t = a[j];\n                a[j] = a[j + 1];\n                a[j + 1] = t;\n            }\n        }\n    }\n}\nint main(void) {\n    int a[5] = {5, 1, 4, 2, 3};\n    bubble(a, 5);\n    for (int i = 0; i < 5; i++)\n        printf(\"%d \", a[i]);\n    printf(\"\\n\");\n    return 0;\n}\n"
 },
 {
  "id": "rec",
  "title": "Recursion",
  "source": "#include <stdio.h>\nint fact(int n) {\n    if (n <= 1)\n        return 1;\n    return n * fact(n - 1);\n}\nint fib(int n) {\n    return n < 2 ? n : fib(n - 1) + fib(n - 2);\n}\nint gcd(int a, int b) {\n    if (b == 0) return a;\n    return gcd(b, a % b);\n}\nint main(void) {\n    int f = fact(5);\n    int g = fib(5);\n    printf(\"%d %d %d\\n\", f, g, gcd(48, 18));\n    return f % 7;\n}\n"
 },
 {
  "id": "bst",
  "title": "Binary search tree",
  "source": "#include <stdio.h>\n#include <stdlib.h>\ntypedef struct Node {\n    int key;\n    struct Node *left, *right;\n} Node;\nNode *insert(Node *root, int key) {\n    if (root == NULL) {\n        Node *n = malloc(sizeof(Node));\n        n->key = key;\n        n->left = n->right = NULL;\n        return n;\n    }\n    if (key < root->key)\n        root->left = insert(root->left, key);\n    else\n        root->right = insert(root->right, key);\n    return root;\n}\nvoid show(Node *root) {\n    if (root) {\n        show(root->left);\n        printf(\"%d \", root->key);\n        show(root->right);\n    }\n}\nvoid drop(Node *root) {\n    if (!root)\n        return;\n    drop(root->left);\n    drop(root->right);\n    free(root);\n}\nint main(void) {\n    Node *root = NULL;\n    int keys[4] = {5, 2, 8, 3};\n    for (int i = 0; i < 4; i++)\n        root = insert(root, keys[i]);\n    show(root);\n    drop(root);\n    return 0;\n}\n"
 },
 {
  "id": "in",
  "title": "Reading input with scanf",
  "source": "#include <stdio.h>\nint main(void) {\n    int n;\n    float f;\n    char name[20], c;\n    int got = scanf(\"%d %f\", &n, &f);\n    scanf(\"%s\", name);\n    scanf(\" %c\", &c);\n    printf(\"%d %d %.2f %s %c\\n\", got, n, f, name, c);\n    return 0;\n}\n",
  "stdin": "42 2.5\nAsha x\n"
 },
 {
  "id": "p01",
  "language": "python",
  "title": "Two names, one list",
  "source": "a = [1, 2, 3]\nb = a\nb.append(4)\nprint(a)\nprint(b)\n"
 },
 {
  "id": "p02",
  "language": "python",
  "title": "A real copy of a list",
  "source": "a = [1, 2, 3]\nb = a[:]\nb.append(4)\nprint(a, b)\n"
 },
 {
  "id": "p03",
  "language": "python",
  "title": "Two names, one number",
  "source": "a = 5\nb = a\na = 6\nprint(a, b)\n"
 },
 {
  "id": "p04",
  "language": "python",
  "title": "+ and += on a list",
  "source": "a = [1, 2]\nb = a\na = a + [3]\nc = b\nc += [9]\nprint(a, b, c)\n"
 },
 {
  "id": "p05",
  "language": "python",
  "title": "sort() returns None",
  "source": "marks = [70, 45, 90]\nmarks = marks.sort()\nprint(marks[0])\n"
 },
 {
  "id": "p06",
  "language": "python",
  "title": "Give a number to a function",
  "source": "def double(n):\n    n = n * 2\n\n\nx = 5\ndouble(x)\nprint(x)\n"
 },
 {
  "id": "p07",
  "language": "python",
  "title": "Give a list to a function",
  "source": "def add_end(items):\n    items.append(0)\n\n\ndef replace(items):\n    items = [9, 9]\n\n\ndata = [1, 2]\nadd_end(data)\nreplace(data)\nprint(data)\n"
 },
 {
  "id": "p08",
  "language": "python",
  "title": "A default list",
  "source": "def add(item, basket=[]):\n    basket.append(item)\n    return basket\n\n\nfirst = add(\"pen\")\nsecond = add(\"cap\")\nprint(first, second)\n"
 },
 {
  "id": "p09",
  "language": "python",
  "title": "A list of lists",
  "source": "row = [0, 0]\ngrid = [row] * 3\ngrid[0][1] = 5\nprint(grid)\ngood = [[0, 0] for i in range(3)]\ngood[0][1] = 5\nprint(good)\n"
 },
 {
  "id": "p10",
  "language": "python",
  "title": "Copy a list of lists",
  "source": "import copy\n\nteam = [[\"Asha\", 80], [\"Ravi\", 70]]\nshallow = team[:]\ndeep = copy.deepcopy(team)\nteam[0][1] = 95\nprint(shallow[0], deep[0])\n"
 },
 {
  "id": "p11",
  "language": "python",
  "title": "Dictionary",
  "source": "stock = {\"pen\": 10, \"book\": 4}\nbackup = stock\nstock[\"pen\"] -= 1\nstock[\"ruler\"] = 7\nfor item in stock:\n    print(item, backup[item])\nprint(backup[\"bag\"])\n"
 },
 {
  "id": "p12",
  "language": "python",
  "title": "Outside the list",
  "source": "marks = [60, 72, 85]\ntotal = 0\ni = 0\nwhile i <= len(marks):\n    total += marks[i]\n    i += 1\nprint(total)\n"
 },
 {
  "id": "p13",
  "language": "python",
  "title": "Remove while looping",
  "source": "numbers = [1, 2, 2, 3]\nfor n in numbers:\n    if n == 2:\n        numbers.remove(n)\nprint(numbers)\n"
 },
 {
  "id": "p14",
  "language": "python",
  "title": "Linked list with a class",
  "source": "class Node:\n    def __init__(self, data):\n        self.data = data\n        self.next = None\n\n\nhead = Node(10)\nhead.next = Node(20)\nhead.next.next = Node(30)\ntotal = 0\nat = head\nwhile at is not None:\n    total += at.data\n    at = at.next\nprint(total)\n"
 },
 {
  "id": "p15",
  "language": "python",
  "title": "Recursion",
  "source": "def fact(n):\n    if n <= 1:\n        return 1\n    smaller = fact(n - 1)\n    return n * smaller\n\n\nanswer = fact(4)\nprint(answer)\n"
 },
 {
  "id": "psort",
  "language": "python",
  "title": "Bubble sort",
  "source": "def bubble(items):\n    n = len(items)\n    for i in range(n - 1):\n        for j in range(n - 1 - i):\n            if items[j] > items[j + 1]:\n                items[j], items[j + 1] = items[j + 1], items[j]\n\n\ndef search(items, wanted):\n    low, high = 0, len(items) - 1\n    while low <= high:\n        mid = (low + high) // 2\n        if items[mid] == wanted:\n            return mid\n        if items[mid] < wanted:\n            low = mid + 1\n        else:\n            high = mid - 1\n    return -1\n\n\ndata = [5, 1, 4, 2]\nbubble(data)\nat = search(data, 4)\nprint(data, at, search(data, 9))\n"
 },
 {
  "id": "pbst",
  "language": "python",
  "title": "Binary search tree",
  "source": "class Tree:\n    def __init__(self, key):\n        self.key = key\n        self.left = None\n        self.right = None\n\n    def insert(self, key):\n        if key < self.key:\n            if self.left:\n                self.left.insert(key)\n            else:\n                self.left = Tree(key)\n        elif self.right:\n            self.right.insert(key)\n        else:\n            self.right = Tree(key)\n\n    def walk(self):\n        left = self.left.walk() if self.left else []\n        right = self.right.walk() if self.right else []\n        return left + [self.key] + right\n\n\nroot = Tree(5)\nfor k in [2, 8, 3]:\n    root.insert(k)\nprint(root.walk())\n"
 },
 {
  "id": "perr",
  "language": "python",
  "title": "try and except",
  "source": "class Low(Exception):\n    pass\n\n\ndef take(balance, amount):\n    if amount > balance:\n        raise Low(f\"need {amount - balance} more\")\n    return balance - amount\n\n\ndef risky(n):\n    try:\n        return 10 // n\n    except ZeroDivisionError as e:\n        print(\"caught\", e)\n        return -1\n    finally:\n        print(\"finally\", n)\n\n\na = risky(2)\nb = risky(0)\ntry:\n    take(5, 8)\nexcept (ValueError, Low) as e:\n    message = str(e)\ntry:\n    v = int(\"12x\")\nexcept ValueError as e:\n    print(e)\nelse:\n    print(\"no\")\nfinally:\n    print(\"end\")\ntry:\n    d = {}\n    d[\"k\"]\nexcept KeyError as e:\n    print(\"key\", e)\ntry:\n    assert a == 1, \"a is not 1\"\nexcept AssertionError as e:\n    print(e)\nfor bad in [\"5\" + \"5\", 3]:\n    try:\n        print(bad + \"x\")\n    except TypeError as e:\n        print(e)\n"
 },
 {
  "id": "pin",
  "language": "python",
  "title": "Reading input",
  "source": "name = input(\"Name? \")\nmarks = [int(x) for x in input().split()]\nprint(\"Hello\", name, sum(marks) / len(marks))\n",
  "stdin": "Asha\n70 80 90\n"
 }
];
