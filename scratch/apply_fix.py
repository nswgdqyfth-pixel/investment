import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

# 1. Update loadAllData() to render Market ETFs, Held ETFs Trend & Smart Advisor when data arrives
old_load_all = """            renderDashboard(portfolioData, currentMarketData);
            renderHistory(portfolioData.history || []);
            renderMonthlyReport();"""

new_load_all = """            renderDashboard(portfolioData, currentMarketData);
            renderHistory(portfolioData.history || []);
            renderMonthlyReport();
            
            // Popola immediatamente le sezioni Advisor e Borsa ETF
            try {
                renderHeldEtfsTrendView(currentHeldEtfsTimeframe || '1m');
                renderMarketEtfsView(currentMarketCategoryFilter || 'all');
                renderSmartAdvisorEngine();
            } catch (errAdv) {
                console.error("[Advisor Render Error]", errAdv);
            }"""

if old_load_all in text:
    text = text.replace(old_load_all, new_load_all, 1)
    print("1. loadAllData updated to call advisor rendering immediately!")

# 2. Fix the event listeners at the end of app.js (remove nested DOMContentLoaded)
old_end_listeners = """// Attach event listeners for timeframe & category filters
document.addEventListener('DOMContentLoaded', () => {
    // Timeframe selector 4 ETF in portafoglio
    const heldTfBar = document.getElementById('held-etfs-timeframe-selector');
    if (heldTfBar) {
        heldTfBar.addEventListener('click', (e) => {
            const btn = e.target.closest('.timeframe-btn');
            if (btn && btn.dataset.heldTf) {
                renderHeldEtfsTrendView(btn.dataset.heldTf);
            }
        });
    }

    // Category filter ETF di mercato
    const catBar = document.getElementById('market-etfs-category-filter');
    if (catBar) {
        catBar.addEventListener('click', (e) => {
            const btn = e.target.closest('.market-cat-btn');
            if (btn && btn.dataset.cat) {
                renderMarketEtfsView(btn.dataset.cat);
            }
        });
    }

    // Button Refresh Advisor
    const btnRefreshAdv = document.getElementById('btn-refresh-advisor');
    if (btnRefreshAdv) {
        btnRefreshAdv.addEventListener('click', () => {
            renderHeldEtfsTrendView(currentHeldEtfsTimeframe);
            renderMarketEtfsView(currentMarketCategoryFilter);
            renderSmartAdvisorEngine();
        });
    }
});"""

new_end_listeners = """// Attach event listeners for timeframe & category filters (executed directly in app.js init)
function setupAdvisorListeners() {
    const heldTfBar = document.getElementById('held-etfs-timeframe-selector');
    if (heldTfBar) {
        heldTfBar.addEventListener('click', (e) => {
            const btn = e.target.closest('.timeframe-btn');
            if (btn && btn.dataset.heldTf) {
                renderHeldEtfsTrendView(btn.dataset.heldTf);
            }
        });
    }

    const catBar = document.getElementById('market-etfs-category-filter');
    if (catBar) {
        catBar.addEventListener('click', (e) => {
            const btn = e.target.closest('.market-cat-btn');
            if (btn && btn.dataset.cat) {
                renderMarketEtfsView(btn.dataset.cat);
            }
        });
    }

    const btnRefreshAdv = document.getElementById('btn-refresh-advisor');
    if (btnRefreshAdv) {
        btnRefreshAdv.addEventListener('click', () => {
            renderHeldEtfsTrendView(currentHeldEtfsTimeframe);
            renderMarketEtfsView(currentMarketCategoryFilter);
            renderSmartAdvisorEngine();
        });
    }
}
setupAdvisorListeners();"""

if old_end_listeners in text:
    text = text.replace(old_end_listeners, new_end_listeners, 1)
    print("2. End event listeners updated without nested DOMContentLoaded!")

with open('public/app.js', 'w', encoding='utf-8') as f:
    f.write(text)

print("public/app.js fix applied successfully!")
