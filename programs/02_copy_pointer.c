/* Idea: p = q moves the arrow of p. The value of a does not change. */
#include <stdio.h>

int main(void)
{
    int a = 5, b = 9;
    int *p = &a;
    int *q = &b;
    p = q;
    printf("%d %d %d\n", a, b, *p);
    return 0;
}
