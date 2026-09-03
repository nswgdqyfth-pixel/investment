import re

with open('server.js', 'r', encoding='utf-8') as f:
    content = f.read()

matches = re.findall(r'app\.(get|post|put|delete)\(\s*[\'\"]([^\'\"]+)[\'\"]', content)
for m in matches:
    print(f"{m[0].upper():6s} {m[1]}")
