import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    code = f.read()

lines = code.splitlines()
print(f"Total lines in app.js: {len(lines)}")

# Check for # comments inside app.js - wait! In Python script we had '# Tabella Comparativa', '# Calcolo', etc.!
# In Javascript, '#' is NOT a comment! It's a syntax error unless it's a private field or hashbang!
hash_comments = []
for i, l in enumerate(lines):
    if l.strip().startswith('#') and not l.strip().startswith('#!') and not l.strip().startswith('#include'):
        hash_comments.append((i+1, l))

print(f"Found {len(hash_comments)} lines starting with '#' (Python-style comments in JS!):")
for line_num, line_str in hash_comments:
    print(f"Line {line_num}: {line_str}")
