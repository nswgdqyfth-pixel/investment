import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

lines = text.splitlines()

# Count braces
depth = 0
for i, line in enumerate(lines):
    # count { and }
    c_open = line.count('{')
    c_close = line.count('}')
    depth += c_open - c_close
    if depth < 0:
        print(f"Line {i+1}: Depth became negative! Line: {line}")
        break

print(f"Final depth: {depth}")
print(f"Last 10 lines:")
for i in range(len(lines)-10, len(lines)):
    print(f"{i+1}: {lines[i]}")
