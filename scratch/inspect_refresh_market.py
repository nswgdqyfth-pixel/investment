import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('server.js', 'r', encoding='utf-8') as f:
    lines = f.readlines()

for idx in range(325, min(len(lines), 450)):
    print(f"{idx+1}: {lines[idx]}", end='')
