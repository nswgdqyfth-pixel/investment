import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    lines = f.readlines()

for idx, line in enumerate(lines):
    if 'function renderTrendView' in line:
        print(f"Line {idx+1}:")
        for j in range(idx+130, min(len(lines), idx+300)):
            print(f"{j+1}: {lines[j]}", end='')
        break
