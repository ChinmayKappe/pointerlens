#include <stdio.h>
int main(void) {
    int n;
    float f;
    char name[20], c;
    int got = scanf("%d %f", &n, &f);
    scanf("%s", name);
    scanf(" %c", &c);
    printf("%d %d %.2f %s %c\n", got, n, f, name, c);
    return 0;
}
