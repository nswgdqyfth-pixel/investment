import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

old_btn_adv_click = """    const btnRefreshAdv = document.getElementById('btn-refresh-advisor');
    if (btnRefreshAdv) {
        btnRefreshAdv.addEventListener('click', () => {
            renderHeldEtfsTrendView(currentHeldEtfsTimeframe);
            renderMarketEtfsView(currentMarketCategoryFilter);
            renderSmartAdvisorEngine();
        });
    }"""

new_btn_adv_click = """    const btnRefreshAdv = document.getElementById('btn-refresh-advisor');
    if (btnRefreshAdv) {
        btnRefreshAdv.addEventListener('click', async () => {
            const originalText = btnRefreshAdv.innerHTML;
            try {
                btnRefreshAdv.innerHTML = "⏳ Aggiornamento Quotazioni AI...";
                btnRefreshAdv.disabled = true;
                
                // Chiama l'endpoint server per aggiornare i prezzi di mercato ed i segnali AI
                const res = await fetch('/api/v2/refresh-market', { method: 'POST' });
                if (res.ok) {
                    currentMarketData = await res.json();
                }
                
                renderHeldEtfsTrendView(currentHeldEtfsTimeframe);
                renderMarketEtfsView(currentMarketCategoryFilter);
                renderSmartAdvisorEngine();
                
                btnRefreshAdv.innerHTML = "✅ Segnali & Prezzi Aggiornati!";
                setTimeout(() => {
                    btnRefreshAdv.innerHTML = originalText;
                    btnRefreshAdv.disabled = false;
                }, 2000);
            } catch (err) {
                console.error("[Refresh Advisor Error]", err);
                btnRefreshAdv.innerHTML = "❌ Errore Aggiornamento";
                setTimeout(() => {
                    btnRefreshAdv.innerHTML = originalText;
                    btnRefreshAdv.disabled = false;
                }, 2000);
            }
        });
    }"""

if old_btn_adv_click in text:
    text = text.replace(old_btn_adv_click, new_btn_adv_click, 1)
    print("Upgraded btnRefreshAdv listener successfully!")
else:
    print("old_btn_adv_click not found in app.js!")

with open('public/app.js', 'w', encoding='utf-8') as f:
    f.write(text)
