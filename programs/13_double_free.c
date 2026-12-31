/* Bug: a and b point to the same block, so it is freed twice. */
#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    char *a = malloc(8);
    char *b = a;
    a[0] = 'H';
    a[1] = '\0';
    printf("%s\n", b);
    free(a);
    free(b);
    return 0;
}
