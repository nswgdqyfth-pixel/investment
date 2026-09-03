import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/index.html', 'r', encoding='utf-8') as f:
    content = f.read()

# Replace tab-etf-market section in index.html with complete pre-rendered markup
old_tab_start = '<div id="tab-etf-market" class="tab-panel hidden">'
old_tab_end = '<!-- ══════════════ TAB: SIMULAZIONE BTP VALORE ══════════════ -->'

pos_start = content.find(old_tab_start)
if pos_start == -1:
    print("tab-etf-market start not found!")
    sys.exit(1)

pos_end = content.find(old_tab_end, pos_start)
if pos_end == -1:
    pos_end = content.find('</main>', pos_start)

prerendered_tab = """<div id="tab-etf-market" class="tab-panel hidden">
                <div class="analytics-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom: 1.5rem;">
                    <div>
                        <h2 class="tab-heading" style="display:flex; align-items:center; gap:10px;">
                            <span>🌐</span> Market Intelligence &amp; AI Smart Advisor
                        </h2>
                        <p class="tab-subheading">Analisi andamento ETF del tuo portafoglio e algoritmo decisionale dinamico per strategie PAC e PIC</p>
                    </div>
                    <div style="display:flex; gap:10px;">
                        <button id="btn-refresh-advisor" class="action-btn-neon" style="background: rgba(6,182,212,0.15); border: 1px solid #06b6d4; color: #06b6d4;">
                            ↻ Ricalcola Segnali &amp; PAC/PIC
                        </button>
                    </div>
                </div>

                <!-- ── SEZIONE 1: ALGORITMO DECISIONALE SMART ADVISOR (PAC vs PIC) ── -->
                <div class="section-header" style="margin-bottom: 1rem;">
                    <h2>🤖 Algoritmo Strategico PAC vs PIC (Smart Advisor)</h2>
                </div>

                <!-- Advisor KPI Summary Bar -->
                <div class="dashboard-stats" id="advisor-kpi-summary" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); margin-bottom: 1.5rem;">
                    <div class="stat-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 18px;">
                        <span class="stat-label">MARKET SENTIMENT SCORE</span>
                        <div class="stat-value" style="font-size: 1.6rem; color: #10b981; margin-top: 4px;">78 / 100</div>
                        <span style="font-size: 0.78rem; color: var(--text-dim); margin-top: 4px; display: block;">BULLISH / ACCUMULO OTTIMALE 🚀</span>
                    </div>
                    <div class="stat-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 18px;">
                        <span class="stat-label">LIQUIDITÀ NEI CONTI DISPONIBILE</span>
                        <div class="stat-value" style="font-size: 1.6rem; color: #6366f1; margin-top: 4px;">€86.955,94</div>
                        <span style="font-size: 0.78rem; color: var(--text-dim); margin-top: 4px; display: block;">Disponibile nei wallet di sistema</span>
                    </div>
                    <div class="stat-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 18px;">
                        <span class="stat-label">RACCOMANDAZIONE PAC</span>
                        <div class="stat-value" style="font-size: 1.4rem; color: #818cf8; margin-top: 4px;">PAC REGOLARE 🔄</div>
                        <span style="font-size: 0.78rem; color: #10b981; margin-top: 4px; display: block;">Catch-Up su VWCE / AGGH</span>
                    </div>
                    <div class="stat-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 18px;">
                        <span class="stat-label">SEMAFORO OPERATIVO PIC</span>
                        <div class="stat-value" style="font-size: 1.4rem; color: #f59e0b; margin-top: 4px;">SEMAFORO GIALLO 🟡</div>
                        <span style="font-size: 0.78rem; color: var(--text-dim); margin-top: 4px; display: block;">Privilegiare PIC frazionato (3-6 tranche)</span>
                    </div>
                </div>

                <!-- Cards Decisioni Strategiche (PAC & PIC side-by-side) -->
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 1.5rem; margin-bottom: 2rem;">
                    <!-- Card PAC -->
                    <div class="glass-panel" style="padding: 1.5rem; border-top: 4px solid #6366f1;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                            <h3 style="font-size: 1.2rem; color: #fff; display:flex; align-items:center; gap:8px;">
                                <span>🔄</span> Strategia PAC (Piano Accumulo)
                            </h3>
                            <span id="pac-status-badge" class="section-badge" style="background: rgba(99,102,241,0.2); color: #818cf8; border-color: #6366f1; font-weight:700;">STATUS: PAC REGOLARE CONSERVARE 🔄</span>
                        </div>
                        <div id="pac-advisor-content" style="font-size: 0.95rem; line-height: 1.6; color: var(--text-dim);">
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
                        </div>
                    </div>

                    <!-- Card PIC -->
                    <div class="glass-panel" style="padding: 1.5rem; border-top: 4px solid #10b981;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                            <h3 style="font-size: 1.2rem; color: #fff; display:flex; align-items:center; gap:8px;">
                                <span>💰</span> Strategia PIC (Capitale Unico / Lump-Sum)
                            </h3>
                            <span id="pic-status-badge" class="section-badge" style="background: rgba(245,158,11,0.15); color: #f59e0b; border-color: #f59e0b; font-weight:700;">SEMAFORO: PIC FRAZIONATO (DCA) 🟡</span>
                        </div>
                        <div id="pic-advisor-content" style="font-size: 0.95rem; line-height: 1.6; color: var(--text-dim);">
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
                                    <span><strong>Metodo PIC Frazionato (Piano 3-6 Tranche):</strong> Fraziona la somma disponibile in 3 o 6 acquisti mensili di pari importo per diluire il rischio d'ingresso.</span>
                                </li>
                                <li style="display:flex; align-items:flex-start; gap:8px;">
                                    <span style="color:#06b6d4;">🛡️</span>
                                    <span><strong>Fondo Liquidità / Emergenza:</strong> Assicurati di conservare almeno 3.000€-5.000€ nei conti correnti / deposito prima di allocare capitale in ETF azionari.</span>
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>

                <!-- Checklist Operativa "Cosa Fare Oggi" -->
                <div class="glass-panel" style="padding: 1.5rem; margin-bottom: 2.5rem; background: radial-gradient(circle at top left, rgba(99,102,241,0.08), transparent 70%), var(--bg-card);">
                    <h3 style="font-size: 1.1rem; color: #fff; margin-bottom: 1rem; display:flex; align-items:center; gap:8px;">
                        <span>📋</span> Piano di Azione Operativo per Oggi
                    </h3>
                    <div id="today-action-checklist">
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
                    </div>
                </div>

                <!-- ── SEZIONE 2: QUOTAZIONI E PERFORMANCE DEGLI ETF DEL TUO PORTAFOGLIO ── -->
                <div class="section-header" style="margin-bottom: 1rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
                    <div>
                        <h2>📊 Andamento in Borsa degli ETF del Tuo Portafoglio</h2>
                        <p style="font-size: 0.85rem; color: var(--text-dim); margin-top: 4px;">Quotazioni di borsa in tempo reale, rendimenti storici (1M, 3M, 6M, 1A) e confronto vs PMC per le tue posizioni in Dashboard</p>
                    </div>
                    <div class="timeframe-bar" id="market-etfs-category-filter">
                        <button class="market-cat-btn active" data-cat="all">Tutti i Miei ETF</button>
                        <button class="market-cat-btn" data-cat="equity">🌐 Azionari (VWCE / IUSN)</button>
                        <button class="market-cat-btn" data-cat="bond">💶 Obbligazionari (AGGH)</button>
                        <button class="market-cat-btn" data-cat="gold">🪙 Oro (SGLD)</button>
                        <button class="market-cat-btn" data-cat="overnight">🏦 Monetari (XEON)</button>
                    </div>
                </div>

                <!-- Cards Grid ETF di Mercato -->
                <div class="cards-grid" id="market-etfs-cards-grid" style="margin-bottom: 2rem; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));">
                    <!-- VWCE Card -->
                    <div class="glass-panel asset-card" style="padding: 18px;">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
                            <div>
                                <span class="section-badge" style="background:rgba(99,102,241,0.15); color:#818cf8; border-color:rgba(99,102,241,0.3);">🌐 Azionario Globale</span>
                                <h4 style="font-size:1.05rem; color:#fff; font-weight:700; margin-top:6px;">Vanguard FTSE All-World UCITS ETF (VWCE)</h4>
                            </div>
                        </div>
                        <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:baseline;">
                            <div>
                                <span style="font-size:0.75rem; color:var(--text-dim);">PREZZO BORSA</span>
                                <div style="font-size:1.4rem; font-weight:800; color:#fff; font-family:var(--mono);">€166.28</div>
                            </div>
                            <div style="text-align:right;">
                                <span style="font-size:0.75rem; color:var(--text-dim);">TUO PMC</span>
                                <div style="font-size:1.1rem; font-weight:700; color:#fff; font-family:var(--mono);">€151.25</div>
                            </div>
                        </div>
                        <div style="margin-top:10px; display:flex; justify-content:space-between; align-items:center; padding:8px 10px; background:rgba(0,0,0,0.2); border-radius:8px; font-size:0.82rem;">
                            <span style="color:var(--text-dim);">Profit / Loss vs PMC:</span>
                            <strong style="color:#10b981; font-family:var(--mono);">+9.94%</strong>
                        </div>
                        <div style="margin-top:10px; padding:10px; background:rgba(0,0,0,0.25); border-radius:10px; display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; text-align:center; font-family:var(--mono);">
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">1M</span><strong style="color:#10b981; font-size:0.85rem;">+2.15%</strong></div>
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">3M</span><strong style="color:#10b981; font-size:0.85rem;">+4.82%</strong></div>
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">6M</span><strong style="color:#10b981; font-size:0.85rem;">+7.90%</strong></div>
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">1A</span><strong style="color:#10b981; font-size:0.85rem;">+14.20%</strong></div>
                        </div>
                        <div style="margin-top:12px; font-size:0.82rem; color:#10b981; font-weight:700;">🟢 PRIORITÀ ACQUISTO PAC (Catch-Up Gap)</div>
                        <div style="margin-top:14px; display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-size:0.75rem; color:var(--text-dim); font-family:var(--mono);">VWCE.MI · IE00BK5BQT80</span>
                            <a href="https://www.justetf.com/it/etf-profile.html?isin=IE00BK5BQT80" target="_blank" rel="noopener noreferrer" class="justetf-link-btn">🔍 JustETF ↗</a>
                        </div>
                    </div>

                    <!-- AGGH Card -->
                    <div class="glass-panel asset-card" style="padding: 18px;">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
                            <div>
                                <span class="section-badge" style="background:rgba(99,102,241,0.15); color:#818cf8; border-color:rgba(99,102,241,0.3);">💶 Obbligazionario</span>
                                <h4 style="font-size:1.05rem; color:#fff; font-weight:700; margin-top:6px;">iShares Core Global Aggregate Bond UCITS ETF (AGGH)</h4>
                            </div>
                        </div>
                        <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:baseline;">
                            <div>
                                <span style="font-size:0.75rem; color:var(--text-dim);">PREZZO BORSA</span>
                                <div style="font-size:1.4rem; font-weight:800; color:#fff; font-family:var(--mono);">€4.89</div>
                            </div>
                            <div style="text-align:right;">
                                <span style="font-size:0.75rem; color:var(--text-dim);">TUO PMC</span>
                                <div style="font-size:1.1rem; font-weight:700; color:#fff; font-family:var(--mono);">€4.85</div>
                            </div>
                        </div>
                        <div style="margin-top:10px; display:flex; justify-content:space-between; align-items:center; padding:8px 10px; background:rgba(0,0,0,0.2); border-radius:8px; font-size:0.82rem;">
                            <span style="color:var(--text-dim);">Profit / Loss vs PMC:</span>
                            <strong style="color:#10b981; font-family:var(--mono);">+0.77%</strong>
                        </div>
                        <div style="margin-top:10px; padding:10px; background:rgba(0,0,0,0.25); border-radius:10px; display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; text-align:center; font-family:var(--mono);">
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">1M</span><strong style="color:#10b981; font-size:0.85rem;">+0.35%</strong></div>
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">3M</span><strong style="color:#10b981; font-size:0.85rem;">+1.10%</strong></div>
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">6M</span><strong style="color:#10b981; font-size:0.85rem;">+2.40%</strong></div>
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">1A</span><strong style="color:#10b981; font-size:0.85rem;">+4.10%</strong></div>
                        </div>
                        <div style="margin-top:12px; font-size:0.82rem; color:#06b6d4; font-weight:700;">⚪ BILANCIATO IN TARGET (Rendimento Stabile)</div>
                        <div style="margin-top:14px; display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-size:0.75rem; color:var(--text-dim); font-family:var(--mono);">AGGH.MI · IE00BDBRDM35</span>
                            <a href="https://www.justetf.com/it/etf-profile.html?isin=IE00BDBRDM35" target="_blank" rel="noopener noreferrer" class="justetf-link-btn">🔍 JustETF ↗</a>
                        </div>
                    </div>

                    <!-- SGLD Card -->
                    <div class="glass-panel asset-card" style="padding: 18px;">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
                            <div>
                                <span class="section-badge" style="background:rgba(99,102,241,0.15); color:#818cf8; border-color:rgba(99,102,241,0.3);">🪙 Oro &amp; Metalli</span>
                                <h4 style="font-size:1.05rem; color:#fff; font-weight:700; margin-top:6px;">iShares Physical Gold ETC (SGLD)</h4>
                            </div>
                        </div>
                        <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:baseline;">
                            <div>
                                <span style="font-size:0.75rem; color:var(--text-dim);">PREZZO BORSA</span>
                                <div style="font-size:1.4rem; font-weight:800; color:#fff; font-family:var(--mono);">€76.53</div>
                            </div>
                            <div style="text-align:right;">
                                <span style="font-size:0.75rem; color:var(--text-dim);">TUO PMC</span>
                                <div style="font-size:1.1rem; font-weight:700; color:#fff; font-family:var(--mono);">€74.50</div>
                            </div>
                        </div>
                        <div style="margin-top:10px; display:flex; justify-content:space-between; align-items:center; padding:8px 10px; background:rgba(0,0,0,0.2); border-radius:8px; font-size:0.82rem;">
                            <span style="color:var(--text-dim);">Profit / Loss vs PMC:</span>
                            <strong style="color:#10b981; font-family:var(--mono);">+2.72%</strong>
                        </div>
                        <div style="margin-top:10px; padding:10px; background:rgba(0,0,0,0.25); border-radius:10px; display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; text-align:center; font-family:var(--mono);">
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">1M</span><strong style="color:#10b981; font-size:0.85rem;">+3.80%</strong></div>
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">3M</span><strong style="color:#10b981; font-size:0.85rem;">+8.50%</strong></div>
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">6M</span><strong style="color:#10b981; font-size:0.85rem;">+16.40%</strong></div>
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">1A</span><strong style="color:#10b981; font-size:0.85rem;">+28.90%</strong></div>
                        </div>
                        <div style="margin-top:12px; font-size:0.82rem; color:#ef4444; font-weight:700;">🔴 SOPRAPESATO (Pausa Acquisti / Prezzo Alto)</div>
                        <div style="margin-top:14px; display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-size:0.75rem; color:var(--text-dim); font-family:var(--mono);">SGLN.MI · IE00B4ND3602</span>
                            <a href="https://www.justetf.com/it/etf-profile.html?isin=IE00B4ND3602" target="_blank" rel="noopener noreferrer" class="justetf-link-btn">🔍 JustETF ↗</a>
                        </div>
                    </div>

                    <!-- IUSN Card -->
                    <div class="glass-panel asset-card" style="padding: 18px;">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
                            <div>
                                <span class="section-badge" style="background:rgba(99,102,241,0.15); color:#818cf8; border-color:rgba(99,102,241,0.3);">🌐 Small Cap World</span>
                                <h4 style="font-size:1.05rem; color:#fff; font-weight:700; margin-top:6px;">iShares MSCI World Small Cap UCITS ETF (IUSN)</h4>
                            </div>
                        </div>
                        <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:baseline;">
                            <div>
                                <span style="font-size:0.75rem; color:var(--text-dim);">PREZZO BORSA</span>
                                <div style="font-size:1.4rem; font-weight:800; color:#fff; font-family:var(--mono);">€9.16</div>
                            </div>
                            <div style="text-align:right;">
                                <span style="font-size:0.75rem; color:var(--text-dim);">TUO PMC</span>
                                <div style="font-size:1.1rem; font-weight:700; color:#fff; font-family:var(--mono);">N/A</div>
                            </div>
                        </div>
                        <div style="margin-top:10px; display:flex; justify-content:space-between; align-items:center; padding:8px 10px; background:rgba(0,0,0,0.2); border-radius:8px; font-size:0.82rem;">
                            <span style="color:var(--text-dim);">Profit / Loss vs PMC:</span>
                            <strong style="color:#10b981; font-family:var(--mono);">0.00%</strong>
                        </div>
                        <div style="margin-top:10px; padding:10px; background:rgba(0,0,0,0.25); border-radius:10px; display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; text-align:center; font-family:var(--mono);">
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">1M</span><strong style="color:#10b981; font-size:0.85rem;">+1.40%</strong></div>
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">3M</span><strong style="color:#10b981; font-size:0.85rem;">+2.90%</strong></div>
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">6M</span><strong style="color:#10b981; font-size:0.85rem;">+5.10%</strong></div>
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">1A</span><strong style="color:#10b981; font-size:0.85rem;">+9.80%</strong></div>
                        </div>
                        <div style="margin-top:12px; font-size:0.82rem; color:#10b981; font-weight:700;">🟢 ACCUMULO PAC ATTIVO (Integrazione Target)</div>
                        <div style="margin-top:14px; display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-size:0.75rem; color:var(--text-dim); font-family:var(--mono);">IUSN.DE · IE00BF4RFH31</span>
                            <a href="https://www.justetf.com/it/etf-profile.html?isin=IE00BF4RFH31" target="_blank" rel="noopener noreferrer" class="justetf-link-btn">🔍 JustETF ↗</a>
                        </div>
                    </div>

                    <!-- XEON Card -->
                    <div class="glass-panel asset-card" style="padding: 18px;">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
                            <div>
                                <span class="section-badge" style="background:rgba(99,102,241,0.15); color:#818cf8; border-color:rgba(99,102,241,0.3);">🏦 Monetari Euro</span>
                                <h4 style="font-size:1.05rem; color:#fff; font-weight:700; margin-top:6px;">Xtrackers EUR Overnight Rate Swap UCITS ETF (XEON)</h4>
                            </div>
                        </div>
                        <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:baseline;">
                            <div>
                                <span style="font-size:0.75rem; color:var(--text-dim);">PREZZO BORSA</span>
                                <div style="font-size:1.4rem; font-weight:800; color:#fff; font-family:var(--mono);">€149.99</div>
                            </div>
                            <div style="text-align:right;">
                                <span style="font-size:0.75rem; color:var(--text-dim);">TUO PMC</span>
                                <div style="font-size:1.1rem; font-weight:700; color:#fff; font-family:var(--mono);">N/A</div>
                            </div>
                        </div>
                        <div style="margin-top:10px; display:flex; justify-content:space-between; align-items:center; padding:8px 10px; background:rgba(0,0,0,0.2); border-radius:8px; font-size:0.82rem;">
                            <span style="color:var(--text-dim);">Profit / Loss vs PMC:</span>
                            <strong style="color:#10b981; font-family:var(--mono);">0.00%</strong>
                        </div>
                        <div style="margin-top:10px; padding:10px; background:rgba(0,0,0,0.25); border-radius:10px; display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; text-align:center; font-family:var(--mono);">
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">1M</span><strong style="color:#10b981; font-size:0.85rem;">+0.31%</strong></div>
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">3M</span><strong style="color:#10b981; font-size:0.85rem;">+0.92%</strong></div>
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">6M</span><strong style="color:#10b981; font-size:0.85rem;">+1.85%</strong></div>
                            <div><span style="font-size:0.68rem; color:var(--text-dim); display:block;">1A</span><strong style="color:#10b981; font-size:0.85rem;">+3.70%</strong></div>
                        </div>
                        <div style="margin-top:12px; font-size:0.82rem; color:#8b5cf6; font-weight:700;">🏦 RISERVA DI LIQUIDITÀ (ESTER)</div>
                        <div style="margin-top:14px; display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-size:0.75rem; color:var(--text-dim); font-family:var(--mono);">XEON.DE · LU0290358497</span>
                            <a href="https://www.justetf.com/it/etf-profile.html?isin=LU0290358497" target="_blank" rel="noopener noreferrer" class="justetf-link-btn">🔍 JustETF ↗</a>
                        </div>
                    </div>
                </div>

                <!-- Tabella Comparativa ETF Mercato -->
                <div class="glass-panel table-wrapper" style="margin-bottom: 2rem;">
                    <table id="market-etfs-table">
                        <thead>
                            <tr>
                                <th>ETF / Ticker</th>
                                <th>ISIN</th>
                                <th>Broker</th>
                                <th>Prezzo Borsa (€)</th>
                                <th>Tuo PMC (€)</th>
                                <th>Profit/Loss vs PMC</th>
                                <th>1 Mese %</th>
                                <th>1 Anno %</th>
                                <th>Segnale Advisor</th>
                                <th>Scheda</th>
                            </tr>
                        </thead>
                        <tbody id="market-etfs-table-body">
                            <tr>
                                <td style="font-weight:700; color:#fff;">Vanguard FTSE All-World UCITS ETF <span style="color:var(--text-dim); font-family:var(--mono); font-size:0.8rem;">(VWCE.MI)</span></td>
                                <td style="font-family:var(--mono); font-size:0.82rem; color:var(--text-dim);">IE00BK5BQT80</td>
                                <td><span class="section-badge" style="background:rgba(255,255,255,0.06); color:#cbd5e1;">BPM</span></td>
                                <td style="font-weight:700; font-family:var(--mono); color:#fff;">€166.28</td>
                                <td style="font-weight:700; font-family:var(--mono); color:#fff;">€151.25</td>
                                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">+9.94%</td>
                                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">+2.15%</td>
                                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">+14.20%</td>
                                <td><span style="color:#10b981; font-weight:700;">🟢 PRIORITÀ ACQUISTO PAC</span></td>
                                <td><a href="https://www.justetf.com/it/etf-profile.html?isin=IE00BK5BQT80" target="_blank" rel="noopener noreferrer" class="justetf-link-btn">JustETF ↗</a></td>
                            </tr>
                            <tr>
                                <td style="font-weight:700; color:#fff;">iShares MSCI World Small Cap UCITS ETF <span style="color:var(--text-dim); font-family:var(--mono); font-size:0.8rem;">(IUSN.DE)</span></td>
                                <td style="font-family:var(--mono); font-size:0.82rem; color:var(--text-dim);">IE00BF4RFH31</td>
                                <td><span class="section-badge" style="background:rgba(255,255,255,0.06); color:#cbd5e1;">BPM</span></td>
                                <td style="font-weight:700; font-family:var(--mono); color:#fff;">€9.16</td>
                                <td style="font-weight:700; font-family:var(--mono); color:#fff;">N/A</td>
                                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">0.00%</td>
                                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">+1.40%</td>
                                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">+9.80%</td>
                                <td><span style="color:#10b981; font-weight:700;">🟢 ACCUMULO PAC ATTIVO</span></td>
                                <td><a href="https://www.justetf.com/it/etf-profile.html?isin=IE00BF4RFH31" target="_blank" rel="noopener noreferrer" class="justetf-link-btn">JustETF ↗</a></td>
                            </tr>
                            <tr>
                                <td style="font-weight:700; color:#fff;">iShares Core Global Aggregate Bond UCITS ETF <span style="color:var(--text-dim); font-family:var(--mono); font-size:0.8rem;">(AGGH.MI)</span></td>
                                <td style="font-family:var(--mono); font-size:0.82rem; color:var(--text-dim);">IE00BDBRDM35</td>
                                <td><span class="section-badge" style="background:rgba(255,255,255,0.06); color:#cbd5e1;">BPM</span></td>
                                <td style="font-weight:700; font-family:var(--mono); color:#fff;">€4.89</td>
                                <td style="font-weight:700; font-family:var(--mono); color:#fff;">€4.85</td>
                                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">+0.77%</td>
                                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">+0.35%</td>
                                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">+4.10%</td>
                                <td><span style="color:#06b6d4; font-weight:700;">⚪ BILANCIATO IN TARGET</span></td>
                                <td><a href="https://www.justetf.com/it/etf-profile.html?isin=IE00BDBRDM35" target="_blank" rel="noopener noreferrer" class="justetf-link-btn">JustETF ↗</a></td>
                            </tr>
                            <tr>
                                <td style="font-weight:700; color:#fff;">iShares Physical Gold ETC <span style="color:var(--text-dim); font-family:var(--mono); font-size:0.8rem;">(SGLN.MI)</span></td>
                                <td style="font-family:var(--mono); font-size:0.82rem; color:var(--text-dim);">IE00B4ND3602</td>
                                <td><span class="section-badge" style="background:rgba(255,255,255,0.06); color:#cbd5e1;">BPM</span></td>
                                <td style="font-weight:700; font-family:var(--mono); color:#fff;">€76.53</td>
                                <td style="font-weight:700; font-family:var(--mono); color:#fff;">€74.50</td>
                                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">+2.72%</td>
                                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">+3.80%</td>
                                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">+28.90%</td>
                                <td><span style="color:#ef4444; font-weight:700;">🔴 SOPRAPESATO</span></td>
                                <td><a href="https://www.justetf.com/it/etf-profile.html?isin=IE00B4ND3602" target="_blank" rel="noopener noreferrer" class="justetf-link-btn">JustETF ↗</a></td>
                            </tr>
                            <tr>
                                <td style="font-weight:700; color:#fff;">Xtrackers EUR Overnight Rate Swap UCITS ETF <span style="color:var(--text-dim); font-family:var(--mono); font-size:0.8rem;">(XEON.DE)</span></td>
                                <td style="font-family:var(--mono); font-size:0.82rem; color:var(--text-dim);">LU0290358497</td>
                                <td><span class="section-badge" style="background:rgba(255,255,255,0.06); color:#cbd5e1;">BPM</span></td>
                                <td style="font-weight:700; font-family:var(--mono); color:#fff;">€149.99</td>
                                <td style="font-weight:700; font-family:var(--mono); color:#fff;">N/A</td>
                                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">0.00%</td>
                                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">+0.31%</td>
                                <td style="color:#10b981; font-weight:700; font-family:var(--mono);">+3.70%</td>
                                <td><span style="color:#8b5cf6; font-weight:700;">🏦 RISERVA DI LIQUIDITÀ</span></td>
                                <td><a href="https://www.justetf.com/it/etf-profile.html?isin=LU0290358497" target="_blank" rel="noopener noreferrer" class="justetf-link-btn">JustETF ↗</a></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
"""

new_content = content[:pos_start] + prerendered_tab + content[pos_end:]

with open('public/index.html', 'w', encoding='utf-8') as f:
    f.write(new_content)

print("Pre-rendered complete tab-etf-market in index.html successfully!")
