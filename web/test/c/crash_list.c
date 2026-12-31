#include <stdio.h>
#include <stdlib.h>
struct Node { int data; struct Node *next; };
int main(void) {
    struct Node *head = malloc(sizeof(struct Node));
    head->data = 1;
    head->next = NULL;
    struct Node *p = head;
    while (p->next != head) {
        p = p->next;
    }
    return 0;
}
