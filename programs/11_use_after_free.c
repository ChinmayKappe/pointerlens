/* Bug: free(p) does not set p to NULL. p is used after the block is gone. */
#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int *p = malloc(sizeof(int));
    *p = 42;
    free(p);
    if (p != NULL)
        *p = 99;
    printf("done\n");
    return 0;
}
