/* Bug: sum is never set to 0, so the total is unpredictable. */
#include <stdio.h>

int main(void)
{
    int marks[3] = {10, 20, 30};
    int sum;
    int i;
    for (i = 0; i < 3; i++)
        sum = sum + marks[i];
    printf("Total = %d\n", sum);
    return 0;
}
