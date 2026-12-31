text = """the cat and the dog
and the bird"""
counts = {}
for word in text.split():
    counts[word] = counts.get(word, 0) + 1
top = sorted(counts.items(), key=lambda p: (-p[1], p[0]))
print(top[:2])
for word, n in top:
    print(word.ljust(5), "*" * n)
vowels = sum(1 for ch in text if ch in "aeiou")
by_length = {}
for w in counts:
    by_length.setdefault(len(w), []).append(w)
longest = max(counts, key=len)
lines = [line.strip().title() for line in text.split("\n")]
print(vowels, by_length, longest, lines)
letters = sorted(set("banana"))
print("".join(letters), "cat" in counts, list(counts.values()))
encoded = "".join(chr((ord(c) - 97 + 3) % 26 + 97) if c.isalpha() else c for c in "abc xyz")
print(encoded)
