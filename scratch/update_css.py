import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/style.css', 'r', encoding='utf-8') as f:
    text = f.read()

extra_css = """

/* ─── MARKET ETFS & SMART ADVISOR STYLES ─── */
.market-cat-btn {
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid var(--border);
    color: var(--text-dim);
    padding: 6px 14px;
    border-radius: var(--radius-sm);
    font-size: 0.82rem;
    font-weight: 600;
    cursor: pointer;
    transition: var(--transition);
}

.market-cat-btn:hover {
    background: rgba(99, 102, 241, 0.15);
    color: #fff;
    border-color: rgba(99, 102, 241, 0.3);
}

.market-cat-btn.active {
    background: rgba(6, 182, 212, 0.2);
    border-color: #06b6d4;
    color: #06b6d4;
    box-shadow: 0 0 12px rgba(6, 182, 212, 0.2);
}

#btn-nav-market-advisor:hover {
    box-shadow: 0 0 16px rgba(6, 182, 212, 0.35);
    transform: translateY(-1px);
}
"""

if '.market-cat-btn' not in text:
    text += "\n" + extra_css

with open('public/style.css', 'w', encoding='utf-8') as f:
    f.write(text)

print("public/style.css updated successfully!")
