#include <stdio.h>
int total = 10;
int *where = &total;
void add(int *p, int by) { *p += by; }
int twice(int n) {
    return 2 * n;
}
int apply(int (*f)(int), int n) {
    return f(n);
}
int main(void) {
    int a = 1, b = 2;
    int *p = &a, *q = &b, **pp = &p;
    **pp = 5;
    *pp = q;
    *p = 7;
    pp = &q;
    (*p)++;
    int grid[2][3] = {{1, 2, 3}, {4, 5, 6}};
    int (*row)[3] = grid;
    row++;
    int *cell = grid[1];
    cell += 2;
    *cell = 60;
    int *list[2] = {&a, &grid[0][1]};
    *list[1] = 20;
    add(&a, 3);
    add(where, 5);
    int (*g)(int) = twice;
    a = apply(g, a);
    int gap = cell - &grid[1][0];
    void *v = &b;
    b = *(int *)v + 1;
    p = NULL;
    printf("%d %d %d %d %d\n", a, b, gap, total, (*row)[2]);
    return 0;
}
