import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/index.html', 'r', encoding='utf-8') as f:
    content = f.read()

# Update Section 2 Header in tab-etf-market
old_header_sec2 = """                <!-- ── SEZIONE 2: QUOTAZIONI E PERFORMANCE ETF DI MERCATO (NON IN PORTAFOGLIO) ── -->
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
                </div>"""

new_header_sec2 = """                <!-- ── SEZIONE 2: QUOTAZIONI E PERFORMANCE DEGLI ETF DEL TUO PORTAFOGLIO ── -->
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
                </div>"""

if old_header_sec2 in content:
    content = content.replace(old_header_sec2, new_header_sec2, 1)
    print("Section 2 header in index.html updated successfully!")
else:
    print("old_header_sec2 not found!")

# Also update column headers in market-etfs-table to include Tuo PMC and Profit/Loss
old_table_head = """                        <thead>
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
                        </thead>"""

new_table_head = """                        <thead>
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
                        </thead>"""

if old_table_head in content:
    content = content.replace(old_table_head, new_table_head, 1)
    print("Table headers updated successfully!")

with open('public/index.html', 'w', encoding='utf-8') as f:
    f.write(content)
