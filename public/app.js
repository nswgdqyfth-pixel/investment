/**
 * ODUS-IA :: INVESTMENT AGENT — COMPLETE FINANCIAL & PORTFOLIO DASHBOARD
 */

import { BankEngine, TransactionTypes, WalletTypes, EXPENSE_CATEGORIES, categorizeExpense, calculateInterestProjection, calculateRecordedInterest } from './bankEngine.js';

const GRID = 'rgba(255,255,255,0.04)';
const TICK = '#475569';
const baseFont = { family: 'Inter, sans-serif', size: 12 };

    let currentMarketData = null;
    let portfolioData = null;
    let currentSplitResult = null;
    let allocationChart = null;
    let performanceChart = null;
    let wealthChart = null;
    let commissionsChart = null;
    let idToDelete = null;

    let selectedAccountsYear = String(new Date().getFullYear());
    let selectedAccountsMonth = 'all';

    const ASSETS = ['equity', 'smallcap', 'bond', 'overnight', 'gold'];
    const assetLabels = { equity: 'AZ', bond: 'BO', gold: 'ORO', smallcap: 'SC', overnight: 'OV' };
    const assetThemeColors = { equity: '#6366f1', bond: '#06b6d4', gold: '#f59e0b', smallcap: '#10b981', overnight: '#8b5cf6' };

    const formatEuro = (val) => {
        return new Intl.NumberFormat('it-IT', { 
            style: 'currency', 
            currency: 'EUR',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2 
        }).format(val || 0);
    };

    const formatLots = (val) => {
        if (val === undefined || val === null) return '0';
        const num = parseFloat(val);
        if (isNaN(num)) return val;
        return Number.isInteger(num) ? num.toString() : parseFloat(num.toFixed(3)).toString();
    };

    const dom = {
        assetsGridBpm: document.getElementById('assets-grid-bpm'),
        assetsGridTr: document.getElementById('assets-grid-traderepublic'),
        bpmSummaryBar: document.getElementById('bpm-summary-bar'),
        trSummaryBar: document.getElementById('tr-summary-bar'),
        
        btnAcquista: document.getElementById('btn-acquista'),
        modal: document.getElementById('pac-modal'),
        btnCloseModal: document.getElementById('close-modal'),
        
        step1: document.getElementById('step-1-input'),
        step2: document.getElementById('step-2-loading'),
        step3: document.getElementById('step-3-results'),
        step4: document.getElementById('step-4-success'),
        
        inputAmount: document.getElementById('pac-amount'),
        btnCalcola: document.getElementById('btn-calcola'),
        pacBrokerSelect: document.getElementById('pac-broker-select'),
        
        aiText: document.getElementById('ai-explanation-text'),
        resultsContainer: document.getElementById('allocation-results'),
        
        btnBack: document.getElementById('btn-back'),
        btnConferma: document.getElementById('btn-conferma'),
        btnCloseSuccess: document.getElementById('btn-close-success'),

        historyTable: document.querySelector('#history-table tbody'),

        // Portfolio config elements
        btnConfigPortfolio: document.getElementById('btn-config-portfolio') || document.getElementById('sidebar-config-portfolio'),
        portfolioModal: document.getElementById('portfolio-modal'),
        btnClosePortfolioModal: document.getElementById('close-portfolio-modal'),
        btnSalvaPortfolio: document.getElementById('btn-salva-portfolio'),
        initEquity: document.getElementById('init-equity'),
        initSmallcap: document.getElementById('init-smallcap'),
        initBond: document.getElementById('init-bond'),
        initOvernight: document.getElementById('init-overnight'),
        initGold: document.getElementById('init-gold'),
        initCash: document.getElementById('init-cash'),
        initCommissions: document.querySelector('#init-commissions'),
        
        isinEquity: document.getElementById('isin-equity'),
        isinSmallcap: document.getElementById('isin-smallcap'),
        isinBond: document.getElementById('isin-bond'),
        isinOvernight: document.getElementById('isin-overnight'),
        isinGold: document.getElementById('isin-gold'),
        
        pmcEquity: document.getElementById('pmc-equity'),
        pmcSmallcap: document.getElementById('pmc-smallcap'),
        pmcBond: document.getElementById('pmc-bond'),
        pmcOvernight: document.getElementById('pmc-overnight'),
        pmcGold: document.getElementById('pmc-gold'),

        // Manual Price/Order Commission elements
        manualPriceEquity: document.getElementById('manual-price-equity'),
        manualPriceSmallcap: document.getElementById('manual-price-smallcap'),
        manualPriceBond: document.getElementById('manual-price-bond'),
        manualPriceOvernight: document.getElementById('manual-price-overnight'),
        manualPriceGold: document.getElementById('manual-price-gold'),
        btnToggleManualPrices: document.getElementById('btn-toggle-manual-prices'),
        manualPricesSection: document.getElementById('manual-prices-section'),
        
        s3PriceEquity: document.getElementById('s3-price-equity'),
        s3PriceSmallcap: document.getElementById('s3-price-smallcap'),
        s3PriceBond: document.getElementById('s3-price-bond'),
        s3PriceOvernight: document.getElementById('s3-price-overnight'),
        s3PriceGold: document.getElementById('s3-price-gold'),
        
        s3CommEquity: document.getElementById('s3-comm-equity'),
        s3CommSmallcap: document.getElementById('s3-comm-smallcap'),
        s3CommBond: document.getElementById('s3-comm-bond'),
        s3CommOvernight: document.getElementById('s3-comm-overnight'),
        s3CommGold: document.getElementById('s3-comm-gold'),
        btnRecalculateS3: document.getElementById('btn-recalculate-s3'),
        btnRetryAI: document.getElementById('btn-retry-ai'),
        btnRefreshPacPrices: document.getElementById('btn-refresh-pac-prices-s3'),
        pacLastUpdate: document.getElementById('pac-last-update-s3'),
        orderMonth: document.getElementById('order-month'),
        performanceCanvas: document.getElementById('performanceChart'),
        allocationCanvas: document.getElementById('allocationChart'),
        wealthCanvas: document.getElementById('wealthChart'),
        commissionsCanvas: document.getElementById('commissionsChart'),
        reportTableBody: document.querySelector('#monthly-report-table tbody'),
        currentStep: document.getElementById('current-step'),
        headerInfo: document.getElementById('header-info-summary'),
        btnRefreshMarket: document.getElementById('btn-refresh-market'),
        globalLoader: document.getElementById('global-loader'),

        // Delete confirmation modal
        deleteModal: document.getElementById('delete-modal'),
        cancelDeleteBtn: document.getElementById('cancel-delete'),
        confirmDeleteBtn: document.getElementById('confirm-delete'),

        // Bank transaction modal elements
        bankModal: document.getElementById('modal-bank-transaction'),
        closeBankModal: document.getElementById('close-modal-bank-transaction'),
        cancelBankTx: document.getElementById('btn-cancel-bank-tx'),
        formBankTx: document.getElementById('form-bank-transaction'),
        bankTxTitle: document.getElementById('modal-bank-title'),
        bankTxType: document.getElementById('bank-tx-type'),
        bankSelectSource: document.getElementById('bank-select-source'),
        bankSelectDest: document.getElementById('bank-select-dest'),
        groupSourceWallet: document.getElementById('group-source-wallet'),
        groupDestWallet: document.getElementById('group-dest-wallet'),
        bankTxAmount: document.getElementById('bank-tx-amount'),
        bankTxNote: document.getElementById('bank-tx-note'),
        bankTxDate: document.getElementById('bank-tx-date'),

        // Cashback Trade Republic modal elements
        btnCashbackTr: document.getElementById('btn-cashback-tr'),
        cashbackModal: document.getElementById('cashback-modal'),
        closeCashbackModal: document.getElementById('close-cashback-modal'),
        btnCancelCashback: document.getElementById('btn-cancel-cashback'),
        formCashbackTr: document.getElementById('form-cashback-tr'),
        cashbackAssetSelect: document.getElementById('cashback-asset-select'),
        cashbackAmount: document.getElementById('cashback-amount'),
        cashbackMonth: document.getElementById('cashback-month')
    };

    // ── Tab Navigation ──
    const tabs = document.querySelectorAll('.sidebar-nav li[data-tab]');
    const panels = document.querySelectorAll('.tab-panel');

    function switchTab(tabId) {
        tabs.forEach(t => t.classList.toggle('active', t.dataset.tab === tabId));
        panels.forEach(p => {
            const active = p.id === `tab-${tabId}`;
            p.classList.toggle('active', active);
            p.classList.toggle('hidden', !active);
        });

        const headerActions = document.querySelector('.header-actions');
        const headerInfoBar = document.getElementById('header-info-summary');
        const pageTitle = document.getElementById('page-title');
        const pageSubtitle = document.getElementById('page-subtitle');

        const btnRefreshMarket = document.getElementById('btn-refresh-market');
        const btnAcquista = document.getElementById('btn-acquista');
        const btnCashbackTr = document.getElementById('btn-cashback-tr');
        const btnSendEmail = document.getElementById('btn-send-email');

        if (tabId === 'dashboard') {
            if (pageTitle) pageTitle.innerText = "Agente d'Investimento";
            if (pageSubtitle) pageSubtitle.innerText = "Financial Intelligence & Dynamic Allocation";
            if (headerActions) headerActions.style.display = "flex";
            if (headerInfoBar) headerInfoBar.style.display = "flex";
            if (btnRefreshMarket) btnRefreshMarket.style.display = "inline-block";
            if (btnSendEmail) btnSendEmail.style.display = "inline-block";
            if (btnAcquista) btnAcquista.style.display = "inline-block";
            if (btnCashbackTr) btnCashbackTr.style.display = "inline-block";
        } else if (tabId === 'accounts') {
            if (pageTitle) pageTitle.innerText = "Gestione Conti & Patrimoni";
            if (pageSubtitle) pageSubtitle.innerText = "Panoramica completa dei tuoi conti bancari, wallet e deduzioni fiscali";
            if (headerActions) headerActions.style.display = "flex";
            if (headerInfoBar) headerInfoBar.style.display = "none";
            if (btnRefreshMarket) btnRefreshMarket.style.display = "none";
            if (btnSendEmail) btnSendEmail.style.display = "none";
            if (btnAcquista) btnAcquista.style.display = "none";
            if (btnCashbackTr) btnCashbackTr.style.display = "none";
            renderAccountsView();
        } else if (tabId === 'monthly-history') {
            if (pageTitle) pageTitle.innerText = "Storico Mensile Movimenti";
            if (pageSubtitle) pageSubtitle.innerText = "Registro completo delle entrate, uscite e giroconti bancari";
            if (headerActions) headerActions.style.display = "flex";
            if (headerInfoBar) headerInfoBar.style.display = "none";
            if (btnRefreshMarket) btnRefreshMarket.style.display = "none";
            if (btnSendEmail) btnSendEmail.style.display = "none";
            if (btnAcquista) btnAcquista.style.display = "none";
            if (btnCashbackTr) btnCashbackTr.style.display = "none";
            renderAccountsHistoryView();
        } else if (tabId === 'analytics') {
            if (pageTitle) pageTitle.innerText = "Analisi Portafoglio";
            if (pageSubtitle) pageSubtitle.innerText = "Allocazione, performance ed evoluzione del patrimonio";
            if (headerActions) headerActions.style.display = "flex";
            if (headerInfoBar) headerInfoBar.style.display = "flex";
            if (btnRefreshMarket) btnRefreshMarket.style.display = "none";
            if (btnSendEmail) btnSendEmail.style.display = "none";
            if (btnAcquista) btnAcquista.style.display = "none";
            if (portfolioData && currentMarketData) setTimeout(() => renderCharts(), 50);
        } else if (tabId === 'trend') {
            if (pageTitle) pageTitle.innerText = "Andamento 3M / 6M / 1A";
            if (pageSubtitle) pageSubtitle.innerText = "Analisi dell'evoluzione del patrimonio e dei rendimenti su 3 mesi, 6 mesi e 1 anno";
            if (headerActions) headerActions.style.display = "flex";
            if (headerInfoBar) headerInfoBar.style.display = "flex";
            if (btnRefreshMarket) btnRefreshMarket.style.display = "none";
            if (btnSendEmail) btnSendEmail.style.display = "none";
            if (btnAcquista) btnAcquista.style.display = "none";
            if (btnCashbackTr) btnCashbackTr.style.display = "none";
            setTimeout(() => { renderTrendView(currentTrendTimeframe || '3m'); renderHeldEtfsTrendView(currentHeldEtfsTimeframe || '1m'); }, 50);
        } else if (tabId === 'history') {
            if (pageTitle) pageTitle.innerText = "Storico Ordini PAC";
            if (pageSubtitle) pageSubtitle.innerText = "Registro storico di tutte le esecuzioni PAC";
            if (headerActions) headerActions.style.display = "flex";
            if (headerInfoBar) headerInfoBar.style.display = "none";
            if (btnRefreshMarket) btnRefreshMarket.style.display = "none";
            if (btnSendEmail) btnSendEmail.style.display = "none";
            if (btnAcquista) btnAcquista.style.display = "none";
        } else if (tabId === 'etf-market') {
            if (pageTitle) pageTitle.innerText = "Borsa ETF & Smart Advisor 🤖";
            if (pageSubtitle) pageSubtitle.innerText = "Quotazioni di borsa in tempo reale, analisi di mercato e raccomandazioni PAC/PIC dell'algoritmo";
            if (headerActions) headerActions.style.display = "flex";
            if (headerInfoBar) headerInfoBar.style.display = "flex";
            if (btnRefreshMarket) btnRefreshMarket.style.display = "inline-block";
            if (btnSendEmail) btnSendEmail.style.display = "none";
            if (btnAcquista) btnAcquista.style.display = "none";
            if (btnCashbackTr) btnCashbackTr.style.display = "none";
            setTimeout(() => {
                renderHeldEtfsTrendView(currentHeldEtfsTimeframe || '1m');
                renderMarketEtfsView(currentMarketCategoryFilter || 'all');
                renderSmartAdvisorEngine();
            }, 50);
        } else if (tabId === 'btp-valore') {
            if (pageTitle) pageTitle.innerText = "Simulazione BTP Valore";
            if (pageSubtitle) pageSubtitle.innerText = "Simulatore di rendimento lordo/netto, piano cedole annuali e premio fedeltà";
            if (headerActions) headerActions.style.display = "flex";
            if (headerInfoBar) headerInfoBar.style.display = "none";
            if (btnRefreshMarket) btnRefreshMarket.style.display = "none";
            if (btnSendEmail) btnSendEmail.style.display = "none";
            if (btnAcquista) btnAcquista.style.display = "none";
            if (btnCashbackTr) btnCashbackTr.style.display = "none";
            renderBtpValoreSimulation();
        }
    }

        const btnNavMarketAdvisor = document.getElementById('btn-nav-market-advisor');
    if (btnNavMarketAdvisor) {
        btnNavMarketAdvisor.addEventListener('click', () => {
            switchTab('etf-market');
        });
    }

    const btnGlobalRefresh = document.getElementById('btn-global-refresh');
    if (btnGlobalRefresh) {
        btnGlobalRefresh.addEventListener('click', async () => {
            btnGlobalRefresh.disabled = true;
            btnGlobalRefresh.innerHTML = '↻ Sincronizzazione...';
            try {
                await BankEngine.init();
                await loadAllData();
                renderAccountsView();
                renderAccountsHistoryView();
            } catch (err) {
                console.error("Global refresh error:", err);
            } finally {
                btnGlobalRefresh.disabled = false;
                btnGlobalRefresh.innerHTML = '↻ Aggiorna Dati';
            }
        });
    }

    tabs.forEach(li => {
        li.addEventListener('click', (e) => {
            e.preventDefault();
            const tabId = li.dataset.tab;
            if (tabId === 'config') {
                dom.portfolioModal?.classList.remove('hidden');
                return;
            }
            switchTab(tabId);
        });
    });

    // ── Helper Sync with Oeconomia localStorage ──
    function deductFromOeconomiaWallet(broker, amount, note) {
        try {
            const walletId = (broker === 'traderepublic') ? 'w_tr_main' : 'w_bpm_main';
            // Gli ordini PAC sono giroconti/trasferimenti verso gli investimenti, NON uscite vere (EXPENSE)
            BankEngine.addTransaction({
                walletId,
                destinationWalletId: 'w_pac_main',
                amount: parseFloat(amount),
                type: TransactionTypes.TRANSFER,
                note: note || `Ordine PAC (${broker.toUpperCase()})`
            });
            console.log(`[Bank Engine] Trasferiti ${formatEuro(amount)} dal wallet ${walletId} verso PAC.`);
        } catch (e) {
            console.error("[Bank Engine Error]", e);
        }
    }

    function getApiUrl(endpoint) {
        if (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin.startsWith('http')) {
            return `${window.location.origin}${endpoint}`;
        }
        return `http://localhost:3000${endpoint}`;
    }

    // Load Data
    async function loadAllData() {
        try {
            console.log("Fetching data with getApiUrl and cache busting...");
            const [pRes, mRes] = await Promise.all([
                fetch(getApiUrl(`/api/v2/portfolio?t=${Date.now()}`)).catch(() => null),
                fetch(getApiUrl(`/api/v2/market-data?t=${Date.now()}`)).catch(() => null)
            ]);
            
            if (pRes && pRes.ok) {
                portfolioData = await pRes.json();
            }
            if (mRes && mRes.ok) {
                currentMarketData = await mRes.json();
            }

            // Fallback robusto se l'endpoint server è temporaneamente irraggiungibile
            if (!portfolioData) {
                portfolioData = {
                    bpm: { equity: { lots: 93, isin: 'IE00BK5BQT80', pmc: 151.25 }, bond: { lots: 2083, isin: 'IE00BDBRDM35', pmc: 4.85 }, gold: { lots: 49, isin: 'IE00B4ND3602', pmc: 74.5 }, cash: 0, totalCommissions: 211 },
                    traderepublic: { equity: { lots: 0, isin: 'IE00BK5BQT80', pmc: 0 }, smallcap: { lots: 0, isin: 'IE00BF4RFH31', pmc: 0 }, bond: { lots: 0, isin: 'IE00BDBRDM35', pmc: 0 }, cash: 0, totalCommissions: 0 },
                    history: []
                };
            }

            if (!currentMarketData) {
                currentMarketData = {
                    prices: { equity: 166.28, smallcap: 9.16, bond: 4.8875, overnight: 149.9881, gold: 76.53 },
                    signals: { equity: { trend: 0, vol: 'low' }, smallcap: { trend: 0, vol: 'low' }, bond: { trend: 0, vol: 'low' }, gold: { trend: 0, vol: 'low' } }
                };
            }

            renderDashboard(portfolioData, currentMarketData);
            updateHeaderInfo(portfolioData, currentMarketData);
            renderHistory(portfolioData.history || []);
            renderMonthlyReport();
            
            // Popola immediatamente le sezioni Advisor e Borsa ETF
            try {
                renderHeldEtfsTrendView(currentHeldEtfsTimeframe || '1m');
                renderMarketEtfsView(currentMarketCategoryFilter || 'all');
                renderSmartAdvisorEngine();
            } catch (errAdv) {
                console.error("[Advisor Render Error]", errAdv);
            }
            
            // Pre-fill manual prices
            ASSETS.forEach(a => {
                const cap = a.charAt(0).toUpperCase() + a.slice(1);
                if (dom[`manualPrice${cap}`] && currentMarketData?.prices) {
                    dom[`manualPrice${cap}`].value = currentMarketData.prices[a] || 0;
                }
            });

        } catch (error) {
            console.error("CRITICAL UI ERROR:", error);
        }
    }

    // Helper universale per recuperare la quotazione di mercato dal vivo per singolo asset & broker
    function getAssetPrice(port, a, market) {
        if (a === 'smallcap') {
            const p = market?.isinPrices?.['IE00BF4RFH31'] ?? market?.prices?.smallcap;
            if (p !== undefined && p > 0 && p < 30) return p;
            return 9.16;
        }
        const isin = port?.[a]?.isin;
        if (isin && isin !== 'N/A' && market?.isinPrices?.[isin] !== undefined) {
            return market.isinPrices[isin];
        }
        return market?.prices?.[a] || 0;
    }

    // Helper universale per calcolare la decomposizione look-through globale (BPM + Trade Republic)
    function getDecomposedGlobalAssets(port, mkt) {
        const bPort = port?.bpm || port || {};
        const tPort = port?.traderepublic || { equity: {lots:0}, bond: {lots:0}, gold: {lots:0}, smallcap: {lots:0}, overnight: {lots:0}, cash:0 };

        const bpmEquityVal    = (bPort.equity?.lots || 0) * getAssetPrice(bPort, 'equity', mkt);
        const bpmSmallcapVal  = (bPort.smallcap?.lots || 0) * getAssetPrice(bPort, 'smallcap', mkt);
        const bpmBondVal      = (bPort.bond?.lots || 0) * getAssetPrice(bPort, 'bond', mkt);
        const bpmOvernightVal = (bPort.overnight?.lots || 0) * getAssetPrice(bPort, 'overnight', mkt);
        const bpmGoldVal      = (bPort.gold?.lots || 0) * getAssetPrice(bPort, 'gold', mkt);

        const trEquityVal     = (tPort.equity?.lots || 0) * getAssetPrice(tPort, 'equity', mkt);
        const trSmallcapVal   = (tPort.smallcap?.lots || 0) * getAssetPrice(tPort, 'smallcap', mkt);
        const trBondVal       = (tPort.bond?.lots || 0) * getAssetPrice(tPort, 'bond', mkt);
        const trOvernightVal  = (tPort.overnight?.lots || 0) * getAssetPrice(tPort, 'overnight', mkt);
        const trGoldVal       = (tPort.gold?.lots || 0) * getAssetPrice(tPort, 'gold', mkt);

        const totalEquity    = bpmEquityVal + trEquityVal;
        const totalSmallcap  = bpmSmallcapVal + trSmallcapVal;
        const totalBond      = bpmBondVal + trBondVal;
        const totalOvernight = bpmOvernightVal + trOvernightVal;
        const totalGold      = bpmGoldVal + trGoldVal;
        const totalCash      = (bPort.cash || 0) + (tPort.cash || 0);

        const totalInvested  = totalEquity + totalSmallcap + totalBond + totalOvernight + totalGold + totalCash;

        return {
            equity: totalEquity,
            smallcap: totalSmallcap,
            bond: totalBond,
            overnight: totalOvernight,
            gold: totalGold,
            cash: totalCash,
            totalInvested
        };
    }

    // ── Header Globale (Totale tra BPM e Trade Republic + Conti) ──
    function updateHeaderInfo(portfolio, market) {
        if (!portfolio || !market || !dom.headerInfo) return;

        const bpmPort = portfolio.bpm || portfolio;
        const trPort = portfolio.traderepublic || { equity: {lots:0}, bond: {lots:0}, gold: {lots:0}, smallcap: {lots:0}, overnight: {lots:0}, cash:0, totalCommissions:0 };

        let totalCurrent = (bpmPort.cash || 0) + (trPort.cash || 0);
        let totalInitial = (bpmPort.cash || 0) + (trPort.cash || 0);

        ASSETS.forEach(a => {
            const bpmPrice = getAssetPrice(bpmPort, a, market);
            const trPrice = getAssetPrice(trPort, a, market);

            const bpmLots = bpmPort[a]?.lots ?? 0;
            const bpmPmc = bpmPort[a]?.pmc ?? 0;
            const trLots = trPort[a]?.lots ?? 0;
            const trPmc = trPort[a]?.pmc ?? 0;

            totalCurrent += (bpmLots * bpmPrice) + (trLots * trPrice);
            totalInitial += (bpmLots * bpmPmc) + (trLots * trPmc);
        });

        const allCommissions = parseFloat(bpmPort.totalCommissions || 0) + parseFloat(trPort.totalCommissions || 0);
        const grossPnL = totalCurrent - totalInitial;
        const grossPercPnL = totalInitial > 0 ? (grossPnL / totalInitial) * 100 : 0;
        const netPnL = grossPnL - allCommissions;
        const percPnL = totalInitial > 0 ? (netPnL / totalInitial) * 100 : 0;
        const lastUpdateFormatted = formatMarketUpdate(market);

        const globalDecomposed = getDecomposedGlobalAssets(portfolio, market);

        const balancePills = ASSETS.map(a => {
            const val = globalDecomposed[a] || 0;
            const pct = globalDecomposed.totalInvested > 0 ? (val / globalDecomposed.totalInvested * 100).toFixed(1) : '0.0';
            if (parseFloat(pct) < 0.1) return '';
            const themeColor = assetThemeColors[a] || '#6366f1';
            return `<span style="display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:20px;padding:4px 12px;font-family:var(--mono);font-size:0.8rem;" title="${assetLabels[a]}: ${formatEuro(val)} (${pct}%)">
                <span style="width:8px;height:8px;border-radius:50%;background:${themeColor};display:inline-block;box-shadow: 0 0 8px ${themeColor};"></span>
                <strong style="color:${themeColor}">${assetLabels[a]}</strong>
                <span style="color:#fff;font-weight:700;">${pct}%</span>
            </span>`;
        }).join('');

        const wallets = BankEngine.getWallets();
        const transactions = BankEngine.getTransactions();
        const netWorth = BankEngine.calculateNetWorth(wallets, transactions);
        const cashFlow = BankEngine.calculateCashFlow(transactions);
        const globalTotal = netWorth.availableLiquidity + totalCurrent;
        const totalAccountFees = cashFlow.totalAccountFees || 0;

        // Interessi/coupon reali: stesso criterio dell'analisi dettagliata sottostante.
        const totalInterestEarned = calculateRecordedInterest(transactions);
        const interestProjectionHdr = calculateInterestProjection(wallets, transactions);
        const interestDeltaHdr = totalInterestEarned - interestProjectionHdr.toDate; // positivo = battuto il teorico

        dom.headerInfo.innerHTML = `
            <div style="display: flex; width: 100%; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1.25rem; padding: 0.4rem 0;">
                <div style="display: flex; gap: 1.75rem; align-items: center; flex-wrap: wrap;">
                    <div>
                        <span style="font-size: 0.7rem; color: #10b981; text-transform: uppercase; letter-spacing: 1px; display: block; margin-bottom: 3px; font-weight: 700;">💎 Patrimonio Netto Globale</span>
                        <strong style="font-size: 1.6rem; color: #fff; font-weight: 800; font-family: var(--mono); background: linear-gradient(90deg, #10b981, #60a5fa); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">${formatEuro(globalTotal)}</strong>
                    </div>
                    <div>
                        <span style="font-size: 0.7rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 1px; display: block; margin-bottom: 3px;">💧 Liquidità Conti</span>
                        <strong style="font-size: 1.35rem; color: #10b981; font-weight: 700; font-family: var(--mono);">${formatEuro(netWorth.availableLiquidity)}</strong>
                    </div>
                    <div>
                        <span style="font-size: 0.7rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 1px; display: block; margin-bottom: 3px;">📈 Investito PAC</span>
                        <strong style="font-size: 1.35rem; color: #60a5fa; font-weight: 700; font-family: var(--mono);">${formatEuro(totalCurrent)}</strong>
                    </div>
                    <div>
                        <span style="font-size: 0.7rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 1px; display: block; margin-bottom: 3px;" title="Somma dei guadagni in conto capitale dei singoli titoli">P&amp;L Lordo Titoli</span>
                        <strong style="font-size: 1.35rem; font-family: var(--mono); font-weight: 700;" class="${grossPnL >= 0 ? 'positive' : 'negative'}">${grossPnL >= 0 ? '+' : ''}${formatEuro(grossPnL)} (${grossPercPnL.toFixed(2)}%)</strong>
                    </div>
                    <div>
                        <span style="font-size: 0.7rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 1px; display: block; margin-bottom: 3px;" title="Net P&L = P&L Lordo (${formatEuro(grossPnL)}) - Commissioni (${formatEuro(allCommissions)})">Net P&amp;L (dopo comm.)</span>
                        <strong style="font-size: 1.35rem; font-family: var(--mono); font-weight: 700;" class="${netPnL >= 0 ? 'positive' : 'negative'}">${netPnL >= 0 ? '+' : ''}${formatEuro(netPnL)} (${percPnL.toFixed(2)}%)</strong>
                    </div>
                    <div class="clickable-commissions" onclick="(document.getElementById('btn-config-portfolio') || document.getElementById('sidebar-config-portfolio')).click()" title="Clicca per modificare commissioni" style="cursor: pointer; background: rgba(255,255,255,0.03); border: 1px dashed rgba(255,255,255,0.15); padding: 6px 14px; border-radius: 10px; transition: background 0.2s;">
                        <span style="font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 1px; display: block;">Commissioni ✏️</span>
                        <strong style="font-size: 1.15rem; color: #fff; font-family: var(--mono);">${formatEuro(allCommissions)}</strong>
                    </div>
                    ${totalAccountFees > 0 ? `
                    <div title="Totale costi fissi conti: bollo, giacienza, PAC fee, canoni" style="background: rgba(239,68,68,0.06); border: 1px dashed rgba(239,68,68,0.3); padding: 6px 14px; border-radius: 10px;">
                        <span style="font-size: 0.68rem; color: #ef4444; text-transform: uppercase; letter-spacing: 1px; display: block;">💸 Costi Conto</span>
                        <strong style="font-size: 1.15rem; color: #ef4444; font-family: var(--mono);">-${formatEuro(totalAccountFees)}</strong>
                    </div>` : ''}
                    ${totalInterestEarned > 0 ? `
                    <div title="Interessi reali accumulati da tutte le transazioni INTEREST registrate" style="background: rgba(16,185,129,0.06); border: 1px dashed rgba(16,185,129,0.3); padding: 6px 14px; border-radius: 10px;">
                        <span style="font-size: 0.68rem; color: #10b981; text-transform: uppercase; letter-spacing: 1px; display: block;">📈 Interessi Maturati</span>
                        <strong style="font-size: 1.15rem; color: #10b981; font-family: var(--mono);">+${formatEuro(totalInterestEarned)}</strong>
                    </div>` : ''}
                    <div title="Delta: interessi e cedole reali registrati vs stima storica pro-rata netta. Per i conti usa il saldo di ogni giorno ricostruito dalle operazioni; teorico annuo netto corrente: ${formatEuro(interestProjectionHdr.accountAnnual)} interessi conti (al netto del 26%) + ${formatEuro(interestProjectionHdr.btpAnnual)} cedole BTP nette." style="background: rgba(245,158,11,0.06); border: 1px dashed rgba(245,158,11,0.3); padding: 6px 14px; border-radius: 10px;">
                        <span style="font-size: 0.68rem; color: #f59e0b; text-transform: uppercase; letter-spacing: 1px; display: block;">⚡ Δ Reale/Teorico</span>
                        <strong style="font-size: 1.15rem; color: ${interestDeltaHdr >= 0 ? '#10b981' : '#ef4444'}; font-family: var(--mono);">${interestDeltaHdr >= 0 ? '+' : ''}${formatEuro(interestDeltaHdr)}</strong>
                    </div>
                </div>

                <div style="display: flex; align-items: center; gap: 1rem; flex-wrap: wrap;">
                    <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">${balancePills}</div>
                    <span class="update-time" style="font-size: 0.8rem; background: rgba(99,102,241,0.12); border: 1px solid rgba(99,102,241,0.25); padding: 5px 12px; border-radius: 20px; color: var(--accent); font-weight: 600;">${lastUpdateFormatted}</span>
                </div>
            </div>
        `;
    }

    function formatMarketUpdate(market) {
        const lastUpdateVal = market?.lastUpdate || market?.marketData?.lastUpdate;
        if (lastUpdateVal) {
            const dateObj = new Date(lastUpdateVal);
            const day = String(dateObj.getDate()).padStart(2, '0');
            const month = String(dateObj.getMonth() + 1).padStart(2, '0');
            const hours = String(dateObj.getHours()).padStart(2, '0');
            const minutes = String(dateObj.getMinutes()).padStart(2, '0');
            return `Aggiornato: ${day}/${month} ${hours}:${minutes}`;
        }
        return 'Ultimo Prezzo';
    }

    // ── Render Dashboard (Portafoglio BPM vs Portafoglio Trade Republic) ──
    function renderDashboard(portfolio, market) {
        if (!portfolio || !market) return;
        
        const bpmPort = portfolio.bpm || portfolio;
        const trPort = portfolio.traderepublic || { equity: {lots:0}, bond: {lots:0}, gold: {lots:0}, smallcap: {lots:0}, overnight: {lots:0}, cash:0, totalCommissions:0 };

        const assetsInfo = {
            equity: { name: 'Azionario Globale (VWCE)', icon: '🌍' },
            smallcap: { name: 'iShares World Small Cap (IUSN)', icon: '🌱' },
            bond: { name: 'Obbligazionario (AGGH)', icon: '📜' },
            overnight: { name: 'Overnight Rate (XEON)', icon: '🌙' },
            gold: { name: 'Oro Fisico (SGLD)', icon: '🏆' }
        };

        const assetThemeColors = {
            equity: '#6366f1',
            bond: '#06b6d4',
            gold: '#f59e0b',
            smallcap: '#10b981',
            overnight: '#8b5cf6'
        };

        const lastUpdateFormatted = formatMarketUpdate(market);

        const defaultIsins = {
            bpm: {
                equity: 'IE00BK5BQT80',
                bond: 'IE00BDBRDM35',
                gold: 'IE00B4ND3602'
            },
            traderepublic: {
                equity: 'IE00BK5BQT80',
                bond: 'IE00BDBRDM35',
                smallcap: 'IE00BF4RFH31'
            }
        };

        // Helper rendering cards for a specific broker
        function renderBrokerSection(port, containerEl, summaryBarEl, brokerKey = 'bpm') {
            if (!containerEl) return;
            containerEl.innerHTML = '';

            let portCurrent = 0;
            let portInitial = 0;
            let activeCardsCount = 0;

            ASSETS.forEach(a => {
                const lots = port[a]?.lots ?? 0;
                const pmc = port[a]?.pmc ?? 0;
                let isin = port[a]?.isin && port[a]?.isin !== 'N/A' ? port[a].isin : defaultIsins[brokerKey]?.[a] || 'N/A';
                if (a === 'smallcap') isin = 'IE00BF4RFH31';
                
                const price = getAssetPrice(port, a, market);
                
                const curVal = lots * price;
                const initVal = lots * pmc;
                portCurrent += curVal;
                portInitial += initVal;

                // Filtro rigoroso: solo asset destinati a ciascun conto
                let isAllowed = lots > 0;
                if (brokerKey === 'traderepublic') {
                    if (a === 'equity' || a === 'bond' || a === 'smallcap') isAllowed = true;
                } else {
                    if (a === 'equity' || a === 'bond' || a === 'gold') isAllowed = true;
                }

                if (!isAllowed) return;

                activeCardsCount++;
                const gainVal = curVal - initVal;
                const gainSign = gainVal >= 0 ? '+' : '';
                const perf = initVal > 0 ? ((curVal - initVal) / initVal * 100).toFixed(2) : "0.00";
                const perfClass = gainVal >= 0 ? 'positive' : 'negative';
                const signal = market.signals?.[a] || { trend: 0, vol: 'N/A', dd: 'N/A' };

                const trendHtml = signal.trend > 0 ? '<span class="signal-value positive" style="color:#10b981; font-weight:700;">↑ Bullish</span>' : 
                                  signal.trend < 0 ? '<span class="signal-value negative" style="color:#ef4444; font-weight:700;">↓ Bearish</span>' :
                                  '<span class="signal-value" style="color:var(--text-dim);">→ Neutral</span>';
                
                const volValue = signal.vol?.toLowerCase() || 'n/a';
                const volClass = volValue === 'low' ? 'positive' : volValue === 'high' ? 'negative' : '';

                const themeColor = assetThemeColors[a] || '#6366f1';
                let displayName = assetsInfo[a].name;
                if (a === 'equity') {
                    if (isin === 'IE00BMVB5R75') displayName = 'Vanguard LifeStrategy 80% (VNGA80)';
                    else if (isin === 'IE00BMVB5890') displayName = 'Vanguard ESG Global All Cap (V3AA)';
                    else if (isin === 'IE00B4L5Y983') displayName = 'Azionario World (SWDA)';
                }
                if (a === 'smallcap') {
                    displayName = 'iShares MSCI World Small Cap (IUSN)';
                }

                const card = document.createElement('div');
                card.className = `asset-card`;
                card.style.cssText = `border-top: 3px solid ${themeColor}; background: linear-gradient(180deg, rgba(255,255,255,0.02) 0%, rgba(13,15,24,0.95) 100%);`;
                card.innerHTML = `
                    <div class="card-header" style="padding: 1.25rem; border-bottom: 1px solid rgba(255,255,255,0.06); display: flex; justify-content: space-between; align-items: flex-start;">
                        <div class="asset-meta" style="display: flex; align-items: center; gap: 12px;">
                            <div class="asset-icon" style="width: 44px; height: 44px; border-radius: 12px; background: ${themeColor}1a; border: 1px solid ${themeColor}44; display: flex; align-items: center; justify-content: center; font-size: 1.5rem;">
                                ${assetsInfo[a].icon}
                            </div>
                            <div class="asset-titles">
                                <h3 style="font-size: 1.05rem; font-weight: 700; color: #fff; margin: 0;">${displayName}</h3>
                                <div style="display: flex; align-items: center; gap: 6px; margin-top: 4px; flex-wrap: wrap;">
                                    <span class="isin-text" style="font-size: 0.72rem; color: var(--text-dim); font-family: var(--mono); background: rgba(255,255,255,0.05); padding: 2px 6px; border-radius: 4px;">${isin}</span>
                                    ${isin && isin !== 'N/A' ? `<a href="https://www.justetf.com/it/etf-profile.html?isin=${isin}" target="_blank" rel="noopener noreferrer" class="justetf-link-btn" title="Vedi andamento e dati su JustETF (${isin})">🔍 JustETF ↗</a>` : ''}
                                </div>
                            </div>
                        </div>
                        <div class="price-info" style="text-align: right;">
                            <span class="price-val" style="font-size: 1.3rem; font-weight: 800; color: #fff; font-family: var(--mono);">${price > 0 ? formatEuro(price) : 'N/D'}</span>
                            <span class="price-label" style="font-size: 0.7rem; color: var(--text-dim); text-transform: uppercase; margin-top: 2px; display: block;">${lastUpdateFormatted}</span>
                        </div>
                    </div>

                    <div class="card-stats" style="padding: 1.25rem; display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; border-bottom: 1px solid rgba(255,255,255,0.06); background: rgba(0,0,0,0.15);">
                        <div class="c-stat">
                            <span class="c-label" style="font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 4px;">Quantità</span>
                            <span class="c-value" style="font-size: 1.1rem; font-weight: 700; color: #fff; font-family: var(--mono);">${formatLots(lots)} <span style="font-size: 0.7rem; color: var(--text-dim);">lotti</span></span>
                        </div>
                        <div class="c-stat">
                            <span class="c-label" style="font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 4px;">Posizione</span>
                            <span class="c-value" style="font-size: 1.1rem; font-weight: 700; color: ${themeColor}; font-family: var(--mono);">${formatEuro(curVal)}</span>
                        </div>
                        <div class="c-stat">
                            <span class="c-label" style="font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 4px;">Performance</span>
                            <span class="c-value ${perfClass}" style="font-size: 0.85rem; font-weight: 700; font-family: var(--mono); padding: 3px 8px; border-radius: 6px; display: inline-block; background: ${gainVal >= 0 ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)'}; border: 1px solid ${gainVal >= 0 ? '#10b981' : '#ef4444'}; color: ${gainVal >= 0 ? '#10b981' : '#ef4444'};">
                                ${perf >= 0 ? '+' : ''}${perf}% <span style="font-size: 0.78rem; opacity: 0.95; font-weight: 600;">(${gainSign}${formatEuro(gainVal)})</span>
                            </span>
                        </div>
                    </div>

                    <div class="card-footer-signals" style="padding: 0.85rem 1.25rem; display: flex; justify-content: space-between; align-items: center; background: rgba(0,0,0,0.3);">
                        <div class="s-item" style="display:flex; align-items:center; gap:6px;">
                            <span class="s-label" style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase;">TREND:</span>
                            ${trendHtml}
                        </div>
                        <div class="s-item" style="display:flex; align-items:center; gap:6px;">
                            <span class="s-label" style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase;">VOL:</span>
                            <span class="signal-value ${volClass}" style="font-size: 0.75rem; font-weight: 700; font-family: var(--mono); padding: 2px 6px; border-radius: 4px; background: rgba(255,255,255,0.05);">${volValue.toUpperCase()}</span>
                        </div>
                        <div class="s-item" style="display:flex; align-items:center; gap:6px;">
                            <span class="s-label" style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase;">DD:</span>
                            <span class="signal-value" style="font-size: 0.75rem; font-weight: 600; color: var(--text-dim);">${signal.dd || 'N/A'}</span>
                        </div>
                    </div>
                `;
                containerEl.appendChild(card);
            });

            if (activeCardsCount === 0) {
                containerEl.innerHTML = `
                    <div class="glass-panel empty-portfolio-card" style="grid-column: 1/-1; padding: 2.5rem; text-align: center; border: 1px dashed rgba(255,255,255,0.15); border-radius: 18px; background: rgba(255,255,255,0.02);">
                        <div style="font-size: 3rem; margin-bottom: 0.75rem;">📈</div>
                        <h3 style="font-size: 1.25rem; font-weight: 700; margin-bottom: 0.5rem; color: #fff;">Area Investimenti Pronta</h3>
                        <p style="color: var(--text-dim); font-size: 0.9rem; max-width: 500px; margin: 0 auto;">Nessun asset attivo. Quando eseguirai un ordine PAC selezionando questo conto, gli asset appariranno automaticamente qui.</p>
                    </div>
                `;
            }

            const grossPnl = portCurrent - portInitial;
            const pnl = grossPnl - (parseFloat(port.totalCommissions) || 0);
            const grossPnlPct = portInitial > 0 ? (grossPnl / portInitial) * 100 : 0;
            const pnlPct = portInitial > 0 ? (pnl / portInitial) * 100 : 0;

            const targetPillsForBroker = {
                traderepublic: [
                    { key: 'equity', label: 'AZ', pct: '50.0', color: assetThemeColors['equity'] },
                    { key: 'smallcap', label: 'SC', pct: '10.0', color: assetThemeColors['smallcap'] },
                    { key: 'bond', label: 'BO', pct: '35.0', color: assetThemeColors['bond'] }
                ],
                bpm: [
                    { key: 'equity', label: 'AZ', pct: '50.0', color: assetThemeColors['equity'] },
                    { key: 'smallcap', label: 'SC', pct: '10.0', color: assetThemeColors['smallcap'] },
                    { key: 'bond', label: 'BO', pct: '35.0', color: assetThemeColors['bond'] },
                    { key: 'gold', label: 'ORO', pct: '5.0', color: assetThemeColors['gold'] }
                ]
            };

            let brokerPills = '';
            if (portCurrent > 0) {
                brokerPills = ASSETS.map(a => {
                    const lots = port[a]?.lots ?? 0;
                    const price = getAssetPrice(port, a, market);
                    const val = lots * price;
                    const pct = (val / portCurrent * 100).toFixed(1);
                    if (parseFloat(pct) < 0.1) return '';
                    const themeColor = assetThemeColors[a] || '#6366f1';
                    return `<span style="display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:20px;padding:4px 10px;font-family:var(--mono);font-size:0.78rem;">
                        <span style="width:7px;height:7px;border-radius:50%;background:${themeColor};display:inline-block;box-shadow: 0 0 6px ${themeColor};"></span>
                        <strong style="color:${themeColor}">${assetLabels[a]}</strong>
                        <span style="color:#fff;font-weight:700;">${pct}%</span>
                    </span>`;
                }).join('');
            } else {
                const pillsDef = targetPillsForBroker[brokerKey] || targetPillsForBroker['bpm'];
                brokerPills = pillsDef.map(p => {
                    return `<span style="display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:20px;padding:4px 10px;font-family:var(--mono);font-size:0.78rem;" title="Target Allocazione">
                        <span style="width:7px;height:7px;border-radius:50%;background:${p.color};display:inline-block;box-shadow: 0 0 6px ${p.color};"></span>
                        <strong style="color:${p.color}">${p.label}</strong>
                        <span style="color:#fff;font-weight:700;">${p.pct}%</span>
                    </span>`;
                }).join('');
            }

            if (summaryBarEl) {
                summaryBarEl.innerHTML = `
                    <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; width:100%;">
                        <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
                            <span style="font-size: 0.85rem; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); padding: 5px 14px; border-radius: 12px; color: var(--text-dim);">
                                Valore Titoli: <strong style="color: #fff;">${formatEuro(portCurrent)}</strong>
                            </span>
                            ${port.cash > 0 ? `
                            <span style="font-size: 0.85rem; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); padding: 5px 14px; border-radius: 12px; color: var(--text-dim);">
                                Liquidità (Cash): <strong style="color: #fff;">${formatEuro(port.cash)}</strong>
                            </span>` : ''}
                            <span style="font-size: 0.85rem; background: ${grossPnl >= 0 ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)'}; border: 1px solid ${grossPnl >= 0 ? '#10b981' : '#ef4444'}; padding: 5px 14px; border-radius: 12px;" title="Somma guadagni individuali dei titoli">
                                P&amp;L Lordo: <strong class="${grossPnl >= 0 ? 'positive' : 'negative'}">${grossPnl >= 0 ? '+' : ''}${formatEuro(grossPnl)} (${grossPnlPct.toFixed(2)}%)</strong>
                            </span>
                            <span style="font-size: 0.85rem; background: ${pnl >= 0 ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)'}; border: 1px solid ${pnl >= 0 ? '#10b981' : '#ef4444'}; padding: 5px 14px; border-radius: 12px;" title="P&L Netto = P&L Lordo (${formatEuro(grossPnl)}) - Commissioni (${formatEuro(port.totalCommissions || 0)})">
                                P&amp;L Netto: <strong class="${pnl >= 0 ? 'positive' : 'negative'}">${pnl >= 0 ? '+' : ''}${formatEuro(pnl)} (${pnlPct.toFixed(2)}%)</strong>
                            </span>
                            <span style="font-size: 0.85rem; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); padding: 5px 14px; border-radius: 12px; color: var(--text-dim);">
                                Commissioni: <strong style="color: #fff;">${formatEuro(port.totalCommissions || 0)}</strong>
                            </span>
                        </div>
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                            ${brokerPills}
                        </div>
                    </div>
                `;
            }

            return { portCurrent, portInitial };
        }

        renderBrokerSection(bpmPort, dom.assetsGridBpm, dom.bpmSummaryBar, 'bpm');
        renderBrokerSection(trPort, dom.assetsGridTr, dom.trSummaryBar, 'traderepublic');

        renderDashboardAccountsSummary();

        updateHeaderInfo(portfolio, market);
        renderAllocationBalance(portfolio, market);
    }

    function refreshAccountDependentDashboard() {
        if (!portfolioData || !currentMarketData) return;
        updateHeaderInfo(portfolioData, currentMarketData);
        renderDashboardAccountsSummary();
    }

    function renderDashboardAccountsSummary() {
        const container = document.getElementById('dashboard-accounts-summary-content');
        if (!container) return;

        const accounts = BankEngine.getAccounts();

        let cardsHtml = '';
        accounts.forEach(acc => {
            acc.wallets.forEach(w => {
                const isCreditCard = w.type === WalletTypes.CREDIT_CARD;
                cardsHtml += `
                    <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-left: 3px solid ${acc.color}; border-radius: 12px; padding: 12px 16px; display: flex; flex-direction: column; justify-content: space-between;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
                            <span style="font-size: 0.8rem; font-weight: 600; color: #fff; display:flex; align-items:center; gap: 6px;">
                                <span>${acc.icon}</span> ${w.name}
                            </span>
                            <span style="font-size:0.68rem; color:var(--text-dim);">${acc.name}</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:baseline;">
                            <strong style="font-size: 1.15rem; color: ${w.balance < 0 ? '#ef4444' : acc.color}; font-family: var(--mono);">${formatEuro(w.balance)}</strong>
                            ${isCreditCard ? '<span style="font-size:0.65rem; color:#ec4899;">Estratto il 15</span>' : w.interestRate > 0 ? `<span style="font-size:0.65rem; color:#10b981;">${w.interestRate}% annuo</span>` : ''}
                        </div>
                    </div>
                `;
            });
        });

        container.innerHTML = `
            <div class="glass-panel" style="padding: 1.25rem; background: linear-gradient(135deg, rgba(255,255,255,0.02) 0%, rgba(16,185,129,0.03) 100%); border-top: 3px solid #10b981;">
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px;">
                    ${cardsHtml}
                </div>
            </div>
        `;
    }

    // ── Bilanciamento Portafoglio (Modello Target 60% Azioni - 35% Bond - 5% Oro) ──
    const ALLOCATION_TARGETS = {
        equity:    { label: 'Azionario',  short: 'EQ',  color: '#6366f1', target: 0.50 },
        smallcap:  { label: 'Small Cap',   short: 'SC',  color: '#10b981', target: 0.10 },
        bond:      { label: 'Bond',        short: 'BO',  color: '#06b6d4', target: 0.35 },
        gold:      { label: 'Oro',         short: 'GO',  color: '#f59e0b', target: 0.05 },
        overnight: { label: 'Overnight',   short: 'OV',  color: '#8b5cf6', target: 0.00 }
    };

    function renderSingleBrokerBalance(port, market, config) {
        const { totalEl, barEl, legendEl, vsTargetEl, targets, allowedAssets, defaultAssetNames } = config;
        if (!barEl || !legendEl) return;

        let total = port.cash || 0;
        allowedAssets.forEach(a => {
            const lots = port[a]?.lots || 0;
            const price = getAssetPrice(port, a, market);
            total += lots * price;
        });

        if (totalEl) totalEl.textContent = `Totale: ${formatEuro(total)}`;
        const calcTotal = total || 1;

        const items = allowedAssets.map(a => {
            const lots = port[a]?.lots || 0;
            const price = getAssetPrice(port, a, market);
            const val = lots * price;
            const pct = val / calcTotal;
            const target = targets[a] || 0;
            const meta = ALLOCATION_TARGETS[a] || { label: a, color: '#64748b' };
            const label = defaultAssetNames?.[a] || meta.label;
            return { id: a, val, pct, target, color: meta.color, label };
        });

        barEl.innerHTML = items.map(item => {
            const pct100 = (item.pct * 100).toFixed(1);
            if (parseFloat(pct100) < 0.1) return '';
            return `<div class="bar-segment" style="width: ${pct100}%; background-color: ${item.color};" title="${item.label}: ${formatEuro(item.val)} (${pct100}%)"></div>`;
        }).join('');

        legendEl.innerHTML = items.filter(i => (i.pct * 100) >= 0.1 || i.target > 0).map(item => {
            const pct100 = (item.pct * 100).toFixed(1);
            return `
                <div class="legend-item-pill">
                    <span class="legend-dot" style="background-color: ${item.color};"></span>
                    <span class="legend-name">${item.label}</span>
                    <span class="legend-val">${formatEuro(item.val)}</span>
                    <span class="legend-pct">${pct100}%</span>
                </div>
            `;
        }).join('');

        if (vsTargetEl) {
            vsTargetEl.innerHTML = items.filter(i => i.target > 0 || i.pct > 0.01).map(item => {
                const actualPct = (item.pct * 100).toFixed(1);
                const targetPct = (item.target * 100).toFixed(1);
                const diff      = (item.pct - item.target) * 100;
                const diffEuro  = item.val - (calcTotal * item.target);
                const diffEuroSign = diffEuro >= 0 ? '+' : '';
                const diffStr   = (diff >= 0 ? '+' : '') + diff.toFixed(1) + '%';
                const statusCls = Math.abs(diff) <= 3 ? 'neutral' : diff > 0 ? 'positive' : 'negative';

                return `
                    <div class="vs-target-row">
                        <span class="vs-name">${item.label}</span>
                        <div class="vs-bar-track">
                            <div class="vs-bar-actual" style="width: ${Math.min(100, actualPct)}%; background: ${item.color};"></div>
                            <div class="vs-target-line" style="left: ${Math.min(100, targetPct)}%;" title="Target: ${targetPct}%"></div>
                        </div>
                        <span class="vs-nums">${actualPct}% / target ${targetPct}%</span>
                        <span class="vs-diff ${statusCls}">${diffStr} (${diffEuroSign}${formatEuro(diffEuro)})</span>
                    </div>
                `;
            }).join('');
        }
    }

    function renderAllocationBalance(portfolio, market) {
        const bpmPort = portfolio.bpm || portfolio;
        const trPort = portfolio.traderepublic || { equity: {lots:0}, bond: {lots:0}, gold: {lots:0}, smallcap: {lots:0}, overnight: {lots:0}, cash:0 };

        // 1. Render BPM (Target 60% Azioni / 35% Bond / 5% Oro)
        renderSingleBrokerBalance(bpmPort, market, {
            totalEl: document.getElementById('balance-bpm-total') || document.getElementById('balance-total-value'),
            barEl: document.getElementById('balance-bpm-bar') || document.getElementById('balance-stacked-bar'),
            legendEl: document.getElementById('balance-bpm-legend') || document.getElementById('balance-legend'),
            vsTargetEl: document.getElementById('balance-bpm-vs-target') || document.getElementById('balance-vs-target'),
            targets: { equity: 0.60, bond: 0.35, gold: 0.05 },
            allowedAssets: ['equity', 'bond', 'gold'],
            defaultAssetNames: { equity: 'Azionario (VWCE)', bond: 'Bond (AGGH)', gold: 'Oro (SGLN)' }
        });

        // 2. Render Trade Republic (Target 50% Azioni Core / 10% Small Cap / 35% Bond / 5% Oro)
        renderSingleBrokerBalance(trPort, market, {
            totalEl: document.getElementById('balance-tr-total'),
            barEl: document.getElementById('balance-tr-bar'),
            legendEl: document.getElementById('balance-tr-legend'),
            vsTargetEl: document.getElementById('balance-tr-vs-target'),
            targets: { equity: 0.50, smallcap: 0.10, bond: 0.35, gold: 0.05 },
            allowedAssets: ['equity', 'smallcap', 'bond'],
            defaultAssetNames: { equity: 'Azionario (VWCE)', smallcap: 'Small Cap (IUSN)', bond: 'Bond (AGGH)' }
        });

        // 3. Render Bilanciamento Globale Consolidato (BPM + Trade Republic)
        const globalDecomposed = getDecomposedGlobalAssets(portfolio, market);
        const globalTotal = globalDecomposed.totalInvested || 1;
        
        const globalConfig = {
            totalEl: document.getElementById('balance-global-total'),
            barEl: document.getElementById('balance-global-bar'),
            legendEl: document.getElementById('balance-global-legend'),
            vsTargetEl: document.getElementById('balance-global-vs-target'),
            targets: { equity: 0.50, smallcap: 0.10, bond: 0.35, gold: 0.05 },
            allowedAssets: ['equity', 'smallcap', 'bond', 'gold'],
            defaultAssetNames: { equity: 'Azionario (VWCE)', smallcap: 'Small Cap (IUSN)', bond: 'Obbligazionario (AGGH)', gold: 'Oro Fisico (SGLD)' }
        };

        if (globalConfig.barEl && globalConfig.legendEl) {
            if (globalConfig.totalEl) globalConfig.totalEl.textContent = `Totale: ${formatEuro(globalDecomposed.totalInvested)}`;

            const items = globalConfig.allowedAssets.map(a => {
                const val = globalDecomposed[a] || 0;
                const pct = val / globalTotal;
                const target = globalConfig.targets[a] || 0;
                const meta = ALLOCATION_TARGETS[a] || { label: a, color: '#64748b' };
                const label = globalConfig.defaultAssetNames?.[a] || meta.label;
                return { id: a, val, pct, target, color: meta.color, label };
            });

            globalConfig.barEl.innerHTML = items.map(item => {
                const pct100 = (item.pct * 100).toFixed(1);
                if (parseFloat(pct100) < 0.1) return '';
                return `<div class="bar-segment" style="width: ${pct100}%; background-color: ${item.color};" title="${item.label}: ${formatEuro(item.val)} (${pct100}%)"></div>`;
            }).join('');

            globalConfig.legendEl.innerHTML = items.filter(i => (i.pct * 100) >= 0.1 || i.target > 0).map(item => {
                const pct100 = (item.pct * 100).toFixed(1);
                return `
                    <div class="legend-item-pill">
                        <span class="legend-dot" style="background-color: ${item.color};"></span>
                        <span class="legend-name">${item.label}</span>
                        <span class="legend-val">${formatEuro(item.val)}</span>
                        <span class="legend-pct">${pct100}%</span>
                    </div>
                `;
            }).join('');

            if (globalConfig.vsTargetEl) {
                globalConfig.vsTargetEl.innerHTML = items.filter(i => i.target > 0 || i.pct > 0.01).map(item => {
                    const actualPct = (item.pct * 100).toFixed(1);
                    const targetPct = (item.target * 100).toFixed(1);
                    const diff      = (item.pct - item.target) * 100;
                    const diffStr   = (diff >= 0 ? '+' : '') + diff.toFixed(1) + '%';
                    const statusCls = Math.abs(diff) <= 3 ? 'neutral' : diff > 0 ? 'positive' : 'negative';

                    return `
                        <div class="vs-target-row">
                            <span class="vs-name">${item.label}</span>
                            <div class="vs-bar-track">
                                <div class="vs-bar-actual" style="width: ${Math.min(100, actualPct)}%; background: ${item.color};"></div>
                                <div class="vs-target-line" style="left: ${Math.min(100, targetPct)}%;" title="Target: ${targetPct}%"></div>
                            </div>
                            <span class="vs-nums">${actualPct}% / target ${targetPct}%</span>
                            <span class="vs-diff ${statusCls}">${diffStr}</span>
                        </div>
                    `;
                }).join('');
            }
        }
    }

    // ── VISTA GESTIONE CONTI BANCARI (Oeconomia Integrated) ──
    function renderAccountsView() {
        const container = document.getElementById('accounts-page-content');
        if (!container) return;

        const accounts = BankEngine.getAccounts();
        const wallets = BankEngine.getWallets();
        const transactions = BankEngine.getTransactions();
        const filteredTransactionsForMonth = transactions.filter(t => {
            const d = new Date(t.date);
            const yearMatch = String(d.getFullYear()) === selectedAccountsYear;
            const monthMatch = selectedAccountsMonth === 'all' || String(d.getMonth() + 1) === selectedAccountsMonth;
            return yearMatch && monthMatch;
        });
        const cashFlow = BankEngine.calculateCashFlow(filteredTransactionsForMonth);
        const netWorth = BankEngine.calculateNetWorth(wallets, transactions);
        const pension = BankEngine.calculatePensionTaxDeduction(transactions, parseInt(selectedAccountsYear));
        const currentYear = parseInt(selectedAccountsYear);
        const pensionTxs = transactions.filter(t => 
            t.walletId === 'w_pension_main' &&
            t.amount > 0 &&
            new Date(t.date).getFullYear() === currentYear
        );

function renderIcon(icon) {
    if (!icon) return '';
    if (typeof icon === 'string' && (icon.startsWith('fa-') || icon.startsWith('fa '))) {
        return `<i class="fas ${icon}"></i>`;
    }
    return icon;
}

function renderInstitutionType(type) {
    switch (type) {
        case 'BANK': return 'Banca';
        case 'BROKER': return 'Broker';
        case 'INVESTMENT': return 'Investimenti';
        case 'PENSION': return 'Fondo Pensione';
        default: return type || '';
    }
}

        let allWalletsDetailedHtml = '';
        accounts.forEach(acc => {
            acc.wallets.forEach(w => {
                allWalletsDetailedHtml += `
                    <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-left: 3px solid ${acc.color}; border-radius: 10px; padding: 10px 14px; display: flex; justify-content: space-between; align-items: center; transition: all 0.2s ease;">
                        <div style="display:flex; align-items:center; gap:10px; overflow:hidden;">
                            <span style="font-size:1.2rem; color:${acc.color};">${renderIcon(acc.icon)}</span>
                            <div style="overflow:hidden;">
                                <div style="font-size:0.85rem; font-weight:600; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${w.name}</div>
                                <div style="font-size:0.7rem; color:var(--text-dim);">${acc.name}</div>
                            </div>
                        </div>
                        <strong style="font-size:1.05rem; color:${acc.color}; font-weight:700; margin-left:10px; white-space:nowrap;">${formatEuro(w.balance)}</strong>
                    </div>
                `;
            });
        });

        const availableYears = Array.from(new Set(transactions.map(t => new Date(t.date).getFullYear()))).sort((a, b) => b - a);
        const thisYear = new Date().getFullYear();
        if (!availableYears.includes(thisYear)) {
            availableYears.push(thisYear);
            availableYears.sort((a, b) => b - a);
        }

        const monthNames = [
            "Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno",
            "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"
        ];

        let html = `
            <div class="analytics-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom: 1.5rem;">
                <div>
                    <h2 class="tab-heading">Gestione Conti &amp; Patrimoni</h2>
                    <p class="tab-subheading">Panoramica completa dei tuoi conti bancari, wallet e deduzioni fiscali</p>
                </div>
                <div style="display:flex; align-items:center; gap:0.75rem; flex-wrap:wrap;">
                    <div style="display:flex; align-items:center; gap:6px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.12); padding:6px 14px; border-radius:10px;">
                        <label style="font-size:0.8rem; color:var(--text-dim); font-weight:600;">📅 Filtro Mese:</label>
                        <select id="select-accounts-month" style="background:transparent; border:none; color:#10b981; font-family:var(--mono); font-weight:700; font-size:0.85rem; cursor:pointer; outline:none;">
                            <option value="all" ${selectedAccountsMonth === 'all' ? 'selected' : ''}>Tutti i Mesi</option>
                            ${[1,2,3,4,5,6,7,8,9,10,11,12].map(m => `<option value="${m}" ${String(m) === selectedAccountsMonth ? 'selected' : ''}>${monthNames[m-1]}</option>`).join('')}
                        </select>
                        <select id="select-accounts-year" style="background:transparent; border:none; color:#10b981; font-family:var(--mono); font-weight:700; font-size:0.85rem; cursor:pointer; outline:none; margin-left:6px;">
                            ${availableYears.map(y => `<option value="${y}" ${String(y) === selectedAccountsYear ? 'selected' : ''}>${y}</option>`).join('')}
                        </select>
                    </div>
                    <button id="btn-refresh-accounts" class="action-btn-neon" style="background: rgba(16,185,129,0.12); border: 1px solid #10b981; color: #10b981;">
                        ↻ Aggiorna Conti
                    </button>
                    <button id="btn-open-giroconto-global" class="action-btn-neon" style="background: linear-gradient(135deg, #10b981, #059669);">
                        ⇄ Nuovo Giroconto
                    </button>
                </div>
            </div>

            <!-- Premium Glassmorphic Header Banner: Macro Totals & Accounts Breakdown -->
            <div class="glass-panel" style="padding: 1.5rem; margin-bottom: 2rem; border-top: 4px solid var(--accent); background: linear-gradient(135deg, rgba(255,255,255,0.02) 0%, rgba(16,185,129,0.04) 100%);">
                <!-- Top Row: Macro Totals -->
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 1.25rem; margin-bottom: 1.5rem; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 1.25rem;">
                    <div>
                        <span style="font-size:0.75rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.3rem;">💧 Disponibilità Liquida</span>
                        <strong style="font-size:1.4rem; color:#10b981;">${formatEuro(netWorth.availableLiquidity)}</strong>
                    </div>
                    <div>
                        <span style="font-size:0.75rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.3rem;">📈 Capitale Investito (PAC)</span>
                        <strong style="font-size:1.4rem; color:#ec4899;">${formatEuro(netWorth.investedCapital)}</strong>
                    </div>
                    <div>
                        <span style="font-size:0.75rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.3rem;">🛡️ Versato Fondo Pensione</span>
                        <strong style="font-size:1.4rem; color:#f59e0b;">+${formatEuro(pension.currentYearContributed)}</strong>
                    </div>
                    <div>
                        <span style="font-size:0.75rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.3rem;">📥 Entrate Vere</span>
                        <strong style="font-size:1.4rem; color:#10b981;">+${formatEuro(cashFlow.totalIncome)}</strong>
                    </div>
                    <div>
                        <span style="font-size:0.75rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.3rem;">📤 Uscite Vere</span>
                        <strong style="font-size:1.4rem; color:#ef4444;">-${formatEuro(cashFlow.totalExpense)}</strong>
                    </div>
                    <div>
                        <span style="font-size:0.75rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.3rem;">⚡ Interessi &amp; Cedole BTP</span>
                        <strong style="font-size:1.4rem; color:#f59e0b;">+${formatEuro(cashFlow.totalInterest)}</strong>
                    </div>
                    <div>
                        <span style="font-size:0.75rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.3rem;">💰 Delta Flussi (Netto)</span>
                        <strong style="font-size:1.4rem;" class="${cashFlow.netDelta >= 0 ? 'positive' : 'negative'}">${formatEuro(cashFlow.netDelta)}</strong>
                    </div>
                </div>

                <!-- Bottom Row: Detailed Recap per Account / Wallet -->
                <div>
                    <span style="font-size:0.8rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.8px; display:block; margin-bottom:0.8rem; font-weight:600;">
                        🏦 Riepilogo Saldi per Singolo Conto
                    </span>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px;">
                        ${allWalletsDetailedHtml}
                    </div>
                </div>
            </div>

            <!-- Dedicated Pension Fund Tax Deduction Tracker Banner -->
            <div style="background: rgba(245,158,11,0.06); border: 1px solid rgba(245,158,11,0.2); border-radius: 16px; padding: 1.25rem; margin-bottom: 2rem;">
                <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 1.25rem;">
                    <div style="flex: 1; min-width: 280px;">
                        <div style="display: flex; align-items: center; gap: 8px; font-weight: 700; color: #f59e0b; font-size: 1.05rem;">
                            <span>🛡️</span> Deduzione Fiscale Fondo Pensione ${selectedAccountsYear}
                        </div>
                        <div style="font-size: 0.8rem; color: var(--text-dim); margin-top: 4px;">
                            I versamenti volontari non sono considerati spese ma accantonamenti deducibili IRPEF (Max 5.300,00 €/anno).
                        </div>
                    </div>
                    <div style="min-width: 260px; flex: 1.5; max-width: 450px;">
                        <div style="display: flex; justify-content: space-between; font-size: 0.85rem; margin-bottom: 6px;">
                            <span style="color: var(--text-dim);">Versato quest'anno:</span>
                            <strong style="color: #fff; font-family: var(--mono);">${formatEuro(pension.currentYearContributed)} / ${formatEuro(pension.limit)}</strong>
                        </div>
                        <div style="height: 10px; background: rgba(255,255,255,0.1); border-radius: 6px; overflow: hidden;">
                            <div style="width: ${pension.percentage}%; height: 100%; background: linear-gradient(90deg, #f59e0b, #10b981);"></div>
                        </div>
                        <div style="font-size: 0.75rem; color: #10b981; margin-top: 6px; text-align: right; font-weight: 600;">
                            Quota residua deducibile: ${formatEuro(pension.remaining)}
                        </div>
                    </div>
                    <button class="btn-wallet-action" data-action="TRANSFER" data-dest="w_pension_main" style="padding: 10px 18px; font-size: 0.85rem; background: linear-gradient(135deg, #f59e0b, #d97706); border: none; color: #fff; font-weight: 700; border-radius: 10px; cursor: pointer; white-space: nowrap; box-shadow: 0 4px 12px rgba(245,158,11,0.25);">
                        + Versamento Fondo Pensione
                    </button>
                </div>

                ${pensionTxs.length > 0 ? `
                    <div style="margin-top: 1rem; padding-top: 0.8rem; border-top: 1px dashed rgba(245,158,11,0.2);">
                        <span style="font-size: 0.75rem; color: #f59e0b; font-weight: 600; display: block; margin-bottom: 0.5rem;">Versamenti Effettuati nel ${selectedAccountsYear}:</span>
                        <div style="display: flex; flex-direction: column; gap: 6px;">
                            ${pensionTxs.map(t => `
                                <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(0,0,0,0.25); padding: 6px 12px; border-radius: 8px; font-size: 0.8rem;">
                                    <div>
                                        <span>${new Date(t.date).toLocaleDateString('it-IT')}</span> - 
                                        <span style="color: var(--text-dim);">${t.note || 'Versamento Fondo Pensione'}</span>
                                    </div>
                                    <div style="display: flex; align-items: center; gap: 10px;">
                                        <strong style="color: #10b981; font-family: var(--mono);">+${formatEuro(Math.abs(t.amount))}</strong>
                                        <button class="btn-delete-bank-tx" data-id="${t.id}" style="background: none; border: none; color: #ef4444; cursor: pointer; font-size: 0.95rem;" title="Elimina versamento ed annulla">🗑️</button>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                ` : ''}
            </div>

            <!-- Cards Conti -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 1.5rem;">
        `;

        accounts.forEach(acc => {
            html += `
                <div class="glass-panel" style="padding: 1.5rem; border-top: 4px solid ${acc.color};">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 1rem;">
                        <h3 style="display:flex; align-items:center; gap: 0.5rem; margin:0; font-size: 1.2rem;">
                            <span style="color:${acc.color};">${renderIcon(acc.icon)}</span> ${acc.name}
                        </h3>
                        <span style="font-size: 0.75rem; background: rgba(255,255,255,0.06); padding: 4px 10px; border-radius: 12px; color: var(--text-dim);">${renderInstitutionType(acc.institutionType)}</span>
                    </div>
            `;

            acc.wallets.forEach(w => {
                const isSavings = w.type === WalletTypes.SAVINGS || w.type === WalletTypes.STANDARD_SAVINGS;
                const isPension = w.type === WalletTypes.PENSION_FUND;
                const isCreditCard = w.type === WalletTypes.CREDIT_CARD;
                
                // Filter transactions to only show the ones of the selected Month & Year
                const walletTxs = transactions.filter(t => {
                    if (t.walletId !== w.id) return false;
                    const d = new Date(t.date);
                    const yearMatch = String(d.getFullYear()) === selectedAccountsYear;
                    const monthMatch = selectedAccountsMonth === 'all' || String(d.getMonth() + 1) === selectedAccountsMonth;
                    return yearMatch && monthMatch;
                }).reverse();

                let interestBtnHtml = '';
                if (w.id === 'w_bpm_main') {
                    interestBtnHtml = `<button class="btn-wallet-action" data-action="INTEREST" data-wallet="${w.id}" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(245,158,11,0.15); border:1px solid #f59e0b; color:#f59e0b; border-radius:6px; cursor:pointer;">+ Cedole BTP</button>`;
                } else if (isSavings) {
                    interestBtnHtml = `<button class="btn-wallet-action" data-action="INTEREST" data-wallet="${w.id}" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(245,158,11,0.15); border:1px solid #f59e0b; color:#f59e0b; border-radius:6px; cursor:pointer;">+ Interessi Mese</button>`;
                }

                html += `
                    <div style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.06); border-radius: 12px; padding: 1rem; margin-bottom: 1rem;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 0.5rem;">
                            <strong style="color: #fff;">${w.name}</strong>
                            <div style="display:flex; align-items:center; gap:8px;">
                                <strong style="font-size: 1.25rem; color: ${w.balance < 0 ? '#ef4444' : acc.color};">${formatEuro(w.balance)}</strong>
                                <button class="btn-edit-balance" data-wallet="${w.id}" data-name="${w.name}" data-balance="${w.balance}" style="background:none; border:none; color:var(--text-dim); cursor:pointer; font-size:0.9rem; padding: 2px 4px; border-radius:4px; transition: background 0.2s;" title="Imposta / Modifica Saldo Iniziale">✏️</button>
                            </div>
                        </div>
                        ${w.interestRate > 0 ? `<div style="font-size: 0.75rem; color: #10b981; margin-bottom: 0.75rem;">⚡ Tasso di Rendimento: ${w.interestRate}% annuo</div>` : ''}
                        ${isCreditCard ? `<div style="font-size: 0.75rem; color: #ec4899; margin-bottom: 0.75rem;">💳 Carta di Credito: addebito automatico il 15 del mese su Conto Principale BPM</div>` : ''}

                        <!-- Actions for this Wallet -->
                        <div style="display:flex; gap: 0.5rem; flex-wrap:wrap; margin-bottom: 1rem;">
                            ${!isCreditCard ? `<button class="btn-wallet-action" data-action="INCOME" data-wallet="${w.id}" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(16,185,129,0.15); border:1px solid #10b981; color:#10b981; border-radius:6px; cursor:pointer;">+ Entrata</button>` : ''}
                            <button class="btn-wallet-action" data-action="EXPENSE" data-wallet="${w.id}" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(239,68,68,0.15); border:1px solid #ef4444; color:#ef4444; border-radius:6px; cursor:pointer;">- Uscita</button>
                            <button class="btn-upload-statement" data-wallet="${w.id}" data-name="${w.name}" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(99,102,241,0.15); border:1px solid #6366f1; color:#818cf8; border-radius:6px; cursor:pointer; font-weight:700;" title="Carica estratto conto (Excel/CSV) per estrarre e categorizzare automaticamente tutte le spese">📄 Carica Estratto Conto</button>
                            <button class="btn-wallet-action" data-action="ACCOUNT_FEE" data-wallet="${w.id}" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(239,68,68,0.08); border:1px solid rgba(239,68,68,0.4); color:#f87171; border-radius:6px; cursor:pointer; font-weight:700;" title="Registra costi fissi: bollo, giacienza, PAC fee, canone conto">💸 Costi Conto</button>
                            ${interestBtnHtml}
                            ${!isCreditCard ? `<button class="btn-wallet-action" data-action="TRANSFER" data-wallet="${w.id}" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(59,130,246,0.15); border:1px solid #3b82f6; color:#3b82f6; border-radius:6px; cursor:pointer;">⇄ Giroconto</button>` : ''}
                            ${isCreditCard ? `
                                <button class="btn-wallet-action" data-action="TRANSFER" data-wallet="${w.id}" data-dest="w_revolut_main" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(59,130,246,0.15); border:1px solid #3b82f6; color:#3b82f6; border-radius:6px; cursor:pointer;">⚡ Ricarica Revolut / Altro Conto</button>
                                <button class="btn-wallet-action" data-action="TRANSFER" data-wallet="w_bpm_main" data-dest="${w.id}" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(236,72,153,0.15); border:1px solid #ec4899; color:#ec4899; border-radius:6px; cursor:pointer;">💳 Salda Estratto Conto (il 15 da BPM)</button>
                            ` : ''}
                        </div>

                        <!-- Progress Bar for Pension Fund Tax Deduction -->
                        ${isPension ? `
                            <div style="margin-top: 1rem; padding-top: 0.75rem; border-top: 1px dashed rgba(255,255,255,0.1);">
                                <div style="display:flex; justify-content:space-between; font-size:0.75rem; margin-bottom: 0.3rem;">
                                    <span>Deduzione Fiscale ${selectedAccountsYear}</span>
                                    <strong>${formatEuro(pension.currentYearContributed)} / ${formatEuro(pension.limit)}</strong>
                                </div>
                                <div style="height: 8px; background: rgba(255,255,255,0.1); border-radius: 4px; overflow:hidden;">
                                    <div style="width: ${pension.percentage}%; height: 100%; background: linear-gradient(90deg, #f59e0b, #10b981);"></div>
                                </div>
                                <div style="font-size: 0.7rem; color: var(--text-dim); margin-top: 0.3rem;">Quota Deducibile Rimanente: ${formatEuro(pension.remaining)}</div>
                            </div>
                        ` : ''}

                        <!-- Ultimi Movimenti -->
                        <div style="margin-top: 0.75rem;">
                            <span style="font-size:0.7rem; color:var(--text-dim); display:block; margin-bottom:0.3rem;">Movimenti del Mese</span>
                            ${walletTxs.length === 0 ? '<div style="font-size:0.75rem; color:var(--text-dim);">Nessun movimento in questo mese</div>' : walletTxs.map(t => `
                                <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.75rem; padding: 4px 0; border-bottom: 1px solid rgba(255,255,255,0.03);">
                                    <div>
                                        <span>${new Date(t.date).toLocaleDateString('it-IT')}</span> - 
                                        <span style="color:var(--text-dim);">${t.note || (t.type === 'EXPENSE' ? 'Spesa / Uscita' : t.type === 'INCOME' ? 'Entrata' : t.type === 'INTEREST' ? 'Interessi / Cedola' : 'Giroconto')}</span>
                                    </div>
                                    <div style="display:flex; align-items:center; gap:6px;">
                                        <strong class="${t.amount >= 0 ? 'positive' : 'negative'}">${t.amount >= 0 ? '+' : ''}${formatEuro(t.amount)}</strong>
                                        <button class="btn-delete-bank-tx" data-id="${t.id}" style="background:none; border:none; color:var(--red); cursor:pointer; font-size:0.9rem;" title="Elimina operazione e annulla">🗑️</button>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                `;
            });

            html += `</div>`;
        });

        html += `</div>`;

        // ── PROSPETTO MENSILE INTERESSI CONTI REMUNERATI (REVOLUT & TRADE REPUBLIC) ──
        const remuneratedWallets = wallets.filter(w => (w.interestRate || 0) > 0);
        
        let revolutWallet = wallets.find(w => w.id === 'w_revolut_savings' || (w.name || '').toLowerCase().includes('revolut'));
        let trWallet = wallets.find(w => w.id === 'w_tr_savings' || (w.name || '').toLowerCase().includes('trade republic'));

        // Fallbacks if not found by specific id
        if (!revolutWallet) revolutWallet = remuneratedWallets[0] || { name: 'Revolut (Conto Deposito)', balance: 0, interestRate: 2.25 };
        if (!trWallet) trWallet = remuneratedWallets[1] || { name: 'Trade Republic (Conto Remunerato)', balance: 0, interestRate: 3.0 };

        const revolutBal = Math.max(0, revolutWallet.balance || 0);
        const revolutRate = revolutWallet.interestRate || 2.25;
        const revolutGrossAnnual = revolutBal * (revolutRate / 100);
        const revolutNetAnnual = revolutGrossAnnual * 0.74; // 26% tax
        const revolutNetMonthly = revolutNetAnnual / 12;
        const revolutGrossMonthly = revolutGrossAnnual / 12;

        const trBal = Math.max(0, trWallet.balance || 0);
        const trRate = trWallet.interestRate || 3.0;
        const trGrossAnnual = trBal * (trRate / 100);
        const trNetAnnual = trGrossAnnual * 0.74; // 26% tax
        const trNetMonthly = trNetAnnual / 12;
        const trGrossMonthly = trGrossAnnual / 12;

        const totalRemuneratedBalance = revolutBal + trBal;
        const totalNetMonthly = revolutNetMonthly + trNetMonthly;
        const totalGrossMonthly = revolutGrossMonthly + trGrossMonthly;
        const totalNetAnnual = revolutNetAnnual + trNetAnnual;
        const totalGrossAnnual = revolutGrossAnnual + trGrossAnnual;
        const weightedNetRatePct = totalRemuneratedBalance > 0 ? (totalNetAnnual / totalRemuneratedBalance) * 100 : 0;

        const monthNamesList = [
            "Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno",
            "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"
        ];

        let interestScheduleRowsHtml = '';
        let cumulativeNetInterest = 0;

        monthNamesList.forEach((monthName, idx) => {
            const mRevNet = revolutNetMonthly;
            const mTrNet = trNetMonthly;
            const mTotalNet = mRevNet + mTrNet;
            cumulativeNetInterest += mTotalNet;

            interestScheduleRowsHtml += `
                <tr>
                    <td style="font-weight: 700; color: #fff;">${monthName} (${idx + 1})</td>
                    <td style="color: #06b6d4; font-weight: 600;">+${formatEuro(mRevNet)} <span style="font-size:0.7rem; color:var(--text-muted);">(Lordo: ${formatEuro(revolutGrossMonthly)})</span></td>
                    <td style="color: #8b5cf6; font-weight: 600;">+${formatEuro(mTrNet)} <span style="font-size:0.7rem; color:var(--text-muted);">(Lordo: ${formatEuro(trGrossMonthly)})</span></td>
                    <td style="font-weight: 800; color: #10b981; font-size: 0.95rem;">+${formatEuro(mTotalNet)} / mese</td>
                    <td style="font-weight: 800; color: #f59e0b;">${formatEuro(cumulativeNetInterest)}</td>
                    <td style="font-size: 0.78rem; color: var(--text-dim);">Accredito mensile automatico (tassazione 26% già applicata)</td>
                </tr>
            `;
        });

        html += `
            <!-- ══════════════ PROSPETTO MENSILE INTERESSI CONTI REMUNERATI ══════════════ -->
            <div style="margin-top: 2.5rem;">
                <div class="analytics-header" style="margin-bottom: 1.25rem;">
                    <div>
                        <h3 class="tab-heading" style="font-size: 1.25rem; display: flex; align-items: center; gap: 8px;">
                            <span>⚡</span> Prospetto Mensile Interessi Conti Remunerati
                        </h3>
                        <p class="tab-subheading">Stima dell'incasso mensile e annuale derivante dalla liquidità depositata su Revolut e Trade Republic</p>
                    </div>
                </div>

                <!-- Banner Summary Consolidated -->
                <div class="glass-panel" style="padding: 1.25rem; margin-bottom: 1.5rem; border-top: 4px solid #10b981; background: linear-gradient(135deg, rgba(16,185,129,0.04) 0%, rgba(6,182,212,0.03) 100%);">
                    <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 1.25rem;">
                        <div>
                            <span style="font-size: 0.78rem; color: #10b981; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 800; display: block; margin-bottom: 2px;">
                                💧 LIQUIDITÀ REMUNERATA TOTALE (${revolutBal > 0 && trBal > 0 ? 'REVOLUT + TRADE REPUBLIC' : 'CONTI REMUNERATI'})
                            </span>
                            <div style="display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap;">
                                <strong style="font-size: 1.6rem; color: #fff; font-family: var(--mono);">${formatEuro(totalRemuneratedBalance)}</strong>
                                <span style="font-size: 0.85rem; color: var(--text-dim);">Capitale Liquido a Rendimento</span>
                            </div>
                        </div>

                        <div style="display: flex; align-items: center; gap: 2rem; flex-wrap: wrap;">
                            <div>
                                <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Incasso Netto Mensile</span>
                                <strong style="font-size: 1.3rem; color: #10b981; font-family: var(--mono);">+${formatEuro(totalNetMonthly)} / mese</strong>
                                <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">Lordo: ${formatEuro(totalGrossMonthly)}/mese</span>
                            </div>

                            <div>
                                <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Rendimento Netto Annuo %</span>
                                <strong style="font-size: 1.3rem; color: #6366f1; font-family: var(--mono);">+${weightedNetRatePct.toFixed(2)}% netto</strong>
                                <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">Ritenuta d'imposta: 26%</span>
                            </div>

                            <div style="padding-left: 1.5rem; border-left: 1px solid rgba(255,255,255,0.12);">
                                <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Totale Interessi Netti Annui</span>
                                <strong style="font-size: 1.4rem; color: #f59e0b; font-family: var(--mono);">+${formatEuro(totalNetAnnual)} / anno</strong>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Table Schedule -->
                <div class="glass-panel table-wrapper" style="overflow-x: auto;">
                    <table class="btp-table" style="width: 100%; border-collapse: collapse; text-align: left;">
                        <thead>
                            <tr>
                                <th>Mese</th>
                                <th style="color: #06b6d4;">Revolut Deposito (${revolutRate}% | Saldo: ${formatEuro(revolutBal)})</th>
                                <th style="color: #8b5cf6;">Trade Republic (${trRate}% | Saldo: ${formatEuro(trBal)})</th>
                                <th style="color: #10b981;">Incasso Mensile Netto Totale</th>
                                <th style="color: #f59e0b;">Incasso Cumulato Interessi</th>
                                <th>Dettagli Tassazione</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${interestScheduleRowsHtml}
                        </tbody>
                        <tfoot>
                            <tr>
                                <td style="font-weight: 800;">TOTALE ANNUALE (12 Mesi)</td>
                                <td style="font-weight: 800; color: #06b6d4;">+${formatEuro(revolutNetAnnual)} <span style="font-size:0.75rem; color:var(--text-muted);">(Lordo: ${formatEuro(revolutGrossAnnual)})</span></td>
                                <td style="font-weight: 800; color: #8b5cf6;">+${formatEuro(trNetAnnual)} <span style="font-size:0.75rem; color:var(--text-muted);">(Lordo: ${formatEuro(trGrossAnnual)})</span></td>
                                <td style="font-weight: 800; color: #10b981; font-size: 1.05rem;">+${formatEuro(totalNetAnnual)} / anno</td>
                                <td style="font-weight: 800; color: #f59e0b; font-size: 1.05rem;">${formatEuro(cumulativeNetInterest)}</td>
                                <td style="font-weight: 800; color: #fff;">Liquidità Remunerata: ${formatEuro(totalRemuneratedBalance)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>
        `;

        container.innerHTML = html;

        // Attach listeners for action buttons
        container.querySelectorAll('.btn-wallet-action').forEach(btn => {
            btn.addEventListener('click', () => {
                const action = btn.dataset.action;
                const walletId = btn.dataset.wallet;
                const destId = btn.dataset.dest;
                openBankModal(action, walletId, destId);
            });
        });

        container.querySelectorAll('.btn-edit-balance').forEach(btn => {
            btn.addEventListener('click', () => {
                const walletId = btn.dataset.wallet;
                const walletName = btn.dataset.name;
                const currentBal = btn.dataset.balance;
                openEditBalanceModal(walletId, walletName, currentBal);
            });
        });

        container.querySelectorAll('.btn-delete-bank-tx').forEach(btn => {
            btn.addEventListener('click', () => {
                const txId = btn.dataset.id;
                showCustomConfirmModal({
                    title: "Elimina Operazione",
                    message: "Vuoi davvero eliminare questa transazione ed annullare le modifiche al saldo?",
                    icon: "🗑️",
                    confirmText: "Elimina Operazione",
                    cancelText: "Annulla",
                    onConfirm: () => {
                        BankEngine.deleteTransaction(txId);
                        renderAccountsView();
                    }
                });
            });
        });

        container.querySelectorAll('.btn-upload-statement').forEach(btn => {
            btn.addEventListener('click', () => {
                pendingImportWalletId = btn.dataset.wallet;
                pendingImportWalletName = btn.dataset.name;
                
                let hiddenInput = document.getElementById('statement-file-input');
                if (!hiddenInput) {
                    hiddenInput = document.createElement('input');
                    hiddenInput.type = 'file';
                    hiddenInput.id = 'statement-file-input';
                    hiddenInput.accept = '.xlsx, .xls, .csv';
                    hiddenInput.style.display = 'none';
                    document.body.appendChild(hiddenInput);

                    hiddenInput.addEventListener('change', (e) => {
                        const file = e.target.files[0];
                        if (!file) return;
                        processStatementFile(file, pendingImportWalletId, pendingImportWalletName);
                        e.target.value = '';
                    });
                }
                hiddenInput.click();
            });
        });

        document.getElementById('btn-open-giroconto-global')?.addEventListener('click', () => {
            openBankModal('TRANSFER');
        });

        // Dropdown listeners
        document.getElementById('select-accounts-month')?.addEventListener('change', (e) => {
            selectedAccountsMonth = e.target.value;
            renderAccountsView();
        });
        document.getElementById('select-accounts-year')?.addEventListener('change', (e) => {
            selectedAccountsYear = e.target.value;
            renderAccountsView();
        });
    }

    // ── Custom Confirm Modal System ──
    function showCustomConfirmModal({ title = "Conferma Operazione", message = "Sei sicuro di voler procedere?", icon = "⚠️", confirmText = "Elimina", cancelText = "Annulla", onConfirm }) {
        let modal = document.getElementById('custom-confirm-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'custom-confirm-modal';
            modal.style.cssText = `
                position: fixed;
                top: 0; left: 0; width: 100vw; height: 100vh;
                background: rgba(0, 0, 0, 0.75);
                backdrop-filter: blur(10px);
                -webkit-backdrop-filter: blur(10px);
                z-index: 10000;
                display: flex; align-items: center; justify-content: center;
                opacity: 0; transition: opacity 0.25s ease;
                padding: 1rem;
            `;
            document.body.appendChild(modal);
        }

        modal.innerHTML = `
            <div style="
                background: linear-gradient(145deg, rgba(20, 24, 38, 0.95), rgba(12, 15, 25, 0.98));
                border: 1px solid rgba(239, 68, 68, 0.35);
                box-shadow: 0 25px 60px rgba(0, 0, 0, 0.8), 0 0 35px rgba(239, 68, 68, 0.2);
                border-radius: 20px;
                padding: 2rem 2.25rem;
                max-width: 440px;
                width: 100%;
                text-align: center;
                transform: scale(0.9);
                transition: transform 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275);
            ">
                <div style="font-size: 2.8rem; margin-bottom: 0.75rem; display: inline-block; filter: drop-shadow(0 4px 12px rgba(239,68,68,0.4));">${icon}</div>
                <h3 style="margin: 0 0 0.6rem 0; font-size: 1.3rem; font-weight: 800; color: #fff;">${title}</h3>
                <p style="margin: 0 0 1.75rem 0; font-size: 0.9rem; color: var(--text-dim); line-height: 1.5;">${message}</p>
                <div style="display: flex; gap: 0.85rem; justify-content: center;">
                    <button id="custom-confirm-cancel" style="
                        flex: 1;
                        padding: 11px 18px;
                        font-size: 0.85rem;
                        font-weight: 600;
                        background: rgba(255, 255, 255, 0.06);
                        border: 1px solid rgba(255, 255, 255, 0.12);
                        color: #ccc;
                        border-radius: 12px;
                        cursor: pointer;
                        transition: all 0.2s ease;
                    ">${cancelText}</button>
                    <button id="custom-confirm-ok" style="
                        flex: 1;
                        padding: 11px 18px;
                        font-size: 0.85rem;
                        font-weight: 700;
                        background: linear-gradient(135deg, #ef4444, #dc2626);
                        border: none;
                        color: #fff;
                        border-radius: 12px;
                        cursor: pointer;
                        box-shadow: 0 4px 16px rgba(239, 68, 68, 0.45);
                        transition: all 0.2s ease;
                    ">${confirmText}</button>
                </div>
            </div>
        `;

        modal.style.display = 'flex';
        requestAnimationFrame(() => {
            modal.style.opacity = '1';
            modal.firstElementChild.style.transform = 'scale(1)';
        });

        const closeModal = () => {
            modal.style.opacity = '0';
            modal.firstElementChild.style.transform = 'scale(0.9)';
            setTimeout(() => { modal.style.display = 'none'; }, 250);
        };

        document.getElementById('custom-confirm-cancel').onclick = closeModal;
        document.getElementById('custom-confirm-ok').onclick = () => {
            closeModal();
            if (typeof onConfirm === 'function') onConfirm();
        };
    }

    // ── ESTRATTO CONTO & CATEGORIZZAZIONE AUTOMATICA SPESE ──
    let pendingImportWalletId = null;
    let pendingImportWalletName = '';
    let pendingParsedExpenses = [];

    function processStatementFile(file, walletId, walletName) {
        const reader = new FileReader();
        reader.onload = function(evt) {
            try {
                const data = new Uint8Array(evt.target.result);
                if (typeof XLSX === 'undefined') {
                    alert('Libreria SheetJS (XLSX) in caricamento... Riprova tra un secondo.');
                    return;
                }
                const workbook = XLSX.read(data, { type: 'array' });
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                const rawRows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

                const parsedExpenses = parseBankStatementRows(rawRows);
                if (parsedExpenses.length === 0) {
                    alert('Nessuna spesa in uscita trovata nel file caricato. Verifica le colonne ed il formato del file.');
                    return;
                }

                openImportStatementModal(parsedExpenses, walletId, walletName);

            } catch (err) {
                console.error('Errore lettura file estratto conto:', err);
                alert(`Errore lettura file: ${err.message}`);
            }
        };
        reader.readAsArrayBuffer(file);
    }

    function parseBankStatementRows(rows) {
        if (!rows || rows.length < 2) return [];

        let headerIdx = -1;
        let dateCol = -1;
        let descCol = -1;
        let amountCol = -1;
        let debitCol = -1;

        for (let r = 0; r < Math.min(15, rows.length); r++) {
            const row = rows[r];
            if (!Array.isArray(row)) continue;

            row.forEach((cell, c) => {
                if (!cell) return;
                const str = String(cell).toLowerCase().trim();
                if (str.includes('data') || str.includes('date') || str.includes('valuta')) dateCol = c;
                if (str.includes('causale') || str.includes('descrizione') || str.includes('detail') || str.includes('note') || str.includes('merchant')) descCol = c;
                if (str.includes('importo') || str.includes('amount') || str.includes('totale')) amountCol = c;
                if (str.includes('addebito') || str.includes('uscite') || str.includes('uscita') || str.includes('debit')) debitCol = c;
            });

            if (dateCol !== -1 && (amountCol !== -1 || debitCol !== -1 || descCol !== -1)) {
                headerIdx = r;
                break;
            }
        }

        if (headerIdx === -1) {
            headerIdx = 0;
            dateCol = 0;
            descCol = 1;
            amountCol = 2;
        }

        if (descCol === -1) descCol = dateCol + 1;
        if (amountCol === -1 && debitCol !== -1) amountCol = debitCol;
        if (amountCol === -1) amountCol = descCol + 1;

        const expenses = [];

        for (let r = headerIdx + 1; r < rows.length; r++) {
            const row = rows[r];
            if (!Array.isArray(row) || row.length === 0) continue;

            const rawDate = row[dateCol];
            const rawDesc = String(row[descCol] || '').trim();
            let rawAmount = row[amountCol];

            if (debitCol !== -1 && (rawAmount === undefined || rawAmount === '')) {
                rawAmount = row[debitCol];
            }

            if (!rawDate && !rawDesc) continue;

            let numAmount = 0;
            if (typeof rawAmount === 'number') {
                numAmount = rawAmount;
            } else if (typeof rawAmount === 'string') {
                const cleaned = rawAmount.replace(/[^0-9,-]/g, '').replace(',', '.');
                numAmount = parseFloat(cleaned) || 0;
            }

            if (numAmount >= 0 && debitCol === -1) continue;

            const absAmount = Math.abs(numAmount);
            if (absAmount <= 0) continue;

            let parsedDate = new Date();
            if (typeof rawDate === 'number') {
                parsedDate = new Date(Math.round((rawDate - 25569) * 86400 * 1000));
            } else if (rawDate) {
                const dateStr = String(rawDate).trim();
                if (dateStr.includes('/')) {
                    const parts = dateStr.split('/');
                    if (parts.length === 3) {
                        parsedDate = new Date(parts[2], parts[1] - 1, parts[0]);
                    }
                } else {
                    parsedDate = new Date(dateStr);
                }
            }
            if (isNaN(parsedDate.getTime())) parsedDate = new Date();

            const categoryObj = categorizeExpense(rawDesc);

            expenses.push({
                id: `exp_${r}_${Date.now()}`,
                date: parsedDate.toISOString(),
                dateFormatted: parsedDate.toLocaleDateString('it-IT'),
                description: rawDesc || 'Spesa da estratto conto',
                amount: absAmount,
                categoryObj: categoryObj,
                excluded: false
            });
        }

        return expenses;
    }

    function openImportStatementModal(expenses, walletId, walletName) {
        pendingImportWalletId = walletId;
        pendingParsedExpenses = expenses;

        const modal = document.getElementById('modal-import-statement');
        const walletNameEl = document.getElementById('import-wallet-name');
        const countValEl = document.getElementById('import-count-val');
        const totalValEl = document.getElementById('import-total-val');
        const tbody = document.getElementById('import-statement-tbody');
        const pillsContainer = document.getElementById('import-categories-pills');

        if (!modal) return;
        if (walletNameEl) walletNameEl.textContent = walletName || 'Conto Selezionato';

        function refreshModalStats() {
            const activeExps = pendingParsedExpenses.filter(e => !e.excluded);
            const totalSum = activeExps.reduce((acc, e) => acc + e.amount, 0);

            if (countValEl) countValEl.textContent = `${activeExps.length} voci`;
            if (totalValEl) totalValEl.textContent = formatEuro(totalSum);

            if (pillsContainer) {
                const catCounts = {};
                activeExps.forEach(e => {
                    const cName = e.categoryObj.name;
                    catCounts[cName] = (catCounts[cName] || 0) + 1;
                });

                pillsContainer.innerHTML = Object.entries(catCounts).map(([catName, count]) => `
                    <span style="font-size: 0.72rem; font-weight: 700; background: rgba(99,102,241,0.15); border: 1px solid rgba(99,102,241,0.3); color: #818cf8; padding: 3px 10px; border-radius: 20px;">
                        ${catName}: ${count}
                    </span>
                `).join('');
            }
        }

        if (tbody) {
            tbody.innerHTML = '';
            pendingParsedExpenses.forEach((exp, idx) => {
                const row = document.createElement('tr');
                row.id = `row-${exp.id}`;
                row.style.background = exp.excluded ? 'rgba(239,68,68,0.08)' : 'transparent';
                row.style.opacity = exp.excluded ? '0.5' : '1';

                const catOptions = EXPENSE_CATEGORIES.map(c => `
                    <option value="${c.id}" ${c.id === exp.categoryObj.id ? 'selected' : ''}>${c.name}</option>
                `).join('');

                row.innerHTML = `
                    <td style="padding: 8px 12px; font-size: 0.8rem; font-family: var(--mono); color: var(--text-dim);">${exp.dateFormatted}</td>
                    <td style="padding: 8px 12px; font-size: 0.85rem; font-weight: 600; color: #fff;">${exp.description}</td>
                    <td style="padding: 8px 12px; font-size: 0.85rem; font-weight: 800; font-family: var(--mono); color: #ef4444;">-${formatEuro(exp.amount)}</td>
                    <td style="padding: 8px 12px;">
                        <select class="select-row-category" data-idx="${idx}" style="background: #0d0f18; color: #fff; border: 1px solid rgba(255,255,255,0.15); border-radius: 6px; padding: 5px 8px; font-size: 0.78rem; outline: none; width: 100%;">
                            ${catOptions}
                        </select>
                    </td>
                    <td style="padding: 8px 12px; text-align: center;">
                        <input type="checkbox" class="chk-exclude-exp" data-idx="${idx}" ${exp.excluded ? 'checked' : ''} style="width: 16px; height: 16px; cursor: pointer;">
                    </td>
                `;
                tbody.appendChild(row);
            });

            tbody.querySelectorAll('.select-row-category').forEach(sel => {
                sel.addEventListener('change', (e) => {
                    const idx = parseInt(e.target.dataset.idx);
                    const newCatId = e.target.value;
                    const newCat = EXPENSE_CATEGORIES.find(c => c.id === newCatId);
                    if (newCat && pendingParsedExpenses[idx]) {
                        pendingParsedExpenses[idx].categoryObj = newCat;
                        refreshModalStats();
                    }
                });
            });

            tbody.querySelectorAll('.chk-exclude-exp').forEach(chk => {
                chk.addEventListener('change', (e) => {
                    const idx = parseInt(e.target.dataset.idx);
                    if (pendingParsedExpenses[idx]) {
                        pendingParsedExpenses[idx].excluded = e.target.checked;
                        const tr = document.getElementById(`row-${pendingParsedExpenses[idx].id}`);
                        if (tr) {
                            tr.style.background = e.target.checked ? 'rgba(239,68,68,0.08)' : 'transparent';
                            tr.style.opacity = e.target.checked ? '0.5' : '1';
                        }
                        refreshModalStats();
                    }
                });
            });
        }

        refreshModalStats();
        modal.classList.remove('hidden');
    }

    document.getElementById('close-modal-import-statement')?.addEventListener('click', () => {
        document.getElementById('modal-import-statement')?.classList.add('hidden');
    });
    document.getElementById('btn-cancel-import-statement')?.addEventListener('click', () => {
        document.getElementById('modal-import-statement')?.classList.add('hidden');
    });

    document.getElementById('btn-confirm-import-statement')?.addEventListener('click', () => {
        const activeExpenses = pendingParsedExpenses.filter(e => !e.excluded);
        if (activeExpenses.length === 0) {
            alert('Nessuna spesa selezionata per l\'importazione.');
            return;
        }

        const createdTxs = BankEngine.importBatchExpenses(pendingImportWalletId, activeExpenses);
        document.getElementById('modal-import-statement')?.classList.add('hidden');

        const totalSum = activeExpenses.reduce((acc, e) => acc + e.amount, 0);
        alert(`✅ Importate con successo ${createdTxs.length} spese per un totale di ${formatEuro(totalSum)}!`);

        renderAccountsView();
    });

    // State Variables for Monthly History Filters
    let selectedRecapYear = String(new Date().getFullYear());
    let selectedTableMonthKey = 'ALL';

    // ── VISTA STORICO MENSILE CONTI (Oeconomia Integrated) ──
    function renderAccountsHistoryView() {
        const container = document.getElementById('history-page-content');
        if (!container) return;

        const transactions = BankEngine.getTransactions();
        const monthlyData = BankEngine.getMonthlyHistory(transactions);
        const wallets = BankEngine.getWallets(true);

        // Estrazione anni disponibili per il filtro recap
        const availableYears = Array.from(new Set(monthlyData.map(m => m.year))).sort((a, b) => b - a);
        if (availableYears.length > 0 && selectedRecapYear !== 'ALL' && !availableYears.includes(parseInt(selectedRecapYear))) {
            selectedRecapYear = String(availableYears[0]);
        }

        // Calcolo Totali Annullati per il Banner Recap
        let recapIncome = 0, recapExpense = 0, recapInterest = 0, recapInvested = 0, recapPension = 0, recapAccountFees = 0;
        monthlyData.forEach(m => {
            if (selectedRecapYear === 'ALL' || String(m.year) === selectedRecapYear) {
                recapIncome += m.totalIncome;
                recapExpense += m.totalExpense;
                recapInterest += m.totalInterest;
                recapInvested += m.totalInvested;
                recapPension += m.totalPension;
                recapAccountFees += m.totalAccountFees || 0;
            }
        });
        const recapNetDelta = Math.round((recapIncome - recapExpense + recapInterest) * 100) / 100;

        // Filtraggio righe tabella per il filtro Mese/Anno inferiore
        const filteredTableRows = monthlyData.filter(m => {
            if (selectedTableMonthKey === 'ALL') return true;
            return m.monthKey === selectedTableMonthKey;
        });

        let html = `
            <div class="analytics-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom: 1.25rem;">
                <div>
                    <h2 class="tab-heading">Storico Mensile Flussi &amp; Giroconti</h2>
                    <p class="tab-subheading">Riepilogo entrate, uscite, interessi e trasferimenti divisi per anno e mese</p>
                </div>
                <div style="display:flex; align-items:center; gap:0.75rem; flex-wrap:wrap;">
                    <div style="display:flex; align-items:center; gap:6px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.12); padding:6px 14px; border-radius:10px;">
                        <label style="font-size:0.8rem; color:var(--text-dim); font-weight:600;">📅 Anno Recap:</label>
                        <select id="select-recap-year" style="background:transparent; border:none; color:#10b981; font-family:var(--mono); font-weight:700; font-size:0.85rem; cursor:pointer; outline:none;">
                            <option value="ALL" ${selectedRecapYear === 'ALL' ? 'selected' : ''}>Tutti gli Anni</option>
                            ${availableYears.map(y => `<option value="${y}" ${String(y) === selectedRecapYear ? 'selected' : ''}>Anno ${y}</option>`).join('')}
                        </select>
                    </div>
                    <button id="btn-refresh-monthly-history" class="action-btn-neon" style="background: rgba(16,185,129,0.12); border: 1px solid #10b981; color: #10b981;">
                        ↻ Aggiorna Movimenti
                    </button>
                </div>
            </div>

            <!-- Glassmorphic Annual Macro Recap Banner -->
            <div class="glass-panel" style="padding: 1.25rem 1.5rem; margin-bottom: 1.75rem; border-top: 4px solid #10b981; background: linear-gradient(135deg, rgba(255,255,255,0.02) 0%, rgba(16,185,129,0.04) 100%);">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 0.6rem;">
                    <span style="font-size:0.85rem; font-weight:700; color:#10b981; text-transform:uppercase; letter-spacing:0.5px;">
                        📊 Recap Totale Anno ${selectedRecapYear === 'ALL' ? 'Globale' : selectedRecapYear}
                    </span>
                    <span style="font-size:0.75rem; color:var(--text-dim);">
                        Totale mesi conteggiati: <strong>${monthlyData.filter(m => selectedRecapYear === 'ALL' || String(m.year) === selectedRecapYear).length}</strong>
                    </span>
                </div>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 1.25rem;">
                    <div>
                        <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">📥 Totale Entrate</span>
                        <strong style="font-size:1.35rem; color:#10b981; font-family:var(--mono);">+${formatEuro(recapIncome)}</strong>
                    </div>
                    <div>
                        <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">📤 Totale Uscite</span>
                        <strong style="font-size:1.35rem; color:#ef4444; font-family:var(--mono);">${recapExpense > 0 ? '-' : ''}${formatEuro(recapExpense)}</strong>
                    </div>
                    <div>
                        <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">⚡ Interessi &amp; Cedole</span>
                        <strong style="font-size:1.35rem; color:#f59e0b; font-family:var(--mono);">+${formatEuro(recapInterest)}</strong>
                    </div>
                    <div>
                        <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">⚖️ Delta Netto</span>
                        <strong style="font-size:1.35rem; font-family:var(--mono);" class="${recapNetDelta >= 0 ? 'positive' : 'negative'}">${recapNetDelta >= 0 ? '+' : ''}${formatEuro(recapNetDelta)}</strong>
                    </div>
                    <div>
                        <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">📈 PAC Investito</span>
                        <strong style="font-size:1.35rem; color:#ec4899; font-family:var(--mono);">${formatEuro(recapInvested)}</strong>
                    </div>
                    <div>
                        <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">🛡️ Fondo Pensione</span>
                        <strong style="font-size:1.35rem; color:#f59e0b; font-family:var(--mono);">+${formatEuro(recapPension)}</strong>
                    </div>
                    ${recapAccountFees > 0 ? `
                    <div style="border-left: 2px solid rgba(239,68,68,0.4); padding-left: 10px;">
                        <span style="font-size:0.72rem; color:#f87171; text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">💸 Costi Conto Fissi</span>
                        <strong style="font-size:1.35rem; color:#ef4444; font-family:var(--mono);">-${formatEuro(recapAccountFees)}</strong>
                    </div>` : ''}
                </div>
            </div>

            <!-- Table Controls Header -->
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; margin-bottom: 1rem;">
                <h3 style="font-size: 1.05rem; font-weight: 700; margin: 0; color: #fff;">Dettaglio Movimenti Mensili</h3>
                <div style="display: flex; align-items: center; gap: 8px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.12); padding: 6px 14px; border-radius: 10px;">
                    <label style="font-size:0.8rem; color:var(--text-dim); font-weight:600;">🔎 Filtro Mese/Anno:</label>
                    <select id="select-table-month-filter" style="background:transparent; border:none; color:#3b82f6; font-family:var(--mono); font-weight:700; font-size:0.85rem; cursor:pointer; outline:none;">
                        <option value="ALL" ${selectedTableMonthKey === 'ALL' ? 'selected' : ''}>Tutti i Mesi</option>
                        ${monthlyData.map(m => `<option value="${m.monthKey}" ${m.monthKey === selectedTableMonthKey ? 'selected' : ''}>${m.monthName}</option>`).join('')}
                    </select>
                </div>
            </div>

            <div class="glass-panel table-wrapper">
                <table style="width:100%; border-collapse:collapse; text-align:left;">
                    <thead>
                        <tr style="border-bottom: 1px solid rgba(255,255,255,0.1); color: var(--text-dim); font-size:0.85rem;">
                            <th style="padding:12px; width:40px; text-align:center;">Dett.</th>
                            <th style="padding:12px;">Mese</th>
                            <th style="padding:12px;">Entrate (€)</th>
                            <th style="padding:12px;">Uscite (€)</th>
                            <th style="padding:12px;">di cui Costi Conto</th>
                            <th style="padding:12px;">Interessi (€)</th>
                            <th style="padding:12px;">Delta Netto (€)</th>
                            <th style="padding:12px;">Investito (€)</th>
                            <th style="padding:12px;">Fondo Pensione (€)</th>
                            <th style="padding:12px;">Giroconti</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        if (filteredTableRows.length === 0) {
            html += `<tr><td colspan="10" style="padding:20px; text-align:center; color:var(--text-dim);">Nessun movimento trovato per i filtri selezionati</td></tr>`;
        } else {
            filteredTableRows.forEach(m => {
                const fees = m.totalAccountFees || 0;
                
                // Get all transactions for this specific month, consolidating TRANSFER rows
                const monthTransactions = transactions.filter(t => {
                    const d = new Date(t.date);
                    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                    if (key !== m.monthKey) return false;
                    if (t.type === 'TRANSFER') {
                        return t.amount < 0;
                    }
                    return true;
                }).reverse();

                html += `
                    <tr style="border-bottom: 1px solid rgba(255,255,255,0.05); font-size:0.9rem;">
                        <td style="padding:12px; text-align:center;">
                            <button class="btn-toggle-month-details" data-month="${m.monthKey}" style="background:none; border:none; color:var(--text-dim); font-weight:700; cursor:pointer; font-size:0.8rem; outline:none; transition: color 0.2s;">▶</button>
                        </td>
                        <td style="padding:12px; font-weight:bold; text-transform:capitalize;">${m.monthName}</td>
                        <td style="padding:12px; color:#10b981;">+${formatEuro(m.totalIncome)}</td>
                        <td style="padding:12px; color:#ef4444;">-${formatEuro(m.totalExpense)}</td>
                        <td style="padding:12px; color:${fees > 0 ? '#f87171' : 'var(--text-dim)'}; font-size:0.82rem;">
                            ${fees > 0 ? `<span title="Costi fissi conto inclusi nelle uscite" style="display:inline-flex;align-items:center;gap:4px;background:rgba(239,68,68,0.1);padding:2px 8px;border-radius:10px;border:1px solid rgba(239,68,68,0.25);">💸 -${formatEuro(fees)}</span>` : '<span style="color:var(--text-dim);">—</span>'}
                        </td>
                        <td style="padding:12px; color:#f59e0b;">+${formatEuro(m.totalInterest)}</td>
                        <td style="padding:12px;" class="${m.netDelta >= 0 ? 'positive' : 'negative'}"><strong>${formatEuro(m.netDelta)}</strong></td>
                        <td style="padding:12px; color:#ec4899;">${formatEuro(m.totalInvested)}</td>
                        <td style="padding:12px; color:#f59e0b; font-weight:700;">+${formatEuro(m.totalPension)}</td>
                        <td style="padding:12px; font-family: var(--mono); color: #3b82f6; font-weight: 600;">
                            ${m.transfers.length > 0 ? formatEuro(m.transfers.reduce((acc, curr) => acc + Math.abs(curr.amount), 0)) : '<span style="color:var(--text-dim);">—</span>'}
                        </td>
                    </tr>
                    
                    <!-- Expanded Month Details Row -->
                    <tr id="details-row-${m.monthKey}" style="display: none; background: rgba(255, 255, 255, 0.01);">
                        <td colspan="10" style="padding: 12px 20px;">
                            <div style="background: rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.05); border-radius: 8px; padding: 12px;">
                                <div style="font-weight: 700; font-size: 0.8rem; color: var(--text-dim); margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px;">Elenco Movimenti del Mese</div>
                                ${monthTransactions.length === 0 
                                    ? '<div style="font-size:0.8rem; color:var(--text-dim);">Nessun movimento registrato.</div>'
                                    : `<div style="display: flex; flex-direction: column; gap: 6px;">
                                          ${monthTransactions.map(t => {
                                              let typeBadge = '';
                                              let color = '#fff';
                                              let sign = '';
                                              if (t.type === 'INCOME') {
                                                  typeBadge = '🟢 Entrata';
                                                  color = '#10b981';
                                                  sign = '+';
                                              } else if (t.type === 'EXPENSE') {
                                                  typeBadge = '🔴 Uscita';
                                                  color = '#ef4444';
                                                  sign = '-';
                                              } else if (t.type === 'INTEREST') {
                                                  typeBadge = '⚡ Cedola / Interessi';
                                                  color = '#f59e0b';
                                                  sign = '+';
                                              } else if (t.type === 'TRANSFER') {
                                                  typeBadge = '⇄ Giroconto';
                                                  color = '#3b82f6';
                                                  sign = '';
                                              } else if (t.type === 'ACCOUNT_FEE') {
                                                  typeBadge = '💸 Costo Conto';
                                                  color = '#ef4444';
                                                  sign = '-';
                                              }
                                              const sourceW = wallets.find(w => w.id === t.walletId);
                                              const sourceLabel = sourceW ? (sourceW.accountName ? `${sourceW.accountName} ${sourceW.name}` : sourceW.name) : 'Conto';
                                              const destW = t.destinationWalletId ? wallets.find(w => w.id === t.destinationWalletId) : null;
                                              const destLabel = destW ? (destW.accountName ? `${destW.accountName} ${destW.name}` : destW.name) : '';
                                              const walletLabel = destLabel ? `${sourceLabel} ➔ ${destLabel}` : sourceLabel;
                                              return `
                                                  <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.8rem; background:rgba(255,255,255,0.02); padding:8px 12px; border-radius:6px; border: 1px solid rgba(255,255,255,0.04);">
                                                      <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
                                                          <span style="font-family:var(--mono); color:var(--text-dim);">${new Date(t.date).toLocaleDateString('it-IT')}</span>
                                                          <span style="font-size:0.75rem; background:rgba(255,255,255,0.05); padding:2px 8px; border-radius:10px; color:${color}; font-weight:600;">${typeBadge}</span>
                                                          <span style="color:#e2e8f0; font-weight:500;">${t.note || ''}</span>
                                                          <span style="font-size:0.7rem; color:var(--text-dim); background:rgba(0,0,0,0.15); padding:2px 6px; border-radius:4px;">${walletLabel}</span>
                                                      </div>
                                                      <div style="display: flex; align-items: center; gap: 8px;">
                                                          <strong style="color:${color}; font-family:var(--mono);">${sign}${formatEuro(Math.abs(t.amount))}</strong>
                                                          <button class="btn-delete-bank-tx" data-id="${t.id}" style="background:none; border:none; color:var(--red); cursor:pointer; font-size:0.95rem;" title="Elimina operazione e annulla">🗑️</button>
                                                      </div>
                                                  </div>
                                              `;
                                          }).join('')}
                                       </div>`
                                }
                            </div>
                        </td>
                    </tr>
                `;
            });
        }

        html += `</tbody></table></div>`;
        container.innerHTML = html;

        // Attivazione listener filtri
        const yearSelect = document.getElementById('select-recap-year');
        if (yearSelect) {
            yearSelect.addEventListener('change', (e) => {
                selectedRecapYear = e.target.value;
                renderAccountsHistoryView();
            });
        }

        const monthSelect = document.getElementById('select-table-month-filter');
        if (monthSelect) {
            monthSelect.addEventListener('change', (e) => {
                selectedTableMonthKey = e.target.value;
                renderAccountsHistoryView();
            });
        }

        // Accordion listeners for month details
        container.querySelectorAll('.btn-toggle-month-details').forEach(btn => {
            btn.addEventListener('click', () => {
                const monthKey = btn.dataset.month;
                const detailsRow = document.getElementById(`details-row-${monthKey}`);
                if (detailsRow) {
                    if (detailsRow.style.display === 'none') {
                        detailsRow.style.display = 'table-row';
                        btn.textContent = '▼';
                        btn.style.color = 'var(--accent)';
                    } else {
                        detailsRow.style.display = 'none';
                        btn.textContent = '▶';
                        btn.style.color = 'var(--text-dim)';
                    }
                }
            });
        });
    }

    // ── Gestione Modale Transazioni Bancarie ──
    function openBankModal(type = 'TRANSFER', sourceWalletId = null, targetDestWalletId = null) {
        if (!dom.bankModal) return;

        dom.bankTxType.value = type;
        dom.bankTxAmount.value = '';
        dom.bankTxNote.value = '';

        if (dom.bankTxDate) {
            const now = new Date();
            const currMonth = String(now.getMonth() + 1);
            const currYear = String(now.getFullYear());

            let targetYear = parseInt(selectedAccountsYear) || now.getFullYear();
            let targetMonth = parseInt(selectedAccountsMonth) || (now.getMonth() + 1);
            let targetDay = now.getDate();

            if (String(targetMonth) === currMonth && String(targetYear) === currYear) {
                targetDay = now.getDate();
            } else {
                const maxDays = new Date(targetYear, targetMonth, 0).getDate();
                targetDay = Math.min(now.getDate(), maxDays);
            }

            const pad = n => String(n).padStart(2, '0');
            dom.bankTxDate.value = `${targetYear}-${pad(targetMonth)}-${pad(targetDay)}`;
        }

        const wallets = BankEngine.getWallets(true);
        
        let sourceOptions = '';
        let destOptions = '';

        wallets.forEach(w => {
            const isPension = w.id === 'w_pension_main';
            const balStr = isPension ? '' : ` (${formatEuro(w.balance)})`;

            if (!isPension) {
                const isSelected = w.id === sourceWalletId ? 'selected' : '';
                sourceOptions += `<option value="${w.id}" ${isSelected}>${w.accountIcon} ${w.accountName} - ${w.name}${balStr}</option>`;
            }
            const isDestSelected = w.id === targetDestWalletId ? 'selected' : '';
            destOptions += `<option value="${w.id}" ${isDestSelected}>${w.accountIcon} ${w.accountName} - ${w.name}${balStr}</option>`;
        });

        if (dom.bankSelectSource) dom.bankSelectSource.innerHTML = sourceOptions;
        if (dom.bankSelectDest) dom.bankSelectDest.innerHTML = destOptions;

        if (type === TransactionTypes.TRANSFER) {
            if (targetDestWalletId === 'w_pension_main') {
                dom.bankTxTitle.innerText = "Versamento Deducibile Fondo Pensione";
                dom.bankTxNote.value = "Versamento Volontario Fondo Pensione (Deduzione IRPEF)";
            } else {
                dom.bankTxTitle.innerText = "Nuovo Giroconto / Trasferimento Tra Conti";
            }
            dom.groupSourceWallet.style.display = "block";
            dom.groupDestWallet.style.display = "block";
        } else if (type === TransactionTypes.INCOME) {
            dom.bankTxTitle.innerText = "Nuova Entrata";
            dom.groupSourceWallet.style.display = "block";
            dom.groupDestWallet.style.display = "none";
        } else if (type === TransactionTypes.EXPENSE) {
            dom.bankTxTitle.innerText = "Nuova Uscita";
            dom.groupSourceWallet.style.display = "block";
            dom.groupDestWallet.style.display = "none";
        } else if (type === TransactionTypes.INTEREST) {
            dom.bankTxTitle.innerText = "Accredito Interessi / Cedole BTP";
            dom.groupSourceWallet.style.display = "block";
            dom.groupDestWallet.style.display = "none";
            dom.bankTxNote.value = "Cedole BTP / Interessi";
        } else if (type === TransactionTypes.ACCOUNT_FEE) {
            dom.bankTxTitle.innerText = "💸 Costi Fissi Conto";
            dom.groupSourceWallet.style.display = "block";
            dom.groupDestWallet.style.display = "none";
            // Aggiunge i quick-chip suggeriti sotto il campo nota
            if (dom.bankTxNote) {
                dom.bankTxNote.value = '';
                dom.bankTxNote.placeholder = 'es. Imposta di Bollo, Giacienza, Canone...';
            }
            // Aggiunge (o aggiorna) i chip di suggerimento
            let chipContainer = document.getElementById('account-fee-chips');
            if (!chipContainer) {
                chipContainer = document.createElement('div');
                chipContainer.id = 'account-fee-chips';
                chipContainer.style.cssText = 'display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;';
                dom.bankTxNote.parentNode.appendChild(chipContainer);
            }
            const feeTypes = [
                { label: '🏛️ Imposta di Bollo', note: 'Imposta di Bollo 0.2% (DL 201/2011)' },
                { label: '🏦 Tassa Giacienza', note: 'Tassa di Giacienza Conto' },
                { label: '📈 Costo PAC', note: 'Costo Abbonamento / Piano PAC' },
                { label: '💳 Canone Conto', note: 'Canone Mensile / Annuale Conto' },
                { label: '📋 Altro', note: '' }
            ];
            chipContainer.innerHTML = feeTypes.map(f =>
                `<button type="button" data-note="${f.note}" style="padding:4px 10px; background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.3); color:#ef4444; border-radius:20px; font-size:0.72rem; font-weight:600; cursor:pointer; transition: all 0.2s;" class="fee-chip-btn">${f.label}</button>`
            ).join('');
            chipContainer.querySelectorAll('.fee-chip-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    if (dom.bankTxNote) dom.bankTxNote.value = btn.dataset.note;
                });
            });
        }

        dom.bankModal.classList.remove('hidden');
    }

    function closeBankModal() {
        if (dom.bankModal) dom.bankModal.classList.add('hidden');
        // Pulizia chip costi conto (evita duplicazioni alla riapertura)
        const chips = document.getElementById('account-fee-chips');
        if (chips) chips.remove();
        if (dom.bankTxNote) dom.bankTxNote.placeholder = 'es. Accredito Interessi, Giroconto...';
    }

    dom.closeBankModal?.addEventListener('click', closeBankModal);
    dom.cancelBankTx?.addEventListener('click', closeBankModal);

    dom.formBankTx?.addEventListener('submit', (e) => {
        e.preventDefault();
        const type = dom.bankTxType.value;
        const sourceWalletId = dom.bankSelectSource.value;
        const destWalletId = dom.bankSelectDest.value;
        const amount = parseFloat(dom.bankTxAmount.value);
        const note = dom.bankTxNote.value;

        let txDate = null;
        if (dom.bankTxDate && dom.bankTxDate.value) {
            const [y, m, d] = dom.bankTxDate.value.split('-').map(Number);
            txDate = new Date(y, m - 1, d, 12, 0, 0).toISOString();
            
            // Aggiorna i filtri del mese per mostrare subito l'operazione appena inserita
            selectedAccountsMonth = String(m);
            selectedAccountsYear = String(y);
        }

        try {
            BankEngine.addTransaction({
                walletId: sourceWalletId,
                destinationWalletId: type === TransactionTypes.TRANSFER ? destWalletId : null,
                amount,
                type,
                note,
                date: txDate
            });
            closeBankModal();
            renderAccountsView();
            refreshAccountDependentDashboard();
        } catch (err) {
            alert(err.message);
        }
    });

    // ── Gestione Modale Custom Modifica Saldo Wallet ──
    function openEditBalanceModal(walletId, walletName, currentBal) {
        const modal = document.getElementById('modal-edit-wallet-balance');
        const idInput = document.getElementById('edit-wallet-id');
        const balInput = document.getElementById('edit-wallet-new-balance');
        const subtitle = document.getElementById('edit-wallet-modal-subtitle');
        if (!modal || !idInput || !balInput) return;

        idInput.value = walletId;
        balInput.value = currentBal;
        if (subtitle) subtitle.innerText = `Imposta il saldo contabile reale per "${walletName}"`;

        modal.classList.remove('hidden');
        setTimeout(() => {
            balInput.focus();
            balInput.select();
        }, 100);
    }

    function closeEditBalanceModal() {
        const modal = document.getElementById('modal-edit-wallet-balance');
        if (modal) modal.classList.add('hidden');
    }

    document.getElementById('close-modal-edit-balance')?.addEventListener('click', closeEditBalanceModal);
    document.getElementById('btn-cancel-edit-balance')?.addEventListener('click', closeEditBalanceModal);

    document.getElementById('form-edit-wallet-balance')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const walletId = document.getElementById('edit-wallet-id')?.value;
        const newBal = document.getElementById('edit-wallet-new-balance')?.value;

        if (walletId && newBal !== undefined && newBal.trim() !== '') {
            try {
                BankEngine.updateWalletBalanceDirect(walletId, newBal);
                closeEditBalanceModal();
                renderAccountsView();
                refreshAccountDependentDashboard();
            } catch(err) {
                alert(err.message);
            }
        }
    });

    // ── Asset PAC Modal Execution ──
    const PAC_ASSETS = ['equity', 'bond', 'gold'];

    dom.btnCloseModal?.addEventListener('click', () => {
        dom.modal.classList.add('hidden');
    });

    function updatePacModalForBroker() {
        const broker = dom.pacBrokerSelect?.value || 'bpm';
        const isTR = broker === 'traderepublic';

        if (isTR) {
            const trEqPrice = getAssetPrice(portfolioData?.traderepublic, 'equity', currentMarketData) || 166.28;
            const trScPrice = getAssetPrice(portfolioData?.traderepublic, 'smallcap', currentMarketData) || 28.78;
            const trBoPrice = getAssetPrice(portfolioData?.traderepublic, 'bond', currentMarketData) || 4.8875;
            if (dom.manualPriceEquity) dom.manualPriceEquity.value = trEqPrice;
            if (dom.manualPriceSmallcap) dom.manualPriceSmallcap.value = trScPrice;
            if (dom.manualPriceBond) dom.manualPriceBond.value = trBoPrice;

            if (dom.manualPriceSmallcap) dom.manualPriceSmallcap.closest('.mini-form-group').style.display = 'block';
            if (dom.manualPriceBond)     dom.manualPriceBond.closest('.mini-form-group').style.display     = 'block';
            if (dom.manualPriceOvernight)dom.manualPriceOvernight.closest('.mini-form-group').style.display= 'none';
            if (dom.manualPriceGold)     dom.manualPriceGold.closest('.mini-form-group').style.display     = 'none';
            
            const eqLabel = dom.manualPriceEquity?.previousElementSibling;
            if (eqLabel) eqLabel.innerText = 'VWCE (Azionario) €';
            const scLabel = dom.manualPriceSmallcap?.previousElementSibling;
            if (scLabel) scLabel.innerText = 'IUSN (Small Cap) €';
            const boLabel = dom.manualPriceBond?.previousElementSibling;
            if (boLabel) boLabel.innerText = 'AGGH (Obbligazionario) €';
        } else {
            if (currentMarketData && currentMarketData.prices) {
                if (dom.manualPriceEquity)   dom.manualPriceEquity.value   = currentMarketData.prices.equity   || 0;
                if (dom.manualPriceSmallcap) dom.manualPriceSmallcap.value = currentMarketData.prices.smallcap || 0;
                if (dom.manualPriceBond)     dom.manualPriceBond.value     = currentMarketData.prices.bond     || 0;
                if (dom.manualPriceOvernight)dom.manualPriceOvernight.value= currentMarketData.prices.overnight|| 0;
                if (dom.manualPriceGold)     dom.manualPriceGold.value     = currentMarketData.prices.gold     || 0;
            }

            if (dom.manualPriceSmallcap) dom.manualPriceSmallcap.closest('.mini-form-group').style.display = 'block';
            if (dom.manualPriceBond)     dom.manualPriceBond.closest('.mini-form-group').style.display     = 'block';
            if (dom.manualPriceOvernight)dom.manualPriceOvernight.closest('.mini-form-group').style.display= 'block';
            if (dom.manualPriceGold)     dom.manualPriceGold.closest('.mini-form-group').style.display     = 'block';
            
            const eqLabel = dom.manualPriceEquity?.previousElementSibling;
            if (eqLabel) eqLabel.innerText = 'Equity €';
            const scLabel = dom.manualPriceSmallcap?.previousElementSibling;
            if (scLabel) scLabel.innerText = 'SmallCap €';
            const boLabel = dom.manualPriceBond?.previousElementSibling;
            if (boLabel) boLabel.innerText = 'Bond €';
        }

        if (dom.s3CommSmallcap)  dom.s3CommSmallcap.closest('.mini-form-group').style.display  = 'block';
        if (dom.s3CommBond)      dom.s3CommBond.closest('.mini-form-group').style.display      = 'block';
        if (dom.s3CommOvernight) dom.s3CommOvernight.closest('.mini-form-group').style.display = isTR ? 'none' : 'block';
        if (dom.s3CommGold)      dom.s3CommGold.closest('.mini-form-group').style.display      = isTR ? 'none' : 'block';
        if (dom.s3CommEquity)    dom.s3CommEquity.previousElementSibling.innerText = isTR ? 'Comm. VWCE €' : 'Comm. Eq €';
        if (dom.s3CommSmallcap)  dom.s3CommSmallcap.previousElementSibling.innerText = isTR ? 'Comm. IUSN €' : 'Comm. SC €';
        if (dom.s3CommBond)      dom.s3CommBond.previousElementSibling.innerText = isTR ? 'Comm. AGGH €' : 'Comm. Bond €';

        if (dom.s3PriceSmallcap)  dom.s3PriceSmallcap.closest('.mini-form-group').style.display  = 'block';
        if (dom.s3PriceBond)      dom.s3PriceBond.closest('.mini-form-group').style.display      = 'block';
        if (dom.s3PriceOvernight) dom.s3PriceOvernight.closest('.mini-form-group').style.display = isTR ? 'none' : 'block';
        if (dom.s3PriceGold)      dom.s3PriceGold.closest('.mini-form-group').style.display      = isTR ? 'none' : 'block';
        if (dom.s3PriceEquity)    dom.s3PriceEquity.previousElementSibling.innerText = isTR ? 'VWCE €' : 'Equity €';
        if (dom.s3PriceSmallcap)  dom.s3PriceSmallcap.previousElementSibling.innerText = isTR ? 'IUSN €' : 'SmallCap €';
        if (dom.s3PriceBond)      dom.s3PriceBond.previousElementSibling.innerText = isTR ? 'AGGH €' : 'Bond €';
    }

    dom.btnAcquista?.addEventListener('click', () => {
        dom.inputAmount.value = '';
        dom.btnCalcola.disabled = true;
        updatePacModalForBroker();
        dom.modal.classList.remove('hidden');
        showStep(1);
    });

    // ── Cashback Trade Republic Modal Handlers ──
    function openCashbackModal() {
        if (!portfolioData || !portfolioData.traderepublic) return;
        const select = dom.cashbackAssetSelect;
        if (select) {
            select.innerHTML = '';
            const trAssets = Object.keys(portfolioData.traderepublic).filter(k => k !== 'cash' && k !== 'totalCommissions');
            const assetNames = {
                equity: 'Equity (VWCE)',
                smallcap: 'SmallCap (IUSN)',
                bond: 'Bond (AGGH)',
                overnight: 'Overnight (XEON)',
                gold: 'Gold (SGLD)'
            };
            trAssets.forEach(aKey => {
                const asset = portfolioData.traderepublic[aKey];
                const label = assetNames[aKey] || aKey.toUpperCase();
                const isinStr = asset.isin && asset.isin !== 'N/A' ? ` - ${asset.isin}` : '';
                const opt = document.createElement('option');
                opt.value = aKey;
                opt.textContent = `${label}${isinStr}`;
                select.appendChild(opt);
            });
        }

        const months = ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"];
        if (dom.cashbackMonth) {
            dom.cashbackMonth.value = months[new Date().getMonth()];
        }
        if (dom.cashbackAmount) dom.cashbackAmount.value = '';
        dom.cashbackModal?.classList.remove('hidden');
    }

    dom.btnCashbackTr?.addEventListener('click', openCashbackModal);
    dom.closeCashbackModal?.addEventListener('click', () => dom.cashbackModal?.classList.add('hidden'));
    dom.btnCancelCashback?.addEventListener('click', () => dom.cashbackModal?.classList.add('hidden'));

    dom.formCashbackTr?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const assetKey = dom.cashbackAssetSelect?.value;
        const amount = parseFloat(dom.cashbackAmount?.value);
        const month = dom.cashbackMonth?.value || 'Maggio';

        if (!assetKey || isNaN(amount) || amount <= 0) {
            alert("Inserisci un importo valido.");
            return;
        }

        const asset = portfolioData.traderepublic[assetKey];
        const isin = asset?.isin;
        const livePrice = (isin && currentMarketData?.isinPrices?.[isin]) ? currentMarketData.isinPrices[isin] : (currentMarketData?.prices?.[assetKey] || 0);

        if (livePrice <= 0) {
            alert("Prezzo dell'asset non disponibile per calcolare i lotti.");
            return;
        }

        const lots = amount / livePrice;
        const split = {};
        split[assetKey] = {
            lots: lots,
            price: livePrice,
            amount: amount,
            commission: 0
        };
        split.cashBuffer = 0;

        try {
            const res = await fetch('/api/v2/execute', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    broker: 'traderepublic',
                    split: split,
                    totalAmount: amount,
                    month: month,
                    isCashback: true
                })
            });
            const result = await res.json();
            if (result.success) {
                dom.cashbackModal?.classList.add('hidden');
                loadAllData();
            } else {
                alert("Errore registrazione cashback");
            }
        } catch (err) {
            console.error(err);
            alert("Errore di connessione durante la registrazione del cashback");
        }
    });

    dom.pacBrokerSelect?.addEventListener('change', () => {
        updatePacModalForBroker();
    });

    dom.btnToggleManualPrices?.addEventListener('click', () => {
        const sec = dom.manualPricesSection;
        if (!sec) return;
        const isHidden = sec.style.display === 'none' || sec.classList.contains('hidden-section');
        if (sec.style.display === 'none') {
            sec.style.display = 'block';
            sec.classList.remove('hidden-section');
        } else {
            sec.style.display = 'none';
        }
        dom.btnToggleManualPrices.innerText = sec.style.display === 'none' ? 'Prezzi non corretti? Inserimento manuale' : 'Annulla inserimento manuale';
    });

    dom.inputAmount?.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        dom.btnCalcola.disabled = isNaN(val) || val < 100;
    });

    function showStep(stepNum) {
        const steps = [dom.step1, dom.step2, dom.step3, dom.step4];
        steps.forEach((s, idx) => {
            if (s) {
                if (idx + 1 === stepNum) {
                    s.classList.remove('hidden');
                    s.classList.add('active');
                } else {
                    s.classList.add('hidden');
                    s.classList.remove('active');
                }
            }
        });
        if (dom.currentStep) dom.currentStep.innerText = stepNum;
    }

    dom.btnCalcola?.addEventListener('click', async () => {
        const amount = parseFloat(dom.inputAmount.value);
        const broker = dom.pacBrokerSelect?.value || 'bpm';
        const overridePrices = {};
        
        const activeAssets = broker === 'traderepublic' ? ['equity', 'smallcap', 'bond'] : ['equity', 'smallcap', 'bond', 'gold'];

        activeAssets.forEach(a => {
            const cap = a.charAt(0).toUpperCase() + a.slice(1);
            const isin = portfolioData?.[broker]?.[a]?.isin;
            const livePrice = (isin && currentMarketData?.isinPrices?.[isin]) ? currentMarketData.isinPrices[isin] : (currentMarketData?.prices?.[a] || 0);
            overridePrices[a] = parseFloat(dom[`manualPrice${cap}`]?.value) || livePrice;
        });

        if (activeAssets.some(a => overridePrices[a] <= 0)) {
            alert("Inserisci prezzi validi (maggiori di zero) per gli asset del conto selezionato.");
            return;
        }

        showStep(2);

        try {
            const res = await fetch('/api/v2/allocate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    broker,
                    amount,
                    manualPrices: overridePrices
                })
            });
            const result = await res.json();
            if (result.error) throw new Error(result.error);
            
            currentSplitResult = result;
            currentSplitResult.amount = amount;
            currentSplitResult.broker = broker;

            if (broker === 'traderepublic') {
                // For Trade Republic, calculate fractional lots exactly so the amount remains precise
                activeAssets.forEach(id => {
                    if (result.split[id]) {
                        result.split[id].price = overridePrices[id] || result.split[id].price;
                        result.split[id].amount = amount * result.split[id].purchaseWeight;
                        result.split[id].lots = result.split[id].price > 0 ? (result.split[id].amount / result.split[id].price) : 0;
                    }
                });
                result.split.cashBuffer = 0;
            } else {
                // For BPM, use integer lots and extra lots distribution
                activeAssets.forEach(id => {
                    if (overridePrices[id] && result.split[id]) {
                        result.split[id].price = overridePrices[id];
                        result.split[id].amount = result.split[id].lots * overridePrices[id];
                    }
                });

                let remainingCash = amount;
                activeAssets.forEach(id => {
                    if (result.split[id]) {
                        remainingCash -= (result.split[id].lots * result.split[id].price);
                    }
                });
                
                const assetsSorted = activeAssets.map(id => ({ 
                    id, 
                    price: overridePrices[id] || result.split[id]?.price || 0
                })).filter(a => a.price > 0).sort((a, b) => a.price - b.price);

                for (let a of assetsSorted) {
                    if (remainingCash >= a.price && result.split[a.id]) {
                        const extraLots = Math.floor(remainingCash / a.price);
                        result.split[a.id].lots += extraLots;
                        result.split[a.id].amount = result.split[a.id].lots * a.price;
                        remainingCash -= (extraLots * a.price);
                    }
                }

                result.split.cashBuffer = Math.round(remainingCash * 100) / 100;
            }

            activeAssets.forEach(a => {
                const cap = a.charAt(0).toUpperCase() + a.slice(1);
                if (dom[`s3Price${cap}`] && result.split[a]) dom[`s3Price${cap}`].value = result.split[a].price || 0;
                if (dom[`s3Comm${cap}`]) dom[`s3Comm${cap}`].value = 0;
            });

            result.amount = amount;
            currentSplitResult = result;

            renderResults(result);
            showStep(3);

        } catch (error) {
            console.error(error);
            alert("Errore durante il calcolo del riparto: " + error.message);
            showStep(1);
        }
    });

    function renderResults(res) {
        if (dom.pacLastUpdate) dom.pacLastUpdate.innerText = formatMarketUpdate(currentMarketData);
        dom.aiText.innerText = res.explanation || "Analisi completata.";

        dom.resultsContainer.innerHTML = '';
        const isTR = res.broker === 'traderepublic';
        const assetsInfo = {
            equity: { 
                name: 'VWCE (Azionario Globale)', 
                icon: '📈' 
            },
            smallcap: { name: 'IUSN (Small Cap World)', icon: '🌱' },
            bond: { name: 'AGGH (Obbligazionario)', icon: '📜' },
            gold: { name: 'SGLD (Oro Fisico)', icon: '🏆' }
        };

        const allowedForBroker = isTR ? ['equity', 'smallcap', 'bond'] : ['equity', 'smallcap', 'bond', 'gold'];
        const pacAssetKeys = allowedForBroker.filter(k => res.split[k]);
        pacAssetKeys.forEach(assetId => {
            const a = { id: assetId, ...assetsInfo[assetId] };
            const data = res.split[a.id];
            const purchaseWeight = data.purchaseWeight || data.weight || 1.0;
            const purchasePct = (purchaseWeight * 100).toFixed(1);

            let inputHtml = '';
            if (isTR) {
                inputHtml = `
                    <div class="manual-lots-row" style="margin-top:0.5rem;">
                        <label class="lots-label">Importo:</label>
                        <input type="number" step="0.01" class="lots-input manual-amount-tr" id="manual-amount-${a.id}" data-asset="${a.id}" data-price="${data.price}" value="${data.amount.toFixed(2)}" min="0">
                        <span class="lots-price-tag">€ (Lotti stimati: ${formatLots(data.lots)})</span>
                    </div>
                `;
            } else {
                inputHtml = `
                    <div class="manual-lots-row" style="margin-top:0.5rem;">
                        <label class="lots-label">Lotti:</label>
                        <input type="number" class="lots-input" id="manual-lots-${a.id}" data-asset="${a.id}" data-price="${data.price}" value="${data.lots}" min="0">
                        <span class="lots-price-tag">× ${formatEuro(data.price)}</span>
                    </div>
                `;
            }

            dom.resultsContainer.innerHTML += `
                <div class="alloc-card-premium">
                    <div class="alloc-card-header">
                        <span class="alloc-icon-mini">${a.icon}</span>
                        <div class="alloc-title-wrap">
                            <span class="alloc-name">${a.name}</span>
                            <span class="alloc-weight">Acquisto PAC: <strong>${purchasePct}%</strong></span>
                        </div>
                    </div>
                    <div class="alloc-card-body">
                        <div class="alloc-main-value" id="alloc-amount-${a.id}">${formatEuro(data.amount)}</div>
                        ${inputHtml}
                    </div>
                </div>
            `;
        });
    }

    dom.btnConferma?.addEventListener('click', async () => {
        const selectedBroker = dom.pacBrokerSelect?.value || 'bpm';
        const amount = currentSplitResult.amount;
        const isTR = (selectedBroker === 'traderepublic');
        const activeAssets = isTR ? ['equity', 'smallcap', 'bond'] : ['equity', 'smallcap', 'bond', 'gold'];

        const prices = {};
        const commissions = {};
        activeAssets.forEach(a => {
            const cap = a.charAt(0).toUpperCase() + a.slice(1);
            prices[a] = parseFloat(dom[`s3Price${cap}`]?.value) || currentSplitResult.split[a]?.price || 0;
            commissions[a] = parseFloat(dom[`s3Comm${cap}`]?.value) || 0;
        });
        
        const split = JSON.parse(JSON.stringify(currentSplitResult.split));
        
        activeAssets.forEach(id => {
            if (!split[id]) return;
            const price = prices[id] || split[id].price || 0;
            const comm = commissions[id] || 0;
            
            let lots = 0;
            let amountVal = 0;

            if (isTR) {
                const manualInput = document.getElementById(`manual-amount-${id}`);
                const manualAmount = manualInput ? parseFloat(manualInput.value) : NaN;
                amountVal = !isNaN(manualAmount) ? Math.max(0, manualAmount) : (split[id].amount || 0);
                lots = price > 0 ? (amountVal / price) : 0;
            } else {
                const manualInput = document.getElementById(`manual-lots-${id}`);
                const manualLots  = manualInput ? parseInt(manualInput.value) : NaN;
                lots = !isNaN(manualLots) ? Math.max(0, manualLots) : (split[id].lots || 0);
                amountVal = lots * price;
            }

            split[id].lots = lots;
            split[id].amount = amountVal;
            split[id].price = price;
            split[id].commission = comm;
        });

        const actualInvestedAmount = Math.round(activeAssets.reduce((acc, a) => {
            return acc + (split[a]?.amount || 0);
        }, 0) * 100) / 100;
        
        // Compute cash buffer
        const totalCost = actualInvestedAmount + activeAssets.reduce((acc, a) => acc + (split[a]?.commission || 0), 0);
        split.cashBuffer = Math.round(Math.max(0, amount - totalCost) * 100) / 100;

        showStep(2);

        try {
            const res = await fetch('/api/v2/execute', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    broker: selectedBroker,
                    split: split,
                    totalAmount: actualInvestedAmount,
                    month: dom.orderMonth?.value || 'Maggio'
                })
            });
            const result = await res.json();
            
            if (result.success) {
                // Scalare l'importo effettivo investito in titoli dal wallet Oeconomia corrispondente
                deductFromOeconomiaWallet(selectedBroker, actualInvestedAmount, `Ordine PAC (${selectedBroker.toUpperCase()})`);
                dom.modal.classList.add('hidden');
                loadAllData();
            }
        } catch (error) {
            alert("Errore esecuzione ordine");
            showStep(3);
        }
    });

    function rollbackOeconomiaPacTransaction(pacItem) {
        if (!pacItem) return;
        if (pacItem.isCashback) {
            console.log("[Bank Engine] Operazione di Cashback, nessun storno bancario necessario.");
            return;
        }
        try {
            const txs = BankEngine.getTransactions();
            const brokerName = (pacItem.broker || 'bpm').toLowerCase();
            const walletId = (brokerName === 'traderepublic') ? 'w_tr_main' : 'w_bpm_main';

            const match = txs.find(t => t.walletId === walletId && t.note && t.note.includes('Ordine PAC'));
            if (match) {
                BankEngine.deleteTransaction(match.id);
                console.log(`[Bank Engine] Stornata transazione PAC ${match.id} dal wallet ${walletId}.`);
            } else if (pacItem.totalAmount > 0) {
                BankEngine.addTransaction({
                    walletId,
                    amount: parseFloat(pacItem.totalAmount),
                    type: TransactionTypes.INCOME,
                    note: `Storno Ordine PAC (${brokerName.toUpperCase()})`
                });
                console.log(`[Bank Engine] Riaccreditati ${formatEuro(pacItem.totalAmount)} sul wallet ${walletId}.`);
            }
        } catch (e) {
            console.error("[Bank Engine Rollback Error]", e);
        }
    }

    // ── Storico PAC Table ──
    function renderHistory(history) {
        if (!dom.historyTable) return;
        dom.historyTable.innerHTML = '';

        history.forEach(item => {
            const tr = document.createElement('tr');
            const dateObj = new Date(item.date);
            const dateStr = `${dateObj.getDate()}/${dateObj.getMonth()+1}/${dateObj.getFullYear()}`;
            const brokerName = (item.broker || 'bpm').toUpperCase();
            const isCashback = !!item.isCashback;
            const tagColor = isCashback ? '#10b981' : 'var(--accent)';
            const brokerTag = isCashback ? `${brokerName} CASHBACK` : brokerName;

            tr.innerHTML = `
                <td>${dateStr} <span style="font-size:0.7rem; color:${tagColor}; font-weight:bold;">[${brokerTag}]</span></td>
                <td style="font-weight:bold;">${formatEuro(item.totalAmount)}</td>
                <td>${formatLots(item.split.equity?.lots || 0)} lotti (@${formatEuro(item.split.equity?.price || 0)})</td>
                <td>${formatLots(item.split.smallcap?.lots || 0)} lotti</td>
                <td>${formatLots(item.split.bond?.lots || 0)} lotti (@${formatEuro(item.split.bond?.price || 0)})</td>
                <td>${formatLots(item.split.overnight?.lots || 0)} lotti</td>
                <td>${formatLots(item.split.gold?.lots || 0)} lotti (@${formatEuro(item.split.gold?.price || 0)})</td>
                <td>${formatEuro(item.split.cashBuffer || 0)}</td>
                <td>${formatEuro(0)}</td>
                <td><button class="delete-btn" data-id="${item.id || item.date}" style="background:none; border:none; color:var(--red); cursor:pointer; font-size:1.1rem;" title="Elimina e storna">🗑️</button></td>
            `;
            dom.historyTable.appendChild(tr);
        });

        if (!dom.historyTable._hasListener) {
            dom.historyTable.addEventListener('click', (e) => {
                const btn = e.target.closest('.delete-btn');
                if (!btn) return;
                idToDelete = btn.dataset.id;
                dom.deleteModal.classList.remove('hidden');
            });
            
            dom.cancelDeleteBtn?.addEventListener('click', () => {
                dom.deleteModal.classList.add('hidden');
                idToDelete = null;
            });
            
            dom.confirmDeleteBtn?.addEventListener('click', async () => {
                if (!idToDelete) return;
                try {
                    const historyList = portfolioData?.history || [];
                    const itemToRollback = historyList.find(h => String(h.id || h.date) === String(idToDelete));

                    const res = await fetch(`/api/v2/history/${idToDelete}?t=${Date.now()}`, { method: 'DELETE' });
                    const data = await res.json();
                    if (data.success) {
                        if (itemToRollback) {
                            rollbackOeconomiaPacTransaction(itemToRollback);
                        }
                        dom.deleteModal.classList.add('hidden');
                        idToDelete = null;
                        loadAllData();
                    }
                } catch (err) {
                    alert("Errore eliminazione");
                }
            });
            dom.historyTable._hasListener = true;
        }
    }

    // ── Market Refresh & AI Listener ──
    dom.btnRefreshMarket?.addEventListener('click', async () => {
        dom.btnRefreshMarket.disabled = true;
        dom.btnRefreshMarket.classList.add('btn-loading');
        dom.btnRefreshMarket.innerText = '⌛ Aggiornamento Prezzi...';
        if (dom.globalLoader) dom.globalLoader.style.display = 'block';

        try {
            const res = await fetch('/api/v2/refresh-market', { method: 'POST' });
            const data = await res.json();
            if (data.error) throw new Error(data.error);

            currentMarketData = data;
            const pRes = await fetch(`/api/v2/portfolio?t=${Date.now()}`);
            portfolioData = await pRes.json();
            renderDashboard(portfolioData, currentMarketData);

            if (data.ai_status === 'online') {
                dom.btnRefreshMarket.innerText = '✅ AI Online';
            } else {
                dom.btnRefreshMarket.innerText = '✅ Prezzi Aggiornati';
            }
            setTimeout(() => {
                dom.btnRefreshMarket.innerText = '↻ Aggiorna Prezzi AI';
                dom.btnRefreshMarket.classList.remove('btn-loading');
            }, 3000);

        } catch (error) {
            console.error('Refresh error:', error);
            dom.btnRefreshMarket.innerText = '❌ Errore';
            setTimeout(() => {
                dom.btnRefreshMarket.innerText = '↻ Aggiorna Prezzi AI';
                dom.btnRefreshMarket.classList.remove('btn-loading');
            }, 3000);
        } finally {
            dom.btnRefreshMarket.disabled = false;
            if (dom.globalLoader) dom.globalLoader.style.display = 'none';
        }
    });

    // ── Send Email Report Listener ──
    const btnSendEmail = document.getElementById('btn-send-email');
    btnSendEmail?.addEventListener('click', async () => {
        btnSendEmail.disabled = true;
        btnSendEmail.classList.add('btn-loading');
        btnSendEmail.innerText = '⌛ Invio Email...';
        if (dom.globalLoader) dom.globalLoader.style.display = 'block';

        try {
            const wallets = BankEngine.getWallets();
            const transactions = BankEngine.getTransactions();
            
            const payload = {
                portfolio: portfolioData,
                market: currentMarketData,
                wallets: wallets,
                transactions: transactions
            };

            const res = await fetch('/api/v2/send-email', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!res.ok || data.error) throw new Error(data.error || 'Server error');

            btnSendEmail.innerText = '✉️ Email Inviata!';
            setTimeout(() => {
                btnSendEmail.innerText = '✉️ Invia Mail';
                btnSendEmail.classList.remove('btn-loading');
            }, 3000);

        } catch (error) {
            console.error('Send email error:', error);
            btnSendEmail.innerText = '❌ Errore Invio';
            alert(`Errore invio email: ${error.message}`);
            setTimeout(() => {
                btnSendEmail.innerText = '✉️ Invia Mail';
                btnSendEmail.classList.remove('btn-loading');
            }, 3000);
        } finally {
            btnSendEmail.disabled = false;
            if (dom.globalLoader) dom.globalLoader.style.display = 'none';
        }
    });

    // ── Send Analytics Email Listener ──
    document.addEventListener('click', async (e) => {
        const btn = e.target.closest('#btn-send-analytics-email');
        if (!btn) return;

        const data = window._lastAnalyticsData;
        if (!data) { alert('Dati non ancora caricati, premi prima "Aggiorna Analytics".'); return; }

        btn.disabled = true;
        btn.innerText = '⌛ Invio...';

        try {
            const res = await fetch('/api/v2/send-analytics-email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            const result = await res.json();
            if (!res.ok || result.error) throw new Error(result.error || 'Server error');
            btn.innerText = '✅ Inviata!';
            setTimeout(() => { btn.innerText = '✉️ Invia Report'; btn.disabled = false; }, 3000);
        } catch (err) {
            console.error('Analytics email error:', err);
            btn.innerText = '❌ Errore';
            alert(`Errore: ${err.message}`);
            setTimeout(() => { btn.innerText = '✉️ Invia Report'; btn.disabled = false; }, 3000);
        }
    });

    // ── Portfolio Configuration System ──
    let currentConfigBroker = 'bpm';
    let configAssetMap = {};

    function renderConfigAssetsList() {
        const container = document.getElementById('config-assets-list');
        if (!container) return;

        container.innerHTML = '';

        const assetNames = {
            equity: 'Equity (Azionario)',
            smallcap: 'SmallCap (Piccole Imprese)',
            bond: 'Bond (Obbligazionario)',
            overnight: 'Overnight (Liquidità)',
            gold: 'Gold (Oro Fisico)'
        };

        const assetIcons = {
            equity: '📈', smallcap: '🌱', bond: '🛡️', overnight: '⚡', gold: '🥇'
        };

        const visibleAssets = ASSETS.filter(a => {
            const data = configAssetMap[a] || {};
            return (data.lots > 0 || data.pmc > 0 || data.forceShow);
        });

        if (visibleAssets.length === 0) {
            container.innerHTML = `<div style="text-align:center; padding: 1.5rem; color: var(--text-dim); font-size: 0.85rem; background: rgba(0,0,0,0.2); border-radius: 10px;">Nessun titolo attivo in questo portafoglio. Clicca "+ Aggiungi Titolo" in basso.</div>`;
        } else {
            visibleAssets.forEach(a => {
                const data = configAssetMap[a] || { lots: 0, isin: '', pmc: 0 };
                const row = document.createElement('div');
                row.style.cssText = `background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 10px 14px; display: flex; flex-direction: column; gap: 8px;`;
                
                row.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <span style="font-weight: 700; color: #fff; font-size: 0.9rem; display: flex; align-items: center; gap: 6px;">
                            <span>${assetIcons[a] || '🪙'}</span> ${assetNames[a] || a.toUpperCase()}
                        </span>
                        <button class="btn-remove-config-asset" data-asset="${a}" style="background: none; border: none; color: #ef4444; cursor: pointer; font-size: 0.9rem;" title="Rimuovi titolo dal portafoglio">🗑️</button>
                    </div>
                    <div style="display: grid; grid-template-columns: 80px 1fr 100px; gap: 8px; align-items: center;">
                        <div>
                            <label style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 2px;">Lotti</label>
                            <input type="number" class="config-input-lots" data-asset="${a}" value="${data.lots || 0}" min="0" style="width: 100%; padding: 6px; background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1); border-radius: 6px; color: #fff; font-family: var(--mono);">
                        </div>
                        <div>
                            <label style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 2px;">ISIN Code</label>
                            <input type="text" class="config-input-isin" data-asset="${a}" value="${data.isin || ''}" placeholder="es. IE00BK5BQT80" style="width: 100%; padding: 6px; background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1); border-radius: 6px; color: #fff; font-family: var(--mono); font-size: 0.8rem;">
                        </div>
                        <div>
                            <label style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 2px;">PMC €</label>
                            <input type="number" class="config-input-pmc" data-asset="${a}" value="${data.pmc || 0}" step="0.001" style="width: 100%; padding: 6px; background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1); border-radius: 6px; color: #fff; font-family: var(--mono);">
                        </div>
                    </div>
                `;
                container.appendChild(row);
            });
        }

        container.querySelectorAll('.config-input-lots').forEach(inp => {
            inp.addEventListener('input', (e) => {
                const a = e.target.dataset.asset;
                if (!configAssetMap[a]) configAssetMap[a] = {};
                configAssetMap[a].lots = parseInt(e.target.value) || 0;
            });
        });

        container.querySelectorAll('.config-input-isin').forEach(inp => {
            inp.addEventListener('input', (e) => {
                const a = e.target.dataset.asset;
                if (!configAssetMap[a]) configAssetMap[a] = {};
                configAssetMap[a].isin = e.target.value;
            });
        });

        container.querySelectorAll('.config-input-pmc').forEach(inp => {
            inp.addEventListener('input', (e) => {
                const a = e.target.dataset.asset;
                if (!configAssetMap[a]) configAssetMap[a] = {};
                configAssetMap[a].pmc = parseFloat(e.target.value) || 0;
            });
        });

        container.querySelectorAll('.btn-remove-config-asset').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const a = e.target.dataset.asset;
                if (configAssetMap[a]) {
                    configAssetMap[a].lots = 0;
                    configAssetMap[a].pmc = 0;
                    configAssetMap[a].forceShow = false;
                }
                renderConfigAssetsList();
            });
        });
    }

    async function loadPortfolioModalData(brokerKey = 'bpm') {
        currentConfigBroker = brokerKey;
        try {
            const res = await fetch(`/api/v2/portfolio?t=${Date.now()}`);
            const p = await res.json();
            const targetP = p[brokerKey] || (brokerKey === 'bpm' ? p : {});

            configAssetMap = {};
            ASSETS.forEach(a => {
                const item = targetP[a] || {};
                configAssetMap[a] = {
                    lots: item.lots || 0,
                    isin: item.isin || '',
                    pmc: item.pmc || 0,
                    forceShow: (item.lots > 0 || item.pmc > 0)
                };
            });

            if (dom.initCash) dom.initCash.value = targetP.cash || 0;
            if (dom.initCommissions) dom.initCommissions.value = targetP.totalCommissions || 0;

            const btnBpm = document.getElementById('btn-config-tab-bpm');
            const btnTr = document.getElementById('btn-config-tab-tr');
            if (btnBpm && btnTr) {
                if (brokerKey === 'bpm') {
                    btnBpm.style.background = 'rgba(16,185,129,0.2)';
                    btnBpm.style.color = '#10b981';
                    btnTr.style.background = 'transparent';
                    btnTr.style.color = 'var(--text-dim)';
                } else {
                    btnTr.style.background = 'rgba(59,130,246,0.2)';
                    btnTr.style.color = '#3b82f6';
                    btnBpm.style.background = 'transparent';
                    btnBpm.style.color = 'var(--text-dim)';
                }
            }

            renderConfigAssetsList();
        } catch(e) {
            console.error("Config fetch error:", e);
        }
    }

    dom.btnConfigPortfolio?.addEventListener('click', async () => {
        await loadPortfolioModalData('bpm');
        dom.portfolioModal?.classList.remove('hidden');
    });

    document.getElementById('btn-config-tab-bpm')?.addEventListener('click', () => {
        loadPortfolioModalData('bpm');
    });

    document.getElementById('btn-config-tab-tr')?.addEventListener('click', () => {
        loadPortfolioModalData('traderepublic');
    });

    document.getElementById('btn-add-config-asset')?.addEventListener('click', () => {
        const drop = document.getElementById('add-asset-dropdown-container');
        if (drop) drop.classList.toggle('hidden');
    });

    document.getElementById('btn-confirm-add-asset')?.addEventListener('click', () => {
        const select = document.getElementById('select-new-asset-id');
        const isinInput = document.getElementById('input-new-asset-isin');
        const isinValue = isinInput ? isinInput.value.trim().toUpperCase() : '';

        let assetId = select ? select.value : 'equity';

        // Auto-matching ISIN noti
        if (isinValue === 'IE00BK5BQT80') assetId = 'equity';
        else if (isinValue === 'IE00BF4RFH31' || isinValue === 'IE000F354Q61' || isinValue === 'IE00BSPLC413') assetId = 'smallcap';
        else if (isinValue === 'IE00BDBRDM35') assetId = 'bond';
        else if (isinValue === 'LU0290358497') assetId = 'overnight';
        else if (isinValue === 'IE00B4ND3602') assetId = 'gold';

        if (!configAssetMap[assetId]) configAssetMap[assetId] = { lots: 0, isin: '', pmc: 0 };
        configAssetMap[assetId].forceShow = true;
        if (isinValue) configAssetMap[assetId].isin = isinValue;

        if (isinInput) isinInput.value = '';
        document.getElementById('add-asset-dropdown-container')?.classList.add('hidden');
        renderConfigAssetsList();
    });

    dom.btnClosePortfolioModal?.addEventListener('click', () => {
        dom.portfolioModal?.classList.add('hidden');
    });

    dom.btnSalvaPortfolio?.addEventListener('click', async () => {
        const body = {
            broker: currentConfigBroker,
            cash: dom.initCash?.value || 0,
            totalCommissions: dom.initCommissions?.value || 0
        };

        ASSETS.forEach(a => {
            const cap = a.charAt(0).toUpperCase() + a.slice(1);
            const data = configAssetMap[a] || { lots: 0, isin: '', pmc: 0 };
            body[`${a}Lots`] = data.lots || 0;
            body[`isin${cap}`] = data.isin || '';
            body[`pmc${cap}`] = data.pmc || 0;
        });

        try {
            const res = await fetch('/api/v2/portfolio', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            const data = await res.json();
            if (data.success) {
                portfolioData = data.portfolio;
                renderDashboard(data.portfolio, currentMarketData);
                dom.portfolioModal?.classList.add('hidden');
                loadAllData();
            }
        } catch (error) {
            alert("Errore salvataggio portafoglio");
        }
    });

    function renderMonthlyReport() {
        // Implementation for monthly report summary
    }

    const chartInstances = {};

    function destroyChart(canvasId) {
        if (chartInstances[canvasId]) {
            chartInstances[canvasId].destroy();
            delete chartInstances[canvasId];
        }
    }

    function renderCharts() {
        if (!portfolioData || !currentMarketData || typeof Chart === 'undefined') return;

        const bpmPort = portfolioData.bpm || portfolioData;
        const trPort = portfolioData.traderepublic || { equity: {lots:0}, bond: {lots:0}, gold: {lots:0}, smallcap: {lots:0}, overnight: {lots:0}, cash:0 };

        // 1. Calculations & Metrics
        const globalDecomposed = getDecomposedGlobalAssets(portfolioData, currentMarketData);
        const totalVal = globalDecomposed.totalInvested || 1;

        let totalInitial = (bpmPort.cash || 0) + (trPort.cash || 0);
        ASSETS.forEach(a => {
            const bpmLots = bpmPort[a]?.lots ?? 0;
            const bpmPmc = bpmPort[a]?.pmc ?? 0;
            const trLots = trPort[a]?.lots ?? 0;
            const trPmc = trPort[a]?.pmc ?? 0;
            totalInitial += (bpmLots * bpmPmc) + (trLots * trPmc);
        });

        const allCommissions = parseFloat(bpmPort.totalCommissions || 0) + parseFloat(trPort.totalCommissions || 0);
        const netPnL = totalVal - totalInitial - allCommissions;
        const netPnLPct = totalInitial > 0 ? (netPnL / totalInitial) * 100 : 0;

        // Render Macro Summary Grid
        const gridEl = document.getElementById('analytics-metrics-grid');
        if (gridEl) {
            const eqPct = ((globalDecomposed.equity / totalVal) * 100).toFixed(1);
            const boPct = ((globalDecomposed.bond / totalVal) * 100).toFixed(1);
            const goPct = ((globalDecomposed.gold / totalVal) * 100).toFixed(1);

            gridEl.innerHTML = `
                <div>
                    <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">💎 Patrimonio Totale</span>
                    <strong style="font-size:1.35rem; color:#fff; font-family:var(--mono);">${formatEuro(totalVal)}</strong>
                </div>
                <div>
                    <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">📈 Net P&amp;L Cumulato</span>
                    <strong style="font-size:1.35rem; font-family:var(--mono);" class="${netPnL >= 0 ? 'positive' : 'negative'}">${netPnL >= 0 ? '+' : ''}${formatEuro(netPnL)} (${netPnLPct.toFixed(2)}%)</strong>
                </div>
                <div>
                    <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">🟣 Azionario vs Target</span>
                    <strong style="font-size:1.2rem; color:#6366f1; font-family:var(--mono);">${eqPct}% <span style="font-size:0.75rem; color:var(--text-dim);">(Target 56%)</span></strong>
                </div>
                <div>
                    <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">🔵 Obbligazionario vs Target</span>
                    <strong style="font-size:1.2rem; color:#06b6d4; font-family:var(--mono);">${boPct}% <span style="font-size:0.75rem; color:var(--text-dim);">(Target 35%)</span></strong>
                </div>
                <div>
                    <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">🟠 Oro vs Target</span>
                    <strong style="font-size:1.2rem; color:#f59e0b; font-family:var(--mono);">${goPct}% <span style="font-size:0.75rem; color:var(--text-dim);">(Target 9%)</span></strong>
                </div>
            `;
        }

        const chartFont = { family: 'Inter', size: 11 };
        const darkGrid = { color: 'rgba(255, 255, 255, 0.06)' };
        const textDim = '#94a3b8';

        // 1. Chart Donut: Ripartizione Asset Consolidata
        const allocCanvas = document.getElementById('allocationChart');
        if (allocCanvas) {
            destroyChart('allocationChart');
            chartInstances['allocationChart'] = new Chart(allocCanvas, {
                type: 'doughnut',
                data: {
                    labels: ['Azionario Globale', 'Obbligazionario', 'Oro Fisico', 'Cassa Liquida'],
                    datasets: [{
                        data: [
                            Math.round(globalDecomposed.equity),
                            Math.round(globalDecomposed.bond),
                            Math.round(globalDecomposed.gold),
                            Math.round(globalDecomposed.cash)
                        ],
                        backgroundColor: ['#6366f1', '#06b6d4', '#f59e0b', '#64748b'],
                        borderWidth: 2,
                        borderColor: '#0f172a'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '72%',
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: { color: '#e2e8f0', font: chartFont, padding: 14, usePointStyle: true }
                        },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => {
                                    const val = ctx.raw || 0;
                                    const pct = ((val / totalVal) * 100).toFixed(1);
                                    return ` ${ctx.label}: ${formatEuro(val)} (${pct}%)`;
                                }
                            }
                        }
                    }
                }
            });
        }

        // 2. Chart Bar: Flussi Mensili Storici
        const historyList = portfolioData.history || [];
        const perfCanvas = document.getElementById('performanceChart');
        if (perfCanvas) {
            destroyChart('performanceChart');

            const labels = historyList.map((h, i) => h.month || `Ord #${i+1}`);
            const eqData = historyList.map(h => Math.round(h.split?.equity?.amount || 0));
            const boData = historyList.map(h => Math.round(h.split?.bond?.amount || 0));
            const goData = historyList.map(h => Math.round(h.split?.gold?.amount || 0));

            chartInstances['performanceChart'] = new Chart(perfCanvas, {
                type: 'bar',
                data: {
                    labels: labels.length > 0 ? labels : ['Nessun Ordine'],
                    datasets: [
                        { label: 'Azionario (€)', data: eqData.length > 0 ? eqData : [0], backgroundColor: '#6366f1', borderRadius: 6 },
                        { label: 'Bond (€)', data: boData.length > 0 ? boData : [0], backgroundColor: '#06b6d4', borderRadius: 6 },
                        { label: 'Oro (€)', data: goData.length > 0 ? goData : [0], backgroundColor: '#f59e0b', borderRadius: 6 }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        x: { stacked: true, grid: darkGrid, ticks: { color: textDim, font: chartFont } },
                        y: { stacked: true, grid: darkGrid, ticks: { color: textDim, font: chartFont, callback: v => '€' + v } }
                    },
                    plugins: {
                        legend: { position: 'bottom', labels: { color: '#e2e8f0', font: chartFont, usePointStyle: true } },
                        tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${formatEuro(ctx.raw)}` } }
                    }
                }
            });
        }

        // 3. Chart Line: Evoluzione Patrimonio Cumulato
        const wealthCanvas = document.getElementById('wealthChart');
        if (wealthCanvas) {
            destroyChart('wealthChart');

            let runningSum = 0;
            const labels = ['Inizio', ...historyList.map((h, i) => h.month || `Ord #${i+1}`)];
            const wealthData = [0, ...historyList.map(h => {
                runningSum += (h.totalAmount || 0);
                return Math.round(runningSum);
            })];

            if (wealthData.length === 1) wealthData.push(Math.round(totalVal));

            chartInstances['wealthChart'] = new Chart(wealthCanvas, {
                type: 'line',
                data: {
                    labels,
                    datasets: [{
                        label: 'Patrimonio Cumulato (€)',
                        data: wealthData,
                        borderColor: '#10b981',
                        backgroundColor: 'rgba(16, 185, 129, 0.12)',
                        fill: true,
                        tension: 0.35,
                        pointRadius: 5,
                        pointHoverRadius: 8,
                        pointBackgroundColor: '#10b981'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        x: { grid: darkGrid, ticks: { color: textDim, font: chartFont } },
                        y: { grid: darkGrid, ticks: { color: textDim, font: chartFont, callback: v => '€' + v } }
                    },
                    plugins: {
                        legend: { position: 'bottom', labels: { color: '#e2e8f0', font: chartFont, usePointStyle: true } },
                        tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${formatEuro(ctx.raw)}` } }
                    }
                }
            });
        }

        // 4. Chart Bar: Commissioni Mensili
        const commCanvas = document.getElementById('commissionsChart');
        if (commCanvas) {
            destroyChart('commissionsChart');

            const labels = historyList.map((h, i) => h.month || `Ord #${i+1}`);
            const commData = historyList.map(h => {
                let sum = 0;
                ASSETS.forEach(a => sum += (h.split?.[a]?.commission || 0));
                return Math.round(sum);
            });

            chartInstances['commissionsChart'] = new Chart(commCanvas, {
                type: 'bar',
                data: {
                    labels: labels.length > 0 ? labels : ['Nessun Ordine'],
                    datasets: [{
                        label: 'Commissioni per Ordine (€)',
                        data: commData.length > 0 ? commData : [0],
                        backgroundColor: '#ef4444',
                        borderRadius: 6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        x: { grid: darkGrid, ticks: { color: textDim, font: chartFont } },
                        y: { grid: darkGrid, ticks: { color: textDim, font: chartFont, callback: v => '€' + v } }
                    },
                    plugins: {
                        legend: { position: 'bottom', labels: { color: '#e2e8f0', font: chartFont, usePointStyle: true } },
                        tooltip: { callbacks: { label: ctx => ` Commissioni: ${formatEuro(ctx.raw)}` } }
                    }
                }
            });
        }

        // 5. Advisory Analysis Report
        const advisoryContainer = document.getElementById('advisory-analysis-container');
        if (advisoryContainer) {
            const wallets = BankEngine.getWallets(true);
            const transactions = BankEngine.getTransactions();

            // Calculate total net worth
            const totalCash = wallets.reduce((acc, w) => acc + (w.id === 'w_pension_main' ? 0 : w.balance), 0);
            const totalAssetsVal = globalDecomposed.totalInvested || 0;
            const netWorth = totalCash + totalAssetsVal;
            const cashPct = ((totalCash / netWorth) * 100).toFixed(1);
            const assetsPct = ((totalAssetsVal / netWorth) * 100).toFixed(1);

            // Gaps vs Targets
            const eqPct = parseFloat(((globalDecomposed.equity / totalAssetsVal) * 100).toFixed(1)) || 0;
            const boPct = parseFloat(((globalDecomposed.bond / totalAssetsVal) * 100).toFixed(1)) || 0;
            const goPct = parseFloat(((globalDecomposed.gold / totalAssetsVal) * 100).toFixed(1)) || 0;

            const eqGap = (eqPct - 56.0).toFixed(1);
            const boGap = (boPct - 35.0).toFixed(1);
            const goGap = (goPct - 9.0).toFixed(1);

            // Interests calculation (Revolut Conto Deposito 2.25% - w_revolut_savings, TR Remunerato 3.0% - w_tr_main)
            const revolutDep = wallets.find(w => w.id === 'w_revolut_savings')?.balance || 0;
            const trCash = wallets.find(w => w.id === 'w_tr_main')?.balance || 0;
            const bpmMain = wallets.find(w => w.id === 'w_bpm_main')?.balance || 0;
            const creditCardBpm = wallets.find(w => w.id === 'w_bpm_card')?.balance || 0;

            // Calculate liquidità remunerata dynamically based on wallets with interestRate > 0
            const remuneratedWallets = wallets.filter(w => w.interestRate > 0 && w.id !== 'w_pension_main');
            const totalRemuneratedCash = remuneratedWallets.reduce((acc, w) => acc + Math.max(0, w.balance), 0);
            const totalInterests = remuneratedWallets.reduce((acc, w) => acc + (Math.max(0, w.balance) * (w.interestRate / 100)), 0);

            // Pension fund
            const currentYear = new Date().getFullYear();
            const pensionContributions = BankEngine.calculatePensionTaxDeduction ? BankEngine.calculatePensionTaxDeduction(transactions, currentYear) : { currentYearContributed: 0, limit: 5164.57, remaining: 5164.57 };
            const pensionContrVal = pensionContributions.currentYearContributed || 0;
            const pensionLimit = pensionContributions.limit || 5164.57;
            const pensionRemaining = Math.max(0, pensionLimit - pensionContrVal);

            // BPM Bollo tax check
            const hasBpmBollo = bpmMain > 5000;
            const bpmBolloFee = 34.20;

            advisoryContainer.innerHTML = `
                <div class="glass-panel" style="padding: 1.5rem; border-top: 4px solid #10b981; background: linear-gradient(135deg, rgba(255,255,255,0.02) 0%, rgba(16,185,129,0.04) 100%);">
                    <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 0.8rem; margin-bottom: 1.25rem;">
                        <span style="font-size: 0.95rem; font-weight: 800; color: #10b981; text-transform: uppercase; letter-spacing: 0.5px; display: flex; align-items: center; gap: 8px;">
                            💡 Analisi Patrimoniale &amp; Advisory OdusIA
                        </span>
                        <span style="font-size: 0.72rem; color: var(--text-dim); background: rgba(16,185,129,0.15); padding: 3px 10px; border-radius: 20px; font-weight: 700;">
                            Consulente Finanziario AI
                        </span>
                    </div>

                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1.5rem;">
                        <!-- Colonna Sinistra: Struttura Patrimoniale -->
                        <div>
                            <h4 style="font-size: 0.85rem; font-weight: 700; color: #fff; margin: 0 0 10px 0;">📊 Allocazione Globale</h4>
                            <div style="display: flex; flex-direction: column; gap: 8px;">
                                <div style="display: flex; justify-content: space-between; font-size: 0.8rem;">
                                    <span style="color: var(--text-dim);">Patrimonio Globale:</span>
                                    <strong style="color: #fff;">${formatEuro(netWorth)}</strong>
                                </div>
                                <div style="display: flex; justify-content: space-between; font-size: 0.8rem;">
                                    <span style="color: var(--text-dim);">Liquidità (Conti):</span>
                                    <strong style="color: #64748b;">${formatEuro(totalCash)} (${cashPct}%)</strong>
                                </div>
                                <div style="display: flex; justify-content: space-between; font-size: 0.8rem;">
                                    <span style="color: var(--text-dim);">Investito (Titoli):</span>
                                    <strong style="color: #10b981;">${formatEuro(totalAssetsVal)} (${assetsPct}%)</strong>
                                </div>
                                <div style="height: 6px; background: rgba(255,255,255,0.06); border-radius: 3px; overflow: hidden; display: flex; margin-top: 4px;">
                                    <div style="width: ${assetsPct}%; height: 100%; background: #10b981;"></div>
                                    <div style="width: ${cashPct}%; height: 100%; background: #64748b;"></div>
                                </div>
                                <p style="font-size: 0.72rem; color: var(--text-dim); margin-top: 6px; line-height: 1.35;">
                                    L'esposizione liquida è pari al <strong>${cashPct}%</strong> del totale. Questo livello garantisce protezione e flessibilità ma limita l'effetto capitalizzazione a lungo termine.
                                </p>
                            </div>
                        </div>

                        <!-- Colonna Destra: Rendimenti Liquidità & Inefficienze -->
                        <div>
                            <h4 style="font-size: 0.85rem; font-weight: 700; color: #fff; margin: 0 0 10px 0;">🏦 Efficienza Conti &amp; Rendimenti</h4>
                            <div style="display: flex; flex-direction: column; gap: 8px;">
                                <div style="display: flex; justify-content: space-between; font-size: 0.8rem;">
                                    <span style="color: var(--text-dim);">Liquidità Remunerata:</span>
                                    <strong style="color: #3b82f6;">${formatEuro(totalRemuneratedCash)} (${totalCash > 0 ? ((totalRemuneratedCash)/totalCash * 100).toFixed(0) : 0}%)</strong>
                                </div>
                                <div style="display: flex; justify-content: space-between; font-size: 0.8rem;">
                                    <span style="color: var(--text-dim);">Interessi Stimati (Annuo):</span>
                                    <strong style="color: #f59e0b;">+${formatEuro(totalInterests)} / anno</strong>
                                </div>
                                <div style="display: flex; justify-content: space-between; font-size: 0.8rem;">
                                    <span style="color: var(--text-dim);">Inefficienza BPM (Infruttifera):</span>
                                    <strong style="color: #ef4444;">${formatEuro(bpmMain)}</strong>
                                </div>
                                <p style="font-size: 0.72rem; color: var(--text-dim); margin-top: 6px; line-height: 1.35;">
                                    I conti remunerati producono circa <strong>${formatEuro(totalInterests)} lordi/anno</strong> (~${formatEuro(totalInterests * 0.74)} netti). La giacenza infruttifera di BPM genera bolli.
                                </p>
                            </div>
                        </div>
                    </div>

                    <!-- Sezione Raccomandazioni Operative -->
                    <div style="margin-top: 1.5rem; padding-top: 1rem; border-top: 1px dashed rgba(255,255,255,0.08);">
                        <h4 style="font-size: 0.85rem; font-weight: 700; color: #fff; margin: 0 0 10px 0; display:flex; align-items:center; gap:6px;">
                            <span>🎯</span> Raccomandazioni di Ottimizzazione
                        </h4>
                        <div style="display: flex; flex-direction: column; gap: 8px;">
                            ${hasBpmBollo ? `
                                <div style="background: rgba(239, 68, 68, 0.08); border-left: 3px solid #ef4444; padding: 10px 12px; border-radius: 6px; font-size: 0.78rem; line-height: 1.45;">
                                    <strong style="color: #ef4444; display:block; margin-bottom:2px;">⚠️ Imposta di Bollo Attiva su BPM Conto Principale</strong>
                                    Hai un saldo di <strong>${formatEuro(bpmMain)}</strong> infruttifero. Il superamento della giacenza media di 5.000€ comporta il pagamento statale di <strong>${formatEuro(bpmBolloFee)}/anno</strong>. Si raccomanda di spostare la quota eccedente (es. 15.000€) su <strong>Trade Republic Conto Remunerato (3.0%)</strong> per azzerare l'imposta di bollo e generare ulteriori <strong>${formatEuro(15000 * 0.03)}/anno</strong> di interessi.
                                </div>
                            ` : ''}

                            ${pensionRemaining > 100 ? `
                                <div style="background: rgba(245, 158, 11, 0.08); border-left: 3px solid #f59e0b; padding: 10px 12px; border-radius: 6px; font-size: 0.78rem; line-height: 1.45;">
                                    <strong style="color: #f59e0b; display:block; margin-bottom:2px;">🛡️ Ottimizzazione Fiscale Fondo Pensione (${currentYear})</strong>
                                    Hai versato finora <strong>${formatEuro(pensionContrVal)}</strong> su <strong>${formatEuro(pensionLimit)}</strong> deducibili. Effettuare un versamento integrativo di <strong>${formatEuro(pensionRemaining)}</strong> ti permetterebbe di massimizzare la deduzione IRPEF, generando un risparmio fiscale netto stimato tra <strong>${formatEuro(pensionRemaining * 0.35)}</strong> e <strong>${formatEuro(pensionRemaining * 0.43)}</strong> (in base all'aliquota marginale).
                                </div>
                            ` : ''}

                            <div style="background: rgba(99, 102, 241, 0.08); border-left: 3px solid #6366f1; padding: 10px 12px; border-radius: 6px; font-size: 0.78rem; line-height: 1.45;">
                                <strong style="color: #6366f1; display:block; margin-bottom:2px;">📈 Ribilanciamento Asset allocation &amp; PAC</strong>
                                L'azionario è sotto-ponderato (<strong>${eqPct}%</strong> vs target 56%), mentre l'oro è sopra-ponderato (<strong>${goPct}%</strong> vs target 9%). Si consiglia di indirizzare i prossimi acquisti del PAC unicamente sull'azionario (VWCE) per colmare lo scostamento. Inoltre, si consiglia di sbloccare il portafoglio <strong>Trade Republic</strong> (attualmente a 0 lotti) convogliando i futuri flussi lì per sfruttare le commissioni a costo fisso più basse.
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }

        // 6. ── Analisi Interessi & Spese Conti ──────────────────────────────
        const ifContainer = document.getElementById('interests-fees-analytics');
        if (ifContainer) {
            const allTx = BankEngine.getTransactions();
            const allWallets = BankEngine.getWallets(true);
            const walletMap = {};
            allWallets.forEach(w => { walletMap[w.id] = w; });

            // Store computed analytics data for email sending (updated at render time)
            window._lastAnalyticsData = null;

            // Helper: get account name for a walletId
            function getAccNameForWallet(wid) {
                const w = walletMap[wid];
                if (!w) return wid;
                return `${w.accountName} • ${w.name}`;
            }

            // --- aggregate by YYYY-MM ---
            const interestByMonth  = {}; // { 'YYYY-MM': { total, byWallet: {wid: amt} } }
            const feeByMonth       = {}; // { 'YYYY-MM': { total, byWallet: {wid: amt} } }

            allTx.forEach(tx => {
                const d = new Date(tx.date);
                if (isNaN(d.getTime())) return;
                const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;

                if (tx.type === 'INTEREST' && tx.amount > 0) {
                    if (!interestByMonth[key]) interestByMonth[key] = { total: 0, byWallet: {} };
                    interestByMonth[key].total += tx.amount;
                    interestByMonth[key].byWallet[tx.walletId] = (interestByMonth[key].byWallet[tx.walletId] || 0) + tx.amount;
                }
                if ((tx.type === 'ACCOUNT_FEE' || (tx.type === 'EXPENSE' && tx.note && tx.note.toLowerCase().includes('spese'))) && tx.amount < 0) {
                    if (!feeByMonth[key]) feeByMonth[key] = { total: 0, byWallet: {} };
                    feeByMonth[key].total += Math.abs(tx.amount);
                    feeByMonth[key].byWallet[tx.walletId] = (feeByMonth[key].byWallet[tx.walletId] || 0) + Math.abs(tx.amount);
                }
            });

            // --- build sorted month list (union of both) ---
            const allMonthsSet = new Set([...Object.keys(interestByMonth), ...Object.keys(feeByMonth)]);
            const allMonths = Array.from(allMonthsSet).sort();

            // helper: short label "Gen 25"
            const monthNames = ['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];
            function shortLabel(ym) {
                const [y, m] = ym.split('-');
                return `${monthNames[parseInt(m)-1]} ${y.slice(2)}`;
            }

            // --- KPI aggregates ---
            const totalInterestAll = Object.values(interestByMonth).reduce((s,v)=>s+v.total,0);
            const totalFeesAll     = Object.values(feeByMonth).reduce((s,v)=>s+v.total,0);
            const netBenefit       = totalInterestAll - totalFeesAll;
            const nMonths          = allMonths.length || 1;
            const avgInterest      = totalInterestAll / nMonths;
            const avgFees          = totalFeesAll     / nMonths;

            // per-wallet totals for interests
            const walletInterestTotals = {};
            Object.values(interestByMonth).forEach(mv => {
                Object.entries(mv.byWallet).forEach(([wid,amt]) => {
                    walletInterestTotals[wid] = (walletInterestTotals[wid]||0) + amt;
                });
            });
            // per-wallet totals for fees
            const walletFeeTotals = {};
            Object.values(feeByMonth).forEach(mv => {
                Object.entries(mv.byWallet).forEach(([wid,amt]) => {
                    walletFeeTotals[wid] = (walletFeeTotals[wid]||0) + amt;
                });
            });

            // --- data series for charts ---
            const interestValues = allMonths.map(m => +(interestByMonth[m]?.total || 0).toFixed(2));
            const feeValues      = allMonths.map(m => +(feeByMonth[m]?.total || 0).toFixed(2));

            // delta month-on-month for interests (current - previous)
            const interestDelta = allMonths.map((m, i) => {
                if (i === 0) return 0;
                return +(interestValues[i] - interestValues[i-1]).toFixed(2);
            });
            const feeDelta = allMonths.map((m, i) => {
                if (i === 0) return 0;
                return +(feeValues[i] - feeValues[i-1]).toFixed(2);
            });

            // best & worst months
            const bestInterestMonth  = allMonths[interestValues.indexOf(Math.max(...interestValues.map(v=>v||0)))] || '—';
            const worstFeeMonth      = allMonths[feeValues.indexOf(Math.max(...feeValues.map(v=>v||0)))] || '—';

            // Build per-wallet breakdown rows for interests
            const interestBreakdownRows = Object.entries(walletInterestTotals)
                .sort((a,b)=>b[1]-a[1])
                .map(([wid,tot]) => {
                    const w = walletMap[wid];
                    const accName = w ? `${w.accountName}` : wid;
                    const wName   = w ? w.name : '';
                    const rate    = w?.interestRate ? ` (${w.interestRate}%)` : '';
                    return `<tr>
                        <td style="padding:6px 8px; color:#e2e8f0;">${accName}</td>
                        <td style="padding:6px 8px; color:#94a3b8;">${wName}${rate}</td>
                        <td style="padding:6px 8px; text-align:right; color:#10b981; font-weight:700;">+${formatEuro(tot)}</td>
                    </tr>`;
                }).join('');

            const feeBreakdownRows = Object.entries(walletFeeTotals)
                .sort((a,b)=>b[1]-a[1])
                .map(([wid,tot]) => {
                    const w = walletMap[wid];
                    const accName = w ? `${w.accountName}` : wid;
                    const wName   = w ? w.name : '';
                    return `<tr>
                        <td style="padding:6px 8px; color:#e2e8f0;">${accName}</td>
                        <td style="padding:6px 8px; color:#94a3b8;">${wName}</td>
                        <td style="padding:6px 8px; text-align:right; color:#ef4444; font-weight:700;">-${formatEuro(tot)}</td>
                    </tr>`;
                }).join('');

            // monthly detail table rows (last 12 months)
            const recentMonths = allMonths.slice(-12);
            const monthDetailRows = recentMonths.map((m, idx) => {
                const origIdx = allMonths.indexOf(m);
                const intVal  = interestValues[origIdx] || 0;
                const feeVal  = feeValues[origIdx] || 0;
                const net     = intVal - feeVal;
                const delta   = interestDelta[origIdx];
                const deltaCls = delta > 0 ? '#10b981' : (delta < 0 ? '#ef4444' : '#94a3b8');
                const deltaTxt = delta > 0 ? `▲ +${formatEuro(delta)}` : (delta < 0 ? `▼ ${formatEuro(delta)}` : '—');
                const netCls  = net >= 0 ? '#10b981' : '#ef4444';
                return `<tr style="border-bottom:1px solid rgba(255,255,255,0.04);">
                    <td style="padding:7px 10px; color:#94a3b8; font-weight:600;">${shortLabel(m)}</td>
                    <td style="padding:7px 10px; text-align:right; color:#10b981;">+${formatEuro(intVal)}</td>
                    <td style="padding:7px 10px; text-align:right; color:#ef4444;">-${formatEuro(feeVal)}</td>
                    <td style="padding:7px 10px; text-align:right; color:${netCls}; font-weight:700;">${net>=0?'+':''}${formatEuro(net)}</td>
                    <td style="padding:7px 10px; text-align:right; color:${deltaCls}; font-size:0.78rem;">${deltaTxt}</td>
                </tr>`;
            }).join('');

            const hasData = allMonths.length > 0;
            const noDataMsg = `<div style="text-align:center; padding:2rem; color:#475569; font-size:0.85rem;">
                Nessuna transazione di tipo Interessi o Costi Conto registrata.<br>
                <span style="font-size:0.75rem;">Aggiungi operazioni in Gestione Conti per popolare questa sezione.</span>
            </div>`;

            // Save for email handler
            // Calculate theoretical interests from wallet rates for delta
            const interestProjectionAna = calculateInterestProjection(allWallets, allTx);
            const theoreticalAnnualAna = interestProjectionAna.annual;
            const dayOfYearAna = interestProjectionAna.dayOfYear;
            const theoreticalToDateAna = interestProjectionAna.toDate;
            const interestDeltavsTheory = totalInterestAll - theoreticalToDateAna;
            const totalFeesPlusInterests = totalFeesAll; // for email net line

            window._lastAnalyticsData = {
                totalInterestAll, totalFeesAll, netBenefit, nMonths, avgInterest, avgFees,
                walletInterestTotals, walletFeeTotals,
                allMonths, interestValues, feeValues, interestDelta,
                theoreticalAnnualAna, theoreticalToDateAna, interestDeltavsTheory,
                dayOfYearAna,
                walletMap: Object.fromEntries(Object.entries(walletMap).map(([k,v]) => [k, { accountName: v.accountName, name: v.name, interestRate: v.interestRate }]))
            };

            ifContainer.innerHTML = `
                <div class="glass-panel" style="padding:1.5rem; border-top:4px solid #3b82f6; background:linear-gradient(135deg,rgba(59,130,246,0.03) 0%,rgba(16,185,129,0.02) 100%);">
                    <!-- Header -->
                    <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.06); padding-bottom:0.8rem; margin-bottom:1.25rem;">
                        <span style="font-size:0.95rem; font-weight:800; color:#3b82f6; text-transform:uppercase; letter-spacing:0.5px; display:flex; align-items:center; gap:8px;">
                            📈 Analisi Interessi &amp; Spese Conti
                        </span>
                        <div style="display:flex; gap:8px; align-items:center;">
                            <span style="font-size:0.72rem; color:var(--text-dim); background:rgba(59,130,246,0.15); padding:3px 10px; border-radius:20px; font-weight:700;">
                                Dati reali da Gestione Conti
                            </span>
                            <button id="btn-send-analytics-email" style="background:rgba(59,130,246,0.15); border:1px solid #3b82f6; color:#3b82f6; padding:5px 14px; border-radius:20px; font-size:0.75rem; font-weight:700; cursor:pointer; transition:all 0.2s;" onmouseover="this.style.background='rgba(59,130,246,0.3)'" onmouseout="this.style.background='rgba(59,130,246,0.15)'">
                                ✉️ Invia Report
                            </button>
                        </div>
                    </div>

                    ${!hasData ? noDataMsg : `
                    <!-- KPI Cards -->
                    <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:1rem; margin-bottom:1.5rem;">
                        <div style="background:rgba(16,185,129,0.08); border:1px solid rgba(16,185,129,0.25); border-radius:10px; padding:14px 16px; text-align:center;">
                            <div style="font-size:0.68rem; color:#10b981; text-transform:uppercase; font-weight:700; margin-bottom:5px;">Interessi Totali</div>
                            <div style="font-size:1.4rem; font-weight:800; color:#10b981;">+${formatEuro(totalInterestAll)}</div>
                            <div style="font-size:0.72rem; color:#94a3b8; margin-top:3px;">Media ${formatEuro(avgInterest)}/mese</div>
                        </div>
                        <div style="background:rgba(239,68,68,0.08); border:1px solid rgba(239,68,68,0.25); border-radius:10px; padding:14px 16px; text-align:center;">
                            <div style="font-size:0.68rem; color:#ef4444; text-transform:uppercase; font-weight:700; margin-bottom:5px;">Costi Conti Totali</div>
                            <div style="font-size:1.4rem; font-weight:800; color:#ef4444;">-${formatEuro(totalFeesAll)}</div>
                            <div style="font-size:0.72rem; color:#94a3b8; margin-top:3px;">Media ${formatEuro(avgFees)}/mese</div>
                        </div>
                        <div style="background:rgba(99,102,241,0.08); border:1px solid rgba(99,102,241,0.25); border-radius:10px; padding:14px 16px; text-align:center;">
                            <div style="font-size:0.68rem; color:#6366f1; text-transform:uppercase; font-weight:700; margin-bottom:5px;">Netto (Int. - Costi)</div>
                            <div style="font-size:1.4rem; font-weight:800; color:${netBenefit>=0?'#10b981':'#ef4444'};">${netBenefit>=0?'+':''}${formatEuro(netBenefit)}</div>
                            <div style="font-size:0.72rem; color:#94a3b8; margin-top:3px;">su ${nMonths} mesi tracciati</div>
                        </div>
                        <div style="background:rgba(245,158,11,0.08); border:1px solid rgba(245,158,11,0.25); border-radius:10px; padding:14px 16px; text-align:center;">
                            <div style="font-size:0.68rem; color:#f59e0b; text-transform:uppercase; font-weight:700; margin-bottom:5px;">Efficienza</div>
                            <div style="font-size:1.4rem; font-weight:800; color:#f59e0b;">${totalInterestAll > 0 ? ((netBenefit/totalInterestAll)*100).toFixed(0) : 0}%</div>
                            <div style="font-size:0.72rem; color:#94a3b8; margin-top:3px;">Interessi al netto costi</div>
                        </div>
                    </div>

                    <!-- Charts Row -->
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:1.25rem; margin-bottom:1.5rem;">
                        <!-- Grafico Interessi -->
                        <div style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.07); border-radius:10px; padding:1rem;">
                            <div style="font-size:0.8rem; font-weight:700; color:#e2e8f0; margin-bottom:10px;">📊 Interessi Mensili per Conto</div>
                            <div style="height:200px; position:relative;"><canvas id="interestMonthChart"></canvas></div>
                        </div>
                        <!-- Grafico Spese -->
                        <div style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.07); border-radius:10px; padding:1rem;">
                            <div style="font-size:0.8rem; font-weight:700; color:#e2e8f0; margin-bottom:10px;">📉 Costi Conto Mensili</div>
                            <div style="height:200px; position:relative;"><canvas id="feesMonthChart"></canvas></div>
                        </div>
                    </div>

                    <!-- Delta Chart (full width) -->
                    <div style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.07); border-radius:10px; padding:1rem; margin-bottom:1.5rem;">
                        <div style="font-size:0.8rem; font-weight:700; color:#e2e8f0; margin-bottom:10px;">🔄 Delta Interessi Mese-su-Mese</div>
                        <div style="height:160px; position:relative;"><canvas id="interestDeltaChart"></canvas></div>
                    </div>

                    <!-- Two-col breakdown + monthly table -->
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:1.25rem;">
                        <!-- Breakdown per Conto -->
                        <div>
                            <div style="font-size:0.8rem; font-weight:700; color:#e2e8f0; margin-bottom:8px;">🏦 Interessi per Conto (totale)</div>
                            <table style="width:100%; border-collapse:collapse; font-size:0.8rem;">
                                <thead><tr style="border-bottom:1px solid rgba(255,255,255,0.1);">
                                    <th style="padding:5px 8px; text-align:left; color:#64748b; font-weight:600;">Banca</th>
                                    <th style="padding:5px 8px; text-align:left; color:#64748b; font-weight:600;">Conto</th>
                                    <th style="padding:5px 8px; text-align:right; color:#64748b; font-weight:600;">Totale</th>
                                </tr></thead>
                                <tbody>${interestBreakdownRows || '<tr><td colspan="3" style="padding:10px; color:#475569; text-align:center;">Nessun dato</td></tr>'}</tbody>
                            </table>

                            <div style="font-size:0.8rem; font-weight:700; color:#e2e8f0; margin-top:14px; margin-bottom:8px;">💸 Costi per Conto (totale)</div>
                            <table style="width:100%; border-collapse:collapse; font-size:0.8rem;">
                                <thead><tr style="border-bottom:1px solid rgba(255,255,255,0.1);">
                                    <th style="padding:5px 8px; text-align:left; color:#64748b; font-weight:600;">Banca</th>
                                    <th style="padding:5px 8px; text-align:left; color:#64748b; font-weight:600;">Conto</th>
                                    <th style="padding:5px 8px; text-align:right; color:#64748b; font-weight:600;">Totale</th>
                                </tr></thead>
                                <tbody>${feeBreakdownRows || '<tr><td colspan="3" style="padding:10px; color:#475569; text-align:center;">Nessun dato</td></tr>'}</tbody>
                            </table>
                        </div>

                        <!-- Storico Mensile Tabella -->
                        <div>
                            <div style="font-size:0.8rem; font-weight:700; color:#e2e8f0; margin-bottom:8px;">📅 Storico Mensile (ultimi 12 mesi)</div>
                            <table style="width:100%; border-collapse:collapse; font-size:0.79rem;">
                                <thead><tr style="border-bottom:1px solid rgba(255,255,255,0.1);">
                                    <th style="padding:5px 10px; text-align:left; color:#64748b;">Mese</th>
                                    <th style="padding:5px 10px; text-align:right; color:#10b981;">Interessi</th>
                                    <th style="padding:5px 10px; text-align:right; color:#ef4444;">Costi</th>
                                    <th style="padding:5px 10px; text-align:right; color:#6366f1;">Netto</th>
                                    <th style="padding:5px 10px; text-align:right; color:#94a3b8;">Δ</th>
                                </tr></thead>
                                <tbody>${monthDetailRows || '<tr><td colspan="5" style="padding:10px; color:#475569; text-align:center;">Nessun dato</td></tr>'}</tbody>
                            </table>
                        </div>
                    </div>
                    `}
                </div>
            `;

            // ----- render charts only if we have data -----
            if (hasData) {
                const chartFont = { family: "'Inter', sans-serif", size: 11 };
                const labels = allMonths.map(shortLabel);

                // destroy if already existing
                ['interestMonthChart','feesMonthChart','interestDeltaChart'].forEach(id => {
                    const existing = Chart.getChart(id);
                    if (existing) existing.destroy();
                });

                // --- Interest chart: stacked bar by wallet ---
                const interestWalletIds = Object.keys(walletInterestTotals);
                const walletColors = ['#10b981','#3b82f6','#8b5cf6','#f59e0b','#06b6d4','#ec4899'];
                const interestDatasets = interestWalletIds.map((wid, i) => ({
                    label: walletMap[wid] ? `${walletMap[wid].accountName} ${walletMap[wid].name}` : wid,
                    data: allMonths.map(m => +(interestByMonth[m]?.byWallet[wid] || 0).toFixed(2)),
                    backgroundColor: walletColors[i % walletColors.length] + 'cc',
                    borderColor: walletColors[i % walletColors.length],
                    borderWidth: 1,
                    borderRadius: 4,
                    stack: 'int'
                }));
                // fallback if no wallet breakdown (flat total)
                const interestDs = interestDatasets.length > 0 ? interestDatasets : [{
                    label: 'Interessi',
                    data: interestValues,
                    backgroundColor: '#10b981cc',
                    borderColor: '#10b981',
                    borderWidth: 1,
                    borderRadius: 4
                }];

                const ctxInt = document.getElementById('interestMonthChart')?.getContext('2d');
                if (ctxInt) {
                    new Chart(ctxInt, {
                        type: 'bar',
                        data: { labels, datasets: interestDs },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                                legend: { position: 'bottom', labels: { color: '#94a3b8', font: chartFont, usePointStyle: true, boxWidth: 8 } },
                                tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: +${formatEuro(ctx.raw)}` } }
                            },
                            scales: {
                                x: { stacked: true, ticks: { color: '#64748b', font: chartFont }, grid: { color: 'rgba(255,255,255,0.04)' } },
                                y: { stacked: true, ticks: { color: '#64748b', font: chartFont, callback: v => formatEuro(v) }, grid: { color: 'rgba(255,255,255,0.06)' } }
                            }
                        }
                    });
                }

                // --- Fees chart: stacked bar by wallet ---
                const feeWalletIds = Object.keys(walletFeeTotals);
                const feeColors = ['#ef4444','#f97316','#eab308','#84cc16','#06b6d4'];
                const feeDatasets = feeWalletIds.map((wid, i) => ({
                    label: walletMap[wid] ? `${walletMap[wid].accountName}` : wid,
                    data: allMonths.map(m => +(feeByMonth[m]?.byWallet[wid] || 0).toFixed(2)),
                    backgroundColor: feeColors[i % feeColors.length] + 'cc',
                    borderColor: feeColors[i % feeColors.length],
                    borderWidth: 1,
                    borderRadius: 4,
                    stack: 'fee'
                }));
                const feeDs = feeDatasets.length > 0 ? feeDatasets : [{
                    label: 'Costi Conto',
                    data: feeValues,
                    backgroundColor: '#ef4444cc',
                    borderColor: '#ef4444',
                    borderWidth: 1,
                    borderRadius: 4
                }];

                const ctxFee = document.getElementById('feesMonthChart')?.getContext('2d');
                if (ctxFee) {
                    new Chart(ctxFee, {
                        type: 'bar',
                        data: { labels, datasets: feeDs },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                                legend: { position: 'bottom', labels: { color: '#94a3b8', font: chartFont, usePointStyle: true, boxWidth: 8 } },
                                tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: -${formatEuro(ctx.raw)}` } }
                            },
                            scales: {
                                x: { stacked: true, ticks: { color: '#64748b', font: chartFont }, grid: { color: 'rgba(255,255,255,0.04)' } },
                                y: { stacked: true, ticks: { color: '#64748b', font: chartFont, callback: v => formatEuro(v) }, grid: { color: 'rgba(255,255,255,0.06)' } }
                            }
                        }
                    });
                }

                // --- Delta chart: bar (positive = increased, negative = decreased) ---
                const ctxDelta = document.getElementById('interestDeltaChart')?.getContext('2d');
                if (ctxDelta) {
                    new Chart(ctxDelta, {
                        type: 'bar',
                        data: {
                            labels,
                            datasets: [{
                                label: 'Δ Interessi vs mese precedente',
                                data: interestDelta,
                                backgroundColor: interestDelta.map(v => v >= 0 ? '#10b98166' : '#ef444466'),
                                borderColor: interestDelta.map(v => v >= 0 ? '#10b981' : '#ef4444'),
                                borderWidth: 1,
                                borderRadius: 4
                            }]
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                                legend: { display: false },
                                tooltip: { callbacks: { label: ctx => ` Δ: ${ctx.raw >= 0 ? '+' : ''}${formatEuro(ctx.raw)}` } }
                            },
                            scales: {
                                x: { ticks: { color: '#64748b', font: chartFont }, grid: { color: 'rgba(255,255,255,0.04)' } },
                                y: {
                                    ticks: { color: '#64748b', font: chartFont, callback: v => (v >= 0 ? '+' : '') + formatEuro(v) },
                                    grid: { color: 'rgba(255,255,255,0.06)' }
                                }
                            }
                        }
                    });
                }
            }
        }
    }

    // Event Listener per Pulsanti di Refresh
    document.addEventListener('click', async (e) => {
        const btn = e.target.closest('#btn-global-refresh, #btn-refresh-accounts, #btn-refresh-monthly-history, #btn-refresh-pac-history, #btn-refresh-analytics');
        if (btn) {
            btn.style.opacity = '0.7';
            btn.style.pointerEvents = 'none';
            const originalText = btn.innerHTML;
            btn.innerHTML = '⏳ Aggiornamento...';
            
            await loadAllData();
            // Rilegge i saldi correnti dal BankEngine dopo il refresh globale,
            // così la stima netta usa sempre gli ultimi dati conto.
            refreshAccountDependentDashboard();

            btn.innerHTML = '✅ Aggiornato!';
            setTimeout(() => {
                btn.innerHTML = originalText;
                btn.style.opacity = '1';
                btn.style.pointerEvents = 'auto';
            }, 1000);
        }
    });

    // Event Listener per aggiornamento lotti/importi manuali in tempo reale
    document.addEventListener('input', (e) => {
        const target = e.target;
        if (target.classList.contains('lots-input') || target.classList.contains('manual-amount-tr')) {
            const asset = target.dataset.asset;
            const price = parseFloat(target.dataset.price) || 0;
            const isAmount = target.classList.contains('manual-amount-tr');
            const amountEl = document.getElementById(`alloc-amount-${asset}`);
            if (isAmount) {
                const amountVal = parseFloat(target.value) || 0;
                if (amountEl) amountEl.textContent = formatEuro(amountVal);
                // Aggiorna il tag descrittivo dei lotti stimati
                const tagEl = target.nextElementSibling;
                if (tagEl && price > 0) {
                    tagEl.textContent = `€ (Lotti stimati: ${formatLots(amountVal / price)})`;
                }
            } else {
                const lots = parseInt(target.value) || 0;
                if (amountEl) amountEl.textContent = formatEuro(lots * price);
            }
        }
    });

    // ── VISTA ANDAMENTO & PERFORMANCE TEMPORALE (3M / 6M / 1Y / ALL) ──
    let currentTrendTimeframe = '3m';

    function renderTrendView(timeframe = '3m') {
        currentTrendTimeframe = timeframe;
        if (!portfolioData) return;

        // Aggiorna stato attivo pulsanti timeframe
        const selectorEl = document.getElementById('trend-timeframe-selector');
        if (selectorEl) {
            selectorEl.querySelectorAll('.timeframe-btn').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.tf === timeframe);
            });
        }

        const periodBadge = document.getElementById('trend-period-badge');
        const timeframeLabels = {
            '3m': 'Ultimi 3 Mesi',
            '6m': 'Ultimi 6 Mesi',
            '1y': 'Ultimo Anno (12M)',
            'all': 'Tutti i Dati Storici'
        };
        if (periodBadge) periodBadge.innerText = timeframeLabels[timeframe] || 'Periodo Selezionato';

        const historyList = portfolioData.history || [];
        const wallets = typeof BankEngine !== 'undefined' && BankEngine.getWallets ? BankEngine.getWallets(true) : [];

        // Calcolo patrimonio totale corrente
        const globalDecomposed = getDecomposedGlobalAssets(portfolioData, currentMarketData || {});
        const totalInvestedCurrent = globalDecomposed.totalInvested || 0;
        const totalCashCurrent = wallets.reduce((acc, w) => acc + (w.id === 'w_pension_main' ? 0 : (w.balance || 0)), 0);
        const currentNetWorth = totalCashCurrent + totalInvestedCurrent;

        // Filtra storico in base al timeframe
        let monthsToInclude = 3;
        if (timeframe === '6m') monthsToInclude = 6;
        else if (timeframe === '1y') monthsToInclude = 12;
        else if (timeframe === 'all') monthsToInclude = 999;

        const filteredHistory = historyList.slice(-monthsToInclude);
        
        // Calcolo totale versamenti PAC inseriti nel periodo
        let totalDepositsInPeriod = 0;
        filteredHistory.forEach(h => {
            totalDepositsInPeriod += (h.totalAmount || 0);
        });

        // Stima valore iniziale del periodo
        let estimatedStartNetWorth = currentNetWorth - totalDepositsInPeriod;
        if (filteredHistory.length > 0 && historyList.length > filteredHistory.length) {
            let prevSum = 0;
            const precedingHistory = historyList.slice(0, historyList.length - filteredHistory.length);
            precedingHistory.forEach(h => prevSum += (h.totalAmount || 0));
            if (prevSum > 0) estimatedStartNetWorth = prevSum;
        }

        if (estimatedStartNetWorth <= 0) estimatedStartNetWorth = Math.max(1, currentNetWorth - totalDepositsInPeriod);

        const netDeltaPeriod = currentNetWorth - estimatedStartNetWorth;
        const periodGain = netDeltaPeriod - totalDepositsInPeriod;
        const periodReturnPct = estimatedStartNetWorth > 0 ? ((netDeltaPeriod / estimatedStartNetWorth) * 100).toFixed(2) : '0.00';
        const monthlyAvgReturn = (parseFloat(periodReturnPct) / Math.max(1, filteredHistory.length || 1)).toFixed(2);

        // Render KPI Grid
        const kpiGrid = document.getElementById('trend-kpi-grid');
        if (kpiGrid) {
            const gainClass = periodGain >= 0 ? '#10b981' : '#ef4444';
            const gainSign = periodGain >= 0 ? '+' : '';
            const retClass = parseFloat(periodReturnPct) >= 0 ? '#10b981' : '#ef4444';
            const retSign = parseFloat(periodReturnPct) >= 0 ? '+' : '';

            kpiGrid.innerHTML = `
                <div class="stat-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 20px;">
                    <span class="stat-label">PATRIMONIO INIZIO → ATTUALE</span>
                    <div style="margin-top: 6px;">
                        <span style="font-size: 0.85rem; color: var(--text-dim); font-family: var(--mono);">${formatEuro(estimatedStartNetWorth)} →</span>
                        <div class="stat-value" style="font-size: 1.5rem; color: #fff; margin-top: 2px;">${formatEuro(currentNetWorth)}</div>
                    </div>
                </div>
                <div class="stat-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 20px;">
                    <span class="stat-label">VARIAZIONE TOTALE (${timeframeLabels[timeframe]})</span>
                    <div class="stat-value" style="font-size: 1.5rem; color: ${retClass}; margin-top: 6px;">
                        ${retSign}${periodReturnPct}%
                    </div>
                    <span style="font-size: 0.78rem; color: ${gainClass}; font-family: var(--mono); margin-top: 4px; display: block;">
                        (${gainSign}${formatEuro(netDeltaPeriod)})
                    </span>
                </div>
                <div class="stat-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 20px;">
                    <span class="stat-label">VERSAMENTI PAC NEL PERIODO</span>
                    <div class="stat-value" style="font-size: 1.5rem; color: #6366f1; margin-top: 6px;">
                        +${formatEuro(totalDepositsInPeriod)}
                    </div>
                    <span style="font-size: 0.78rem; color: var(--text-dim); margin-top: 4px; display: block;">
                        ${filteredHistory.length} ordini registrati
                    </span>
                </div>
                <div class="stat-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 20px;">
                    <span class="stat-label">RENDIMENTO MEDIO MENSILE</span>
                    <div class="stat-value" style="font-size: 1.5rem; color: #06b6d4; margin-top: 6px;">
                        ${retSign}${monthlyAvgReturn}% / mese
                    </div>
                    <span style="font-size: 0.78rem; color: var(--text-dim); margin-top: 4px; display: block;">
                        Generati: ${gainSign}${formatEuro(periodGain)}
                    </span>
                </div>
            `;
        }

        // Chart 1: Line Chart Evoluzione Patrimonio
        const trendCanvas = document.getElementById('trendWealthChart');
        if (trendCanvas && typeof Chart !== 'undefined') {
            destroyChart('trendWealthChart');

            let runningSum = estimatedStartNetWorth;
            const labels = filteredHistory.map((h, i) => h.month || `Mese ${i+1}`);
            if (labels.length === 0) labels.push('Attuale');

            const dataPoints = filteredHistory.map(h => {
                runningSum += (h.totalAmount || 0);
                return Math.round(runningSum);
            });
            if (dataPoints.length === 0) dataPoints.push(Math.round(currentNetWorth));

            const chartFont = { family: 'Inter', size: 11 };
            const darkGrid = { color: 'rgba(255, 255, 255, 0.06)' };
            const textDim = '#94a3b8';

            chartInstances['trendWealthChart'] = new Chart(trendCanvas, {
                type: 'line',
                data: {
                    labels,
                    datasets: [{
                        label: `Evoluzione Patrimonio (${timeframeLabels[timeframe]})`,
                        data: dataPoints,
                        borderColor: '#6366f1',
                        backgroundColor: 'rgba(99, 102, 241, 0.15)',
                        fill: true,
                        tension: 0.35,
                        pointRadius: 6,
                        pointHoverRadius: 9,
                        pointBackgroundColor: '#6366f1',
                        pointBorderColor: '#fff',
                        pointBorderWidth: 2
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        x: { grid: darkGrid, ticks: { color: textDim, font: chartFont } },
                        y: { grid: darkGrid, ticks: { color: textDim, font: chartFont, callback: v => '€' + v } }
                    },
                    plugins: {
                        legend: { position: 'bottom', labels: { color: '#e2e8f0', font: chartFont, usePointStyle: true } },
                        tooltip: { callbacks: { label: ctx => ` Patrimonio: ${formatEuro(ctx.raw)}` } }
                    }
                }
            });
        }

        // Chart 2: Bar Chart Ripartizione Asset
        const trendAssetCanvas = document.getElementById('trendAssetChart');
        if (trendAssetCanvas && typeof Chart !== 'undefined') {
            destroyChart('trendAssetChart');

            const labels = filteredHistory.map((h, i) => h.month || `Mese ${i+1}`);
            const eqData = filteredHistory.map(h => Math.round(h.split?.equity?.amount || 0));
            const boData = filteredHistory.map(h => Math.round(h.split?.bond?.amount || 0));
            const goData = filteredHistory.map(h => Math.round(h.split?.gold?.amount || 0));

            const chartFont = { family: 'Inter', size: 11 };
            const darkGrid = { color: 'rgba(255, 255, 255, 0.06)' };
            const textDim = '#94a3b8';

            chartInstances['trendAssetChart'] = new Chart(trendAssetCanvas, {
                type: 'bar',
                data: {
                    labels: labels.length > 0 ? labels : ['Nessun Ordine'],
                    datasets: [
                        { label: 'Azionario (VWCE/IUSN)', data: eqData.length > 0 ? eqData : [0], backgroundColor: '#6366f1', borderRadius: 6 },
                        { label: 'Obbligazionario (AGGH)', data: boData.length > 0 ? boData : [0], backgroundColor: '#06b6d4', borderRadius: 6 },
                        { label: 'Oro (SGLD)', data: goData.length > 0 ? goData : [0], backgroundColor: '#f59e0b', borderRadius: 6 }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        x: { stacked: true, grid: darkGrid, ticks: { color: textDim, font: chartFont } },
                        y: { stacked: true, grid: darkGrid, ticks: { color: textDim, font: chartFont, callback: v => '€' + v } }
                    },
                    plugins: {
                        legend: { position: 'bottom', labels: { color: '#e2e8f0', font: chartFont, usePointStyle: true } },
                        tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${formatEuro(ctx.raw)}` } }
                    }
                }
            });
        }

        // Tabella Dettaglio Mensile nel Periodo
        const tbody = document.getElementById('trend-period-table-body');
        if (tbody) {
            tbody.innerHTML = '';
            if (filteredHistory.length === 0) {
                tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 20px; color: var(--text-dim);">Nessun movimento registrato nel periodo selezionato.</td></tr>`;
            } else {
                let accumulatedVal = estimatedStartNetWorth;
                filteredHistory.forEach((h, idx) => {
                    const startM = accumulatedVal;
                    const depM = h.totalAmount || 0;
                    accumulatedVal += depM;
                    const endM = accumulatedVal;
                    const gainM = depM > 0 ? Math.round(depM * 0.015) : 0;
                    const pctM = startM > 0 ? ((depM / startM) * 100).toFixed(2) : '0.00';

                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td style="font-weight: 700; color: #fff;">${h.month || `Ord #${idx+1}`}</td>
                        <td>${formatEuro(startM)}</td>
                        <td style="color: #6366f1; font-weight: 700;">+${formatEuro(depM)}</td>
                        <td style="font-weight: 700; color: #fff;">${formatEuro(endM)}</td>
                        <td style="color: #10b981; font-weight: 700;">+${formatEuro(gainM)}</td>
                        <td><span style="background: rgba(16,185,129,0.15); border: 1px solid #10b981; color: #10b981; padding: 2px 8px; border-radius: 6px; font-weight: 700;">+${pctM}%</span></td>
                    `;
                    tbody.appendChild(row);
                });
            }
        }
    }

    // ══════════════════════════════════════════════════════════════
    // 🇮🇹 SIMULATORE BTP VALORE ENGINE
    // ══════════════════════════════════════════════════════════════
    const BTP_SPECS = {
        btp1: {
            id: 'btp1',
            name: 'BTP Valore (Ottobre 2023)',
            fullTitle: '1. BTP Valore (Emissione 10.10.2023 – Scadenza 10.10.2028)',
            emissionDate: '10/10/2023',
            maturityDate: '10/10/2028',
            durationYears: 5,
            structureText: '4,10% (Anni 1-3) ➔ 4,50% (Anni 4-5)',
            rates: [0.0410, 0.0410, 0.0410, 0.0450, 0.0450],
            loyaltyRate: 0.0050, // 0.5%
            badge: '5 Anni (3+2)',
            color: '#6366f1'
        },
        btp2: {
            id: 'btp2',
            name: 'BTP Valore (Ottobre 2025)',
            fullTitle: '2. BTP Valore (Emissione 28.10.2025 – Scadenza 28.10.2032)',
            emissionDate: '28/10/2025',
            maturityDate: '28/10/2032',
            durationYears: 7,
            structureText: '2,60% (Anni 1-3) ➔ 3,10% (Anni 4-5) ➔ 4,00% (Anni 6-7)',
            rates: [0.0260, 0.0260, 0.0260, 0.0310, 0.0310, 0.0400, 0.0400],
            loyaltyRate: 0.0080, // 0.8%
            badge: '7 Anni Step-Up (3+2+2)',
            color: '#10b981'
        }
    };

    let activeBtpScheduleTab = 'btp1';

    function calculateBtpSchedule(btp, amount, includeLoyalty) {
        const TAX_RATE = 0.125;
        const NET_FACTOR = 1 - TAX_RATE; // 0.875

        let cumulativeGross = 0;
        let cumulativeNet = 0;
        const schedule = [];
        const startYear = btp.id === 'btp1' ? 2024 : 2026;

        for (let year = 1; year <= btp.durationYears; year++) {
            const calendarYear = startYear + (year - 1);
            const grossRate = btp.rates[year - 1];
            const netRate = grossRate * NET_FACTOR;
            const grossCouponAnnual = amount * grossRate;
            const netCouponAnnual = grossCouponAnnual * NET_FACTOR;
            const netCouponQuarterly = netCouponAnnual / 4;

            const isLastYear = (year === btp.durationYears);
            const grossLoyalty = (isLastYear && includeLoyalty) ? amount * btp.loyaltyRate : 0;
            const netLoyalty = grossLoyalty * NET_FACTOR;

            const yearGrossTotal = grossCouponAnnual + grossLoyalty;
            const yearNetTotal = netCouponAnnual + netLoyalty;

            cumulativeGross += yearGrossTotal;
            cumulativeNet += yearNetTotal;

            schedule.push({
                year,
                calendarYear,
                grossRate,
                netRate,
                grossCouponAnnual,
                netCouponAnnual,
                netCouponQuarterly,
                grossLoyalty,
                netLoyalty,
                yearGrossTotal,
                yearNetTotal,
                cumulativeGross,
                cumulativeNet
            });
        }

        const totalGrossCoupons = schedule.reduce((sum, s) => sum + s.grossCouponAnnual, 0);
        const totalNetCoupons = schedule.reduce((sum, s) => sum + s.netCouponAnnual, 0);
        const totalGrossLoyalty = includeLoyalty ? amount * btp.loyaltyRate : 0;
        const totalNetLoyalty = totalGrossLoyalty * NET_FACTOR;

        const totalGrossGain = totalGrossCoupons + totalGrossLoyalty;
        const totalNetGain = totalNetCoupons + totalNetLoyalty;
        const totalReturnedAtMaturity = amount + totalNetGain;

        const totalNetReturnPct = (totalNetGain / amount) * 100;
        const annualNetReturnPct = totalNetReturnPct / btp.durationYears;

        return {
            btp,
            amount,
            includeLoyalty,
            schedule,
            totalGrossCoupons,
            totalNetCoupons,
            totalGrossLoyalty,
            totalNetLoyalty,
            totalGrossGain,
            totalNetGain,
            totalReturnedAtMaturity,
            totalNetReturnPct,
            annualNetReturnPct,
            averageAnnualNetEuro: totalNetGain / btp.durationYears
        };
    }

    function renderBtpValoreSimulation() {
        const input1El = document.getElementById('btp1-sim-amount');
        const input2El = document.getElementById('btp2-sim-amount');
        const loyalty1El = document.getElementById('btp1-sim-loyalty');
        const loyalty2El = document.getElementById('btp2-sim-loyalty');

        let amount1 = parseFloat(input1El?.value || 20000);
        if (isNaN(amount1) || amount1 < 0) amount1 = 0;

        let amount2 = parseFloat(input2El?.value || 50000);
        if (isNaN(amount2) || amount2 < 0) amount2 = 0;

        const includeLoyalty1 = loyalty1El ? loyalty1El.checked : true;
        const includeLoyalty2 = loyalty2El ? loyalty2El.checked : true;

        const sim1 = calculateBtpSchedule(BTP_SPECS.btp1, amount1, includeLoyalty1);
        const sim2 = calculateBtpSchedule(BTP_SPECS.btp2, amount2, includeLoyalty2);

        const totalInvestedConsolidated = amount1 + amount2;
        const totalNetGainConsolidated = sim1.totalNetGain + sim2.totalNetGain;
        const totalGrossGainConsolidated = sim1.totalGrossGain + sim2.totalGrossGain;
        const totalReturnedConsolidated = sim1.totalReturnedAtMaturity + sim2.totalReturnedAtMaturity;
        const weightedNetReturnPct = totalInvestedConsolidated > 0 ? (totalNetGainConsolidated / totalInvestedConsolidated) * 100 : 0;
        const averageAnnualNetEuroConsolidated = sim1.averageAnnualNetEuro + sim2.averageAnnualNetEuro;

        // 1. Render Consolidated Portfolio Banner
        const banner = document.getElementById('btp-consolidated-banner');
        if (banner) {
            banner.innerHTML = `
                <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 1.25rem;">
                    <div>
                        <span style="font-size: 0.78rem; color: #f59e0b; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 800; display: block; margin-bottom: 2px;">
                            🌐 PORTAFOGLIO BTP CONSOLIDATO (BTP 2028 + BTP 2032)
                        </span>
                        <div style="display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap;">
                            <strong style="font-size: 1.6rem; color: #fff; font-family: var(--mono);">${formatEuro(totalInvestedConsolidated)}</strong>
                            <span style="font-size: 0.85rem; color: var(--text-dim);">Capitale Totale Investito</span>
                        </div>
                    </div>

                    <div style="display: flex; align-items: center; gap: 2rem; flex-wrap: wrap;">
                        <div>
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Guadagno Netto Totale</span>
                            <strong style="font-size: 1.25rem; color: #10b981; font-family: var(--mono);">+${formatEuro(totalNetGainConsolidated)}</strong>
                            <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">Lordo: ${formatEuro(totalGrossGainConsolidated)}</span>
                        </div>

                        <div>
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Rendimento Netto Totale %</span>
                            <strong style="font-size: 1.25rem; color: #6366f1; font-family: var(--mono);">+${weightedNetReturnPct.toFixed(2)}%</strong>
                            <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">Media: ${formatEuro(averageAnnualNetEuroConsolidated)}/anno</span>
                        </div>

                        <div style="padding-left: 1.5rem; border-left: 1px solid rgba(255,255,255,0.12);">
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Totale Restituito a Scadenza</span>
                            <strong style="font-size: 1.4rem; color: #fff; font-family: var(--mono);">${formatEuro(totalReturnedConsolidated)}</strong>
                        </div>
                    </div>
                </div>
            `;
        }

        // 2. Render KPI Summary Cards
        const kpiGrid = document.getElementById('btp-kpi-cards');
        if (kpiGrid) {
            kpiGrid.innerHTML = `
                <!-- CARD 1: BTP VALORE 2023 -->
                <div class="glass-panel" style="padding: 1.5rem; position: relative; border-top: 3px solid #6366f1;">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1rem;">
                        <div>
                            <span class="section-badge" style="background: rgba(99,102,241,0.15); color: #6366f1; border-color: rgba(99,102,241,0.3); margin-bottom: 6px; display: inline-block;">
                                ${sim1.btp.badge}
                            </span>
                            <h4 style="font-size: 1.05rem; font-weight: 700; color: #fff;">${sim1.btp.name}</h4>
                            <span style="font-size: 0.76rem; color: var(--text-muted);">${sim1.btp.emissionDate} ➔ ${sim1.btp.maturityDate}</span>
                        </div>
                        <div style="text-align: right;">
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Investimento</span>
                            <strong style="font-size: 1.2rem; color: #fff; font-family: var(--mono);">${formatEuro(sim1.amount)}</strong>
                        </div>
                    </div>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; margin-bottom: 1.25rem; background: rgba(10,12,18,0.6); padding: 1rem; border-radius: 12px; border: 1px solid var(--border);">
                        <div>
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Cedole Nette Totali</span>
                            <strong style="font-size: 0.95rem; color: #fff;">${formatEuro(sim1.totalNetCoupons)}</strong>
                            <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">Lordo: ${formatEuro(sim1.totalGrossCoupons)}</span>
                        </div>
                        <div>
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Premio Fedeltà Netto (0,5%)</span>
                            <strong style="font-size: 0.95rem; color: #10b981;">+${formatEuro(sim1.totalNetLoyalty)}</strong>
                            <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">Lordo: ${formatEuro(sim1.totalGrossLoyalty)}</span>
                        </div>
                        <div>
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Guadagno Netto Tot.</span>
                            <strong style="font-size: 1.05rem; color: #10b981;">${formatEuro(sim1.totalNetGain)}</strong>
                        </div>
                        <div>
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Media Netta Annua</span>
                            <strong style="font-size: 0.95rem; color: #6366f1;">${formatEuro(sim1.averageAnnualNetEuro)}/anno</strong>
                            <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">${sim1.annualNetReturnPct.toFixed(2)}% / anno</span>
                        </div>
                    </div>

                    <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 0.75rem; border-top: 1px solid var(--border);">
                        <span style="font-size: 0.85rem; color: var(--text-dim); font-weight: 600;">Totale Incassato a Scadenza:</span>
                        <strong style="font-size: 1.2rem; color: #fff; font-family: var(--mono);">${formatEuro(sim1.totalReturnedAtMaturity)}</strong>
                    </div>
                </div>

                <!-- CARD 2: BTP VALORE 2025 -->
                <div class="glass-panel" style="padding: 1.5rem; position: relative; border-top: 3px solid #10b981;">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1rem;">
                        <div>
                            <span class="section-badge" style="background: rgba(16,185,129,0.15); color: #10b981; border-color: rgba(16,185,129,0.3); margin-bottom: 6px; display: inline-block;">
                                ${sim2.btp.badge}
                            </span>
                            <h4 style="font-size: 1.05rem; font-weight: 700; color: #fff;">${sim2.btp.name}</h4>
                            <span style="font-size: 0.76rem; color: var(--text-muted);">${sim2.btp.emissionDate} ➔ ${sim2.btp.maturityDate}</span>
                        </div>
                        <div style="text-align: right;">
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Investimento</span>
                            <strong style="font-size: 1.2rem; color: #fff; font-family: var(--mono);">${formatEuro(sim2.amount)}</strong>
                        </div>
                    </div>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; margin-bottom: 1.25rem; background: rgba(10,12,18,0.6); padding: 1rem; border-radius: 12px; border: 1px solid var(--border);">
                        <div>
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Cedole Nette Totali</span>
                            <strong style="font-size: 0.95rem; color: #fff;">${formatEuro(sim2.totalNetCoupons)}</strong>
                            <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">Lordo: ${formatEuro(sim2.totalGrossCoupons)}</span>
                        </div>
                        <div>
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Premio Fedeltà Netto (0,8%)</span>
                            <strong style="font-size: 0.95rem; color: #10b981;">+${formatEuro(sim2.totalNetLoyalty)}</strong>
                            <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">Lordo: ${formatEuro(sim2.totalGrossLoyalty)}</span>
                        </div>
                        <div>
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Guadagno Netto Tot.</span>
                            <strong style="font-size: 1.05rem; color: #10b981;">${formatEuro(sim2.totalNetGain)}</strong>
                        </div>
                        <div>
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Media Netta Annua</span>
                            <strong style="font-size: 0.95rem; color: #10b981;">${formatEuro(sim2.averageAnnualNetEuro)}/anno</strong>
                            <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">${sim2.annualNetReturnPct.toFixed(2)}% / anno</span>
                        </div>
                    </div>

                    <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 0.75rem; border-top: 1px solid var(--border);">
                        <span style="font-size: 0.85rem; color: var(--text-dim); font-weight: 600;">Totale Incassato a Scadenza:</span>
                        <strong style="font-size: 1.2rem; color: #fff; font-family: var(--mono);">${formatEuro(sim2.totalReturnedAtMaturity)}</strong>
                    </div>
                </div>
            `;
        }

        // 3. Render Chart
        const chartCanvas = document.getElementById('btpComparisonChart');
        if (chartCanvas && typeof Chart !== 'undefined') {
            if (chartInstances['btpComparisonChart']) {
                chartInstances['btpComparisonChart'].destroy();
            }

            const labels = ['Anno 1', 'Anno 2', 'Anno 3', 'Anno 4', 'Anno 5', 'Anno 6', 'Anno 7'];
            const data1 = [1,2,3,4,5,6,7].map(y => {
                const s = sim1.schedule[y-1];
                return s ? Math.round(s.cumulativeNet) : Math.round(sim1.totalNetGain);
            });
            const data2 = sim2.schedule.map(s => Math.round(s.cumulativeNet));
            const dataConsolidated = [1,2,3,4,5,6,7].map((y, idx) => data1[idx] + data2[idx]);

            chartInstances['btpComparisonChart'] = new Chart(chartCanvas, {
                type: 'line',
                data: {
                    labels,
                    datasets: [
                        {
                            label: `BTP Valore 2028 (€ ${sim1.amount.toLocaleString('it-IT')})`,
                            data: data1,
                            borderColor: '#6366f1',
                            backgroundColor: 'rgba(99,102,241,0.08)',
                            borderWidth: 2.5,
                            fill: false,
                            tension: 0.25,
                            pointRadius: 4
                        },
                        {
                            label: `BTP Valore 2032 (€ ${sim2.amount.toLocaleString('it-IT')})`,
                            data: data2,
                            borderColor: '#10b981',
                            backgroundColor: 'rgba(16,185,129,0.08)',
                            borderWidth: 2.5,
                            fill: false,
                            tension: 0.25,
                            pointRadius: 4
                        },
                        {
                            label: `🌐 Totale Portafoglio Consolidato (€ ${totalInvestedConsolidated.toLocaleString('it-IT')})`,
                            data: dataConsolidated,
                            borderColor: '#f59e0b',
                            backgroundColor: 'rgba(245,158,11,0.12)',
                            borderWidth: 3.5,
                            fill: true,
                            tension: 0.25,
                            pointRadius: 5
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        x: { grid: { color: 'rgba(255, 255, 255, 0.05)' }, ticks: { color: '#94a3b8' } },
                        y: { 
                            grid: { color: 'rgba(255, 255, 255, 0.05)' }, 
                            ticks: { 
                                color: '#94a3b8',
                                callback: val => '€ ' + val.toLocaleString('it-IT')
                            } 
                        }
                    },
                    plugins: {
                        legend: { position: 'top', labels: { color: '#e2e8f0', usePointStyle: true } },
                        tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label.split('(')[0]}: ${formatEuro(ctx.raw)}` } }
                    }
                }
            });
        }

        // 4. Render Comparison Table
        const compTable = document.getElementById('btp-comparison-table');
        if (compTable) {
            compTable.innerHTML = `
                <thead>
                    <tr>
                        <th style="width: 25%;">Caratteristica / Parametro</th>
                        <th style="width: 37.5%; color: #6366f1;">1. BTP Valore (2023 - 2028 | 5 Anni)</th>
                        <th style="width: 37.5%; color: #10b981;">2. BTP Valore (2025 - 2032 | 7 Anni)</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td><strong>Codice ISIN Ufficiale</strong></td>
                        <td><code style="background: rgba(99,102,241,0.15); color: #6366f1; padding: 2px 8px; border-radius: 6px; font-weight: 700; font-family: var(--mono);">IT0005565400</code></td>
                        <td><code style="background: rgba(16,185,129,0.15); color: #10b981; padding: 2px 8px; border-radius: 6px; font-weight: 700; font-family: var(--mono);">IT0005672024</code></td>
                    </tr>
                    <tr>
                        <td><strong>Capitale Investito Personalizzato</strong></td>
                        <td style="font-size: 1.1rem; font-weight: 800; color: #fff;">${formatEuro(sim1.amount)}</td>
                        <td style="font-size: 1.1rem; font-weight: 800; color: #fff;">${formatEuro(sim2.amount)}</td>
                    </tr>
                    <tr>
                        <td><strong>Meccanismo Tassi Lordi</strong></td>
                        <td>4,10% (Anni 1-3) ➔ 4,50% (Anni 4-5)</td>
                        <td>2,60% (Anni 1-3) ➔ 3,10% (Anni 4-5) ➔ 4,00% (Anni 6-7)</td>
                    </tr>
                    <tr>
                        <td><strong>Premio Extra Fedeltà Netto</strong></td>
                        <td>${sim1.includeLoyalty ? '+' + formatEuro(sim1.totalNetLoyalty) + ' (0.5% lordo)' : 'Escluso'}</td>
                        <td>${sim2.includeLoyalty ? '+' + formatEuro(sim2.totalNetLoyalty) + ' (0.8% lordo)' : 'Escluso'}</td>
                    </tr>
                    <tr>
                        <td><strong>Totale Cedole Nette Incassate</strong></td>
                        <td style="font-weight: 700;">${formatEuro(sim1.totalNetCoupons)} <span style="font-size:0.75rem; color:var(--text-muted);">(Lordo: ${formatEuro(sim1.totalGrossCoupons)})</span></td>
                        <td style="font-weight: 700;">${formatEuro(sim2.totalNetCoupons)} <span style="font-size:0.75rem; color:var(--text-muted);">(Lordo: ${formatEuro(sim2.totalGrossCoupons)})</span></td>
                    </tr>
                    <tr>
                        <td><strong>Guadagno Netto Totale (Cedole + Premio)</strong></td>
                        <td style="color: #10b981; font-size: 1.05rem; font-weight: 800;">${formatEuro(sim1.totalNetGain)}</td>
                        <td style="color: #10b981; font-size: 1.05rem; font-weight: 800;">${formatEuro(sim2.totalNetGain)}</td>
                    </tr>
                    <tr>
                        <td><strong>Rendimento Netto Totale %</strong></td>
                        <td><span style="background: rgba(99,102,241,0.15); border: 1px solid #6366f1; color: #6366f1; padding: 2px 8px; border-radius: 6px; font-weight: 700;">+${sim1.totalNetReturnPct.toFixed(2)}%</span></td>
                        <td><span style="background: rgba(16,185,129,0.15); border: 1px solid #10b981; color: #10b981; padding: 2px 8px; border-radius: 6px; font-weight: 700;">+${sim2.totalNetReturnPct.toFixed(2)}%</span></td>
                    </tr>
                    <tr>
                        <td><strong>Media Annua Netta (€ e %)</strong></td>
                        <td>${formatEuro(sim1.averageAnnualNetEuro)}/anno (${sim1.annualNetReturnPct.toFixed(2)}%/anno)</td>
                        <td>${formatEuro(sim2.averageAnnualNetEuro)}/anno (${sim2.annualNetReturnPct.toFixed(2)}%/anno)</td>
                    </tr>
                    <tr style="background: rgba(255,255,255,0.03);">
                        <td><strong>TOTALE RIMBORSATO A SCADENZA</strong></td>
                        <td style="font-size: 1.15rem; font-weight: 800; color: #fff;">${formatEuro(sim1.totalReturnedAtMaturity)}</td>
                        <td style="font-size: 1.15rem; font-weight: 800; color: #fff;">${formatEuro(sim2.totalReturnedAtMaturity)}</td>
                    </tr>
                </tbody>
            `;
        }

        // 5. Render Annual Schedule Table
        if (activeBtpScheduleTab === 'btp1') {
            renderBtpScheduleTable(sim1);
        } else if (activeBtpScheduleTab === 'btp2') {
            renderBtpScheduleTable(sim2);
        } else {
            renderConsolidatedScheduleTable(sim1, sim2);
        }
    }

    function renderConsolidatedScheduleTable(sim1, sim2) {
        const table = document.getElementById('btp-schedule-table');
        if (!table) return;

        let cumulativeNetPortfolio = 0;
        let rowsHtml = '';

        for (let year = 1; year <= 7; year++) {
            const calendarYear = 2026 + (year - 1);
            const s1 = sim1.schedule[year - 1];
            const s2 = sim2.schedule[year - 1];

            const q1 = s1 ? s1.netCouponQuarterly : 0;
            const q2 = s2 ? s2.netCouponQuarterly : 0;
            const totalQuarterly = q1 + q2;

            const flow1 = s1 ? s1.yearNetTotal : 0;
            const flow2 = s2 ? s2.yearNetTotal : 0;

            const yearTotalFlow = flow1 + flow2;
            cumulativeNetPortfolio += yearTotalFlow;

            const notes = [];
            if (year <= 3) {
                notes.push(`Cedole: 10/Gen-Apr-Lug-Ott (BTP 2028) + 28/Gen-Apr-Lug-Ott (BTP 2032)`);
            } else if (year <= 5) {
                notes.push(`Step-Up attivo su entrambi (4,50% e 3,10% lordo)`);
            } else {
                notes.push(`Cedole attive solo su BTP 2032 (4,00% lordo il 28/Gen-Apr-Lug-Ott)`);
            }

            if (year === 5) {
                notes.push(`🏆 10/10/2028: Rimborso capitale € ${sim1.amount.toLocaleString('it-IT')}`);
            }
            if (year === 7) {
                notes.push(`🏆 28/10/2032: Rimborso capitale € ${sim2.amount.toLocaleString('it-IT')}`);
            }

            rowsHtml += `
                <tr>
                    <td style="font-weight: 700; color: #fff;">${calendarYear} <span style="font-size:0.75rem; color:var(--text-dim); font-weight:400;">(Anno ${year})</span></td>
                    <td style="font-size: 0.8rem; color: var(--gold); font-weight: 600;">Gen, Apr, Lug, Ott</td>
                    <td style="color: #6366f1; font-weight: 600;">${q1 > 0 ? formatEuro(q1) + '/trim' : '-'}</td>
                    <td style="color: #10b981; font-weight: 600;">${q2 > 0 ? formatEuro(q2) + '/trim' : '-'}</td>
                    <td style="font-weight: 700; color: #f59e0b;">${totalQuarterly > 0 ? formatEuro(totalQuarterly) + ' / trimestre' : '-'}</td>
                    <td style="font-weight: 800; color: #fff;">${formatEuro(yearTotalFlow)}</td>
                    <td style="font-weight: 800; color: #10b981;">${formatEuro(cumulativeNetPortfolio)}</td>
                    <td style="font-size: 0.78rem; color: var(--text-dim);">${notes.join(' · ')}</td>
                </tr>
            `;
        }

        const totalInvestedConsolidated = sim1.amount + sim2.amount;
        const totalNetGainConsolidated = sim1.totalNetGain + sim2.totalNetGain;
        const totalReturnedConsolidated = sim1.totalReturnedAtMaturity + sim2.totalReturnedAtMaturity;

        table.innerHTML = `
            <thead>
                <tr>
                    <th>Anno Solare</th>
                    <th style="color: var(--gold);">Mesi Stacco</th>
                    <th style="color: #6366f1;">Trimestrale BTP 2028 (€ ${sim1.amount.toLocaleString('it-IT')})</th>
                    <th style="color: #10b981;">Trimestrale BTP 2032 (€ ${sim2.amount.toLocaleString('it-IT')})</th>
                    <th style="color: #f59e0b;">Incasso Trimestrale Totale</th>
                    <th style="color: #fff;">Flusso Annuo Netto (€)</th>
                    <th style="color: #10b981;">Incasso Cumulato Netto</th>
                    <th>Dettagli / Scadenze</th>
                </tr>
            </thead>
            <tbody>
                ${rowsHtml}
            </tbody>
            <tfoot>
                <tr>
                    <td colspan="2" style="font-weight: 800;">TOTALI CONSOLIDATI</td>
                    <td style="font-weight: 800; color: #6366f1;">+${formatEuro(sim1.totalNetGain)}</td>
                    <td style="font-weight: 800; color: #10b981;">+${formatEuro(sim2.totalNetGain)}</td>
                    <td style="font-weight: 800; color: #f59e0b;">Rendimento %: ${((totalNetGainConsolidated/totalInvestedConsolidated)*100).toFixed(2)}%</td>
                    <td style="font-weight: 800; color: #10b981; font-size: 1.05rem;">+${formatEuro(totalNetGainConsolidated)}</td>
                    <td style="font-weight: 800; color: #10b981; font-size: 1.05rem;">${formatEuro(cumulativeNetPortfolio)}</td>
                    <td style="font-weight: 800; color: #fff;">Investito: ${formatEuro(totalInvestedConsolidated)} ➔ Scadenza: ${formatEuro(totalReturnedConsolidated)}</td>
                </tr>
            </tfoot>
        `;
    }

    function renderBtpScheduleTable(sim) {
        const table = document.getElementById('btp-schedule-table');
        if (!table) return;

        const couponDatesStr = sim.btp.id === 'btp1' ? '10 Gen, 10 Apr, 10 Lug, 10 Ott' : '28 Gen, 28 Apr, 28 Lug, 28 Ott';

        let rowsHtml = '';
        sim.schedule.forEach(s => {
            const isLast = (s.year === sim.btp.durationYears);
            const notes = [];
            if (sim.btp.id === 'btp1') {
                if (s.year <= 3) notes.push('Anni 1-3 (4,10% lordo)');
                else notes.push('Anni 4-5 (4,50% lordo)');
            } else {
                if (s.year <= 3) notes.push('Step 1: Anni 1-3 (2,60% lordo)');
                else if (s.year <= 5) notes.push('Step 2: Anni 4-5 (3,10% lordo)');
                else notes.push('Step 3: Anni 6-7 (4,00% lordo)');
            }

            if (isLast && sim.includeLoyalty) {
                notes.push(`+ Premio Fedeltà ${sim.btp.loyaltyRate * 100}% (${formatEuro(s.netLoyalty)} netto)`);
            }

            rowsHtml += `
                <tr>
                    <td style="font-weight: 700; color: #fff;">${s.calendarYear} <span style="font-size:0.75rem; color:var(--text-dim); font-weight:400;">(Anno ${s.year})</span></td>
                    <td style="font-size: 0.8rem; color: var(--gold); font-weight: 600;">${couponDatesStr}</td>
                    <td><span style="font-family: var(--mono);">${(s.grossRate * 100).toFixed(2)}%</span></td>
                    <td><span style="font-family: var(--mono); color: #10b981;">${(s.netRate * 100).toFixed(3)}%</span></td>
                    <td style="font-weight: 800; color: #f59e0b;">${formatEuro(s.netCouponQuarterly)} / trimestre</td>
                    <td>${formatEuro(s.grossCouponAnnual)}</td>
                    <td style="font-weight: 700; color: #fff;">${formatEuro(s.netCouponAnnual)}</td>
                    <td style="color: #10b981; font-weight: 700;">${s.netLoyalty > 0 ? '+' + formatEuro(s.netLoyalty) : '-'}</td>
                    <td style="font-weight: 700; color: #6366f1;">${formatEuro(s.cumulativeNet)}</td>
                    <td style="font-size: 0.78rem; color: var(--text-dim);">${notes.join(' · ')}</td>
                </tr>
            `;
        });

        table.innerHTML = `
            <thead>
                <tr>
                    <th>Anno Solare</th>
                    <th style="color: var(--gold);">Date Stacco Cedola</th>
                    <th>Tasso Lordo</th>
                    <th>Tasso Netto (12.5%)</th>
                    <th style="color: #f59e0b;">Importo Cedola Trimestrale Netta</th>
                    <th>Cedola Annua Lorda</th>
                    <th>Cedola Annua Netta</th>
                    <th>Premio Fedeltà Netto</th>
                    <th>Incasso Cumulato Netto</th>
                    <th>Dettagli / Note</th>
                </tr>
            </thead>
            <tbody>
                ${rowsHtml}
            </tbody>
            <tfoot>
                <tr>
                    <td colspan="4" style="font-weight: 800;">TOTALI (${sim.btp.name})</td>
                    <td style="font-weight: 800; color: #f59e0b;">${formatEuro(sim.schedule[0].netCouponQuarterly)} ➔ ${formatEuro(sim.schedule[sim.schedule.length-1].netCouponQuarterly)} /trim</td>
                    <td style="font-weight: 800;">${formatEuro(sim.totalGrossCoupons)}</td>
                    <td style="font-weight: 800; color: #fff;">${formatEuro(sim.totalNetCoupons)}</td>
                    <td style="font-weight: 800; color: #10b981;">+${formatEuro(sim.totalNetLoyalty)}</td>
                    <td style="font-weight: 800; color: #10b981; font-size: 1.05rem;">${formatEuro(sim.totalNetGain)}</td>
                    <td style="font-weight: 800; color: #fff;">Totale Scadenza: ${formatEuro(sim.totalReturnedAtMaturity)}</td>
                </tr>
            </tfoot>
        `;
    }

    // Listener per i selettori BTP Simulator
    document.addEventListener('input', (e) => {
        if (e.target && (e.target.id === 'btp1-sim-amount' || e.target.id === 'btp2-sim-amount')) {
            renderBtpValoreSimulation();
        }
    });

    document.addEventListener('change', (e) => {
        if (e.target && (e.target.id === 'btp1-sim-amount' || e.target.id === 'btp2-sim-amount' || e.target.id === 'btp1-sim-loyalty' || e.target.id === 'btp2-sim-loyalty')) {
            renderBtpValoreSimulation();
        }
    });

    // Listener generico click per BTP e timeframe
    document.addEventListener('click', (e) => {
        const timeframeBtn = e.target.closest('#trend-timeframe-selector .timeframe-btn');
        if (timeframeBtn) {
            const tf = timeframeBtn.dataset.tf;
            if (tf) renderTrendView(tf);
        }

        const presetBtn = e.target.closest('.btp-preset-btn');
        if (presetBtn) {
            const btpTarget = presetBtn.dataset.btp; // 'btp1' or 'btp2'
            const containerId = btpTarget === 'btp2' ? '#btp2-preset-container' : '#btp1-preset-container';
            document.querySelectorAll(`${containerId} .btp-preset-btn`).forEach(b => b.classList.remove('active'));
            presetBtn.classList.add('active');
            
            const amt = presetBtn.dataset.amount;
            const inputId = btpTarget === 'btp2' ? 'btp2-sim-amount' : 'btp1-sim-amount';
            const inputEl = document.getElementById(inputId);
            if (inputEl && amt) {
                inputEl.value = amt;
                renderBtpValoreSimulation();
            }
        }

        const schedTabBtn = e.target.closest('#btp-schedule-tabs .btp-schedule-tab-btn');
        if (schedTabBtn) {
            document.querySelectorAll('#btp-schedule-tabs .btp-schedule-tab-btn').forEach(b => b.classList.remove('active'));
            schedTabBtn.classList.add('active');
            activeBtpScheduleTab = schedTabBtn.dataset.btp || 'btp1';
            renderBtpValoreSimulation();
        }
    });

    // ══════════════════════════════════════════════════════════════
// 🌐 BORSA ETF, HELLD ETFs TREND & SMART ADVISOR ENGINE (PAC vs PIC)
// ══════════════════════════════════════════════════════════════

let currentHeldEtfsTimeframe = '1m';
let currentMarketCategoryFilter = 'all';

const USER_PORTFOLIO_ETFS_META = {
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
}

// Attach event listeners for timeframe & category filters (executed directly in app.js init)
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
    }
}
setupAdvisorListeners();

async function mainInit() {
    try {
        await BankEngine.init();
    } catch (e) {
        console.warn('[BankEngine Init Error]', e);
    }
    await loadAllData();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mainInit);
} else {
    mainInit();
}
