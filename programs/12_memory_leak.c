/* Bug: the first block is lost when p is pointed at the second one. */
#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int *p = malloc(sizeof(int));
    *p = 1;
    p = malloc(sizeof(int));
    *p = 2;
    printf("%d\n", *p);
    free(p);
    return 0;
}
