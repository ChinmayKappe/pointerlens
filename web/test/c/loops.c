#include <stdio.h>
int main(void) {
    int i = 0, sum = 0;
    while (i < 3) {
        sum += i;
        i++;
    }
    do {
        sum--;
    } while (sum > 1);
    for (i = 0; i < 6; i++) {
        if (i == 1)
            continue;
        if (i == 4)
            break;
        switch (i) {
        case 0:
            sum += 10;
            break;
        case 2:
            sum += 20;
        case 3:
            sum += 30;
            break;
        default:
            sum = 0;
        }
    }
    int x = sum > 50 ? 1 : 2;
    for (int r = 1; r <= 3; r++) {
        for (int c = 0; c < r; c++)
            putchar('*');
        putchar('\n');
    }
    printf("%d %d\n", sum, x);
    return 0;
}
