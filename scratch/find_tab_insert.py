import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/index.html', 'r', encoding='utf-8') as f:
    lines = f.readlines()

for idx, line in enumerate(lines):
    if 'id="tab-history"' in line or 'id="tab-config"' in line or '</main>' in line:
        print(f"Line {idx+1}: {line}", end='')
