import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

lines = text.splitlines()
depth = 0
for idx, l in enumerate(lines):
    # Ignore braces in strings or comments roughly
    open_cnt = l.count('{')
    close_cnt = l.count('}')
    depth += open_cnt - close_cnt
    if depth < 0:
        print(f"Line {idx+1}: Negative depth! ({depth}) -> {l}")
        break

print(f"Final brace depth at end of file (Line {len(lines)}): {depth}")
