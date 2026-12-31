/* Idea: p + 1 moves to the next int, not to the next byte. */
#include <stdio.h>

int main(void)
{
    int marks[4] = {40, 55, 70, 85};
    int *p = marks;
    p = p + 1;
    *p = 60;
    p += 2;
    printf("%d %d\n", marks[1], *p);
    return 0;
}
