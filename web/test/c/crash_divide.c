#include <stdio.h>
int mean(int total, int n) {
    return total / n;
}
int main(void) {
    int n = 0;
    printf("start\n");
    int m = mean(10, n);
    printf("%d\n", m);
    return 0;
}
