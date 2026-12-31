#include <stdio.h>
int *make(void) {
    int x = 5;
    int *p = &x;
    return p;
}
int main(void) {
    int *q = make();
    int y = 1;
    printf("%d\n", y);
    return 0;
}
