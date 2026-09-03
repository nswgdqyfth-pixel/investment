import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/bankEngine.js', 'r', encoding='utf-8') as f:
    text = f.read()

import re
matches = re.findall(r'export\s+.*BankEngine.*', text)
print(matches)
