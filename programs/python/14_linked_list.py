# Idea: next holds an arrow to another object.
class Node:
    def __init__(self, data):
        self.data = data
        self.next = None


head = Node(10)
head.next = Node(20)
head.next.next = Node(30)
total = 0
at = head
while at is not None:
    total += at.data
    at = at.next
print(total)
