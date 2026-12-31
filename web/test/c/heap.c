#include <stdio.h>
#include <stdlib.h>
#include <string.h>
struct Student { char *name; int marks[2]; struct Student *friend; };
struct Student *make(const char *name, int a, int b) {
    struct Student *s = malloc(sizeof(struct Student));
    s->name = malloc(strlen(name) + 1);
    strcpy(s->name, name);
    s->marks[0] = a;
    s->marks[1] = b;
    s->friend = NULL;
    return s;
}
int main(void) {
    struct Student *asha = make("Asha", 80, 90);
    struct Student *ravi = make("Ravi", 70, 60);
    asha->friend = ravi;
    ravi->friend = asha;
    asha->friend->marks[1] += 5;
    int **rows = malloc(2 * sizeof(int *));
    for (int i = 0; i < 2; i++) {
        rows[i] = calloc(2, sizeof(int));
        rows[i][1] = i + 1;
    }
    int *more = realloc(rows[0], 3 * sizeof(int));
    more[2] = 9;
    rows[0] = NULL;
    printf("%s %d %d\n", ravi->friend->name, ravi->marks[1], more[1]);
    free(more);
    free(rows[1]);
    free(rows);
    free(asha->name);
    free(asha);
    return 0;
}
