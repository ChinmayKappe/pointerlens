#include <stdio.h>
int main(void) {
    char *s = "cat";
    char t[] = "cat";
    t[0] = 'b';
    s[0] = 'b';
    printf("%s\n", s);
    return 0;
}
