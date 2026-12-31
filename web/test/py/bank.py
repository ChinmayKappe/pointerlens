class Account:
    bank = "City"
    count = 0

    def __init__(self, owner, balance=0):
        self.owner = owner
        self.balance = balance
        self.history = []
        Account.count += 1

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("Amount must be positive")
        self.balance += amount
        self.history.append(("deposit", amount))
        return self.balance

    def withdraw(self, amount):
        if amount > self.balance:
            print(f"{self.owner} has only {self.balance}")
            return False
        self.balance -= amount
        self.history.append(("withdraw", amount))
        return True


class Savings(Account):
    def __init__(self, owner, balance, rate):
        super().__init__(owner, balance)
        self.rate = rate

    def add_interest(self):
        self.deposit(self.balance * self.rate / 100)


a = Account("Asha", 100)
s = Savings("Ravi", 1000, 5)
a.deposit(50)
a.withdraw(500)
s.add_interest()
people = {x.owner: x for x in [a, s]}
people["Asha"].withdraw(30)
print(a.balance, s.balance, Account.count, s.history, s.bank)
for kind, amount in a.history:
    print(f"{kind:<10}{amount:>8.2f}")
try:
    a.deposit(-5)
except ValueError as problem:
    print("Error:", problem)
print(hasattr(a, "rate"), getattr(a, "rate", None), isinstance(s, Account), type(s) is Account)
