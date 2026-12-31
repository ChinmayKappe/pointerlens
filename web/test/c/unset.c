#include <stdio.h>
#include <stdlib.h>
int main(void) {
    int a;
    int arr[4];
    char s[6];
    float f;
    int *p;
    struct { int x; int *q; } r;
    int b = 4;
    arr[1] = 5;
    s[0] = 'h';
    a = b;
    b = arr[2];
    p = &a;
    r.x = 3;
    r.q = p;
    f = 1.5;
    int *h = malloc(3 * sizeof(int));
    h[1] = *r.q;
    free(h);
    return 0;
}
