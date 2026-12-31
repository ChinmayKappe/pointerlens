/* Idea: p = arr does not copy the array. Both names reach the same boxes. */
#include <stdio.h>

int main(void)
{
    int arr[3] = {1, 2, 3};
    int *p;
    p = arr;
    p[2] = 30;
    printf("%d\n", arr[2]);
    return 0;
}
