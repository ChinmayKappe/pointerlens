/* Idea: with pointers, swap() can change the variables of main(). */
#include <stdio.h>

void swap(int *x, int *y)
{
    int temp = *x;
    *x = *y;
    *y = temp;
}

int main(void)
{
    int a = 3, b = 7;
    swap(&a, &b);
    printf("%d %d\n", a, b);
    return 0;
}
