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
 }
];
