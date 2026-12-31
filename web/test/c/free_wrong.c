#include <stdlib.h>
int main(void) {
    int *p = malloc(8);
    p[0] = 1;
    p[1] = 2;
    p++;
    free(p);
    return 0;
}
