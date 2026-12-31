/* Bug: i <= n runs once too often and writes past the end of the block. */
#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int n = 3;
    int *arr = malloc(n * sizeof(int));
    int *p = arr;
    for (int i = 0; i <= n; i++) {
        *p = i;
        p++;
    }
    printf("%d\n", arr[0]);
    free(arr);
    return 0;
}
