#include <stdio.h>
#include <string.h>
#include <ctype.h>
int count(const char *s, char c) {
    int n = 0;
    while (*s) {
        if (*s == c)
            n++;
        s++;
    }
    return n;
}
int main(void) {
    char word[12] = "level";
    char copy[12];
    char *p = word;
    const char *msg = "hello";
    int len = strlen(word), ok = 1;
    strcpy(copy, word);
    strcat(copy, "up");
    for (int i = 0; i < len / 2; i++)
        if (word[i] != word[len - 1 - i])
            ok = 0;
    word[0] = toupper(word[0]);
    printf("%s %s %d %d %c|%-8s|%8s|\n", word, copy, ok, count(msg, 'l'), *p, msg, "end");
    printf("%d\n", strcmp("abc", "abd") < 0);
    return 0;
}
