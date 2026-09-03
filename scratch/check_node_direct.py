import sys, subprocess

with open('public/app.js', 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Replace line 5 import statement with empty comment
lines[4] = "// import removed for node check\n"

with open('scratch/temp_no_import.js', 'w', encoding='utf-8') as f:
    f.writelines(lines)

res = subprocess.run(['node', '-c', 'scratch/temp_no_import.js'], capture_output=True, text=True)
print("Node syntax check result code:", res.returncode)
print("Node stdout:", res.stdout)
print("Node stderr:", res.stderr)
