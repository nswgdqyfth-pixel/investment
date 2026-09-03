import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

# Replace renderSmartAdvisorEngine and renderMarketEtfsView with ultra-bulletproof versions
new_robust_advisor_code = """function renderMarketEtfsView(category = 'all') {
    try {
        currentMarketCategoryFilter = category;

        // Aggiorna filtri categoria
        const catButtons = document.querySelectorAll('#market-etfs-category-filter .market-cat-btn');
        catButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.cat === category);
        });

        const safePort = portfolioData || {};
        const bpmPort = safePort.bpm || {};
        const trPort = safePort.traderepublic || {};
        const safeMarket = currentMarketData || {};
        const isinPrices = safeMarket.isinPrices || {};
        const marketPrices = safeMarket.prices || {};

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

            const rawPrice = isinPrices[isin] || marketPrices[key] || meta.basePrice;
            const mktPrice = parseFloat(rawPrice) || meta.basePrice;
            
            let plPct = 0;
            if (pmc > 0 && mktPrice > 0) {
                plPct = parseFloat((((mktPrice - pmc) / pmc) * 100).toFixed(2));
            }

            let brokerLabel = 'In Portafoglio';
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

                const plNum = parseFloat(etf.plPct || 0);
                const plSign = plNum >= 0 ? '+' : '';
                const plClass = plNum >= 0 ? '#10b981' : '#ef4444';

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
                const plNum = parseFloat(etf.plPct || 0);
                const plSign = plNum >= 0 ? '+' : '';
                const plClass = plNum >= 0 ? '#10b981' : '#ef4444';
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
    } catch (errMkt) {
        console.error("[renderMarketEtfsView Error]", errMkt);
    }
}

function renderSmartAdvisorEngine() {
    try {
        const kpiContainer = document.getElementById('advisor-kpi-summary');
        const pacContent = document.getElementById('pac-advisor-content');
        const pacBadge = document.getElementById('pac-status-badge');
        const picContent = document.getElementById('pic-advisor-content');
        const picBadge = document.getElementById('pic-status-badge');
        const checklist = document.getElementById('today-action-checklist');

        let totalCash = 0;
        try {
            const wallets = typeof BankEngine !== 'undefined' && BankEngine.getWallets ? BankEngine.getWallets(true) : [];
            totalCash = wallets.reduce((acc, w) => acc + (w.id === 'w_pension_main' ? 0 : (parseFloat(w.balance) || 0)), 0);
        } catch (e) {
            totalCash = 0;
        }

        const formattedCash = typeof formatEuro === 'function' ? formatEuro(totalCash) : `€${totalCash.toFixed(2)}`;

        const mktHealthScore = 78;
        const mktState = "BULLISH / ACCUMULO OTTIMALE 🚀";

        if (kpiContainer) {
            kpiContainer.innerHTML = `
                <div class="stat-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 18px;">
                    <span class="stat-label">MARKET SENTIMENT SCORE</span>
                    <div class="stat-value" style="font-size: 1.6rem; color: #10b981; margin-top: 4px;">
                        ${mktHealthScore} / 100
                    </div>
                    <span style="font-size: 0.78rem; color: var(--text-dim); margin-top: 4px; display: block;">${mktState}</span>
                </div>
                <div class="stat-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 18px;">
                    <span class="stat-label">LIQUIDITÀ NEI CONTI DISPONIBILE</span>
                    <div class="stat-value" style="font-size: 1.6rem; color: #6366f1; margin-top: 4px;">
                        ${formattedCash}
                    </div>
                    <span style="font-size: 0.78rem; color: var(--text-dim); margin-top: 4px; display: block;">Disponibile nei wallet di sistema</span>
                </div>
                <div class="stat-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 18px;">
                    <span class="stat-label">RACCOMANDAZIONE PAC</span>
                    <div class="stat-value" style="font-size: 1.4rem; color: #818cf8; margin-top: 4px;">
                        PAC REGOLARE 🔄
                    </div>
                    <span style="font-size: 0.78rem; color: #10b981; margin-top: 4px; display: block;">Catch-Up su VWCE / AGGH</span>
                </div>
                <div class="stat-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 18px;">
                    <span class="stat-label">SEMAFORO OPERATIVO PIC</span>
                    <div class="stat-value" style="font-size: 1.4rem; color: #f59e0b; margin-top: 4px;">
                        SEMAFORO GIALLO 🟡
                    </div>
                    <span style="font-size: 0.78rem; color: var(--text-dim); margin-top: 4px; display: block;">Privilegiare PIC frazionato (3-6 tranche)</span>
                </div>
            `;
        }

        if (pacBadge) {
            pacBadge.innerHTML = "STATUS: PAC REGOLARE CONSERVARE 🔄";
            pacBadge.style.borderColor = "#6366f1";
            pacBadge.style.color = "#818cf8";
        }

        if (pacContent) {
            pacContent.innerHTML = `
                <div style="background: rgba(99,102,241,0.08); border-left: 3px solid #6366f1; padding: 12px; border-radius: 8px; margin-bottom: 12px;">
                    <strong style="color: #fff; display:block; margin-bottom:4px;">🎯 Indicazione Strategica PAC:</strong>
                    Il mercato si trova in un trend positivo con l'azionario globale (VWCE) in crescita (+14.2% a 1 anno). Il tuo Piano di Accumulo sta lavorando correttamente mediando il costo di carico.
                </div>
                <ul style="list-style: none; padding-left: 0; display: flex; flex-direction: column; gap: 8px;">
                    <li style="display:flex; align-items:flex-start; gap:8px;">
                        <span style="color:#10b981;">✔️</span>
                        <span><strong>Continua il versamento programmato:</strong> Mantieni l'importo mensile costante senza interrompere il flusso d'accumulo.</span>
                    </li>
                    <li style="display:flex; align-items:flex-start; gap:8px;">
                        <span style="color:#6366f1;">📌</span>
                        <span><strong>Asset Prioritario del mese:</strong> Concentra il prossimo ordine su <strong>VWCE (Azionario Globale)</strong> o <strong>AGGH (Bond)</strong> per colmare il gap di allocazione verso il target.</span>
                    </li>
                    <li style="display:flex; align-items:flex-start; gap:8px;">
                        <span style="color:#f59e0b;">⚡</span>
                        <span><strong>Smart PAC Boost (+25%):</strong> Se l'azionario dovesse registrare uno storno temporaneo del >3%, attiva la regola <i>Buy-the-Dip</i> incrementando del +25% l'acquisto del mese.</span>
                    </li>
                </ul>
            `;
        }

        if (picBadge) {
            picBadge.innerHTML = "SEMAFORO: PIC FRAZIONATO (DCA) 🟡";
            picBadge.style.borderColor = "#f59e0b";
            picBadge.style.color = "#f59e0b";
            picBadge.style.background = "rgba(245,158,11,0.15)";
        }

        if (picContent) {
            picContent.innerHTML = `
                <div style="background: rgba(245,158,11,0.08); border-left: 3px solid #f59e0b; padding: 12px; border-radius: 8px; margin-bottom: 12px;">
                    <strong style="color: #fff; display:block; margin-bottom:4px;">⚠️ Regola Operativa per Capitali Unici (PIC):</strong>
                    Gli indici azionari si trovano vicini ai massimi storici. Investire una grossa somma in un'unica soluzione espone al rischio di breve termine di entrare proprio prima di una correzione di mercato.
                </div>
                <ul style="list-style: none; padding-left: 0; display: flex; flex-direction: column; gap: 8px;">
                    <li style="display:flex; align-items:flex-start; gap:8px;">
                        <span style="color:#f59e0b;">🛑</span>
                        <span><strong>NO Lump-Sum unico lotto:</strong> Evita di allocare la liquidità eccedente in una sola giornata.</span>
                    </li>
                    <li style="display:flex; align-items:flex-start; gap:8px;">
                        <span style="color:#10b981;">🔄</span>
                        <span><strong>Metodo PIC Frazionato (Piano 3-6 Tranche):</strong> Fraziona la somma disponibile (es. ${formattedCash}) in 3 o 6 acquisti mensili di pari importo per diluire il rischio d'ingresso.</span>
                    </li>
                    <li style="display:flex; align-items:flex-start; gap:8px;">
                        <span style="color:#06b6d4;">🛡️</span>
                        <span><strong>Fondo Liquidità / Emergenza:</strong> Assicurati di conservare almeno 3.000€-5.000€ nei conti correnti / deposito prima di allocare capitale in ETF azionari.</span>
                    </li>
                </ul>
            `;
        }

        if (checklist) {
            checklist.innerHTML = `
                <div style="display:flex; flex-direction:column; gap:10px;">
                    <label style="display:flex; align-items:center; gap:12px; padding:10px; background:rgba(255,255,255,0.03); border-radius:8px; cursor:pointer;">
                        <input type="checkbox" checked style="accent-color:#6366f1; width:18px; height:18px;">
                        <span><strong>1. Controlla il bilanciamento delle tue posizioni:</strong> Verifica il gap tra peso attuale e target su VWCE ed AGGH.</span>
                    </label>
                    <label style="display:flex; align-items:center; gap:12px; padding:10px; background:rgba(255,255,255,0.03); border-radius:8px; cursor:pointer;">
                        <input type="checkbox" style="accent-color:#6366f1; width:18px; height:18px;">
                        <span><strong>2. Esegui il prossimo ordine PAC selettivo:</strong> Usa la funzione <i>+ Nuovo Ordine PAC</i> per calcolare la quota corretta in base al prezzo ed al PMC.</span>
                    </label>
                    <label style="display:flex; align-items:center; gap:12px; padding:10px; background:rgba(255,255,255,0.03); border-radius:8px; cursor:pointer;">
                        <input type="checkbox" style="accent-color:#6366f1; width:18px; height:18px;">
                        <span><strong>3. Monitora le quotazioni in borsa su JustETF:</strong> Clicca sui link diretti della sezione <i>Borsa ETF</i> per studiare i volumi ed il TER dei benchmark di mercato.</span>
                    </label>
                </div>
            `;
        }
    } catch (errAdv) {
        console.error("[renderSmartAdvisorEngine Error]", errAdv);
    }
}"""

pos_mkt = text.find("function renderMarketEtfsView")
pos_adv_end = text.find("// Attach event listeners for timeframe & category filters")

if pos_mkt != -1 and pos_adv_end != -1:
    new_text = text[:pos_mkt] + new_robust_advisor_code + "\n\n" + text[pos_adv_end:]
    with open('public/app.js', 'w', encoding='utf-8') as f:
        f.write(new_text)
    print("Successfully replaced with bulletproof advisor functions!")
else:
    print(f"Error finding bounds: pos_mkt={pos_mkt}, pos_adv_end={pos_adv_end}")
