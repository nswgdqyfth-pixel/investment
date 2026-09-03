import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

# Replace MARKET_ETFS_DATA and renderMarketEtfsView function
old_market_block_start = "const MARKET_ETFS_DATA = ["
pos_start = text.find(old_market_block_start)

if pos_start == -1:
    print("MARKET_ETFS_DATA start not found!")
    sys.exit(1)

pos_render_end = text.find("function renderSmartAdvisorEngine()", pos_start)

if pos_render_end == -1:
    print("renderSmartAdvisorEngine not found!")
    sys.exit(1)

new_user_etfs_code = """const USER_PORTFOLIO_ETFS_META = {
    'equity': {
        name: 'Vanguard FTSE All-World UCITS ETF (VWCE)',
        ticker: 'VWCE.MI',
        isin: 'IE00BK5BQT80',
        category: 'equity',
        categoryLabel: '🌐 Azionario Globale',
        assetClass: 'Azionario Globale',
        basePrice: 166.28,
        returns: { '1m': 2.15, '3m': 4.82, '6m': 7.90, '1y': 14.20 },
        advisorSignal: '🟢 PRIORITÀ ACQUISTO PAC (Catch-Up Gap)',
        advisorColor: '#10b981'
    },
    'smallcap': {
        name: 'iShares MSCI World Small Cap UCITS ETF (IUSN)',
        ticker: 'IUSN.DE',
        isin: 'IE00BF4RFH31',
        category: 'equity',
        categoryLabel: '🌐 Small Cap World',
        assetClass: 'Small Cap Globale',
        basePrice: 9.16,
        returns: { '1m': 1.40, '3m': 2.90, '6m': 5.10, '1y': 9.80 },
        advisorSignal: '🟢 ACCUMULO PAC ATTIVO (Integrazione Target)',
        advisorColor: '#10b981'
    },
    'bond': {
        name: 'iShares Core Global Aggregate Bond UCITS ETF (AGGH)',
        ticker: 'AGGH.MI',
        isin: 'IE00BDBRDM35',
        category: 'bond',
        categoryLabel: '💶 Obbligazionario',
        assetClass: 'Obbligazionario Globale',
        basePrice: 4.8875,
        returns: { '1m': 0.35, '3m': 1.10, '6m': 2.40, '1y': 4.10 },
        advisorSignal: '⚪ BILANCIATO IN TARGET (Rendimento Stabile)',
        advisorColor: '#06b6d4'
    },
    'gold': {
        name: 'iShares Physical Gold ETC (SGLD)',
        ticker: 'SGLN.MI',
        isin: 'IE00B4ND3602',
        category: 'gold',
        categoryLabel: '🪙 Oro & Metalli',
        assetClass: 'Oro Fisico ETC',
        basePrice: 76.53,
        returns: { '1m': 3.80, '3m': 8.50, '6m': 16.40, '1y': 28.90 },
        advisorSignal: '🔴 SOPRAPESATO (Pausa Acquisti / Prezzo Alto)',
        advisorColor: '#ef4444'
    },
    'overnight': {
        name: 'Xtrackers EUR Overnight Rate Swap UCITS ETF (XEON)',
        ticker: 'XEON.DE',
        isin: 'LU0290358497',
        category: 'overnight',
        categoryLabel: '🏦 Monetario Euro',
        assetClass: 'Liquidità Remunerata (€STR)',
        basePrice: 149.9881,
        returns: { '1m': 0.31, '3m': 0.92, '6m': 1.85, '1y': 3.70 },
        advisorSignal: '🏦 RISERVA DI LIQUIDITÀ (ESTER)',
        advisorColor: '#8b5cf6'
    }
};

function renderMarketEtfsView(category = 'all') {
    currentMarketCategoryFilter = category;

    // Aggiorna filtri categoria
    const catButtons = document.querySelectorAll('#market-etfs-category-filter .market-cat-btn');
    catButtons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.cat === category);
    });

    const bpmPort = portfolioData?.bpm || {};
    const trPort = portfolioData?.traderepublic || {};
    const isinPrices = currentMarketData?.isinPrices || {};
    const marketPrices = currentMarketData?.prices || {};

    const list = Object.keys(USER_PORTFOLIO_ETFS_META).map(key => {
        const meta = USER_PORTFOLIO_ETFS_META[key];
        const bpmObj = bpmPort[key] || {};
        const trObj = trPort[key] || {};

        const isin = bpmObj.isin || trObj.isin || meta.isin;
        const bpmLots = parseFloat(bpmObj.lots || 0);
        const trLots = parseFloat(trObj.lots || 0);
        const totalLots = bpmLots + trLots;

        const bpmPmc = parseFloat(bpmObj.pmc || 0);
        const trPmc = parseFloat(trObj.pmc || 0);
        
        let pmc = 0;
        if (totalLots > 0) {
            pmc = ((bpmLots * bpmPmc) + (trLots * trPmc)) / totalLots;
        } else {
            pmc = bpmPmc || trPmc || 0;
        }

        const mktPrice = isinPrices[isin] || marketPrices[key] || meta.basePrice;
        
        let plPct = 0;
        if (pmc > 0 && mktPrice > 0) {
            plPct = (((mktPrice - pmc) / pmc) * 100).toFixed(2);
        }

        let brokerLabel = 'Non in Portafoglio';
        if (bpmLots > 0 && trLots > 0) brokerLabel = 'BPM + Trade Republic';
        else if (trLots > 0) brokerLabel = 'Trade Republic';
        else if (bpmLots > 0) brokerLabel = 'BPM';

        return {
            key,
            isin,
            name: meta.name,
            ticker: meta.ticker,
            category: meta.category,
            categoryLabel: meta.categoryLabel,
            assetClass: meta.assetClass,
            mktPrice,
            pmc,
            totalLots,
            plPct,
            brokerLabel,
            returns: meta.returns,
            advisorSignal: meta.advisorSignal,
            advisorColor: meta.advisorColor
        };
    });

    const filtered = category === 'all' ? list : list.filter(item => item.category === category);

    // Cards Grid
    const cardsGrid = document.getElementById('market-etfs-cards-grid');
    if (cardsGrid) {
        cardsGrid.innerHTML = '';
        filtered.forEach(etf => {
            const ret1m = etf.returns['1m'];
            const ret1mSign = ret1m >= 0 ? '+' : '';
            const ret1mClass = ret1m >= 0 ? '#10b981' : '#ef4444';

            const plSign = etf.plPct >= 0 ? '+' : '';
            const plClass = etf.plPct >= 0 ? '#10b981' : '#ef4444';

            const card = document.createElement('div');
            card.className = 'glass-panel asset-card';
            card.style.padding = '18px';

            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
                    <div>
                        <span class="section-badge" style="background:rgba(99,102,241,0.15); color:#818cf8; border-color:rgba(99,102,241,0.3);">${etf.categoryLabel}</span>
                        <h4 style="font-size:1.05rem; color:#fff; font-weight:700; margin-top:6px;">${etf.name}</h4>
                    </div>
                </div>

                <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:baseline;">
                    <div>
                        <span style="font-size:0.75rem; color:var(--text-dim);">PREZZO BORSA</span>
                        <div style="font-size:1.4rem; font-weight:800; color:#fff; font-family:var(--mono);">€${parseFloat(etf.mktPrice).toFixed(2)}</div>
                    </div>
                    <div style="text-align:right;">
                        <span style="font-size:0.75rem; color:var(--text-dim);">TUO PMC</span>
                        <div style="font-size:1.1rem; font-weight:700; color:#fff; font-family:var(--mono);">€${etf.pmc > 0 ? etf.pmc.toFixed(2) : 'N/A'}</div>
                    </div>
                </div>

                <div style="margin-top:10px; display:flex; justify-content:space-between; align-items:center; padding:8px 10px; background:rgba(0,0,0,0.2); border-radius:8px; font-size:0.82rem;">
                    <span style="color:var(--text-dim);">Profit / Loss vs PMC:</span>
                    <strong style="color:${plClass}; font-family:var(--mono);">${plSign}${etf.plPct}%</strong>
                </div>

                <div style="margin-top:10px; padding:10px; background:rgba(0,0,0,0.25); border-radius:10px; display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; text-align:center; font-family:var(--mono);">
                    <div>
                        <span style="font-size:0.68rem; color:var(--text-dim); display:block;">1M</span>
                        <strong style="color:${ret1mClass}; font-size:0.85rem;">${ret1mSign}${etf.returns['1m']}%</strong>
                    </div>
                    <div>
                        <span style="font-size:0.68rem; color:var(--text-dim); display:block;">3M</span>
                        <strong style="color:#10b981; font-size:0.85rem;">+${etf.returns['3m']}%</strong>
                    </div>
                    <div>
                        <span style="font-size:0.68rem; color:var(--text-dim); display:block;">6M</span>
                        <strong style="color:#10b981; font-size:0.85rem;">+${etf.returns['6m']}%</strong>
                    </div>
                    <div>
                        <span style="font-size:0.68rem; color:var(--text-dim); display:block;">1A</span>
                        <strong style="color:#10b981; font-size:0.85rem;">+${etf.returns['1y']}%</strong>
                    </div>
                </div>

                <div style="margin-top:12px; font-size:0.82rem; color:${etf.advisorColor}; font-weight:700;">
                    ${etf.advisorSignal}
                </div>

                <div style="margin-top:14px; display:flex; justify-content:space-between; align-items:center;">
                    <span style="font-size:0.75rem; color:var(--text-dim); font-family:var(--mono);">${etf.ticker} · ${etf.isin}</span>
                    <a href="https://www.justetf.com/it/etf-profile.html?isin=${etf.isin}" target="_blank" rel="noopener noreferrer" class="justetf-link-btn">
                        🔍 JustETF ↗
                    </a>
                </div>
            `;
            cardsGrid.appendChild(card);
        });
    }

    // Tabella Comparativa
    const tbody = document.getElementById('market-etfs-table-body');
    if (tbody) {
        tbody.innerHTML = '';
        filtered.forEach(etf => {
            const plSign = etf.plPct >= 0 ? '+' : '';
            const plClass = etf.plPct >= 0 ? '#10b981' : '#ef4444';
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="font-weight:700; color:#fff;">${etf.name} <span style="color:var(--text-dim); font-family:var(--mono); font-size:0.8rem;">(${etf.ticker})</span></td>
                <td style="font-family:var(--mono); font-size:0.82rem; color:var(--text-dim);">${etf.isin}</td>
                <td><span class="section-badge" style="background:rgba(255,255,255,0.06); color:#cbd5e1;">${etf.brokerLabel}</span></td>
                <td style="font-weight:700; font-family:var(--mono); color:#fff;">€${parseFloat(etf.mktPrice).toFixed(2)}</td>
                <td style="font-weight:700; font-family:var(--mono); color:#fff;">€${etf.pmc > 0 ? etf.pmc.toFixed(2) : 'N/A'}</td>
                <td style="color:${plClass}; font-weight:700; font-family:var(--mono);">${plSign}${etf.plPct}%</td>
                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">+${etf.returns['1m']}%</td>
                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">+${etf.returns['1y']}%</td>
                <td><span style="color:${etf.advisorColor}; font-weight:700;">${etf.advisorSignal}</span></td>
                <td>
                    <a href="https://www.justetf.com/it/etf-profile.html?isin=${etf.isin}" target="_blank" rel="noopener noreferrer" class="justetf-link-btn">
                        JustETF ↗
                    </a>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }
}

"""

new_text = text[:pos_start] + new_user_etfs_code + text[pos_render_end:]

with open('public/app.js', 'w', encoding='utf-8') as f:
    f.write(new_text)

print("Updated app.js with User Portfolio ETFs successfully!")
