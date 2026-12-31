#include <stdio.h>
#include <stdlib.h>
void check(int *p) {
    if (p == NULL) {
        printf("no memory\n");
        exit(2);
    }
}
int main(void) {
    int *p = malloc(4);
    check(p);
    p = NULL;
    check(p);
    return 0;
}
