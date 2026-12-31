#include <stdio.h>
#include <limits.h>
#define SIZE 3
#define SQUARE(x) ((x) * (x))
enum colour { RED, GREEN = 5, BLUE };
typedef struct { char name[8]; float price; int stock; } Item;
typedef unsigned int uint;
int main(void) {
    char c = 'A';
    c = c + 2;
    short s = 1000;
    s = s * 40;
    uint u = 3000000000u;
    u += 2000000000u;
    long big = 1;
    big = big << 40;
    long long fact = 1;
    float f = 0.1f;
    double d = 1.0 / 3;
    int i = 7 / 2 + SQUARE(SIZE + 1);
    i = -7 / 2;
    i = -7 % 3;
    i = (int) 3.99;
    d = i / 2 * 1.5;
    f = f + 0.2f;
    unsigned char b = 250;
    b += 10;
    enum colour k = BLUE;
    Item it = {"pen", 2.5f, 10};
    Item two = it;
    two.stock--;
    two.price *= 2;
    fact = 2432902008176640000LL;
    i = 5 > 3 && 2 > 1;
    i = ~i ^ 0xF0;
    printf("%d %u %ld %.3f %.10g %d %s %5.1f|%05d|%x|%lld\n", s, u, big, f, d, k, two.name, two.price, 42, 255, fact);
    printf("%zu %zu %zu\n", sizeof(Item), sizeof(int[4]), sizeof(it.name));
    return 0;
}
