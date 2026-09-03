import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

# 1. Locate start of DOMContentLoaded: document.addEventListener('DOMContentLoaded', async () => {
dom_start = text.find("document.addEventListener('DOMContentLoaded', async () => {")
if dom_start == -1:
    print("Error: DOMContentLoaded start not found")
    sys.exit(1)

# 2. Locate the advisor block marker:
advisor_marker = "// ══════════════════════════════════════════════════════════════\n// 🌐 BORSA ETF, HELLD ETFs TREND & SMART ADVISOR ENGINE (PAC vs PIC)"
adv_start = text.find(advisor_marker)

if adv_start == -1:
    print("Error: advisor_marker not found")
    sys.exit(1)

# Extract everything before advisor_marker (which includes the main code up to line 4829)
before_adv = text[:adv_start]
advisor_code = text[adv_start:]

# Remove orphaned loadAllData(); }); at the end of advisor_code if present
advisor_code = advisor_code.replace("    // Init Application\n    loadAllData();\n});", "").replace("setupAdvisorListeners();\n\n\n    // Init Application\n    loadAllData();\n});", "setupAdvisorListeners();")

# Remove the trailing }); before advisor_marker in before_adv
before_adv_stripped = before_adv.rstrip()
if before_adv_stripped.endswith("});"):
    before_adv_clean = before_adv_stripped[:-3].rstrip()
else:
    before_adv_clean = before_adv_stripped

# Construct final clean content
final_code = before_adv_clean + "\n\n    " + advisor_code.strip() + "\n\n    // Init Application\n    loadAllData();\n});\n"

with open('public/app.js', 'w', encoding='utf-8') as f:
    f.write(final_code)

print("Scope cleaned and unified successfully!")
