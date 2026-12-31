/* Bug: find() returns NULL when nothing matches, and main() does not check. */
#include <stdio.h>

int *find(int *arr, int n, int key)
{
    for (int i = 0; i < n; i++) {
        if (arr[i] == key)
            return &arr[i];
    }
    return NULL;
}

int main(void)
{
    int arr[3] = {4, 8, 15};
    int *p = find(arr, 3, 16);
    printf("Found %d\n", *p);
    return 0;
}
