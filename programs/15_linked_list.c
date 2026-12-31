/* Idea: structs that point to each other, and a function that calls itself. */
#include <stdio.h>
#include <stdlib.h>

struct Node {
    int data;
    struct Node *next;
};

struct Node *add(struct Node *head, int data)
{
    struct Node *node = malloc(sizeof(struct Node));
    node->data = data;
    node->next = head;
    return node;
}

int length(struct Node *node)
{
    if (node == NULL)
        return 0;
    return 1 + length(node->next);
}

int main(void)
{
    struct Node *head = NULL;
    head = add(head, 10);
    head = add(head, 20);
    printf("%d\n", length(head));
    while (head != NULL) {
        struct Node *next = head->next;
        free(head);
        head = next;
    }
    return 0;
}
