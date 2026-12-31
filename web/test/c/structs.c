#include <stdio.h>
struct Point { int x, y; };
struct Line { struct Point a, b; };
struct Point move(struct Point p, int dx) {
    p.x += dx;
    return p;
}
int area(const struct Line *l) {
    int w = l->b.x - l->a.x;
    int h = l->b.y - l->a.y;
    return w * h;
}
int main(void) {
    struct Point p = {1, 2};
    struct Point q = move(p, 5);
    struct Line line = {p, {4, 6}};
    struct Point many[3] = {{1, 1}, {2, 2}};
    struct Point *at = &many[1];
    at->x = 20;
    at++;
    at->y = 30;
    line.b = q;
    line.b.y = 9;
    int *deep = &line.b.y;
    *deep += 1;
    printf("%d %d %d\n", q.x, area(&line), many[1].x);
    return 0;
}
