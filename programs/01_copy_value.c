/* Idea: *p = *q copies a value. The arrow of p does not move. */
#include <stdio.h>

int main(void)
{
    int a = 5, b = 9;
    int *p = &a;
    int *q = &b;
    *p = *q;
    printf("%d %d\n", a, b);
    return 0;
}
