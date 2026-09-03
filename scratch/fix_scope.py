import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

# Cut out the advisor block at the end of app.js
marker = "// ══════════════════════════════════════════════════════════════\n// 🌐 BORSA ETF, HELLD ETFs TREND & SMART ADVISOR ENGINE (PAC vs PIC)\n// ══════════════════════════════════════════════════════════════"

if marker in text:
    parts = text.split(marker)
    main_part = parts[0]
    advisor_part = marker + parts[1]

    # Find "// Init Application\n    loadAllData();\n});" in main_part
    target_str = "    // Init Application\n    loadAllData();\n});"
    
    if target_str in main_part:
        replacement = f"    {advisor_part}\n\n    // Init Application\n    loadAllData();\n}};"
        new_text = main_part.replace(target_str, replacement)
        
        with open('public/app.js', 'w', encoding='utf-8') as f:
            f.write(new_text)
        print("Successfully moved advisor code INSIDE DOMContentLoaded scope in app.js!")
    else:
        print("Target string for loadAllData not found in main_part!")
else:
    print("Marker not found in app.js!")
