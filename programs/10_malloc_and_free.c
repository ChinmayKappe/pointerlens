/* Idea: correct use of the heap. No bug here. */
#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int n = 3;
    int *squares = malloc(n * sizeof(int));
    if (squares == NULL)
        return 1;
    for (int i = 0; i < n; i++)
        squares[i] = i * i;
    printf("%d\n", squares[2]);
    free(squares);
    squares = NULL;
    return 0;
}
