# Idea: a copy of a list still shares the lists inside it.
import copy

team = [["Asha", 80], ["Ravi", 70]]
shallow = team[:]
deep = copy.deepcopy(team)
team[0][1] = 95
print(shallow[0], deep[0])
