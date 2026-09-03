import re

with open('server.js', 'r', encoding='utf-8') as f:
    text = f.read()

lines = text.splitlines()

for i, l in enumerate(lines):
    if 'market-data' in l or 'refresh-market' in l or 'isinPrices' in l or 'generateWithFallback' in l:
        print(f"Line {i+1}: {l[:100]}")
