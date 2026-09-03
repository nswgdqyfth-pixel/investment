import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

lines = text.splitlines()
for i in range(len(lines)-30, len(lines)):
    print(f"{i+1}: {lines[i]}")
