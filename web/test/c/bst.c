#include <stdio.h>
#include <stdlib.h>
typedef struct Node {
    int key;
    struct Node *left, *right;
} Node;
Node *insert(Node *root, int key) {
    if (root == NULL) {
        Node *n = malloc(sizeof(Node));
        n->key = key;
        n->left = n->right = NULL;
        return n;
    }
    if (key < root->key)
        root->left = insert(root->left, key);
    else
        root->right = insert(root->right, key);
    return root;
}
void show(Node *root) {
    if (root) {
        show(root->left);
        printf("%d ", root->key);
        show(root->right);
    }
}
void drop(Node *root) {
    if (!root)
        return;
    drop(root->left);
    drop(root->right);
    free(root);
}
int main(void) {
    Node *root = NULL;
    int keys[4] = {5, 2, 8, 3};
    for (int i = 0; i < 4; i++)
        root = insert(root, keys[i]);
    show(root);
    drop(root);
    return 0;
}
