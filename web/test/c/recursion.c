#include <stdio.h>
int fact(int n) {
    if (n <= 1)
        return 1;
    return n * fact(n - 1);
}
int fib(int n) {
    return n < 2 ? n : fib(n - 1) + fib(n - 2);
}
int gcd(int a, int b) {
    if (b == 0) return a;
    return gcd(b, a % b);
}
int main(void) {
    int f = fact(5);
    int g = fib(5);
    printf("%d %d %d\n", f, g, gcd(48, 18));
    return f % 7;
}
