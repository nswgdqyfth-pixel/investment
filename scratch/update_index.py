import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/index.html', 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Add sidebar nav item
sidebar_old = '<li data-tab="btp-valore"><a href="#"><span class="nav-icon">🇮🇹</span> <span class="nav-text">Simulazione BTP Valore</span></a></li>'
sidebar_new = sidebar_old + '\n                    <li data-tab="etf-market"><a href="#"><span class="nav-icon">🌐</span> <span class="nav-text">Borsa &amp; Advisor PAC/PIC</span></a></li>'

if sidebar_old in content:
    content = content.replace(sidebar_old, sidebar_new, 1)
    print("1. Sidebar nav updated successfully")

# 2. Add header right button
header_btn_old = '<button id="btn-cashback-tr" class="action-btn-primary" style="background: rgba(16,185,129,0.2); border: 1px solid #10b981; color: #10b981;" title="Inserisci cashback/saveback 1% Trade Republic">\n                        + Cashback TR (1%)\n                    </button>'
header_btn_new = header_btn_old + '\n                    <button id="btn-nav-market-advisor" class="action-btn-neon" style="background: rgba(6,182,212,0.18); border: 1px solid #06b6d4; color: #06b6d4; font-weight: 700;" title="Apri sezione Borsa ETF &amp; Algoritmo Advisor PAC/PIC">\n                        🌐 Market &amp; Smart Advisor 🤖\n                    </button>'

if header_btn_old in content:
    content = content.replace(header_btn_old, header_btn_new, 1)
    print("2. Header button updated successfully")

# 3. Add held ETFs trend section into tab-trend
trend_target = '                <!-- Tabella Dettaglio Mensile nel Periodo -->'
held_etfs_section = '''                <!-- ── SEZIONE PERFORMANCE & ANDAMENTO IN BORSA DEI 4 ETF IN PORTAFOGLIO ── -->
                <div class="section-header" style="margin-top: 2rem; margin-bottom: 1rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
                    <div>
                        <h2>📈 Andamento in Borsa dei Tuoi 4 ETF in Portafoglio</h2>
                        <p style="font-size: 0.85rem; color: var(--text-dim); margin-top: 4px;">Performance di mercato in borsa (1M, 3M, 6M, 1A) vs tuo PMC di carico</p>
                    </div>
                    <div class="timeframe-bar" id="held-etfs-timeframe-selector">
                        <button class="timeframe-btn active" data-held-tf="1m">1 Mese</button>
                        <button class="timeframe-btn" data-held-tf="3m">3 Mesi</button>
                        <button class="timeframe-btn" data-held-tf="6m">6 Mesi</button>
                        <button class="timeframe-btn" data-held-tf="1y">1 Anno</button>
                    </div>
                </div>

                <!-- Cards 4 ETF in Portafoglio -->
                <div class="cards-grid" id="held-etfs-cards-grid" style="margin-bottom: 1.5rem; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));">
                    <!-- Popolato dinamicamente da app.js -->
                </div>

                <!-- Grafico Comparativo Performance % dei 4 ETF -->
                <div class="glass-panel chart-container" style="margin-bottom: 2rem; min-height: 380px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                        <h3 class="chart-label" style="margin: 0;">Confronto Performance in Borsa % (Base 100)</h3>
                        <span id="held-etfs-tf-badge" class="section-badge" style="background: rgba(6,182,212,0.15); color: #06b6d4; border-color: rgba(6,182,212,0.3);">Periodo: 1 Mese</span>
                    </div>
                    <div style="height: 300px;">
                        <canvas id="heldEtfsPerfChart"></canvas>
                    </div>
                </div>

                ''' + trend_target

if trend_target in content:
    content = content.replace(trend_target, held_etfs_section, 1)
    print("3. Held ETFs section added to tab-trend")

# 4. Add new tab-etf-market before </main>
main_end_old = '            </div>\n        </main>'
new_tab_content = '''            </div>

            <!-- ══════════════ TAB: BORSA & ADVISOR PAC/PIC ══════════════ -->
            <div id="tab-etf-market" class="tab-panel hidden">
                <div class="analytics-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom: 1.5rem;">
                    <div>
                        <h2 class="tab-heading" style="display:flex; align-items:center; gap:10px;">
                            <span>🌐</span> Market Intelligence &amp; AI Smart Advisor
                        </h2>
                        <p class="tab-subheading">Analisi andamento ETF di mercato globale e algoritmo decisionale dinamico per strategie PAC e PIC</p>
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
                    <!-- Popolato dinamicamente -->
                </div>

                <!-- Cards Decisioni Strategiche (PAC & PIC side-by-side) -->
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 1.5rem; margin-bottom: 2rem;">
                    <!-- Card PAC -->
                    <div class="glass-panel" style="padding: 1.5rem; border-top: 4px solid #6366f1;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                            <h3 style="font-size: 1.2rem; color: #fff; display:flex; align-items:center; gap:8px;">
                                <span>🔄</span> Strategia PAC (Piano Accumulo)
                            </h3>
                            <span id="pac-status-badge" class="section-badge" style="background: rgba(99,102,241,0.2); color: #818cf8; border-color: #6366f1; font-weight:700;">Analisi...</span>
                        </div>
                        <div id="pac-advisor-content" style="font-size: 0.95rem; line-height: 1.6; color: var(--text-dim);">
                            Caricamento raccomandazione PAC...
                        </div>
                    </div>

                    <!-- Card PIC -->
                    <div class="glass-panel" style="padding: 1.5rem; border-top: 4px solid #10b981;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                            <h3 style="font-size: 1.2rem; color: #fff; display:flex; align-items:center; gap:8px;">
                                <span>💰</span> Strategia PIC (Capitale Unico / Lump-Sum)
                            </h3>
                            <span id="pic-status-badge" class="section-badge" style="background: rgba(16,185,129,0.2); color: #34d399; border-color: #10b981; font-weight:700;">Analisi...</span>
                        </div>
                        <div id="pic-advisor-content" style="font-size: 0.95rem; line-height: 1.6; color: var(--text-dim);">
                            Caricamento raccomandazione PIC...
                        </div>
                    </div>
                </div>

                <!-- Checklist Operativa "Cosa Fare Oggi" -->
                <div class="glass-panel" style="padding: 1.5rem; margin-bottom: 2.5rem; background: radial-gradient(circle at top left, rgba(99,102,241,0.08), transparent 70%), var(--bg-card);">
                    <h3 style="font-size: 1.1rem; color: #fff; margin-bottom: 1rem; display:flex; align-items:center; gap:8px;">
                        <span>📋</span> Piano di Azione Operativo per Oggi
                    </h3>
                    <div id="today-action-checklist">
                        <!-- Popolato da JS -->
                    </div>
                </div>

                <!-- ── SEZIONE 2: QUOTAZIONI E PERFORMANCE ETF DI MERCATO (NON IN PORTAFOGLIO) ── -->
                <div class="section-header" style="margin-bottom: 1rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
                    <div>
                        <h2>📊 Andamento ETF di Mercato Globale (Benchmark)</h2>
                        <p style="font-size: 0.85rem; color: var(--text-dim); margin-top: 4px;">Quotazioni in borsa e rendimenti storici dei principali indici di riferimento (non in portafoglio)</p>
                    </div>
                    <div class="timeframe-bar" id="market-etfs-category-filter">
                        <button class="market-cat-btn active" data-cat="all">Tutti gli ETF</button>
                        <button class="market-cat-btn" data-cat="usa">🇺🇸 USA &amp; Tech</button>
                        <button class="market-cat-btn" data-cat="global">🌍 Globali &amp; Emergenti</button>
                        <button class="market-cat-btn" data-cat="europe">🇪🇺 Europa</button>
                        <button class="market-cat-btn" data-cat="bonds">💶 Bond &amp; High Yield</button>
                        <button class="market-cat-btn" data-cat="commodities">🪙 Commodities</button>
                    </div>
                </div>

                <!-- Cards Grid ETF di Mercato -->
                <div class="cards-grid" id="market-etfs-cards-grid" style="margin-bottom: 2rem; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));">
                    <!-- Popolato dinamicamente da app.js -->
                </div>

                <!-- Tabella Comparativa ETF Mercato -->
                <div class="glass-panel table-wrapper" style="margin-bottom: 2rem;">
                    <table id="market-etfs-table">
                        <thead>
                            <tr>
                                <th>Nome ETF / Ticker</th>
                                <th>ISIN</th>
                                <th>Categoria</th>
                                <th>Prezzo Borsa (€)</th>
                                <th>1 Mese %</th>
                                <th>3 Mesi %</th>
                                <th>6 Mesi %</th>
                                <th>1 Anno %</th>
                                <th>Trend / Segnale</th>
                                <th>Link</th>
                            </tr>
                        </thead>
                        <tbody id="market-etfs-table-body">
                            <!-- Popolato da JS -->
                        </tbody>
                    </table>
                </div>
            </div>
        </main>'''

if main_end_old in content:
    content = content.replace(main_end_old, new_tab_content, 1)
    print("4. New tab-etf-market added before </main>")

with open('public/index.html', 'w', encoding='utf-8') as f:
    f.write(content)

print("Updated index.html successfully!")
