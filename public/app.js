/**
 * ODUS-IA :: INVESTMENT AGENT — COMPLETE FINANCIAL & PORTFOLIO DASHBOARD
 */

import { BankEngine, TransactionTypes, WalletTypes, EXPENSE_CATEGORIES, categorizeExpense, calculateInterestProjection, calculateRecordedInterest, calculateConsolidatedPassiveIncome, calculateCfoMetrics, calculateLiquidityAndCashflowTrend, getDueBtpCoupons, getScheduledBtpCoupons, getNextBtpCoupon, getActiveBtpSummary, BTP_COUPONS_START_DATE, calculateCreditCardStatements } from './bankEngine.js';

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
    let selectedAccountsMonth = String(new Date().getMonth() + 1);

    const ASSETS = ['equity', 'smallcap', 'dividend', 'scv_us', 'scv_eu', 'bond', 'overnight', 'gold'];
    const assetLabels = { equity: 'AZ', smallcap: 'SC', dividend: 'DIV', scv_us: 'ZPRV', scv_eu: 'ZPRX', bond: 'BO', gold: 'ORO', overnight: 'OV' };
    const assetThemeColors = { equity: '#6366f1', smallcap: '#10b981', dividend: '#14b8a6', scv_us: '#f43f5e', scv_eu: '#a855f7', bond: '#06b6d4', gold: '#f59e0b', overnight: '#8b5cf6' };
    const toCamelCap = (a) => a.split('_').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join('');
    const toCamelLower = (a) => { const c = toCamelCap(a); return c.charAt(0).toLowerCase() + c.slice(1); };

    const formatEuro = (val) => {
        return new Intl.NumberFormat('it-IT', { 
            style: 'currency', 
            currency: 'EUR',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
            useGrouping: 'always' // it-IT di default omette il separatore sulle cifre a 4 numeri (es. 3000,00 €)
        }).format(val || 0);
    };

    const formatLots = (val) => {
        if (val === undefined || val === null) return '0';
        const num = parseFloat(val);
        if (isNaN(num)) return val;
        return Number.isInteger(num) ? num.toString() : parseFloat(num.toFixed(3)).toString();
    };

    // ─── Helper Link Mercato & Quotazioni Live (ETF / SICAV / BTP) ───
    const FIDELITY_ISINS = new Set([
        'LU0528228157', // FID Demographics
        'LU1366333174', // FID Focus
        'LU0115773425', // FID Technology
        'LU0251129895', // FID Thematic
        'LU1038895451'  // FID Global Dividend
    ]);

    const isMutualFund = (isin, assetKey = '') => {
        if (!isin) return false;
        if (assetKey && assetKey.startsWith('fid_')) return true;
        return FIDELITY_ISINS.has(isin);
    };

    const getMarketUrl = (isin, assetKey = '') => {
        if (!isin || isin === 'N/A' || isin.includes('No ISIN')) return '#';
        // BTP su Borsa Italiana MOT
        if (isin.startsWith('IT000')) {
            return `https://www.borsaitaliana.it/borsa/obbligazioni/mot/btp/scheda/${isin}.html`;
        }
        // Fondi Comuni / SICAV Fidelity Allianz: Financial Times Tearsheet / Morningstar
        if (isMutualFund(isin, assetKey)) {
            return `https://markets.ft.com/data/funds/tearsheet/summary?s=${isin}:EUR`;
        }
        // Tutti gli altri sono ETF UCITS quotati in borsa europea: JustETF
        return `https://www.justetf.com/it/etf-profile.html?isin=${isin}`;
    };

    // ─── Selettori mesi dinamici (da Aprile 2026, inizio contabilità, fino al mese corrente) ───
    const MONTH_NAMES_IT_FULL = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
    const PORTFOLIO_START_YEAR = 2026;
    const PORTFOLIO_START_MONTH_IDX = 3; // Aprile

    // Mesi precedenti al corrente, dal più recente al più vecchio: [{ value: 'YYYY-MM', label: 'Mese YYYY' }]
    const getPastMonthKeys = () => {
        const now = new Date();
        const out = [];
        let y = now.getFullYear();
        let m = now.getMonth() - 1;
        if (m < 0) { m = 11; y--; }
        while (y > PORTFOLIO_START_YEAR || (y === PORTFOLIO_START_YEAR && m >= PORTFOLIO_START_MONTH_IDX)) {
            out.push({ value: `${y}-${String(m + 1).padStart(2, '0')}`, label: `${MONTH_NAMES_IT_FULL[m]} ${y}` });
            m--;
            if (m < 0) { m = 11; y--; }
        }
        return out;
    };
    const buildAvailableMonths = () => {
        const now = new Date();
        return [
            { value: 'current', label: `Attuale (${MONTH_NAMES_IT_FULL[now.getMonth()]} ${now.getFullYear()})` },
            ...getPastMonthKeys()
        ];
    };
    const buildMonthLabelsMap = () => {
        const map = { 'current': `Mese Attuale (${MONTH_NAMES_IT_FULL[new Date().getMonth()]})` };
        getPastMonthKeys().forEach(m => { map[m.value] = m.label; });
        return map;
    };
    // Mesi da Aprile 2026 al mese corrente compreso, in ordine cronologico: ['YYYY-MM', ...]
    const buildActiveMonthKeys = () => {
        const now = new Date();
        const keys = [];
        let y = PORTFOLIO_START_YEAR;
        let m = PORTFOLIO_START_MONTH_IDX;
        while (y < now.getFullYear() || (y === now.getFullYear() && m <= now.getMonth())) {
            keys.push(`${y}-${String(m + 1).padStart(2, '0')}`);
            m++;
            if (m > 11) { m = 0; y++; }
        }
        return keys;
    };

    // ════════════════════════════════════════════════════════════════
    // ─── PREMIUM CUSTOM POPUP, MODAL DIALOG & TOAST SYSTEM ───
    // ════════════════════════════════════════════════════════════════

    export function showToast(message, type = 'info', title = '', duration = 4000) {
        const container = document.getElementById('toast-container');
        if (!container) {
            console.log(`[Toast ${type}]`, message);
            return;
        }

        const toast = document.createElement('div');
        toast.className = `toast-item toast-${type}`;

        let icon = 'ℹ️';
        let defaultTitle = 'Informazione';
        if (type === 'success') {
            icon = '✅';
            defaultTitle = 'Operazione Riuscita';
        } else if (type === 'error') {
            icon = '❌';
            defaultTitle = 'Errore';
        } else if (type === 'warning') {
            icon = '⚠️';
            defaultTitle = 'Attenzione';
        }

        const displayTitle = title || defaultTitle;

        toast.innerHTML = `
            <div class="toast-icon">${icon}</div>
            <div class="toast-content">
                <div class="toast-title">${displayTitle}</div>
                <div class="toast-message">${message}</div>
            </div>
            <button class="toast-close" title="Chiudi">&times;</button>
            <div class="toast-progress"></div>
        `;

        container.appendChild(toast);

        const progressBar = toast.querySelector('.toast-progress');
        if (progressBar && duration > 0) {
            progressBar.style.transition = `transform ${duration}ms linear`;
            requestAnimationFrame(() => {
                progressBar.style.transform = 'scaleX(0)';
            });
        }

        let isClosed = false;
        const closeToast = () => {
            if (isClosed) return;
            isClosed = true;
            toast.classList.add('toast-leaving');
            setTimeout(() => {
                if (toast.parentNode) toast.parentNode.removeChild(toast);
            }, 220);
        };

        toast.querySelector('.toast-close')?.addEventListener('click', (e) => {
            e.stopPropagation();
            closeToast();
        });

        toast.addEventListener('click', closeToast);

        if (duration > 0) {
            setTimeout(closeToast, duration);
        }
    }

    export function showAppAlert(options = {}) {
        return new Promise((resolve) => {
            let opts = typeof options === 'string' ? { message: options } : options;
            const modal = document.getElementById('custom-alert-modal');
            const iconBox = document.getElementById('custom-alert-icon-box');
            const titleEl = document.getElementById('custom-alert-title');
            const bodyEl = document.getElementById('custom-alert-body');
            const okBtn = document.getElementById('custom-alert-btn-ok');

            if (!modal) {
                console.log(`[Alert] ${opts.message}`);
                resolve();
                return;
            }

            const type = opts.type || (opts.message?.includes('Errore') ? 'error' : opts.message?.includes('✅') ? 'success' : 'info');
            let icon = opts.icon || (type === 'success' ? '✅' : type === 'error' ? '❌' : type === 'warning' ? '⚠️' : 'ℹ️');
            let defaultTitle = type === 'success' ? 'Operazione Riuscita' : type === 'error' ? 'Attenzione' : type === 'warning' ? 'Nota' : 'Avviso';

            if (iconBox) {
                iconBox.innerHTML = icon;
                if (type === 'error') {
                    iconBox.style.background = 'rgba(239, 68, 68, 0.15)';
                    iconBox.style.borderColor = 'rgba(239, 68, 68, 0.3)';
                } else if (type === 'success') {
                    iconBox.style.background = 'rgba(16, 185, 129, 0.15)';
                    iconBox.style.borderColor = 'rgba(16, 185, 129, 0.3)';
                } else if (type === 'warning') {
                    iconBox.style.background = 'rgba(245, 158, 11, 0.15)';
                    iconBox.style.borderColor = 'rgba(245, 158, 11, 0.3)';
                } else {
                    iconBox.style.background = 'rgba(99, 102, 241, 0.15)';
                    iconBox.style.borderColor = 'rgba(99, 102, 241, 0.3)';
                }
            }

            if (titleEl) titleEl.innerText = opts.title || defaultTitle;
            if (bodyEl) {
                if (opts.html) {
                    bodyEl.innerHTML = opts.html;
                } else {
                    const lines = (opts.message || '').split('\n').filter(Boolean);
                    bodyEl.innerHTML = lines.map(line => `<p style="margin-bottom: 8px;">${line}</p>`).join('');
                }
            }
            if (okBtn) okBtn.innerText = opts.okText || 'Ho Capito';

            modal.classList.remove('hidden');

            const cleanup = () => {
                modal.classList.add('hidden');
                okBtn?.removeEventListener('click', onOk);
                modal.removeEventListener('click', onBackdrop);
                document.removeEventListener('keydown', onKeyDown);
                resolve();
            };

            const onOk = () => cleanup();
            const onBackdrop = (e) => { if (e.target === modal) cleanup(); };
            const onKeyDown = (e) => { if (e.key === 'Escape' || e.key === 'Enter') cleanup(); };

            okBtn?.addEventListener('click', onOk);
            modal.addEventListener('click', onBackdrop);
            document.addEventListener('keydown', onKeyDown);
        });
    }

    export function showAppConfirm(options = {}) {
        return new Promise((resolve) => {
            let opts = typeof options === 'string' ? { message: options } : options;
            const modal = document.getElementById('custom-confirm-modal');
            const iconBox = document.getElementById('custom-confirm-icon-box');
            const badgeEl = document.getElementById('custom-confirm-badge');
            const titleEl = document.getElementById('custom-confirm-title');
            const bodyEl = document.getElementById('custom-confirm-body');
            const cancelBtn = document.getElementById('custom-confirm-btn-cancel');
            const okBtn = document.getElementById('custom-confirm-btn-ok');
            const closeBtn = document.getElementById('custom-confirm-close');

            if (!modal) {
                resolve(false);
                return;
            }

            if (iconBox) {
                iconBox.innerHTML = opts.icon || '❓';
                if (opts.confirmType === 'danger') {
                    iconBox.style.background = 'rgba(239, 68, 68, 0.15)';
                    iconBox.style.borderColor = 'rgba(239, 68, 68, 0.35)';
                } else {
                    iconBox.style.background = 'rgba(16, 185, 129, 0.15)';
                    iconBox.style.borderColor = 'rgba(16, 185, 129, 0.3)';
                }
            }
            if (badgeEl) {
                if (opts.badge) {
                    badgeEl.innerText = opts.badge;
                    badgeEl.style.display = 'inline-block';
                    if (opts.confirmType === 'danger') {
                        badgeEl.style.color = '#ef4444';
                        badgeEl.style.background = 'rgba(239, 68, 68, 0.12)';
                        badgeEl.style.borderColor = 'rgba(239, 68, 68, 0.25)';
                    } else {
                        badgeEl.style.color = '#10b981';
                        badgeEl.style.background = 'rgba(16, 185, 129, 0.12)';
                        badgeEl.style.borderColor = 'rgba(16, 185, 129, 0.25)';
                    }
                } else {
                    badgeEl.style.display = 'none';
                }
            }
            if (titleEl) titleEl.innerText = opts.title || 'Conferma Operazione';

            if (bodyEl) {
                if (opts.html) {
                    bodyEl.innerHTML = opts.html;
                } else if (opts.items && opts.items.length > 0) {
                    let html = '';
                    if (opts.status) {
                        html += `
                            <div class="custom-dialog-card" style="background: rgba(16, 185, 129, 0.08); border-color: rgba(16, 185, 129, 0.25); color: #10b981; font-size: 0.85rem; display: flex; align-items: center; gap: 8px;">
                                <span>✓</span> <span>${opts.status}</span>
                            </div>
                        `;
                    }
                    if (opts.subtitle) {
                        html += `<div style="font-weight: 600; font-size: 0.82rem; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px; margin-top: 10px; margin-bottom: 6px;">${opts.subtitle}</div>`;
                    }
                    html += `<div class="custom-dialog-list">`;
                    opts.items.forEach(it => {
                        html += `
                            <div class="custom-dialog-item ${it.highlight ? 'highlight' : ''}">
                                <div style="display: flex; align-items: center; gap: 10px;">
                                    <span class="custom-dialog-item-tag">${it.date}</span>
                                    <strong style="color: #fff;">${it.title}</strong>
                                    ${it.highlight ? '<span style="font-size: 0.65rem; background: rgba(16,185,129,0.2); color: #10b981; padding: 2px 6px; border-radius: 4px; font-weight: 700;">PROSSIMA</span>' : ''}
                                </div>
                                <span class="custom-dialog-item-amount">+${it.amount}</span>
                            </div>
                        `;
                    });
                    html += `</div>`;
                    if (opts.question) {
                        html += `<div class="custom-dialog-question">${opts.question}</div>`;
                    }
                    bodyEl.innerHTML = html;
                } else {
                    const lines = (opts.message || '').split('\n').filter(Boolean);
                    let html = '';
                    lines.forEach(line => {
                        if (line.startsWith('✓')) {
                            html += `
                                <div class="custom-dialog-card" style="background: rgba(16, 185, 129, 0.08); border-color: rgba(16, 185, 129, 0.25); color: #10b981; font-size: 0.85rem; display: flex; align-items: center; gap: 8px;">
                                    <span>${line}</span>
                                </div>
                            `;
                        } else if (line.startsWith('•') || line.startsWith('-')) {
                            html += `
                                <div class="custom-dialog-item" style="margin-bottom: 4px;">
                                    <span style="color: #fff;">${line.replace(/^[•\-]\s*/, '')}</span>
                                </div>
                            `;
                        } else if (line.startsWith('Vuoi ') || line.includes('?')) {
                            html += `<div class="custom-dialog-question">${line}</div>`;
                        } else {
                            html += `<p style="margin-bottom: 8px;">${line}</p>`;
                        }
                    });
                    bodyEl.innerHTML = html;
                }
            }

            if (cancelBtn) cancelBtn.innerText = opts.cancelText || 'Annulla';
            if (okBtn) {
                okBtn.innerText = opts.confirmText || 'Conferma';
                if (opts.confirmType === 'danger') {
                    okBtn.style.background = 'linear-gradient(135deg, #ef4444, #b91c1c)';
                    okBtn.style.borderColor = '#ef4444';
                    okBtn.style.boxShadow = '0 4px 16px rgba(239, 68, 68, 0.35)';
                } else {
                    okBtn.style.background = 'linear-gradient(135deg, #10b981, #059669)';
                    okBtn.style.borderColor = '#10b981';
                    okBtn.style.boxShadow = '0 4px 16px rgba(16, 185, 129, 0.35)';
                }
            }

            modal.classList.remove('hidden');

            const finish = (result) => {
                modal.classList.add('hidden');
                okBtn?.removeEventListener('click', onOk);
                cancelBtn?.removeEventListener('click', onCancel);
                closeBtn?.removeEventListener('click', onCancel);
                modal.removeEventListener('click', onBackdrop);
                document.removeEventListener('keydown', onKeyDown);
                resolve(result);
            };

            const onOk = () => finish(true);
            const onCancel = () => finish(false);
            const onBackdrop = (e) => { if (e.target === modal) finish(false); };
            const onKeyDown = (e) => {
                if (e.key === 'Escape') finish(false);
                if (e.key === 'Enter') finish(true);
            };

            okBtn?.addEventListener('click', onOk);
            cancelBtn?.addEventListener('click', onCancel);
            closeBtn?.addEventListener('click', onCancel);
            modal.addEventListener('click', onBackdrop);
            document.addEventListener('keydown', onKeyDown);
        });
    }

    // Global override so native ugly browser popups never show
    window.alert = function(msg) {
        if (!msg) return;
        const str = String(msg);
        if (str.length < 120 && !str.includes('\n')) {
            let type = 'info';
            if (str.includes('✅') || str.toLowerCase().includes('successo') || str.toLowerCase().includes('accreditat') || str.toLowerCase().includes('importat')) type = 'success';
            else if (str.includes('❌') || str.toLowerCase().includes('errore')) type = 'error';
            else if (str.includes('⚠️') || str.toLowerCase().includes('attenzione')) type = 'warning';
            showToast(str, type);
        } else {
            showAppAlert({ message: str });
        }
    };

    const dom = {
        assetsGridBpm: document.getElementById('assets-grid-bpm'),
        assetsGridTr: document.getElementById('assets-grid-traderepublic'),
        assetsGridBtp: document.getElementById('assets-grid-btp'),
        assetsGridAllianz: document.getElementById('assets-grid-allianz'),
        bpmSummaryBar: document.getElementById('bpm-summary-bar'),
        trSummaryBar: document.getElementById('tr-summary-bar'),
        btpSummaryBar: document.getElementById('btp-summary-bar'),
        allianzSummaryBar: document.getElementById('allianz-summary-bar'),
        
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
        manualPriceDividend: document.getElementById('manual-price-dividend'),
        manualPriceScvUs: document.getElementById('manual-price-scv_us'),
        manualPriceScvEu: document.getElementById('manual-price-scv_eu'),
        manualPriceBond: document.getElementById('manual-price-bond'),
        manualPriceOvernight: document.getElementById('manual-price-overnight'),
        manualPriceGold: document.getElementById('manual-price-gold'),
        btnToggleManualPrices: document.getElementById('btn-toggle-manual-prices'),
        manualPricesSection: document.getElementById('manual-prices-section'),
        
        s3PriceEquity: document.getElementById('s3-price-equity'),
        s3PriceSmallcap: document.getElementById('s3-price-smallcap'),
        s3PriceDividend: document.getElementById('s3-price-dividend'),
        s3PriceScvUs: document.getElementById('s3-price-scv_us'),
        s3PriceScvEu: document.getElementById('s3-price-scv_eu'),
        s3PriceBond: document.getElementById('s3-price-bond'),
        s3PriceOvernight: document.getElementById('s3-price-overnight'),
        s3PriceGold: document.getElementById('s3-price-gold'),
        
        s3CommEquity: document.getElementById('s3-comm-equity'),
        s3CommSmallcap: document.getElementById('s3-comm-smallcap'),
        s3CommDividend: document.getElementById('s3-comm-dividend'),
        s3CommScvUs: document.getElementById('s3-comm-scv_us'),
        s3CommScvEu: document.getElementById('s3-comm-scv_eu'),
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

    let renderMainInvestmentsTable = null;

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
            selectedAccountsYear = String(new Date().getFullYear());
            selectedAccountsMonth = String(new Date().getMonth() + 1);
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
            if (portfolioData && currentMarketData && typeof renderMainInvestmentsTable === 'function') {
                renderMainInvestmentsTable(portfolioData, currentMarketData);
            }
            setTimeout(() => { switchTrendSubtab(currentTrendSubtab || 'consolidated'); }, 50);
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
        } else if (tabId === 'allianz') {
            if (pageTitle) pageTitle.innerText = "Allianz Wealth, Previdenza & C/C 🛡️";
            if (pageSubtitle) pageSubtitle.innerText = "Panoramica consolidata del patrimonio Allianz: Conto Corrente, Challenge Pro, Fidelity e Fondo Pensione";
            if (headerActions) headerActions.style.display = "flex";
            if (headerInfoBar) headerInfoBar.style.display = "flex";
            if (btnRefreshMarket) btnRefreshMarket.style.display = "none";
            if (btnSendEmail) btnSendEmail.style.display = "none";
            if (btnAcquista) btnAcquista.style.display = "none";
            if (btnCashbackTr) btnCashbackTr.style.display = "none";
            renderAllianzDedicatedTab();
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
                    traderepublic: { equity: { lots: 0, isin: 'IE00BK5BQT80', pmc: 0 }, smallcap: { lots: 0, isin: 'IE000VAHT5T0', pmc: 0 }, dividend: { lots: 0, isin: 'IE00BK5BR626', pmc: 0 }, scv_us: { lots: 0, isin: 'IE00BSPLC413', pmc: 0 }, scv_eu: { lots: 0, isin: 'IE00BSPLC298', pmc: 0 }, bond: { lots: 0, isin: 'IE00BDBRDM35', pmc: 0 }, gold: { lots: 0, isin: 'IE00B4ND3602', pmc: 0 }, cash: 0, totalCommissions: 0 },
                    history: []
                };
            }

            if (!currentMarketData) {
                currentMarketData = {
                    prices: { equity: 166.28, smallcap: 4.285, dividend: 93.30, scv_us: 85.10, scv_eu: 70.67, bond: 4.8875, overnight: 149.9881, gold: 76.53 },
                    signals: { equity: { trend: 0, vol: 'low' }, smallcap: { trend: 0, vol: 'low' }, dividend: { trend: 0, vol: 'low' }, scv_us: { trend: 0, vol: 'medium' }, scv_eu: { trend: 0, vol: 'medium' }, bond: { trend: 0, vol: 'low' }, gold: { trend: 0, vol: 'low' } }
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
                const cap = toCamelCap(a);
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
        const isin = port?.[a]?.isin;
        if (isin === 'IE000VAHT5T0' || isin === 'IE00VAHT5T0' || (a === 'smallcap' && isin !== 'IE00BF4RFH31')) {
            return market?.isinPrices?.['IE000VAHT5T0'] || market?.isinPrices?.['IE00VAHT5T0'] || 4.285;
        }
        if (isin && isin !== 'N/A' && market?.isinPrices?.[isin] !== undefined) {
            return market.isinPrices[isin];
        }
        if (a === 'smallcap') {
            return market?.isinPrices?.['IE000VAHT5T0'] || market?.isinPrices?.['IE00VAHT5T0'] || 4.285;
        }
        return market?.prices?.[a] || 0;
    }

    // Helper universale per calcolare la decomposizione look-through globale (BPM + Trade Republic)
    function getDecomposedGlobalAssets(port, mkt) {
        const bPort = port?.bpm || port || {};
        const tPort = port?.traderepublic || { equity: {lots:0}, smallcap: {lots:0}, dividend: {lots:0}, scv_us: {lots:0}, scv_eu: {lots:0}, bond: {lots:0}, gold: {lots:0}, overnight: {lots:0}, cash:0 };

        const bpmEquityVal    = (bPort.equity?.lots || 0) * getAssetPrice(bPort, 'equity', mkt);
        const bpmSmallcapVal  = (bPort.smallcap?.lots || 0) * getAssetPrice(bPort, 'smallcap', mkt);
        const bpmDividendVal  = (bPort.dividend?.lots || 0) * getAssetPrice(bPort, 'dividend', mkt);
        const bpmScvUsVal     = (bPort.scv_us?.lots || 0) * getAssetPrice(bPort, 'scv_us', mkt);
        const bpmScvEuVal     = (bPort.scv_eu?.lots || 0) * getAssetPrice(bPort, 'scv_eu', mkt);
        const bpmBondVal      = (bPort.bond?.lots || 0) * getAssetPrice(bPort, 'bond', mkt);
        const bpmOvernightVal = (bPort.overnight?.lots || 0) * getAssetPrice(bPort, 'overnight', mkt);
        const bpmGoldVal      = (bPort.gold?.lots || 0) * getAssetPrice(bPort, 'gold', mkt);

        const trEquityVal     = (tPort.equity?.lots || 0) * getAssetPrice(tPort, 'equity', mkt);
        const trSmallcapVal   = (tPort.smallcap?.lots || 0) * getAssetPrice(tPort, 'smallcap', mkt);
        const trDividendVal   = (tPort.dividend?.lots || 0) * getAssetPrice(tPort, 'dividend', mkt);
        const trScvUsVal      = (tPort.scv_us?.lots || 0) * getAssetPrice(tPort, 'scv_us', mkt);
        const trScvEuVal      = (tPort.scv_eu?.lots || 0) * getAssetPrice(tPort, 'scv_eu', mkt);
        const trBondVal       = (tPort.bond?.lots || 0) * getAssetPrice(tPort, 'bond', mkt);
        const trOvernightVal  = (tPort.overnight?.lots || 0) * getAssetPrice(tPort, 'overnight', mkt);
        const trGoldVal       = (tPort.gold?.lots || 0) * getAssetPrice(tPort, 'gold', mkt);

        // Allianz holdings decomposition (Fidelity is 100% Equity, Challenge Pro is 70.28% Equity and 29.72% Bond)
        const allianzFidelityVal = port?.allianz?.fidelity?.totalValue || 0;
        const allianzCpVal = port?.allianz?.challenge_pro?.totalValue || 0;
        const allianzCpEquity = port?.allianz?.challenge_pro?.allocation?.equity?.value ?? (allianzCpVal * 0.7028);
        const allianzCpBond = port?.allianz?.challenge_pro?.allocation?.bond?.value ?? (allianzCpVal * 0.2972);
        const allianzWealthDossierVal = allianzFidelityVal + allianzCpVal;
        const totalAllianzVal = port?.totalAllianzDossierValue || allianzWealthDossierVal;

        const totalDividend  = bpmDividendVal + trDividendVal;
        const totalScvUs     = bpmScvUsVal + trScvUsVal;
        const totalScvEu     = bpmScvEuVal + trScvEuVal;
        const totalCoreEq    = bpmEquityVal + trEquityVal + bpmSmallcapVal + trSmallcapVal;
        const totalEquity    = totalCoreEq + totalDividend + totalScvUs + totalScvEu + allianzFidelityVal + allianzCpEquity;
        const totalSmallcap  = 0;
        const totalBondEtf   = bpmBondVal + trBondVal;

        // Regola Task 2: Componente BTP a valore nominale fisso (100.000€) + Componente Obbligazionaria Challenge Pro
        const btpNominalVal  = typeof port?.btp === 'number'
            ? port.btp
            : (port?.btp?.totalNominal ?? (port?.totalBtpNominal ?? 100000));
        const totalBond      = totalBondEtf + btpNominalVal + allianzCpBond;

        const totalOvernight = bpmOvernightVal + trOvernightVal;
        const totalGold      = bpmGoldVal + trGoldVal;
        const totalCash      = (bPort.cash || 0) + (tPort.cash || 0);

        // Totale Portafoglio = Valore ETF + Valore BTP + Allianz + Cash
        const totalInvested  = totalEquity + totalSmallcap + totalBond + totalOvernight + totalGold + totalCash;

        return {
            equity: totalEquity,
            coreEquity: totalCoreEq,
            dividend: totalDividend,
            scv_us: totalScvUs,
            scv_eu: totalScvEu,
            smallcap: totalSmallcap,
            bond: totalBond,
            bondEtf: totalBondEtf,
            btp: btpNominalVal,
            allianz: totalAllianzVal,
            allianzEquity: allianzFidelityVal + allianzCpEquity,
            allianzBond: allianzCpBond,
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

        const etfCurrent = totalCurrent;
        const etfInitial = totalInitial;

        const globalDecomposed = getDecomposedGlobalAssets(portfolio, market);
        const btpNominalVal = globalDecomposed.btp || 100000;
        const allianzVal = globalDecomposed.allianz || 0;
        const allianzInitial = (portfolio.allianz?.fidelity?.totalInvested || 0) + (portfolio.allianz?.challenge_pro?.totalInvested || 0);

        totalCurrent += btpNominalVal + allianzVal;
        totalInitial += btpNominalVal + allianzInitial;

        const allCommissions = parseFloat(bpmPort.totalCommissions || 0) + parseFloat(trPort.totalCommissions || 0);
        const grossPnL = (etfCurrent - etfInitial) + (allianzVal - allianzInitial);
        const investedRiskAssets = etfInitial + allianzInitial;
        const grossPercPnL = investedRiskAssets > 0 ? (grossPnL / investedRiskAssets) * 100 : 0;
        const capitalGainTax = grossPnL > 0 ? grossPnL * 0.26 : 0;
        const netPnL = grossPnL - capitalGainTax;
        const percPnL = investedRiskAssets > 0 ? (netPnL / investedRiskAssets) * 100 : 0;
        const lastUpdateFormatted = formatMarketUpdate(market);

        const totInvested = globalDecomposed.totalInvested > 0 ? globalDecomposed.totalInvested : 1;

        // 1. Azionario Totale Look-Through (ETF + Allianz Fidelity + Allianz Challenge Pro Equity)
        const azVal = globalDecomposed.equity;
        const azPct = (azVal / totInvested * 100).toFixed(1);
        const etfAzVal = ((bpmPort.equity?.lots || 0) * getAssetPrice(bpmPort, 'equity', market)) + 
                         ((bpmPort.smallcap?.lots || 0) * getAssetPrice(bpmPort, 'smallcap', market)) +
                         ((trPort.equity?.lots || 0) * getAssetPrice(trPort, 'equity', market)) +
                         ((trPort.smallcap?.lots || 0) * getAssetPrice(trPort, 'smallcap', market)) +
                         ((trPort.dividend?.lots || 0) * getAssetPrice(trPort, 'dividend', market)) +
                         ((trPort.scv_us?.lots || 0) * getAssetPrice(trPort, 'scv_us', market)) +
                         ((trPort.scv_eu?.lots || 0) * getAssetPrice(trPort, 'scv_eu', market));
        const etfAzPct = (etfAzVal / totInvested * 100).toFixed(1);
        const allianzAzVal = globalDecomposed.allianzEquity || 0;
        const allianzAzPct = (allianzAzVal / totInvested * 100).toFixed(1);

        // 2. Obbligazionario Totale Look-Through (BTP Nominale + AGGH ETF + Allianz Challenge Pro Bond)
        const boVal = globalDecomposed.bond;
        const totalBondPct = (boVal / totInvested * 100).toFixed(1);
        const btpPct = (btpNominalVal / totInvested * 100).toFixed(1);
        const bondEtfPct = (globalDecomposed.bondEtf / totInvested * 100).toFixed(1);
        const allianzBondVal = globalDecomposed.allianzBond || 0;
        const allianzBondPct = (allianzBondVal / totInvested * 100).toFixed(1);

        // 3. Oro Fisico ETC
        const oroVal = globalDecomposed.gold;
        const oroPct = (oroVal / totInvested * 100).toFixed(1);

        // 4. Allianz Wealth Consolidato
        const allianzPct = (allianzVal / totInvested * 100).toFixed(1);

        const balancePills = `
            <span style="display:inline-flex;align-items:center;gap:7px;background:rgba(99,102,241,0.1);border:1px solid rgba(99,102,241,0.3);border-radius:20px;padding:6px 14px;font-family:var(--mono);font-size:0.88rem;" title="Azionario Globale Totale (Target 60% = 39% Core + 9% VHYA + 6% ZPRV + 6% ZPRX | ETF ${formatEuro(etfAzVal)} + Allianz ${formatEuro(allianzAzVal)}): ${formatEuro(azVal)} (${azPct}%)">
                <span style="width:8px;height:8px;border-radius:50%;background:#6366f1;display:inline-block;box-shadow: 0 0 8px #6366f1;"></span>
                <strong style="color:#818cf8">AZ TOTALE</strong>
                <span style="color:#fff;font-weight:700;">${azPct}%</span>
                <span style="font-size:0.75rem; color:#c7d2fe;">(ETF ${etfAzPct}% + Allianz ${allianzAzPct}%)</span>
            </span>
            <span style="display:inline-flex;align-items:center;gap:7px;background:rgba(6,182,212,0.1);border:1px solid rgba(6,182,212,0.3);border-radius:20px;padding:6px 14px;font-family:var(--mono);font-size:0.88rem;" title="Obbligazionario Totale (Target 35% | BTP ${formatEuro(btpNominalVal)} + AGGH ${formatEuro(globalDecomposed.bondEtf)} + Allianz CHP ${formatEuro(allianzBondVal)}): ${formatEuro(boVal)} (${totalBondPct}%)">
                <span style="width:8px;height:8px;border-radius:50%;background:#06b6d4;display:inline-block;box-shadow: 0 0 8px #06b6d4;"></span>
                <strong style="color:#22d3ee">BO TOTALE</strong>
                <span style="color:#fff;font-weight:700;">${totalBondPct}%</span>
                <span style="font-size:0.75rem; color:#a5f3fc;">(BTP ${btpPct}% + AGGH ${bondEtfPct}% + Allianz ${allianzBondPct}%)</span>
            </span>
            <span style="display:inline-flex;align-items:center;gap:7px;background:rgba(245,158,11,0.1);border:1px solid rgba(245,158,11,0.3);border-radius:20px;padding:6px 14px;font-family:var(--mono);font-size:0.88rem;" title="Oro Fisico ETC (SGLD - Target 5%): ${formatEuro(oroVal)} (${oroPct}%)">
                <span style="width:8px;height:8px;border-radius:50%;background:#f59e0b;display:inline-block;box-shadow: 0 0 8px #f59e0b;"></span>
                <strong style="color:#f59e0b">ORO</strong>
                <span style="color:#fff;font-weight:700;">${oroPct}%</span>
            </span>
            <span style="display:inline-flex;align-items:center;gap:7px;background:rgba(14,165,233,0.1);border:1px solid rgba(14,165,233,0.3);border-radius:20px;padding:6px 14px;font-family:var(--mono);font-size:0.88rem;" title="Allianz Wealth Totale Look-Through (${formatEuro(allianzVal)}): Scomposto in Azionario ${formatEuro(allianzAzVal)} (${allianzAzPct}%) + Obbligazionario ${formatEuro(allianzBondVal)} (${allianzBondPct}%)">
                <span style="width:8px;height:8px;border-radius:50%;background:#0ea5e9;display:inline-block;box-shadow: 0 0 8px #0ea5e9;"></span>
                <strong style="color:#38bdf8">ALLIANZ</strong>
                <span style="color:#fff;font-weight:700;">${allianzPct}%</span>
                <span style="font-size:0.75rem; color:#bae6fd;">(AZ ${allianzAzPct}% + BO ${allianzBondPct}%)</span>
            </span>
        `;

        const wallets = BankEngine.getWallets();
        const transactions = BankEngine.getTransactions();
        const netWorth = BankEngine.calculateNetWorth(wallets, transactions);
        const cashFlow = BankEngine.calculateCashFlow(transactions);
        const pf = portfolio?.allianz?.pension_fund || {};
        const pensionFundVal = Number(pf.totalValue) || 44300;
        const pensionPersonal = Number(pf.personalContributions) || 12800;
        const pensionTfr = Number(pf.tfrContributions) || 25000;
        const pensionInvested = Number(pf.totalInvested) || (pensionPersonal + pensionTfr);
        const pensionInterest = Number(pf.accruedInterest) || (pensionFundVal - pensionInvested);

        const liquidNetWorth = netWorth.availableLiquidity + totalCurrent;
        const globalTotal = liquidNetWorth + pensionFundVal;
        const totalAccountFees = cashFlow.totalAccountFees || 0;

        // Interessi/coupon reali: stesso criterio dell'analisi dettagliata sottostante.
        const totalInterestEarned = calculateRecordedInterest(transactions);
        const interestProjectionHdr = calculateInterestProjection(wallets, transactions, new Date(), { btpStartDate: BTP_COUPONS_START_DATE });
        const interestDeltaHdr = totalInterestEarned - interestProjectionHdr.toDate; // positivo = battuto il teorico
        const cfo = calculateCfoMetrics(wallets, transactions);

        dom.headerInfo.innerHTML = `
            <div style="display: flex; width: 100%; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1.25rem; padding: 0.4rem 0;">
                <div style="display: flex; gap: 1.75rem; align-items: center; flex-wrap: wrap;">
                    <div>
                        <span style="font-size: 0.8rem; color: #38bdf8; text-transform: uppercase; letter-spacing: 1px; display: block; margin-bottom: 3px; font-weight: 800;">🌐 Patrimonio Globale (con Fondo)</span>
                        <strong style="font-size: 1.65rem; color: #fff; font-weight: 800; font-family: var(--mono); background: linear-gradient(90deg, #38bdf8, #818cf8); -webkit-background-clip: text; -webkit-text-fill-color: transparent;" title="Patrimonio Globale Consolidato (con Fondo Pensione): Liquidità Conti (${formatEuro(netWorth.availableLiquidity)}) + Portafoglio Titoli & Dossier (${formatEuro(totalCurrent)}) + Fondo Pensione Allianz (${formatEuro(pensionFundVal)})">${formatEuro(globalTotal)}</strong>
                        <div style="font-size: 0.72rem; color: var(--text-dim); margin-top: 2px;">Disponibile <strong style="color:#10b981;">${formatEuro(liquidNetWorth)}</strong> + Previdenza <strong style="color:#f59e0b;">${formatEuro(pensionFundVal)}</strong></div>
                    </div>
                    <div>
                        <span style="font-size: 0.8rem; color: #10b981; text-transform: uppercase; letter-spacing: 1px; display: block; margin-bottom: 3px; font-weight: 700;">💎 Patrimonio Disponibile</span>
                        <strong style="font-size: 1.45rem; color: #10b981; font-weight: 800; font-family: var(--mono);" title="Patrimonio Finanziario Disponibile (senza Fondo Pensione): Liquidità Conti (${formatEuro(netWorth.availableLiquidity)}) + Portafoglio Titoli & Dossier (${formatEuro(totalCurrent)})">${formatEuro(liquidNetWorth)}</strong>
                        <div style="font-size: 0.72rem; color: var(--text-dim); margin-top: 2px;">Liquidità + Titoli (senza Pensione)</div>
                    </div>
                    <div>
                        <span style="font-size: 0.8rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 1px; display: block; margin-bottom: 3px;">💧 Liquidità Conti</span>
                        <strong style="font-size: 1.35rem; color: #10b981; font-weight: 700; font-family: var(--mono);">${formatEuro(netWorth.availableLiquidity)}</strong>
                    </div>
                    <div>
                        <span style="font-size: 0.8rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 1px; display: block; margin-bottom: 3px;">📈 Portafoglio Titoli &amp; Fondi (ETF + BTP + Allianz)</span>
                        <strong style="font-size: 1.35rem; color: #60a5fa; font-weight: 700; font-family: var(--mono);" title="ETF a mercato: ${formatEuro(etfCurrent)} + BTP Nominale: ${formatEuro(btpNominalVal)} + Allianz Wealth (Fidelity + Challenge Pro): ${formatEuro(allianzVal)}">${formatEuro(totalCurrent)}</strong>
                    </div>
                    <div style="cursor: pointer;" onclick="(document.querySelector('[data-tab=&quot;accounts&quot;]') || document.getElementById('sidebar-accounts'))?.click()" title="Fondo Pensione Aperto Allianz Insieme: Valore attuale ${formatEuro(pensionFundVal)} (Versato: ${formatEuro(pensionInvested)} [Volontari ${formatEuro(pensionPersonal)} + TFR ${formatEuro(pensionTfr)}] • Interessi maturati: +${formatEuro(pensionInterest)}). Clicca per visualizzare nella Gestione Conti.">
                        <span style="font-size: 0.8rem; color: #f59e0b; text-transform: uppercase; letter-spacing: 1px; display: block; margin-bottom: 3px; font-weight: 700;">🛡️ Previdenza (Allianz Insieme)</span>
                        <strong style="font-size: 1.35rem; color: #f59e0b; font-weight: 700; font-family: var(--mono);">${formatEuro(pensionFundVal)}</strong>
                    </div>
                    <div>
                        <span style="font-size: 0.8rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 1px; display: block; margin-bottom: 3px;" title="Somma dei guadagni in conto capitale della componente ETF a mercato (${formatEuro(grossPnL)} su capitale investito ETF di ${formatEuro(etfInitial)} = ${grossPercPnL >= 0 ? '+' : ''}${grossPercPnL.toFixed(2)}%). I 100.000€ di BTP sono a capitale nominale garantito a scadenza con flussi cedolari periodici.">P&amp;L Lordo Titoli</span>
                        <strong style="font-size: 1.35rem; font-family: var(--mono); font-weight: 700;" class="${grossPnL >= 0 ? 'positive' : 'negative'}">${grossPnL >= 0 ? '+' : ''}${formatEuro(grossPnL)} (${grossPercPnL.toFixed(2)}%)</strong>
                    </div>
                    <div>
                        <span style="font-size: 0.8rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 1px; display: block; margin-bottom: 3px;" title="Net P&L Titoli = P&L Lordo ETF (${formatEuro(grossPnL)}) al netto del 26% imposta Capital Gain (${formatEuro(capitalGainTax)}). Calcolato sul capitale investito ETF (${formatEuro(etfInitial)}).">Net P&amp;L (dopo 26% CG)</span>
                        <strong style="font-size: 1.35rem; font-family: var(--mono); font-weight: 700;" class="${netPnL >= 0 ? 'positive' : 'negative'}">${netPnL >= 0 ? '+' : ''}${formatEuro(netPnL)} (${percPnL.toFixed(2)}%)</strong>
                    </div>
                    <div class="clickable-commissions" onclick="(document.getElementById('btn-config-portfolio') || document.getElementById('sidebar-config-portfolio')).click()" title="Commissioni totali pagate ai broker (BPM + TR). Clicca per modificare" style="cursor: pointer; background: rgba(255,255,255,0.04); border: 1px dashed rgba(255,255,255,0.2); padding: 7px 16px; border-radius: 10px; transition: background 0.2s;">
                        <span style="font-size: 0.78rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 1px; display: block;">Commissioni ✏️</span>
                        <strong style="font-size: 1.2rem; color: #fff; font-family: var(--mono);">${formatEuro(allCommissions)}</strong>
                    </div>
                    ${totalAccountFees > 0 ? `
                    <div title="Totale costi fissi conti: bollo, giacienza, PAC fee, canoni" style="background: rgba(239,68,68,0.08); border: 1px dashed rgba(239,68,68,0.35); padding: 7px 16px; border-radius: 10px;">
                        <span style="font-size: 0.78rem; color: #ef4444; text-transform: uppercase; letter-spacing: 1px; display: block;">💸 Costi Conto</span>
                        <strong style="font-size: 1.2rem; color: #ef4444; font-family: var(--mono);">-${formatEuro(totalAccountFees)}</strong>
                    </div>` : ''}
                    ${totalInterestEarned > 0 ? `
                    <div title="Interessi reali accumulati da tutte le transazioni INTEREST registrate" style="background: rgba(16,185,129,0.08); border: 1px dashed rgba(16,185,129,0.35); padding: 7px 16px; border-radius: 10px;">
                        <span style="font-size: 0.78rem; color: #10b981; text-transform: uppercase; letter-spacing: 1px; display: block;">📈 Interessi Maturati</span>
                        <strong style="font-size: 1.2rem; color: #10b981; font-family: var(--mono);">+${formatEuro(totalInterestEarned)}</strong>
                    </div>` : ''}
                    <div title="Delta: interessi e cedole reali registrati vs stima storica pro-rata netta (cedole BTP conteggiate da oggi 18/10/2026, quelle antecedenti erano già incluse nel saldo del conto). Teorico annuo netto corrente: ${formatEuro(interestProjectionHdr.accountAnnual)} interessi conti (al netto del 26%) + ${formatEuro(interestProjectionHdr.btpAnnual)} cedole BTP nette." style="background: rgba(245,158,11,0.06); border: 1px dashed rgba(245,158,11,0.3); padding: 6px 14px; border-radius: 10px;">
                        <span style="font-size: 0.68rem; color: #f59e0b; text-transform: uppercase; letter-spacing: 1px; display: block;">⚡ Δ Reale/Teorico</span>
                        <strong style="font-size: 1.15rem; color: ${interestDeltaHdr >= 0 ? '#10b981' : '#ef4444'}; font-family: var(--mono);">${interestDeltaHdr >= 0 ? '+' : ''}${formatEuro(interestDeltaHdr)}</strong>
                    </div>
                    <div title="Emergency Runway: autonomia della liquidità disponibile (${formatEuro(cfo.availableLiquidity)}) sulla spesa media mensile stimata (~${formatEuro(cfo.avgMonthlyExpense)}/mese). Target prudenziale: 6-12 mesi." style="background: rgba(16,185,129,0.06); border: 1px dashed rgba(16,185,129,0.3); padding: 6px 14px; border-radius: 10px;">
                        <span style="font-size: 0.68rem; color: #10b981; text-transform: uppercase; letter-spacing: 1px; display: block;">🛡️ Runway Emergenza</span>
                        <strong style="font-size: 1.15rem; color: #10b981; font-family: var(--mono);">${cfo.runwayMonths} Mesi</strong>
                    </div>
                    ${cfo.savingsRate > 0 ? `
                    <div title="Tasso di Risparmio Mensile sul flusso entrate più recente: (Entrate - Uscite) / Entrate = ${cfo.savingsRate}%" style="background: rgba(99,102,241,0.06); border: 1px dashed rgba(99,102,241,0.3); padding: 6px 14px; border-radius: 10px;">
                        <span style="font-size: 0.68rem; color: #6366f1; text-transform: uppercase; letter-spacing: 1px; display: block;">📊 Savings Rate</span>
                        <strong style="font-size: 1.15rem; color: #6366f1; font-family: var(--mono);">${cfo.savingsRate}%</strong>
                    </div>` : ''}
                    <div title="Deduzione Fiscale Fondo Pensione ${selectedAccountsYear}: versati ${formatEuro(cfo.pensionContributed)} su ${formatEuro(cfo.pensionLimit)} (nuovo plafond 2026). Con aliquota massima al 43%, il credito IRPEF maturato è ${formatEuro(cfo.nextYearTaxRefund)} (fino a ${formatEuro(cfo.maxPotentialTaxRefund)} a plafond pieno) che verrà rimborsato nell'anno successivo. Il fondo è escluso dal patrimonio liquido e i versamenti non intaccano le spese correnti." style="background: rgba(245,158,11,0.06); border: 1px dashed rgba(245,158,11,0.3); padding: 6px 14px; border-radius: 10px;">
                        <span style="font-size: 0.68rem; color: #f59e0b; text-transform: uppercase; letter-spacing: 1px; display: block;">🛡️ Tax Shield Previdenza (43%)</span>
                        <strong style="font-size: 1.15rem; color: #f59e0b; font-family: var(--mono);">${formatEuro(cfo.pensionContributed)} / ${formatEuro(cfo.pensionLimit)}</strong>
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

    // ── Riconciliazione ed Accredito Cedole BTP su Conto BPM ──
    async function executeBtpCouponsReconciliation() {
        const transactions = BankEngine.getTransactions();
        const dueCoupons = getDueBtpCoupons(new Date());
        const uncreditedCoupons = dueCoupons.filter(c => 
            !transactions.some(t => t.btpCouponKey === c.couponKey || (t.note && t.note.includes(c.isin) && t.note.includes(c.formattedDate)))
        );
        const uncreditedTotal = uncreditedCoupons.reduce((sum, c) => sum + c.amount, 0);

        const allScheduledFromToday = getScheduledBtpCoupons({ minDate: new Date(BTP_COUPONS_START_DATE) });
        const uncreditedUpcomingCoupons = allScheduledFromToday.filter(c => 
            !transactions.some(t => t.btpCouponKey === c.couponKey || (t.note && t.note.includes(c.isin) && t.note.includes(c.formattedDate)))
        );

        // Caso 1: Ci sono cedole scadute dal 18/10/2026 fino ad oggi non ancora accreditate
        if (uncreditedCoupons.length > 0) {
            const confirmed = await showAppConfirm({
                title: 'Riconciliazione Cedole BTP',
                badge: '🏛️ Conto BPM Principale',
                icon: '🏛️',
                status: 'Cedole storiche antecedenti già incluse nel saldo del conto BPM.',
                subtitle: `Trovate ${uncreditedCoupons.length} cedole BTP maturate per un totale di ${formatEuro(uncreditedTotal)}:`,
                items: uncreditedCoupons.map(c => ({
                    date: c.formattedDate,
                    title: c.btpName,
                    amount: formatEuro(c.amount),
                    highlight: true
                })),
                question: `Vuoi accreditare ora queste ${uncreditedCoupons.length} cedole (+${formatEuro(uncreditedTotal)}) sul conto BPM Principale?`,
                confirmText: `⚡ Accredita Cedole (+${formatEuro(uncreditedTotal)})`,
                cancelText: 'Annulla'
            });
            if (!confirmed) return;

            uncreditedCoupons.forEach(c => {
                BankEngine.addTransaction({
                    walletId: 'w_bpm_main',
                    amount: c.amount,
                    type: TransactionTypes.INTEREST,
                    date: c.date,
                    note: c.note,
                    btpCouponKey: c.couponKey,
                    isBtpCoupon: true
                });
            });

            showToast(`✅ Accreditate con successo ${uncreditedCoupons.length} cedole BTP per un totale di ${formatEuro(uncreditedTotal)} su BPM!`, 'success', 'Cedole BTP Accreditate');
            if (portfolioData && currentMarketData) {
                renderDashboard(portfolioData, currentMarketData);
                updateHeaderInfo(portfolioData, currentMarketData);
            }
            if (typeof renderAccountsPage === 'function') {
                renderAccountsPage();
            }
            return;
        }

        // Caso 2: Cedole già in pari fino a oggi -> Prossima cedola in calendario da oggi in poi
        if (uncreditedUpcomingCoupons.length > 0) {
            const nextCoupon = uncreditedUpcomingCoupons[0];
            const nextThree = uncreditedUpcomingCoupons.slice(0, 3);
            const confirmed = await showAppConfirm({
                title: 'Accredito Prossima Cedola BTP',
                badge: '🏛️ Conto BPM Principale',
                icon: '🏛️',
                status: 'Cedole passate già incorporate nel saldo BPM (conteggio attivo dal 18/10/2026).',
                subtitle: 'Prossime cedole in programma:',
                items: nextThree.map((c, idx) => ({
                    date: c.formattedDate,
                    title: c.btpName,
                    amount: formatEuro(c.amount),
                    highlight: idx === 0
                })),
                question: `Vuoi accreditare la prossima cedola (${nextCoupon.formattedDate} · ${nextCoupon.btpName} · +${formatEuro(nextCoupon.amount)}) sul conto BPM Principale?`,
                confirmText: `⚡ Accredita Cedola (+${formatEuro(nextCoupon.amount)})`,
                cancelText: 'Annulla'
            });
            if (!confirmed) return;

            BankEngine.addTransaction({
                walletId: 'w_bpm_main',
                amount: nextCoupon.amount,
                type: TransactionTypes.INTEREST,
                date: nextCoupon.date,
                note: nextCoupon.note,
                btpCouponKey: nextCoupon.couponKey,
                isBtpCoupon: true
            });

            showToast(`✅ Cedola ${nextCoupon.btpName} (${nextCoupon.formattedDate}) accreditata con successo per ${formatEuro(nextCoupon.amount)} sul conto BPM!`, 'success', 'Cedola BTP Accreditata');
            if (portfolioData && currentMarketData) {
                renderDashboard(portfolioData, currentMarketData);
                updateHeaderInfo(portfolioData, currentMarketData);
            }
            if (typeof renderAccountsPage === 'function') {
                renderAccountsPage();
            }
            return;
        }

        showToast("✓ Tutte le cedole BTP in calendario dal 18/10/2026 risultano già accreditate!", 'info', 'Cedole BTP in Pari');
    }

    // ── CFO Executive Cockpit: Visione a 3 Pilastri, Tesoreria & Riconciliazione ──
    function renderCfoCockpit(portfolio, market) {
        const container = document.getElementById('cfo-executive-cockpit');
        if (!container) return;

        const wallets = BankEngine.getWallets();
        const transactions = BankEngine.getTransactions();
        const cfo = calculateCfoMetrics(wallets, transactions);

        const bpmPort = portfolio?.bpm || portfolio || {};
        const trPort = portfolio?.traderepublic || {};
        const btpPort = portfolio?.btp || {};

        let etfCurrent = 0;
        let etfInitial = 0;
        ASSETS.forEach(a => {
            const bpmPrice = getAssetPrice(bpmPort, a, market);
            const trPrice = getAssetPrice(trPort, a, market);
            const bpmLots = bpmPort[a]?.lots ?? 0;
            const bpmPmc = bpmPort[a]?.pmc ?? 0;
            const trLots = trPort[a]?.lots ?? 0;
            const trPmc = trPort[a]?.pmc ?? 0;
            etfCurrent += (bpmLots * bpmPrice) + (trLots * trPrice);
            etfInitial += (bpmLots * bpmPmc) + (trLots * trPmc);
        });

        const etfPnL = etfCurrent - etfInitial;
        const etfPnLPct = etfInitial > 0 ? (etfPnL / etfInitial) * 100 : 0;
        const btpNominalVal = btpPort.totalNominal || 100000;
        const fid = portfolio?.allianz?.fidelity || {};
        const chp = portfolio?.allianz?.challenge_pro || {};
        const pf = portfolio?.allianz?.pension_fund || {};

        let allianzDossierVal = (Number(fid.totalValue) || 0) + (Number(chp.totalValue) || 0);
        let allianzDossierInv = (Number(fid.totalInvested) || 0) + (Number(chp.totalInvested) || 0);

        let allianzPensionVal = Number(pf.totalValue) || 44300;
        const pfPersonal = Number(pf.personalContributions) || 12800;
        const pfTfr = Number(pf.tfrContributions) || 25000;
        let allianzPensionInv = Number(pf.totalInvested) || (pfPersonal + pfTfr);
        let allianzPensionInterest = Number(pf.accruedInterest) || (allianzPensionVal - allianzPensionInv);

        let allianzVal = allianzDossierVal;
        let allianzInvested = allianzDossierInv;
        if (allianzVal === 0 && portfolio.totalAllianzDossierValue) allianzVal = portfolio.totalAllianzDossierValue;
        const allianzPnL = allianzVal - allianzInvested;
        const allianzPnLPct = allianzInvested > 0 ? (allianzPnL / allianzInvested) * 100 : 0;
        const liquidityVal = cfo.availableLiquidity;
        const financialTotal = liquidityVal + etfCurrent + btpNominalVal + allianzVal;
        const globalTotal = financialTotal + allianzPensionVal;

        const pctLiq = financialTotal > 0 ? ((liquidityVal / financialTotal) * 100) : 0;
        const pctBtp = financialTotal > 0 ? ((btpNominalVal / financialTotal) * 100) : 0;
        const pctEtf = financialTotal > 0 ? ((etfCurrent / financialTotal) * 100) : 0;
        const pctAllianz = financialTotal > 0 ? ((allianzVal / financialTotal) * 100) : 0;

        const trCash = wallets.find(w => w.id === 'w_tr_main')?.balance || 0;
        const revDep = wallets.find(w => w.id === 'w_revolut_savings')?.balance || 0;
        const bbvaCash = wallets.find(w => w.id === 'w_bbva_main')?.balance || 0;
        const bpmMain = wallets.find(w => w.id === 'w_bpm_main')?.balance || 0;
        const bpmCard = wallets.find(w => w.id === 'w_bpm_card')?.balance || 0;
        const revMain = wallets.find(w => w.id === 'w_revolut_main')?.balance || 0;
        const allianzMain = wallets.find(w => w.id === 'w_allianz_main')?.balance || 0;

        const now = new Date();
        const dueCoupons = getDueBtpCoupons(now);
        const uncreditedCoupons = dueCoupons.filter(c => 
            !transactions.some(t => t.btpCouponKey === c.couponKey || (t.note && t.note.includes(c.isin) && t.note.includes(c.formattedDate)))
        );
        const uncreditedTotal = uncreditedCoupons.reduce((sum, c) => sum + c.amount, 0);

        const allScheduledFromToday = getScheduledBtpCoupons({ minDate: new Date(BTP_COUPONS_START_DATE) });
        const uncreditedUpcomingCoupons = allScheduledFromToday.filter(c => 
            !transactions.some(t => t.btpCouponKey === c.couponKey || (t.note && t.note.includes(c.isin) && t.note.includes(c.formattedDate)))
        );
        const activeBtpSummary = getActiveBtpSummary(now, btpPort);
        const nextBtpCoupon = getNextBtpCoupon(now, transactions, btpPort);

        container.innerHTML = `
            <div class="glass-panel" style="padding: 1.5rem; margin-bottom: 2rem; border-top: 4px solid #10b981; background: linear-gradient(135deg, rgba(16,185,129,0.03) 0%, rgba(99,102,241,0.04) 100%); border-radius: 16px; box-shadow: 0 8px 32px rgba(0,0,0,0.35);">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; margin-bottom: 1.25rem;">
                    <div>
                        <div style="font-size: 0.72rem; letter-spacing: 1.5px; text-transform: uppercase; color: #10b981; font-weight: 800; margin-bottom: 4px; display: flex; align-items: center; gap: 6px;">
                            <span>🏛️</span> ODUS-IA EXECUTIVE WEALTH MANAGEMENT &bull; CFO COCKPIT
                        </div>
                        <h2 style="margin: 0; font-size: 1.35rem; font-weight: 800; color: #fff; letter-spacing: -0.3px;">
                            Quadro Patrimoniale Disponibile &amp; Allocazione a 4 Pilastri
                        </h2>
                    </div>
                    <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
                        <span style="font-size: 0.88rem; font-family: var(--mono); background: rgba(56,189,248,0.12); border: 1px solid rgba(56,189,248,0.3); color: #38bdf8; padding: 6px 14px; border-radius: 20px; font-weight: 800;" title="Patrimonio Globale Consolidato (con Fondo Pensione): ${formatEuro(globalTotal)}">
                            🌐 Totale Globale: ${formatEuro(globalTotal)}
                        </span>
                        <span style="font-size: 0.88rem; font-family: var(--mono); background: rgba(16,185,129,0.12); border: 1px solid rgba(16,185,129,0.3); color: #10b981; padding: 6px 14px; border-radius: 20px; font-weight: 700;" title="Patrimonio Disponibile (senza Fondo Pensione): ${formatEuro(financialTotal)}">
                            💎 Disponibile: ${formatEuro(financialTotal)}
                        </span>
                        <button id="btn-reconcile-btp-cockpit" class="action-btn-primary" style="background: linear-gradient(135deg, #10b981, #059669); border: none; font-size: 0.82rem; padding: 6px 14px; border-radius: 20px; font-weight: 700; cursor: pointer; display: flex; align-items: center; gap: 6px; box-shadow: 0 4px 14px rgba(16,185,129,0.35);" title="Aggiungi / Accredita cedole BTP sul conto BPM a partire da oggi (18/10/2026)">
                            <span>⚡</span> Aggiungi Cedole BTP (da oggi in poi)${uncreditedCoupons.length > 0 ? ` (${uncreditedCoupons.length} in sospeso · +${formatEuro(uncreditedTotal)})` : ''}
                        </button>
                        ${uncreditedCoupons.length === 0 ? `
                        <span style="font-size: 0.78rem; font-family: var(--mono); background: rgba(16,185,129,0.08); border: 1px solid rgba(16,185,129,0.2); color: #10b981; padding: 5px 12px; border-radius: 20px;" title="Cedole precedenti a oggi già incorporate nel saldo BPM. Conteggio attivo da oggi 18/10/2026.">
                            ✓ In pari ad oggi
                        </span>` : ''}
                    </div>
                </div>

                <div style="margin-bottom: 1.5rem; background: rgba(0,0,0,0.25); padding: 1rem; border-radius: 12px; border: 1px solid rgba(255,255,255,0.06);">
                    <div style="display: flex; justify-content: space-between; font-size: 0.82rem; font-weight: 700; margin-bottom: 8px; flex-wrap: wrap; gap: 8px;">
                        <span style="color: #06b6d4;">💧 1. Tesoreria &amp; Cassa: ${pctLiq.toFixed(1)}% (${formatEuro(liquidityVal)})</span>
                        <span style="color: #10b981;">🇮🇹 2. Fixed Income BTP: ${pctBtp.toFixed(1)}% (${formatEuro(btpNominalVal)})</span>
                        <span style="color: #6366f1;">📈 3. Portafoglio ETF: ${pctEtf.toFixed(1)}% (${formatEuro(etfCurrent)})</span>
                        <span style="color: #0ea5e9;">🛡️ 4. Allianz Wealth PIC: ${pctAllianz.toFixed(1)}% (${formatEuro(allianzVal)})</span>
                    </div>
                    <div style="height: 16px; border-radius: 8px; overflow: hidden; display: flex; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.08);">
                        <div style="width: ${pctLiq}%; background: linear-gradient(90deg, #0891b2, #06b6d4);" title="Liquidità: ${formatEuro(liquidityVal)} (${pctLiq.toFixed(1)}%)"></div>
                        <div style="width: ${pctBtp}%; background: linear-gradient(90deg, #059669, #10b981);" title="BTP: ${formatEuro(btpNominalVal)} (${pctBtp.toFixed(1)}%)"></div>
                        <div style="width: ${pctEtf}%; background: linear-gradient(90deg, #4f46e5, #6366f1);" title="ETF: ${formatEuro(etfCurrent)} (${pctEtf.toFixed(1)}%)"></div>
                        <div style="width: ${pctAllianz}%; background: linear-gradient(90deg, #0284c7, #0ea5e9);" title="Allianz: ${formatEuro(allianzVal)} (${pctAllianz.toFixed(1)}%)"></div>
                    </div>
                </div>

                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1.25rem;">
                    
                    <!-- Card 1: Liquidità -->
                    <div class="glass-panel" style="padding: 1.2rem; background: rgba(255,255,255,0.02); border: 1px solid rgba(6,182,212,0.25); border-radius: 12px;">
                        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.8rem;">
                            <div>
                                <span style="font-size: 0.72rem; color: #06b6d4; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Pilastro 1 &bull; Tesoreria</span>
                                <h3 style="margin: 2px 0 0 0; font-size: 1.05rem; color: #fff;">💧 Cassa &amp; Conti Remunerati</h3>
                            </div>
                            <strong style="font-size: 1.25rem; color: #06b6d4; font-family: var(--mono);">${formatEuro(liquidityVal)}</strong>
                        </div>
                        <div style="font-size: 0.8rem; color: #cbd5e1; display: flex; flex-direction: column; gap: 5px; margin-bottom: 0.8rem; border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 0.8rem;">
                            <div style="display: flex; justify-content: space-between;">
                                <span>💎 BBVA Remunerato (4,0% lordo · 6m):</span>
                                <strong style="font-family: var(--mono); color: #38bdf8;">${formatEuro(bbvaCash)}</strong>
                            </div>
                            <div style="display: flex; justify-content: space-between;">
                                <span>📈 Trade Republic (2,5% lordo):</span>
                                <strong style="font-family: var(--mono); color: #fff;">${formatEuro(trCash)}</strong>
                            </div>
                            <div style="display: flex; justify-content: space-between;">
                                <span>💳 Revolut Deposito (2,5% lordo):</span>
                                <strong style="font-family: var(--mono); color: #fff;">${formatEuro(revDep)}</strong>
                            </div>
                            <div style="display: flex; justify-content: space-between;">
                                <span>🏛️ BPM C/C Principale (0,0%):</span>
                                <strong style="font-family: var(--mono); color: #fff;">${formatEuro(bpmMain)}</strong>
                            </div>
                            <div style="display: flex; justify-content: space-between;">
                                <span>💳 Carta di Credito BPM (15 mese):</span>
                                <strong style="font-family: var(--mono); color: #ef4444;">${formatEuro(bpmCard)}</strong>
                            </div>
                            <div style="display: flex; justify-content: space-between;">
                                <span>💳 Revolut Principale:</span>
                                <strong style="font-family: var(--mono); color: #fff;">${formatEuro(revMain)}</strong>
                            </div>
                            <div style="display: flex; justify-content: space-between;">
                                <span>🏦 Allianz Bank C/C:</span>
                                <strong style="font-family: var(--mono); color: #fff;">${formatEuro(allianzMain)}</strong>
                            </div>
                        </div>
                        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.75rem;">
                            <span style="color: #10b981; font-weight: 600;">🛡️ Runway: ${cfo.runwayMonths} Mesi</span>
                            <span style="color: #94a3b8;">${bpmMain <= 5000 ? '✓ BPM esente bollo (<5k)' : '⚠️ BPM sopra 5k (bollo 34€)'}</span>
                        </div>
                    </div>

                    <!-- Card 2: BTP -->
                    <div class="glass-panel" style="padding: 1.2rem; background: rgba(255,255,255,0.02); border: 1px solid rgba(16,185,129,0.25); border-radius: 12px;">
                        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.8rem;">
                            <div>
                                <span style="font-size: 0.72rem; color: #10b981; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Pilastro 2 &bull; Fixed Income</span>
                                <h3 style="margin: 2px 0 0 0; font-size: 1.05rem; color: #fff;">🇮🇹 Titoli di Stato BTP</h3>
                            </div>
                            <strong style="font-size: 1.25rem; color: #10b981; font-family: var(--mono);">${formatEuro(btpNominalVal)}</strong>
                        </div>
                        <div style="font-size: 0.8rem; color: #cbd5e1; display: flex; flex-direction: column; gap: 5px; margin-bottom: 0.8rem; border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 0.8rem;">
                            ${activeBtpSummary.items.map(b => `
                            <div style="display: flex; justify-content: space-between;">
                                <span>${b.name} (${Math.round(b.nominal / 1000)}k @ ${b.grossRate.toFixed(2)}%):</span>
                                <strong style="font-family: var(--mono); color: #fff;">+${formatEuro(b.netQuarterly)}/trim</strong>
                            </div>
                            `).join('')}
                            <div style="display: flex; justify-content: space-between; margin-top: 2px; color: #10b981; font-weight: 700;">
                                <span>⚡ Flusso Cedolare Annuo:</span>
                                <span style="font-family: var(--mono);">+${formatEuro(activeBtpSummary.totalAnnualNet)} netti</span>
                            </div>
                        </div>
                        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.75rem;">
                            ${nextBtpCoupon ? `
                            <span style="color: #94a3b8;" title="${nextBtpCoupon.btpName} (${nextBtpCoupon.isin})">Prossimo stacco: ${nextBtpCoupon.formattedDate} (${nextBtpCoupon.btpName.replace('BTP Valore ', 'BTP ')})</span>
                            <span style="color: #10b981; font-weight: 700;">+${formatEuro(nextBtpCoupon.amount)}</span>
                            ` : `
                            <span style="color: #94a3b8;">Prossimo stacco: Nessuno in programma</span>
                            <span style="color: #94a3b8; font-weight: 700;">—</span>
                            `}
                        </div>
                    </div>

                    <!-- Card 3: Portafoglio ETF -->
                    <div class="glass-panel" style="padding: 1.2rem; background: rgba(255,255,255,0.02); border: 1px solid rgba(99,102,241,0.25); border-radius: 12px; display: flex; flex-direction: column; justify-content: space-between;">
                        <div>
                            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.8rem;">
                                <div>
                                    <span style="font-size: 0.72rem; color: #6366f1; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Pilastro 3 &bull; Crescita Azionaria &amp; ETF</span>
                                    <h3 style="margin: 2px 0 0 0; font-size: 1.05rem; color: #fff;">📈 Portafoglio ETF</h3>
                                </div>
                                <strong style="font-size: 1.25rem; color: #6366f1; font-family: var(--mono);">${formatEuro(etfCurrent)}</strong>
                            </div>
                            <div style="font-size: 0.8rem; color: #cbd5e1; display: flex; flex-direction: column; gap: 5px; margin-bottom: 0.8rem; border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 0.8rem;">
                                <div style="display: flex; justify-content: space-between;">
                                    <span>P&amp;L Portafoglio ETF:</span>
                                    <strong style="font-family: var(--mono); color: ${etfPnL >= 0 ? '#10b981' : '#ef4444'};">
                                        ${etfPnL >= 0 ? '+' : ''}${formatEuro(etfPnL)} (${etfPnLPct.toFixed(2)}%)
                                    </strong>
                                </div>
                                <div style="display: flex; justify-content: space-between;">
                                    <span>Capitale Investito ETF:</span>
                                    <strong style="font-family: var(--mono); color: #fff;">${formatEuro(etfInitial)}</strong>
                                </div>
                                <div style="display: flex; justify-content: space-between;">
                                    <span>Broker di Negoziazione:</span>
                                    <span style="color: #a5b4fc; font-weight: 600;">BPM + Trade Republic</span>
                                </div>
                                <div style="display: flex; justify-content: space-between;">
                                    <span>Asset Detenuti:</span>
                                    <span style="color: #cbd5e1; font-weight: 500;">VWCE / VALL &bull; VHYA &bull; ZPRV &bull; ZPRX &bull; AGGH &bull; Oro</span>
                                </div>
                            </div>
                        </div>
                        <div>
                            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.75rem; margin-bottom: 0.35rem;">
                                <span style="color: #94a3b8;">Strategia di Allocazione:</span>
                                <span style="color: #10b981; font-weight: 700;">PAC Price-Aware Attivo</span>
                            </div>
                            <div style="font-size: 0.68rem; color: #64748b; line-height: 1.35; font-style: italic;">
                                * Ribilanciamento dinamico mensile su base deviazione target e sconto rispetto al PMC.
                            </div>
                        </div>
                    </div>

                    <!-- Card 4: Dossier Investimenti Allianz (Fidelity + CHP) -->
                    <div class="glass-panel" style="padding: 1.2rem; background: rgba(255,255,255,0.02); border: 1px solid rgba(14,165,233,0.3); border-radius: 12px; display: flex; flex-direction: column; justify-content: space-between;">
                        <div>
                            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.8rem;">
                                <div>
                                    <span style="font-size: 0.72rem; color: #38bdf8; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Pilastro 4 &bull; Investimenti Allianz</span>
                                    <h3 style="margin: 2px 0 0 0; font-size: 1.05rem; color: #fff;">🛡️ Dossier Titoli (Fidelity &amp; CHP)</h3>
                                </div>
                                <strong style="font-size: 1.25rem; color: #38bdf8; font-family: var(--mono);">${formatEuro(allianzDossierVal)}</strong>
                            </div>
                            <div style="font-size: 0.8rem; color: #cbd5e1; display: flex; flex-direction: column; gap: 5px; margin-bottom: 0.8rem; border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 0.8rem;">
                                <div style="display: flex; justify-content: space-between;">
                                    <span>P&amp;L Investimenti Dossier:</span>
                                    <strong style="font-family: var(--mono); color: #10b981;">
                                        +${formatEuro(allianzPnL)} (+${allianzPnLPct.toFixed(2)}%)
                                    </strong>
                                </div>
                                <div style="display: flex; justify-content: space-between;">
                                    <span>Capitale Versato Dossier:</span>
                                    <strong style="font-family: var(--mono); color: #fff;">${formatEuro(allianzDossierInv)}</strong>
                                </div>
                                <div style="display: flex; justify-content: space-between;">
                                    <span>561827 - Fidelity PIC (100% AZ):</span>
                                    <span style="color: #38bdf8; font-weight: 600;">${formatEuro(Number(fid.totalValue) || 0)} <span style="color:#94a3b8; font-weight:400; font-size:0.75rem;">(Versato: ${formatEuro(Number(fid.totalInvested) || 0)})</span></span>
                                </div>
                                <div style="display: flex; justify-content: space-between;">
                                    <span>Challenge Pro (CHP Multiramo):</span>
                                    <span style="color: #a5b4fc; font-weight: 600;">${formatEuro(Number(chp.totalValue) || 0)} <span style="color:#94a3b8; font-weight:400; font-size:0.75rem;">(Versato: ${formatEuro(Number(chp.totalInvested) || 0)})</span></span>
                                </div>
                            </div>
                        </div>
                        <div>
                            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.75rem; margin-bottom: 0.4rem;">
                                <span style="color: #94a3b8;">Asset Allocation: <strong style="color: #38bdf8;">~83,6% AZ &bull; ~16,4% BO</strong></span>
                                <button id="btn-quick-update-from-cockpit" style="background: rgba(14,165,233,0.18); border: 1px solid #0ea5e9; color: #38bdf8; font-size: 0.72rem; padding: 3px 8px; border-radius: 6px; cursor: pointer; font-weight: 700;">
                                    ⚡ Aggiorna Dossier
                                </button>
                            </div>
                            <div style="font-size: 0.68rem; color: #64748b; line-height: 1.35; font-style: italic;">
                                * Investimenti finanziari a capitale liquido proprio. Tassazione ordinaria 26%.
                            </div>
                        </div>
                    </div>

                    <!-- Card 5: Fondo Pensione Allianz Insieme & TFR -->
                    <div class="glass-panel" style="padding: 1.2rem; background: rgba(255,255,255,0.02); border: 1px solid rgba(245,158,11,0.3); border-radius: 12px; display: flex; flex-direction: column; justify-content: space-between;">
                        <div>
                            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.8rem;">
                                <div>
                                    <span style="font-size: 0.72rem; color: #f59e0b; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Previdenza Vincolata &bull; Terzo Pilastro</span>
                                    <h3 style="margin: 2px 0 0 0; font-size: 1.05rem; color: #fff;">🏛️ Fondo Pensione Allianz Insieme</h3>
                                </div>
                                <strong style="font-size: 1.25rem; color: #f59e0b; font-family: var(--mono);">${formatEuro(allianzPensionVal)}</strong>
                            </div>
                            <div style="font-size: 0.8rem; color: #cbd5e1; display: flex; flex-direction: column; gap: 5px; margin-bottom: 0.8rem; border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 0.8rem;">
                                <div style="display: flex; justify-content: space-between;">
                                    <span>Rendimento Previdenza (Interessi):</span>
                                    <strong style="font-family: var(--mono); color: #10b981;">
                                        +${formatEuro(allianzPensionInterest)} (+${(allianzPensionInv > 0 ? (allianzPensionInterest / allianzPensionInv * 100) : 17.2).toFixed(2)}%)
                                    </strong>
                                </div>
                                <div style="display: flex; justify-content: space-between;">
                                    <span>Base Versata (TFR + Volontari):</span>
                                    <span style="color: #fff; font-weight: 600;">${formatEuro(allianzPensionInv)} <span style="color:#94a3b8; font-weight:400; font-size:0.75rem;">(TFR ${formatEuro(pfTfr)} &bull; Pers ${formatEuro(pfPersonal)})</span></span>
                                </div>
                                <div style="display: flex; justify-content: space-between;">
                                    <span>🛡️ Plafond Fondo Pensione 2026:</span>
                                    <strong style="font-family: var(--mono); color: #f59e0b;">${formatEuro(cfo.pensionContributed)} / ${formatEuro(cfo.pensionLimit)}</strong>
                                </div>
                                <div style="display: flex; justify-content: space-between;">
                                    <span>⚡ Rimborso IRPEF 43% (Anno Succ.):</span>
                                    <strong style="font-family: var(--mono); color: #10b981;">+${formatEuro(cfo.nextYearTaxRefund)} <span style="font-size: 0.72rem; color: #94a3b8; font-weight: normal;">(max ${formatEuro(cfo.maxPotentialTaxRefund)})</span></strong>
                                </div>
                            </div>
                        </div>
                        <div>
                            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.75rem; margin-bottom: 0.4rem;">
                                <span style="color: #94a3b8;">Residuo deducibile: <strong style="color: #f59e0b; font-family: var(--mono);">${formatEuro(cfo.pensionRemaining)}</strong></span>
                                <button id="btn-quick-update-pension-cockpit" onclick="(document.getElementById('btn-allianz-tab-add-pension') || document.querySelector('[data-tab=&quot;accounts&quot;]'))?.click()" style="background: rgba(245,158,11,0.18); border: 1px solid #f59e0b; color: #f59e0b; font-size: 0.72rem; padding: 3px 8px; border-radius: 6px; cursor: pointer; font-weight: 700;">
                                    + Versamento / TFR
                                </button>
                            </div>
                            <div style="font-size: 0.68rem; color: #64748b; line-height: 1.35; font-style: italic;">
                                * Capitale vincolato previdenziale. Deducibile IRPEF al 43%; tassazione agevolata a scadenza (9-15%).
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        `;

        const btnReconcile = document.getElementById('btn-reconcile-btp-cockpit');
        if (btnReconcile) {
            btnReconcile.onclick = executeBtpCouponsReconciliation;
        }
    }

    // ── Render Dashboard (Portafoglio BPM vs Portafoglio Trade Republic) ──
    function renderDashboard(portfolio, market) {
        if (!portfolio || !market) return;
        renderCfoCockpit(portfolio, market);
        
        const bpmPort = portfolio.bpm || portfolio;
        const trPort = portfolio.traderepublic || { equity: {lots:0}, bond: {lots:0}, gold: {lots:0}, smallcap: {lots:0}, overnight: {lots:0}, cash:0, totalCommissions:0 };

        const assetsInfo = {
            equity: { name: 'Azionario Globale (VWCE)', icon: '🌍' },
            smallcap: { name: 'Vanguard FTSE Global All-Cap (VALL)', icon: '🌐' },
            dividend: { name: 'Vanguard All-World High Dividend (VHYA)', icon: '💰' },
            scv_us: { name: 'SPDR MSCI USA Small Cap Value (ZPRV)', icon: '🇺🇸' },
            scv_eu: { name: 'SPDR MSCI Europe Small Cap Value (ZPRX)', icon: '🇪🇺' },
            bond: { name: 'Obbligazionario (AGGH)', icon: '📜' },
            overnight: { name: 'Overnight Rate (XEON)', icon: '🌙' },
            gold: { name: 'Oro Fisico (SGLD)', icon: '🏆' }
        };

        const assetThemeColors = {
            equity: '#6366f1',
            bond: '#06b6d4',
            gold: '#f59e0b',
            smallcap: '#10b981',
            dividend: '#14b8a6',
            scv_us: '#f43f5e',
            scv_eu: '#a855f7',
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
                smallcap: 'IE000VAHT5T0',
                dividend: 'IE00BK5BR626',
                scv_us: 'IE00BSPLC413',
                scv_eu: 'IE00BSPLC298',
                bond: 'IE00BDBRDM35',
                gold: 'IE00B4ND3602'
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
                let isin = (port[a]?.isin && port[a]?.isin !== 'N/A') ? port[a].isin : (defaultIsins[brokerKey]?.[a] || 'N/A');
                
                const price = getAssetPrice(port, a, market);
                
                const curVal = lots * price;
                const initVal = lots * pmc;
                portCurrent += curVal;
                portInitial += initVal;

                // Filtro rigoroso: solo asset con quote possedute o previsti dal conto
                let isAllowed = lots > 0;
                if (brokerKey === 'traderepublic') {
                    if (a === 'equity' || a === 'bond' || a === 'gold') isAllowed = (lots > 0);
                    if (a === 'smallcap' || a === 'dividend' || a === 'scv_us' || a === 'scv_eu') isAllowed = true;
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

                const themeColor = (brokerKey === 'traderepublic' && a === 'smallcap') ? '#10b981' : (assetThemeColors[a] || '#6366f1');
                let displayName = assetsInfo[a].name;
                if (a === 'equity') {
                    if (isin === 'IE00BK5BQT80') {
                        displayName = brokerKey === 'traderepublic' ? 'Azionario Globale (VWCE - Saveback)' : 'Azionario Globale (VWCE)';
                    } else if (isin === 'IE000VAHT5T0' || isin === 'IE00VAHT5T0') {
                        displayName = 'Vanguard FTSE Global All-Cap (VALL)';
                    } else if (isin === 'IE00BMVB5R75') {
                        displayName = 'Vanguard LifeStrategy 80% (VNGA80)';
                    } else if (isin === 'IE00BMVB5890') {
                        displayName = 'Vanguard ESG Global All Cap (V3AA)';
                    } else if (isin === 'IE00B4L5Y983') {
                        displayName = 'Azionario World (SWDA)';
                    }
                }
                if (a === 'smallcap') {
                    displayName = 'Vanguard FTSE Global All-Cap (VALL)';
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
                                    ${isin && isin !== 'N/A' ? `<a href="${getMarketUrl(isin, a)}" target="_blank" rel="noopener noreferrer" class="justetf-link-btn" title="Vedi andamento e dati su JustETF (${isin})">🔍 JustETF ↗</a>` : ''}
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
            const capitalGainTax = grossPnl > 0 ? grossPnl * 0.26 : 0;
            const pnl = grossPnl - capitalGainTax;
            const grossPnlPct = portInitial > 0 ? (grossPnl / portInitial) * 100 : 0;
            const pnlPct = portInitial > 0 ? (pnl / portInitial) * 100 : 0;

            const targetPillsForBroker = {
                traderepublic: [
                    { key: 'equity', label: 'VALL', pct: '65.0', color: assetThemeColors['smallcap'] },
                    { key: 'dividend', label: 'VHYA', pct: '15.0', color: assetThemeColors['dividend'] },
                    { key: 'scv_us', label: 'ZPRV', pct: '10.0', color: assetThemeColors['scv_us'] },
                    { key: 'scv_eu', label: 'ZPRX', pct: '10.0', color: assetThemeColors['scv_eu'] }
                ],
                bpm: [
                    { key: 'equity', label: 'AZ (VWCE)', pct: '60.0', color: assetThemeColors['equity'] },
                    { key: 'bond', label: 'BO', pct: '35.0', color: assetThemeColors['bond'] },
                    { key: 'gold', label: 'ORO', pct: '5.0', color: assetThemeColors['gold'] }
                ]
            };

            let brokerPills = '';
            if (portCurrent > 0) {
                if (brokerKey === 'traderepublic') {
                    const vallVal = ((port.equity?.lots || 0) * getAssetPrice(port, 'equity', market)) + 
                                    ((port.smallcap?.lots || 0) * getAssetPrice(port, 'smallcap', market));
                    const divVal  = (port.dividend?.lots || 0) * getAssetPrice(port, 'dividend', market);
                    const scvUsVal = (port.scv_us?.lots || 0) * getAssetPrice(port, 'scv_us', market);
                    const scvEuVal = (port.scv_eu?.lots || 0) * getAssetPrice(port, 'scv_eu', market);
                    const bondVal = (port.bond?.lots || 0) * getAssetPrice(port, 'bond', market);
                    const goldVal = (port.gold?.lots || 0) * getAssetPrice(port, 'gold', market);
                    const ovVal   = (port.overnight?.lots || 0) * getAssetPrice(port, 'overnight', market);

                    const trPillsList = [
                        { label: 'VALL', val: vallVal, color: assetThemeColors['smallcap'], title: 'Azionario Core (VALL + VWCE Saveback)' },
                        { label: 'VHYA', val: divVal, color: assetThemeColors['dividend'], title: 'High Dividend (VHYA)' },
                        { label: 'ZPRV', val: scvUsVal, color: assetThemeColors['scv_us'], title: 'USA Small Cap Value (ZPRV)' },
                        { label: 'ZPRX', val: scvEuVal, color: assetThemeColors['scv_eu'], title: 'Europe Small Cap Value (ZPRX)' },
                        { label: 'BO', val: bondVal, color: assetThemeColors['bond'], title: 'Obbligazionario residuo (AGGH)' },
                        { label: 'ORO', val: goldVal, color: assetThemeColors['gold'], title: 'Oro Fisico' },
                        { label: 'OV', val: ovVal, color: assetThemeColors['overnight'], title: 'Overnight' }
                    ];

                    brokerPills = trPillsList.filter(p => p.val > 0 || p.label === 'VHYA' || p.label === 'ZPRV' || p.label === 'ZPRX').map(p => {
                        const pct = (p.val / portCurrent * 100).toFixed(1);
                        return `<span class="broker-summary-pill" title="${p.title}: ${formatEuro(p.val)} (${pct}%)">
                            <span class="pill-dot" style="background:${p.color}; box-shadow: 0 0 8px ${p.color};"></span>
                            <strong style="color:${p.color}">${p.label}</strong>
                            <span class="pill-pct">${pct}%</span>
                        </span>`;
                    }).join('');
                } else {
                    brokerPills = ASSETS.map(a => {
                        const lots = port[a]?.lots ?? 0;
                        const price = getAssetPrice(port, a, market);
                        const val = lots * price;
                        const pct = (val / portCurrent * 100).toFixed(1);
                        if (parseFloat(pct) < 0.1) return '';
                        const themeColor = assetThemeColors[a] || '#6366f1';
                        return `<span class="broker-summary-pill">
                            <span class="pill-dot" style="background:${themeColor}; box-shadow: 0 0 8px ${themeColor};"></span>
                            <strong style="color:${themeColor}">${assetLabels[a]}</strong>
                            <span class="pill-pct">${pct}%</span>
                        </span>`;
                    }).join('');
                }
            } else {
                const pillsDef = targetPillsForBroker[brokerKey] || targetPillsForBroker['bpm'];
                brokerPills = pillsDef.map(p => {
                    return `<span class="broker-summary-pill" title="Target Allocazione">
                        <span class="pill-dot" style="background:${p.color}; box-shadow: 0 0 8px ${p.color};"></span>
                        <strong style="color:${p.color}">${p.label}</strong>
                        <span class="pill-pct">${p.pct}%</span>
                    </span>`;
                }).join('');
            }

            if (summaryBarEl) {
                summaryBarEl.innerHTML = `
                    <div class="broker-summary-row">
                        <div class="broker-summary-badges">
                            <span class="broker-summary-badge">
                                Valore Titoli: <strong>${formatEuro(portCurrent)}</strong>
                            </span>
                            ${port.cash > 0 ? `
                            <span class="broker-summary-badge">
                                Liquidità (Cash): <strong>${formatEuro(port.cash)}</strong>
                            </span>` : ''}
                            <span class="broker-summary-badge ${grossPnl >= 0 ? 'badge-positive' : 'badge-negative'}" title="Somma guadagni individuali dei titoli">
                                P&amp;L Lordo: <strong>${grossPnl >= 0 ? '+' : ''}${formatEuro(grossPnl)} (${grossPnlPct.toFixed(2)}%)</strong>
                            </span>
                            <span class="broker-summary-badge ${pnl >= 0 ? 'badge-positive' : 'badge-negative'}" title="P&L Netto = P&L Lordo (${formatEuro(grossPnl)}) al netto del 26% imposta Capital Gain (${formatEuro(capitalGainTax)})">
                                P&amp;L Netto (26% CG): <strong>${pnl >= 0 ? '+' : ''}${formatEuro(pnl)} (${pnlPct.toFixed(2)}%)</strong>
                            </span>
                            <span class="broker-summary-badge">
                                Commissioni: <strong>${formatEuro(port.totalCommissions || 0)}</strong>
                            </span>
                        </div>
                        <div class="broker-summary-pills">
                            ${brokerPills}
                        </div>
                    </div>
                `;
            }

            return { portCurrent, portInitial };
        }

        function renderBtpDashboardSection(btpData, containerEl, summaryBarEl) {
            if (!containerEl) return;

            const btp1 = btpData?.btp1 || { nominal: 20000, isin: 'IT0005565400', maturityDate: '2028-10-10' };
            const btp2 = btpData?.btp2 || { nominal: 50000, isin: 'IT0005672024', maturityDate: '2032-10-28' };
            const btp3 = btpData?.btp3 || { nominal: 30000, isin: 'IT0005735201', maturityDate: '2031-10-27' };

            const totalNominal = (btp1.nominal || 20000) + (btp2.nominal || 50000) + (btp3.nominal || 30000);

            if (summaryBarEl) {
                summaryBarEl.innerHTML = `
                    <div class="broker-summary-row">
                        <div class="broker-summary-badges">
                            <span class="broker-summary-badge">
                                Capitale Nominale Garantito: <strong style="font-size: 1.15rem;">${formatEuro(totalNominal)}</strong>
                            </span>
                            <span class="broker-summary-badge badge-positive" title="Flusso cedolare effettivo: ~706,57 €/trim con tutti e 3 i BTP attivi, picco max di 745,94 €/trim nel 2031 (Step-Up). Scadenze: 2028 (20k), 2031 (30k), 2032 (50k).">
                                Cedole Trimestrali Nette: <strong>~706,57 € (max 745,94 €) / trim</strong>
                            </span>
                            <span class="broker-summary-badge badge-accent" title="Media netta annua effettiva calcolata sui 7 anni di piano (totale 17.683,75 € di cedole nette)">
                                Incasso Annuo Netto Medio: <strong>~2.526,25 € / anno</strong>
                            </span>
                            <span class="broker-summary-badge">
                                Regime: <strong style="color: #60a5fa;">Parità Nominale a Scadenza (Tassazione 12,5%)</strong>
                            </span>
                        </div>
                        <div class="broker-summary-pills">
                            <span class="broker-summary-pill">
                                <span class="pill-dot" style="background:#6366f1; box-shadow: 0 0 8px #6366f1;"></span>
                                <strong style="color:#6366f1">BTP 2028</strong>
                                <span class="pill-pct">${((btp1.nominal/totalNominal)*100).toFixed(1)}%</span>
                            </span>
                            <span class="broker-summary-pill">
                                <span class="pill-dot" style="background:#10b981; box-shadow: 0 0 8px #10b981;"></span>
                                <strong style="color:#10b981">BTP 2032</strong>
                                <span class="pill-pct">${((btp2.nominal/totalNominal)*100).toFixed(1)}%</span>
                            </span>
                            <span class="broker-summary-pill">
                                <span class="pill-dot" style="background:#f59e0b; box-shadow: 0 0 8px #f59e0b;"></span>
                                <strong style="color:#f59e0b">BTP 2031</strong>
                                <span class="pill-pct">${((btp3.nominal/totalNominal)*100).toFixed(1)}%</span>
                            </span>
                        </div>
                    </div>
                `;
            }

            containerEl.innerHTML = `
                <!-- CARD 1: BTP VALORE 2023 -->
                <div class="asset-card" style="border-top: 3px solid #6366f1; background: linear-gradient(180deg, rgba(99,102,241,0.03) 0%, rgba(13,15,24,0.95) 100%);">
                    <div class="card-header" style="padding: 1.25rem; border-bottom: 1px solid rgba(255,255,255,0.06); display: flex; justify-content: space-between; align-items: flex-start;">
                        <div class="asset-meta" style="display: flex; align-items: center; gap: 12px;">
                            <div class="asset-icon" style="width: 44px; height: 44px; border-radius: 12px; background: rgba(99,102,241,0.15); border: 1px solid rgba(99,102,241,0.3); display: flex; align-items: center; justify-content: center; font-size: 1.5rem;">
                                🇮🇹
                            </div>
                            <div class="asset-titles">
                                <h3 style="font-size: 1.05rem; font-weight: 700; color: #fff; margin: 0;">BTP Valore (Ottobre 2023 - 2028 | 5y)</h3>
                                <div style="display: flex; align-items: center; gap: 6px; margin-top: 4px; flex-wrap: wrap;">
                                    <span class="isin-text" style="font-size: 0.72rem; color: var(--text-dim); font-family: var(--mono); background: rgba(255,255,255,0.05); padding: 2px 6px; border-radius: 4px;">IT0005565400</span>
                                    <a href="https://www.borsaitaliana.it/borsa/obbligazioni/mot/btp/scheda/IT0005565400.html" target="_blank" rel="noopener noreferrer" class="justetf-link-btn" title="Vedi scheda su Borsa Italiana MOT">🏛️ MOT ↗</a>
                                </div>
                            </div>
                        </div>
                        <div class="price-info" style="text-align: right;">
                            <span class="price-val" style="font-size: 1.3rem; font-weight: 800; color: #fff; font-family: var(--mono);">100,00 €</span>
                            <span class="price-label" style="font-size: 0.7rem; color: var(--text-dim); text-transform: uppercase; margin-top: 2px; display: block;">PARITÀ NOMINALE</span>
                        </div>
                    </div>

                    <div class="card-stats" style="padding: 1.25rem; display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; border-bottom: 1px solid rgba(255,255,255,0.06); background: rgba(0,0,0,0.15);">
                        <div class="c-stat">
                            <span class="c-label" style="font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 4px;">Capitale Nominale</span>
                            <span class="c-value" style="font-size: 1.1rem; font-weight: 700; color: #fff; font-family: var(--mono);">${formatEuro(btp1.nominal)}</span>
                        </div>
                        <div class="c-stat">
                            <span class="c-label" style="font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 4px;">Tassi Step-Up</span>
                            <span class="c-value" style="font-size: 0.95rem; font-weight: 700; color: #6366f1; font-family: var(--mono);">4,10% ➔ 4,50%</span>
                            <span style="font-size: 0.68rem; color: var(--text-muted); display: block;">179,38 € - 196,88 €/trim</span>
                        </div>
                        <div class="c-stat">
                            <span class="c-label" style="font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 4px;">Regime & Fedeltà</span>
                            <span class="c-value positive" style="font-size: 0.8rem; font-weight: 700; font-family: var(--mono); padding: 3px 6px; border-radius: 6px; display: inline-block; background: rgba(16,185,129,0.15); border: 1px solid #10b981; color: #10b981;">
                                +0,5% premio
                            </span>
                        </div>
                    </div>

                    <div class="card-footer-signals" style="padding: 0.85rem 1.25rem; display: flex; justify-content: space-between; align-items: center; background: rgba(0,0,0,0.3);">
                        <div class="s-item" style="display:flex; align-items:center; gap:6px;">
                            <span class="s-label" style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase;">STACCO:</span>
                            <span style="font-size: 0.75rem; color: var(--gold); font-weight: 700;">10/Gen-Apr-Lug-Ott</span>
                        </div>
                        <div class="s-item" style="display:flex; align-items:center; gap:6px;">
                            <span class="s-label" style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase;">TAX:</span>
                            <span style="font-size: 0.75rem; color: #10b981; font-weight: 700;">12,50%</span>
                        </div>
                        <div class="s-item" style="display:flex; align-items:center; gap:6px;">
                            <span class="s-label" style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase;">SCADENZA:</span>
                            <span style="font-size: 0.75rem; font-weight: 600; color: #fff;">10/10/2028</span>
                        </div>
                    </div>
                    <div style="padding: 0.65rem 1.25rem; background: rgba(0,0,0,0.45); border-top: 1px solid rgba(255,255,255,0.05); display: flex; justify-content: flex-end;">
                        ${(btp1.nominal > 0) ? `
                            <button class="action-btn-neon btn-redeem-btp" data-btp-key="btp1" data-btp-name="BTP Valore 2028" data-nominal="${btp1.nominal}" style="font-size: 0.72rem; padding: 4px 10px; background: rgba(99,102,241,0.15); border-color: rgba(99,102,241,0.4); color: #818cf8;">
                                🏁 Liquida a Scadenza (${formatEuro(btp1.nominal)})
                            </button>
                        ` : `
                            <span style="font-size: 0.72rem; color: var(--text-dim); font-style: italic;">✓ Liquidato a scadenza</span>
                        `}
                    </div>
                </div>

                <!-- CARD 2: BTP VALORE 2025 -->
                <div class="asset-card" style="border-top: 3px solid #10b981; background: linear-gradient(180deg, rgba(16,185,129,0.03) 0%, rgba(13,15,24,0.95) 100%);">
                    <div class="card-header" style="padding: 1.25rem; border-bottom: 1px solid rgba(255,255,255,0.06); display: flex; justify-content: space-between; align-items: flex-start;">
                        <div class="asset-meta" style="display: flex; align-items: center; gap: 12px;">
                            <div class="asset-icon" style="width: 44px; height: 44px; border-radius: 12px; background: rgba(16,185,129,0.15); border: 1px solid rgba(16,185,129,0.3); display: flex; align-items: center; justify-content: center; font-size: 1.5rem;">
                                🇮🇹
                            </div>
                            <div class="asset-titles">
                                <h3 style="font-size: 1.05rem; font-weight: 700; color: #fff; margin: 0;">BTP Valore (Ottobre 2025 - 2032 | 7y)</h3>
                                <div style="display: flex; align-items: center; gap: 6px; margin-top: 4px; flex-wrap: wrap;">
                                    <span class="isin-text" style="font-size: 0.72rem; color: var(--text-dim); font-family: var(--mono); background: rgba(255,255,255,0.05); padding: 2px 6px; border-radius: 4px;">IT0005672024</span>
                                    <a href="https://www.borsaitaliana.it/borsa/obbligazioni/mot/btp/scheda/IT0005672024.html" target="_blank" rel="noopener noreferrer" class="justetf-link-btn" style="color:#10b981;" title="Vedi scheda su Borsa Italiana MOT">🏛️ MOT ↗</a>
                                </div>
                            </div>
                        </div>
                        <div class="price-info" style="text-align: right;">
                            <span class="price-val" style="font-size: 1.3rem; font-weight: 800; color: #fff; font-family: var(--mono);">100,00 €</span>
                            <span class="price-label" style="font-size: 0.7rem; color: var(--text-dim); text-transform: uppercase; margin-top: 2px; display: block;">PARITÀ NOMINALE</span>
                        </div>
                    </div>

                    <div class="card-stats" style="padding: 1.25rem; display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; border-bottom: 1px solid rgba(255,255,255,0.06); background: rgba(0,0,0,0.15);">
                        <div class="c-stat">
                            <span class="c-label" style="font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 4px;">Capitale Nominale</span>
                            <span class="c-value" style="font-size: 1.1rem; font-weight: 700; color: #fff; font-family: var(--mono);">${formatEuro(btp2.nominal)}</span>
                        </div>
                        <div class="c-stat">
                            <span class="c-label" style="font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 4px;">Tassi Step-Up</span>
                            <span class="c-value" style="font-size: 0.95rem; font-weight: 700; color: #10b981; font-family: var(--mono);">2,60% ➔ 3,10% ➔ 4,00%</span>
                            <span style="font-size: 0.68rem; color: var(--text-muted); display: block;">284,38 € - 437,50 €/trim</span>
                        </div>
                        <div class="c-stat">
                            <span class="c-label" style="font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 4px;">Regime & Fedeltà</span>
                            <span class="c-value positive" style="font-size: 0.8rem; font-weight: 700; font-family: var(--mono); padding: 3px 6px; border-radius: 6px; display: inline-block; background: rgba(16,185,129,0.15); border: 1px solid #10b981; color: #10b981;">
                                +0,8% premio
                            </span>
                        </div>
                    </div>

                    <div class="card-footer-signals" style="padding: 0.85rem 1.25rem; display: flex; justify-content: space-between; align-items: center; background: rgba(0,0,0,0.3);">
                        <div class="s-item" style="display:flex; align-items:center; gap:6px;">
                            <span class="s-label" style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase;">STACCO:</span>
                            <span style="font-size: 0.75rem; color: var(--gold); font-weight: 700;">28/Gen-Apr-Lug-Ott</span>
                        </div>
                        <div class="s-item" style="display:flex; align-items:center; gap:6px;">
                            <span class="s-label" style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase;">TAX:</span>
                            <span style="font-size: 0.75rem; color: #10b981; font-weight: 700;">12,50%</span>
                        </div>
                        <div class="s-item" style="display:flex; align-items:center; gap:6px;">
                            <span class="s-label" style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase;">SCADENZA:</span>
                            <span style="font-size: 0.75rem; font-weight: 600; color: #fff;">28/10/2032</span>
                        </div>
                    </div>
                    <div style="padding: 0.65rem 1.25rem; background: rgba(0,0,0,0.45); border-top: 1px solid rgba(255,255,255,0.05); display: flex; justify-content: flex-end;">
                        ${(btp2.nominal > 0) ? `
                            <button class="action-btn-neon btn-redeem-btp" data-btp-key="btp2" data-btp-name="BTP Valore 2032" data-nominal="${btp2.nominal}" style="font-size: 0.72rem; padding: 4px 10px; background: rgba(16,185,129,0.15); border-color: rgba(16,185,129,0.4); color: #10b981;">
                                🏁 Liquida a Scadenza (${formatEuro(btp2.nominal)})
                            </button>
                        ` : `
                            <span style="font-size: 0.72rem; color: var(--text-dim); font-style: italic;">✓ Liquidato a scadenza</span>
                        `}
                    </div>
                </div>

                <!-- CARD 3: BTP VALORE 2026 -->
                <div class="asset-card" style="border-top: 3px solid #f59e0b; background: linear-gradient(180deg, rgba(245,158,11,0.03) 0%, rgba(13,15,24,0.95) 100%);">
                    <div class="card-header" style="padding: 1.25rem; border-bottom: 1px solid rgba(255,255,255,0.06); display: flex; justify-content: space-between; align-items: flex-start;">
                        <div class="asset-meta" style="display: flex; align-items: center; gap: 12px;">
                            <div class="asset-icon" style="width: 44px; height: 44px; border-radius: 12px; background: rgba(245,158,11,0.15); border: 1px solid rgba(245,158,11,0.3); display: flex; align-items: center; justify-content: center; font-size: 1.5rem;">
                                🇮🇹
                            </div>
                            <div class="asset-titles">
                                <h3 style="font-size: 1.05rem; font-weight: 700; color: #fff; margin: 0;">BTP Valore (Ottobre 2026 - 2031 | 5y)</h3>
                                <div style="display: flex; align-items: center; gap: 6px; margin-top: 4px; flex-wrap: wrap;">
                                    <span class="isin-text" style="font-size: 0.72rem; color: var(--text-dim); font-family: var(--mono); background: rgba(255,255,255,0.05); padding: 2px 6px; border-radius: 4px;">IT0005735201</span>
                                    <a href="https://www.borsaitaliana.it/borsa/obbligazioni/mot/btp/scheda/IT0005735201.html" target="_blank" rel="noopener noreferrer" class="justetf-link-btn" style="color:#f59e0b;" title="Vedi scheda su Borsa Italiana MOT">🏛️ MOT ↗</a>
                                </div>
                            </div>
                        </div>
                        <div class="price-info" style="text-align: right;">
                            <span class="price-val" style="font-size: 1.3rem; font-weight: 800; color: #fff; font-family: var(--mono);">100,00 €</span>
                            <span class="price-label" style="font-size: 0.7rem; color: var(--text-dim); text-transform: uppercase; margin-top: 2px; display: block;">PARITÀ NOMINALE</span>
                        </div>
                    </div>

                    <div class="card-stats" style="padding: 1.25rem; display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; border-bottom: 1px solid rgba(255,255,255,0.06); background: rgba(0,0,0,0.15);">
                        <div class="c-stat">
                            <span class="c-label" style="font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 4px;">Capitale Nominale</span>
                            <span class="c-value" style="font-size: 1.1rem; font-weight: 700; color: #fff; font-family: var(--mono);">${formatEuro(btp3.nominal)}</span>
                        </div>
                        <div class="c-stat">
                            <span class="c-label" style="font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 4px;">Tassi Step-Up</span>
                            <span class="c-value" style="font-size: 0.95rem; font-weight: 700; color: #f59e0b; font-family: var(--mono);">3,75% ➔ 4,20% ➔ 4,75%</span>
                            <span style="font-size: 0.68rem; color: var(--text-muted); display: block;">246,09 € - 311,72 €/trim</span>
                        </div>
                        <div class="c-stat">
                            <span class="c-label" style="font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 4px;">Regime & Fedeltà</span>
                            <span class="c-value" style="font-size: 0.8rem; font-weight: 700; font-family: var(--mono); padding: 3px 6px; border-radius: 6px; display: inline-block; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); color: var(--text-dim);">
                                Nessun premio fedeltà
                            </span>
                        </div>
                    </div>

                    <div class="card-footer-signals" style="padding: 0.85rem 1.25rem; display: flex; justify-content: space-between; align-items: center; background: rgba(0,0,0,0.3);">
                        <div class="s-item" style="display:flex; align-items:center; gap:6px;">
                            <span class="s-label" style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase;">STACCO:</span>
                            <span style="font-size: 0.75rem; color: var(--gold); font-weight: 700;">27/Gen-Apr-Lug-Ott</span>
                        </div>
                        <div class="s-item" style="display:flex; align-items:center; gap:6px;">
                            <span class="s-label" style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase;">TAX:</span>
                            <span style="font-size: 0.75rem; color: #10b981; font-weight: 700;">12,50%</span>
                        </div>
                        <div class="s-item" style="display:flex; align-items:center; gap:6px;">
                            <span class="s-label" style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase;">SCADENZA:</span>
                            <span style="font-size: 0.75rem; font-weight: 600; color: #fff;">20/10/2031</span>
                        </div>
                    </div>
                    <div style="padding: 0.65rem 1.25rem; background: rgba(0,0,0,0.45); border-top: 1px solid rgba(255,255,255,0.05); display: flex; justify-content: flex-end;">
                        ${(btp3.nominal > 0) ? `
                            <button class="action-btn-neon btn-redeem-btp" data-btp-key="btp3" data-btp-name="BTP Valore 2031" data-nominal="${btp3.nominal}" style="font-size: 0.72rem; padding: 4px 10px; background: rgba(245,158,11,0.15); border-color: rgba(245,158,11,0.4); color: #f59e0b;">
                                🏁 Liquida a Scadenza (${formatEuro(btp3.nominal)})
                            </button>
                        ` : `
                            <span style="font-size: 0.72rem; color: var(--text-dim); font-style: italic;">✓ Liquidato a scadenza</span>
                        `}
                    </div>
                </div>
            `;

            // Aggancia i listener per il rimborso dei BTP
            containerEl.querySelectorAll('.btn-redeem-btp').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    const btpKey = btn.dataset.btpKey;
                    const btpName = btn.dataset.btpName;
                    const nominal = parseFloat(btn.dataset.nominal || 0);

                    const confirmed = await showAppConfirm({
                        title: 'Conferma Rimborso Titolo di Stato',
                        badge: 'Scadenza BTP',
                        icon: '🏛️',
                        html: `
                            <p style="margin-bottom: 10px; color: #fff; font-size: 0.95rem;">
                                Vuoi registrare il rimborso a scadenza di <strong>${btpName}</strong>?
                            </p>
                            <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 12px; margin-bottom: 12px; font-size: 0.85rem;">
                                <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                                    <span style="color: var(--text-dim);">Capitale Rimborsato:</span>
                                    <strong style="color: #10b981; font-family: var(--mono);">${formatEuro(nominal)}</strong>
                                </div>
                                <div style="display: flex; justify-content: space-between;">
                                    <span style="color: var(--text-dim);">Conto di Accredito:</span>
                                    <strong style="color: #fff;">BPM (Conto Principale)</strong>
                                </div>
                            </div>
                            <p style="font-size: 0.75rem; color: var(--text-muted); margin: 0;">
                                ℹ️ Il capitale nominale verrà accreditato sulla liquidità BPM e il titolo verrà rimosso dal totale dei BTP attivi.
                            </p>
                        `,
                        okText: 'Sì, Registra Rimborso',
                        cancelText: 'Annulla'
                    });

                    if (!confirmed) return;

                    try {
                        btn.disabled = true;
                        btn.innerText = 'Liquidazione in corso...';
                        const res = await fetch('/api/v2/btp/redeem', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ btpKey, targetWalletId: 'w_bpm_main' })
                        });
                        const data = await res.json();
                        if (!res.ok) throw new Error(data.error || 'Errore durante la liquidazione del BTP');

                        showToast(data.message || `BTP liquidato con successo!`, 'success', 'BTP Rimborsato');

                        // Ricarica stato portafoglio e conti
                        const pRes = await fetch(`/api/v2/portfolio?t=${Date.now()}`);
                        portfolioData = await pRes.json();
                        if (bankEngineInstance) {
                            await bankEngineInstance.loadData();
                        }
                        renderDashboard(portfolioData, currentMarketData);
                    } catch (err) {
                        console.error('BTP Redeem Error:', err);
                        showToast(err.message, 'error', 'Errore Rimborso');
                        btn.disabled = false;
                        btn.innerText = `🏁 Liquida a Scadenza (${formatEuro(nominal)})`;
                    }
                });
            });
        }

        function renderAllianzDashboardSection(allianzData, containerEl, summaryBarEl) {
            if (!containerEl) return;
            containerEl.innerHTML = '';

            const fidelity = allianzData?.fidelity || {};
            const chp = allianzData?.challenge_pro || {};
            const pension = allianzData?.pension_fund || {};

            const fidVal = fidelity.totalValue || 0;
            const fidInv = fidelity.totalInvested || 0;
            const chpVal = chp.totalValue || 0;
            const chpInv = chp.totalInvested || 0;
            const penVal = pension.totalValue !== undefined ? pension.totalValue : 44300;
            const penPersonal = pension.personalContributions !== undefined ? pension.personalContributions : 12800;
            const penTfr = pension.tfrContributions !== undefined ? pension.tfrContributions : 25000;
            const penInv = pension.totalInvested !== undefined ? pension.totalInvested : (penPersonal + penTfr);
            const penInterest = pension.accruedInterest !== undefined ? pension.accruedInterest : (penVal - penInv);
            const penGainPct = penInv > 0 ? (penInterest / penInv * 100) : 16.40;

            const dossierVal = fidVal + chpVal;
            const dossierInv = fidInv + chpInv;
            const dossierGain = dossierVal - dossierInv;
            const dossierGainPct = dossierInv > 0 ? (dossierGain / dossierInv * 100) : 0;

            const totalVal = dossierVal + penVal;
            const totalInv = dossierInv + penInv;

            const chpEqVal = chp.allocation?.equity?.value ?? (chpVal * 0.7028);
            const chpBoVal = chp.allocation?.bond?.value ?? (chpVal * 0.2972);
            const dossierEqVal = fidVal + chpEqVal;
            const dossierBoVal = chpBoVal;
            const dossierEqPct = dossierVal > 0 ? (dossierEqVal / dossierVal * 100) : 83.6;
            const dossierBoPct = dossierVal > 0 ? (dossierBoVal / dossierVal * 100) : 16.4;

            if (summaryBarEl) {
                summaryBarEl.innerHTML = `
                    <div class="summary-item" style="border-left: 3px solid #38bdf8; padding-left: 10px;">
                        <span class="label">📈 Dossier Investimenti (Fidelity + CHP):</span>
                        <span class="val highlight" style="color: #38bdf8;">${formatEuro(dossierVal)}</span>
                        <span style="display:block; color:#94a3b8; font-size:0.75rem; margin-top:2px;">Capitale Versato: ${formatEuro(dossierInv)}</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">P&amp;L Investimenti Dossier:</span>
                        <span class="val positive" style="color: #10b981; font-weight: 800;">+${formatEuro(dossierGain)} (+${dossierGainPct.toFixed(2)}%)</span>
                        <span style="display:block; color:#a855f7; font-size:0.75rem; margin-top:2px;">${dossierEqPct.toFixed(1)}% Azionario &bull; ${dossierBoPct.toFixed(1)}% Obbligazionario</span>
                    </div>
                    <div class="summary-item" style="border-left: 3px solid #f59e0b; padding-left: 10px;">
                        <span class="label">🛡️ Fondo Pensione (Allianz Insieme):</span>
                        <span class="val highlight" style="color: #f59e0b;">${formatEuro(penVal)}</span>
                        <span style="display:block; color:#94a3b8; font-size:0.75rem; margin-top:2px;">Base Versata: ${formatEuro(penInv)} (TFR + Volontari)</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Rendimento Previdenza (Interessi):</span>
                        <span class="val positive" style="color: #10b981; font-weight: 800;">+${formatEuro(penInterest)} (+${penGainPct.toFixed(2)}%)</span>
                        <span style="display:block; color:#38bdf8; font-size:0.75rem; margin-top:2px;">100% Azionario &bull; Scudo IRPEF 43%</span>
                    </div>
                    <div class="summary-item" style="background: rgba(255,255,255,0.03); border-radius: 8px; padding: 6px 12px;">
                        <span class="label">🌐 Consolidato Allianz (Totale):</span>
                        <span class="val" style="color: #fff; font-weight: 700;">${formatEuro(totalVal)}</span>
                        <span style="display:block; color:#94a3b8; font-size:0.72rem; margin-top:2px;">Versato Tot: ${formatEuro(totalInv)}</span>
                    </div>
                `;
            }

            // ── DOSSIER 1: DARTA CHALLENGE PRO (Multiramo CHP) ──
            const chpGain = chpVal - chpInv;
            const chpGainPct = chpInv > 0 ? (chpGain / chpInv * 100) : 23.19;
            const chpCagr = chp.cagr || 11.4;
            const chpBoInv = chp.allocation?.bond?.invested || 9958.02;
            const chpBoGain = chpBoVal - chpBoInv;
            const chpBoGainPct = chpBoInv > 0 ? (chpBoGain / chpBoInv * 100) : 9.93;
            const chpBoCagr = chp.allocation?.bond?.cagr || 5.0;
            const chpEqInv = chp.allocation?.equity?.invested || 19935.06;
            const chpEqGain = chpEqVal - chpEqInv;
            const chpEqGainPct = chpEqInv > 0 ? (chpEqGain / chpEqInv * 100) : 29.81;
            const chpEqCagr = chp.allocation?.equity?.cagr || 14.3;

            const chpSection = document.createElement('div');
            chpSection.style.cssText = 'grid-column: 1 / -1; margin-bottom: 2rem; background: rgba(14,165,233,0.03); border: 1px solid rgba(14,165,233,0.25); border-radius: 16px; padding: 1.5rem;';
            chpSection.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 1rem; margin-bottom: 1.25rem;">
                    <div>
                        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                            <span style="font-size: 1.25rem;">📜</span>
                            <h3 style="margin: 0; font-size: 1.25rem; font-weight: 800; color: #fff;">DARTA CHALLENGE PRO (CHP)</h3>
                            <span class="badge-allianz-chp" style="font-size: 0.72rem; font-weight: 700; padding: 2px 8px; border-radius: 6px;">Unit-Linked Multiramo</span>
                            <span style="font-size: 0.72rem; color: #38bdf8; background: rgba(14,165,233,0.12); border: 1px solid rgba(14,165,233,0.3); padding: 2px 8px; border-radius: 6px; font-weight: 700;">Data Inizio: 25/11/2024</span>
                            <span style="font-size: 0.72rem; color: #cbd5e1; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); padding: 2px 8px; border-radius: 6px; font-weight: 600;">Versato Iniziale: ~30.000 € (5k a fondo)</span>
                            <span style="font-size: 0.72rem; color: #94a3b8; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); padding: 2px 8px; border-radius: 6px;">No ISIN di Borsa</span>
                        </div>
                        <div style="font-size: 0.78rem; color: #94a3b8; margin-top: 4px;">
                            Polizza assicurativa multiramo investita il 25/11/2024. Orizzonte temporale: ~1,9 anni (CAGR: +11,4%/anno).
                        </div>
                    </div>
                    <div style="display: flex; gap: 16px; align-items: center; flex-wrap: wrap;">
                        <div style="text-align: right;">
                            <div style="font-size: 0.72rem; color: #94a3b8; text-transform: uppercase;">Valore Attuale Dossier</div>
                            <div style="font-size: 1.4rem; font-weight: 800; color: #38bdf8; font-family: var(--mono);">${formatEuro(chpVal)}</div>
                        </div>
                        <div style="text-align: right; background: rgba(16,185,129,0.1); border: 1px solid rgba(16,185,129,0.3); padding: 6px 12px; border-radius: 8px;">
                            <div style="font-size: 0.7rem; color: #10b981; font-weight: 700; text-transform: uppercase;">P&amp;L Dossier (dal 25/11/2024)</div>
                            <div style="font-size: 1.05rem; font-weight: 800; color: #10b981; font-family: var(--mono);">+${formatEuro(chpGain)} (+${chpGainPct.toFixed(2)}%)</div>
                            <span style="font-size: 0.72rem; color: #38bdf8; font-weight: 700; display: block; font-family: var(--mono);">CAGR: +${chpCagr.toFixed(1)}%/anno</span>
                        </div>
                    </div>
                </div>

                <!-- Scomposizione Macro CHP: Obbligazionario vs Azionario -->
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1rem; margin-bottom: 1.5rem;">
                    <!-- Macro Box 1: Obbligazionario -->
                    <div style="background: rgba(16,185,129,0.06); border: 1px solid rgba(16,185,129,0.25); border-radius: 12px; padding: 1rem;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                            <span class="badge-macro-bond" style="font-size: 0.75rem;">💶 Comparto Obbligazionario (29,72%)</span>
                            <strong style="color: #10b981; font-family: var(--mono); font-size: 1.15rem;">${formatEuro(chpBoVal)}</strong>
                        </div>
                        <div style="font-size: 0.78rem; color: #cbd5e1; display: flex; flex-direction: column; gap: 4px;">
                            <div style="display: flex; justify-content: space-between;">
                                <span>Capitale Investito:</span>
                                <strong style="font-family: var(--mono); color: #fff;">${formatEuro(chpBoInv)} <span style="font-size: 0.7rem; color: #94a3b8;">(~10k nom.)</span></strong>
                            </div>
                            <div style="display: flex; justify-content: space-between;">
                                <span>Rendimento Comparto:</span>
                                <strong style="font-family: var(--mono); color: #10b981;">+${formatEuro(chpBoGain)} (+${chpBoGainPct.toFixed(2)}%) <span style="color: #38bdf8; font-size: 0.72rem; font-weight: 700;">CAGR: +${chpBoCagr.toFixed(1)}%/a</span></strong>
                            </div>
                            <div style="display: flex; justify-content: space-between;">
                                <span>Linee Sottostanti:</span>
                                <span style="color: #94a3b8;">Algebris Fin. Income &bull; M&amp;G Global Float Rate HY</span>
                            </div>
                        </div>
                    </div>

                    <!-- Macro Box 2: Azionario Tematico -->
                    <div style="background: rgba(129,140,248,0.06); border: 1px solid rgba(129,140,248,0.25); border-radius: 12px; padding: 1rem;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                            <span class="badge-macro-equity" style="font-size: 0.75rem;">📈 Comparto Azionario Tematico (70,28%)</span>
                            <strong style="color: #a5b4fc; font-family: var(--mono); font-size: 1.15rem;">${formatEuro(chpEqVal)}</strong>
                        </div>
                        <div style="font-size: 0.78rem; color: #cbd5e1; display: flex; flex-direction: column; gap: 4px;">
                            <div style="display: flex; justify-content: space-between;">
                                <span>Capitale Investito:</span>
                                <strong style="font-family: var(--mono); color: #fff;">${formatEuro(chpEqInv)} <span style="font-size: 0.7rem; color: #94a3b8;">(~20k nom.)</span></strong>
                            </div>
                            <div style="display: flex; justify-content: space-between;">
                                <span>Rendimento Comparto:</span>
                                <strong style="font-family: var(--mono); color: #10b981;">+${formatEuro(chpEqGain)} (+${chpEqGainPct.toFixed(2)}%) <span style="color: #38bdf8; font-size: 0.72rem; font-weight: 700;">CAGR: +${chpEqCagr.toFixed(1)}%/a</span></strong>
                            </div>
                            <div style="display: flex; justify-content: space-between;">
                                <span>Linee Sottostanti:</span>
                                <span style="color: #94a3b8;">Metaverso &amp; AI &bull; Space &bull; Robotics &bull; Energy MLP</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Griglia 6 Linee Fondi Interni CHP -->
                <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 1rem;" id="chp-funds-grid"></div>
            `;
            containerEl.appendChild(chpSection);

            // Populate CHP Funds
            const chpFundsGrid = chpSection.querySelector('#chp-funds-grid');
            const chpAssets = chp.assets || {};
            const chpIcons = {
                chp_algebris: '💶',
                chp_mg_hy: '🛡️',
                chp_metaverso: '🥽',
                chp_space: '🚀',
                chp_robotics: '🤖',
                chp_energy: '⚡'
            };

            Object.keys(chpAssets).forEach(k => {
                const asset = chpAssets[k];
                const isBond = asset.category === 'bond';
                const icon = chpIcons[k] || (isBond ? '💶' : '📈');
                const curVal = asset.value || 0;
                const initVal = asset.invested || 0;
                const gainVal = curVal - initVal;
                const gainSign = gainVal >= 0 ? '+' : '';
                const perfPct = asset.plusMinusPct !== undefined ? asset.plusMinusPct : (initVal > 0 ? ((gainVal / initVal) * 100).toFixed(2) : '0.00');
                const cagrVal = asset.cagr !== undefined ? asset.cagr : (initVal > 0 && curVal > 0 ? ((Math.pow(curVal / initVal, 1 / 1.9165) - 1) * 100).toFixed(1) : null);
                const macroBadge = isBond
                    ? '<span class="badge-macro-bond">OBBLIGAZIONARIO</span>'
                    : '<span class="badge-macro-equity">AZIONARIO TEMATICO</span>';

                const card = document.createElement('div');
                card.className = 'asset-card';
                card.style.borderTop = isBond ? '3px solid #10b981' : '3px solid #818cf8';
                card.innerHTML = `
                    <div class="card-header" style="padding: 1rem 1.25rem; border-bottom: 1px solid rgba(255,255,255,0.06); display: flex; justify-content: space-between; align-items: flex-start;">
                        <div class="asset-meta" style="display: flex; align-items: center; gap: 10px;">
                            <div class="asset-icon" style="width: 40px; height: 40px; border-radius: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); display: flex; align-items: center; justify-content: center; font-size: 1.35rem;">
                                ${icon}
                            </div>
                            <div>
                                <h4 style="font-size: 0.95rem; font-weight: 700; color: #fff; margin: 0;">${asset.name}</h4>
                                <div style="display: flex; align-items: center; gap: 6px; margin-top: 4px;">
                                    ${macroBadge}
                                    <span style="font-size: 0.7rem; color: #94a3b8; font-family: var(--mono);">${(asset.weight || 0).toFixed(1)}% peso</span>
                                </div>
                            </div>
                        </div>
                        <div style="text-align: right;">
                            <div style="font-size: 1.2rem; font-weight: 800; color: #fff; font-family: var(--mono);">${formatEuro(curVal)}</div>
                            <span style="font-size: 0.78rem; font-weight: 700; font-family: var(--mono); color: #10b981; display: inline-block; margin-top: 2px;">
                                ${gainSign}${formatEuro(gainVal)} (${gainSign}${perfPct}%)
                            </span>
                            ${cagrVal ? `<div style="font-size: 0.72rem; font-weight: 700; color: #38bdf8; font-family: var(--mono); margin-top: 1px;">CAGR: +${Number(cagrVal).toFixed(1)}%/anno</div>` : ''}
                        </div>
                    </div>
                    <div style="padding: 0.75rem 1.25rem; display: flex; justify-content: space-between; align-items: center; background: rgba(0,0,0,0.25); font-size: 0.75rem;">
                        <div>
                            <span style="color: var(--text-dim);">Versato (25/11/2024): </span>
                            <strong style="font-family: var(--mono); color: #fff;">${formatEuro(initVal)}</strong>
                            <span style="color: #94a3b8; font-size: 0.7rem; margin-left: 4px;">(~5.000 € nom.)</span>
                        </div>
                        <div style="display: flex; gap: 8px; align-items: center;">
                            ${asset.reportUrl ? `
                                <button class="action-btn-neon btn-card-report" data-url="${asset.reportUrl}" style="padding: 3px 8px; font-size: 0.7rem; background: rgba(99,102,241,0.18); border-color: #818cf8; color: #fff; cursor: pointer;">
                                    📄 Report
                                </button>
                            ` : ''}
                            <button class="btn-card-edit-fid" data-broker="allianz" data-key="${k}" style="padding: 3px 8px; font-size: 0.7rem; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.15); border-radius: 6px; color: #fff; cursor: pointer;" title="Modifica riga">
                                ✏️
                            </button>
                        </div>
                    </div>
                `;
                chpFundsGrid.appendChild(card);
            });

            // ── DOSSIER 2: 561827 - FIDELITY (PIC) ──
            const fidGain = fidVal - fidInv;
            const fidGainPct = fidInv > 0 ? (fidGain / fidInv * 100) : 50.56;

            const fidSection = document.createElement('div');
            fidSection.style.cssText = 'grid-column: 1 / -1; margin-bottom: 2rem; background: rgba(14,165,233,0.03); border: 1px solid rgba(14,165,233,0.25); border-radius: 16px; padding: 1.5rem;';
            fidSection.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 1rem; margin-bottom: 1.25rem;">
                    <div>
                        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                            <span style="font-size: 1.25rem;">🛡️</span>
                            <h3 style="margin: 0; font-size: 1.25rem; font-weight: 800; color: #fff;">561827 - FIDELITY (PIC)</h3>
                            <span class="badge-allianz" style="font-size: 0.72rem; font-weight: 700; padding: 2px 8px; border-radius: 6px;">PIC Azionario</span>
                            <span style="font-size: 0.72rem; color: #a5b4fc; background: rgba(99,102,241,0.15); border: 1px solid rgba(99,102,241,0.3); padding: 2px 8px; border-radius: 6px; font-weight: 700;">100% AZ Globale</span>
                            <span style="font-size: 0.72rem; color: #6ee7b7; background: rgba(16,185,129,0.15); border: 1px solid rgba(16,185,129,0.3); padding: 2px 8px; border-radius: 6px; font-weight: 700;">Data Inizio: 09/05/2022</span>
                            <span style="font-size: 0.72rem; color: #e0f2fe; background: rgba(14,165,233,0.15); border: 1px solid rgba(14,165,233,0.3); padding: 2px 8px; border-radius: 6px; font-weight: 700;">Versato Iniziale: ~20.000 € (4k a fondo)</span>
                        </div>
                        <div style="font-size: 0.78rem; color: #94a3b8; margin-top: 4px;">
                            Dossier titoli SICAV Fidelity a gestione attiva investito il <strong>09/05/2022</strong>. Orizzonte temporale: <strong>~4,5 anni</strong> (CAGR: <strong>+9,6%/anno</strong>).
                        </div>
                    </div>
                    <div style="display: flex; gap: 16px; align-items: center; flex-wrap: wrap;">
                        <div style="text-align: right;">
                            <div style="font-size: 0.72rem; color: #94a3b8; text-transform: uppercase;">Valore Attuale Dossier</div>
                            <div style="font-size: 1.4rem; font-weight: 800; color: #38bdf8; font-family: var(--mono);">${formatEuro(fidVal)}</div>
                        </div>
                        <div style="text-align: right; background: rgba(16,185,129,0.1); border: 1px solid rgba(16,185,129,0.3); padding: 6px 12px; border-radius: 8px;">
                            <div style="font-size: 0.7rem; color: #10b981; font-weight: 700; text-transform: uppercase;">P&amp;L Dossier (dal 09/05/2022)</div>
                            <div style="font-size: 1.05rem; font-weight: 800; color: #10b981; font-family: var(--mono);">+${formatEuro(fidGain)} (+${fidGainPct.toFixed(2)}%)</div>
                            <div style="font-size: 0.7rem; color: #6ee7b7; font-weight: 600; text-align: right; margin-top: 2px;">CAGR: +9.6%/anno</div>
                        </div>
                    </div>
                </div>
                <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 1rem;" id="fid-funds-grid"></div>
            `;
            containerEl.appendChild(fidSection);

            // Populate Fidelity Funds
            const fidFundsGrid = fidSection.querySelector('#fid-funds-grid');
            const fidFunds = fidelity.funds || fidelity.assets || {};
            const fidIcons = {
                fid_demographics: '👥',
                fid_focus: '🎯',
                fid_technology: '💻',
                fid_thematic: '🌐',
                fid_dividend: '💰'
            };
            const cagrMap = {
                fid_demographics: '+6.6%',
                fid_focus: '+8.2%',
                fid_technology: '+18.2%',
                fid_thematic: '+9.7%',
                fid_dividend: null
            };

            Object.keys(fidFunds).forEach(k => {
                const fund = fidFunds[k];
                const icon = fidIcons[k] || '🛡️';
                const curVal = fund.marketValue || fund.value || 0;
                const initVal = fund.bookCost || fund.invested || 0;
                const gainVal = curVal - initVal;
                const gainSign = gainVal >= 0 ? '+' : '';
                const perfClass = gainVal >= 0 ? 'positive' : 'negative';
                const perfPct = fund.performancePercent !== undefined ? fund.performancePercent : (fund.plusMinusPct !== undefined ? fund.plusMinusPct : (initVal > 0 ? ((gainVal / initVal) * 100).toFixed(2) : '0.00'));
                const units = fund.units !== undefined ? fund.units : (fund.lots || 0);
                const costNav = fund.costNav !== undefined ? fund.costNav : (fund.pmc || 0);
                const currentNav = fund.currentNav !== undefined ? fund.currentNav : (fund.price || 0);
                const cagrText = cagrMap[k];
                const cagrDisplay = cagrText
                    ? `CAGR: ${cagrText}/anno`
                    : (fund.investmentDate ? `Switch: ${fund.investmentDate.split('-').reverse().join('/')}` : 'CAGR: N/D');

                const card = document.createElement('div');
                card.className = 'asset-card';
                card.style.borderTop = '3px solid #0ea5e9';
                card.innerHTML = `
                    <div class="card-header" style="padding: 1rem 1.25rem; border-bottom: 1px solid rgba(255,255,255,0.06); display: flex; justify-content: space-between; align-items: flex-start;">
                        <div class="asset-meta" style="display: flex; align-items: center; gap: 10px;">
                            <div class="asset-icon" style="width: 40px; height: 40px; border-radius: 10px; background: rgba(14,165,233,0.15); border: 1px solid rgba(14,165,233,0.3); display: flex; align-items: center; justify-content: center; font-size: 1.35rem;">
                                ${icon}
                            </div>
                            <div>
                                <h4 style="font-size: 0.95rem; font-weight: 700; color: #fff; margin: 0;">${fund.name}</h4>
                                <div style="display: flex; align-items: center; gap: 6px; margin-top: 4px; flex-wrap: wrap;">
                                    <a href="${getMarketUrl(fund.isin, k)}" target="_blank" rel="noopener noreferrer" class="isin-market-link" title="Vedi quotazione e scheda su Financial Times / Morningstar">
                                        🌐 ${fund.isin} ↗
                                    </a>
                                    <span class="badge-macro-equity">100% AZ</span>
                                </div>
                            </div>
                        </div>
                        <div style="text-align: right;">
                            <div style="font-size: 1.2rem; font-weight: 800; color: #fff; font-family: var(--mono);">${formatEuro(curVal)}</div>
                            <span class="price-perf ${perfClass}" style="font-size: 0.78rem; font-weight: 700; font-family: var(--mono); display: inline-block; padding: 2px 6px; border-radius: 4px; margin-top: 2px;">
                                ${gainSign}${formatEuro(gainVal)} (${gainSign}${perfPct}%)
                            </span>
                            <div style="font-size: 0.68rem; color: #6ee7b7; font-weight: 600; margin-top: 2px;">${cagrDisplay}</div>
                        </div>
                    </div>

                    <div class="card-stats" style="padding: 0.8rem 1.25rem; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; border-bottom: 1px solid rgba(255,255,255,0.06); background: rgba(0,0,0,0.15);">
                        <div class="c-stat">
                            <span class="c-label" style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 2px;">Quote</span>
                            <span class="c-value" style="font-size: 0.95rem; font-weight: 700; color: #fff; font-family: var(--mono);">${Number(units).toFixed(2)}</span>
                        </div>
                        <div class="c-stat">
                            <span class="c-label" style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 2px;">PMC</span>
                            <span class="c-value" style="font-size: 0.95rem; font-weight: 700; color: #fff; font-family: var(--mono);">€ ${Number(costNav).toFixed(2)}</span>
                        </div>
                        <div class="c-stat">
                            <span class="c-label" style="font-size: 0.65rem; color: var(--text-dim); text-transform: uppercase; display: block; margin-bottom: 2px;">NAV</span>
                            <span class="c-value" style="font-size: 0.95rem; font-weight: 700; color: #38bdf8; font-family: var(--mono);">€ ${Number(currentNav).toFixed(2)}</span>
                        </div>
                    </div>

                    <div style="padding: 0.75rem 1.25rem; display: flex; justify-content: space-between; align-items: center; background: rgba(0,0,0,0.25); font-size: 0.75rem;">
                        <div>
                            <span style="color: var(--text-dim);">Versato (09/05/2022): </span>
                            <strong style="font-family: var(--mono); color: #fff;">${formatEuro(initVal)}</strong>
                            <span style="color: #94a3b8; font-size: 0.7rem; margin-left: 4px;">(~4.000 € nom.)</span>
                        </div>
                        <div style="display: flex; gap: 8px; align-items: center;">
                            <a href="${getMarketUrl(fund.isin, k)}" target="_blank" rel="noopener noreferrer" class="action-btn-neon" style="padding: 3px 8px; font-size: 0.7rem; background: rgba(56,189,248,0.12); border-color: #38bdf8; color: #38bdf8; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 4px;" title="Vedi andamento reale di mercato su Financial Times / Morningstar">
                                🌐 Mercato ↗
                            </a>
                            ${fund.reportUrl ? `
                                <button class="action-btn-neon btn-card-report" data-url="${fund.reportUrl}" style="padding: 3px 8px; font-size: 0.7rem; background: rgba(99,102,241,0.18); border-color: #818cf8; color: #fff; cursor: pointer;">
                                    📄 Report
                                </button>
                            ` : ''}
                            <button class="action-btn-neon btn-card-analyze-fid" data-subtab="${k}" style="padding: 3px 8px; font-size: 0.7rem; background: rgba(14,165,233,0.15); border-color: #0ea5e9; color: #38bdf8; cursor: pointer;">
                                📈 Analizza
                            </button>
                            <button class="btn-card-edit-fid" data-broker="allianz" data-key="${k}" style="padding: 3px 8px; font-size: 0.7rem; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.15); border-radius: 6px; color: #fff; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;" title="Modifica parametri, quote, controvalore e link al report">
                                ✏️ Modifica
                            </button>
                        </div>
                    </div>
                `;
                fidFundsGrid.appendChild(card);
            });

            // ── DOSSIER 3: FONDO PENSIONE APERTO ALLIANZ INSIEME ──
            const pensionSection = document.createElement('div');
            pensionSection.style.cssText = 'grid-column: 1 / -1; margin-bottom: 2rem; background: rgba(245,158,11,0.03); border: 1px solid rgba(245,158,11,0.3); border-radius: 16px; padding: 1.5rem;';
            
            let cfoDeduction = { currentYearContributed: 0, limit: 5300, remaining: 5300, percentage: 0, nextYearTaxRefund: 0, maxPotentialTaxRefund: 2279 };
            try {
                if (typeof BankEngine !== 'undefined') {
                    const txs = BankEngine.getTransactions();
                    cfoDeduction = BankEngine.calculatePensionTaxDeduction(txs, new Date().getFullYear());
                }
            } catch (e) {
                console.warn('BankEngine deduction fetch error:', e);
            }

            // Calcolo anzianità contributiva (Adesione 11/05/2022)
            const pStartDateStr = pension.startDate || '2022-05-11';
            const pStartDate = new Date(pStartDateStr);
            const pNowDate = new Date();
            let mDiff = (pNowDate.getFullYear() - pStartDate.getFullYear()) * 12 + (pNowDate.getMonth() - pStartDate.getMonth());
            if (pNowDate.getDate() < pStartDate.getDate()) mDiff--;
            const ySeniority = Math.max(0, Math.floor(mDiff / 12));
            const mSeniority = Math.max(0, mDiff % 12);

            const pHistory = Array.isArray(pension.contributionsHistory) && pension.contributionsHistory.length > 0
                ? pension.contributionsHistory
                : [
                    { id: 'tfr_init', date: '2022-05-11T00:00:00.000Z', type: 'tfr', amount: penTfr, note: "Quota TFR complessiva conferita dall'azienda" },
                    { id: 'vol_init', date: '2022-05-11T00:00:00.000Z', type: 'voluntary', amount: penPersonal, note: 'Versamenti volontari personali deducibili IRPEF' }
                ];

            pensionSection.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 1rem; margin-bottom: 1.25rem;">
                    <div>
                        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                            <span style="font-size: 1.25rem;">🛡️</span>
                            <h3 style="margin: 0; font-size: 1.25rem; font-weight: 800; color: #fff;">FONDO PENSIONE APERTO ALLIANZ INSIEME</h3>
                            <span style="font-size: 0.72rem; font-weight: 700; padding: 2px 8px; border-radius: 6px; background: rgba(245,158,11,0.18); border: 1px solid rgba(245,158,11,0.4); color: #f59e0b;">Previdenza Complementare</span>
                            <span style="font-size: 0.72rem; color: #a5b4fc; background: rgba(99,102,241,0.15); border: 1px solid rgba(99,102,241,0.3); padding: 2px 8px; border-radius: 6px; font-weight: 700;">100% Linea Azionaria</span>
                            <span style="font-size: 0.72rem; color: #10b981; background: rgba(16,185,129,0.15); border: 1px solid rgba(16,185,129,0.3); padding: 2px 8px; border-radius: 6px; font-weight: 700;">Scudo IRPEF 43%</span>
                            <span style="font-size: 0.72rem; color: #38bdf8; background: rgba(14,165,233,0.15); border: 1px solid rgba(14,165,233,0.3); padding: 2px 8px; border-radius: 6px; font-weight: 700;" title="Data inizio iscrizione: 11/05/2022">📅 Dal 11/05/2022 (${ySeniority}a ${mSeniority}m)</span>
                        </div>
                        <div style="font-size: 0.78rem; color: #94a3b8; margin-top: 4px;">
                            Posizione Allianz Insieme: versamenti personali deducibili fino a € 5.300/anno, quota TFR conferita dall'azienda e crescita composta della linea azionaria (tassazione agevolata 9-15% a scadenza).
                        </div>
                    </div>
                    <div style="display: flex; gap: 12px; align-items: center; flex-wrap: wrap;">
                        <div style="text-align: right;">
                            <div style="font-size: 0.72rem; color: #94a3b8; text-transform: uppercase;">Valore Attuale Posizione</div>
                            <div style="font-size: 1.4rem; font-weight: 800; color: #f59e0b; font-family: var(--mono);">${formatEuro(penVal)}</div>
                        </div>
                        <div style="text-align: right; background: rgba(16,185,129,0.1); border: 1px solid rgba(16,185,129,0.3); padding: 6px 12px; border-radius: 8px;">
                            <div style="font-size: 0.7rem; color: #10b981; font-weight: 700; text-transform: uppercase;">Rendimento & Interessi Maturati</div>
                            <div style="font-size: 1.05rem; font-weight: 800; color: #10b981; font-family: var(--mono);">+${formatEuro(penInterest)} (+${penGainPct.toFixed(2)}%)</div>
                            <div style="font-size: 0.7rem; color: #38bdf8; font-weight: 600; text-align: right; margin-top: 2px;">Crescita Azionaria</div>
                        </div>
                        <div style="display: flex; gap: 8px;">
                            <button class="btn-edit-pension-allianz" style="padding: 8px 12px; font-size: 0.8rem; background: rgba(245,158,11,0.15); border: 1px solid rgba(245,158,11,0.4); color: #f59e0b; font-weight: 700; border-radius: 8px; cursor: pointer; display: flex; align-items: center; gap: 6px; transition: all 0.2s;" title="Aggiorna controvalore di mercato letto da app o estratto conto Allianz">
                                ✏️ Aggiorna Valore
                            </button>
                            <button class="btn-add-tfr-pension" style="padding: 8px 14px; font-size: 0.8rem; background: rgba(14,165,233,0.18); border: 1px solid rgba(14,165,233,0.5); color: #38bdf8; font-weight: 700; border-radius: 8px; cursor: pointer; display: flex; align-items: center; gap: 6px; transition: all 0.2s;" title="Aggiungi una quota TFR versata dall'azienda">
                                🏢 + Quota TFR
                            </button>
                            <button class="btn-toggle-pension-history" style="padding: 8px 10px; font-size: 0.8rem; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.18); color: #cbd5e1; font-weight: 600; border-radius: 8px; cursor: pointer; display: flex; align-items: center; gap: 5px;" title="Mostra lo storico dei versamenti e del TFR">
                                📜 Storico (${pHistory.length})
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Composizione del Capitale Fondo Pensione: 4 Metriche -->
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 1rem; margin-bottom: 1.25rem;">
                    <!-- Card 1: Versamenti Personali -->
                    <div style="background: rgba(99,102,241,0.06); border: 1px solid rgba(99,102,241,0.25); border-radius: 12px; padding: 1rem;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                            <span style="font-size: 0.75rem; color: #a5b4fc; font-weight: 700;">👤 Versamenti Personali</span>
                            <span style="font-size: 0.7rem; color: #10b981; font-weight: 600;">Deducibili IRPEF</span>
                        </div>
                        <div style="font-size: 1.3rem; font-weight: 800; color: #fff; font-family: var(--mono);">${formatEuro(penPersonal)}</div>
                        <div style="font-size: 0.72rem; color: #94a3b8; margin-top: 4px;">
                            Contributi volontari con deduzione fino a € 5.300/anno.
                        </div>
                    </div>

                    <!-- Card 2: TFR Conferito -->
                    <div style="background: rgba(14,165,233,0.06); border: 1px solid rgba(14,165,233,0.25); border-radius: 12px; padding: 1rem;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                            <span style="font-size: 0.75rem; color: #38bdf8; font-weight: 700;">🏢 Quota TFR Aziendale</span>
                            <span style="font-size: 0.7rem; color: #38bdf8; font-weight: 600;">Tassazione 9-15%</span>
                        </div>
                        <div style="font-size: 1.3rem; font-weight: 800; color: #fff; font-family: var(--mono);">${formatEuro(penTfr)}</div>
                        <div style="font-size: 0.72rem; color: #94a3b8; margin-top: 4px;">
                            TFR conferito periodicamente dall'azienda.
                        </div>
                    </div>

                    <!-- Card 3: Totale Base Versata -->
                    <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.12); border-radius: 12px; padding: 1rem;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                            <span style="font-size: 0.75rem; color: #cbd5e1; font-weight: 700;">💼 Totale Base Versata</span>
                            <span style="font-size: 0.7rem; color: #94a3b8; font-weight: 600;">Personale + TFR</span>
                        </div>
                        <div style="font-size: 1.3rem; font-weight: 800; color: #cbd5e1; font-family: var(--mono);">${formatEuro(penInv)}</div>
                        <div style="font-size: 0.72rem; color: #94a3b8; margin-top: 4px;">
                            Capitale effettivo immesso nel fondo previdenziale.
                        </div>
                    </div>

                    <!-- Card 4: Interessi e Rivalutazione Azionaria -->
                    <div style="background: rgba(16,185,129,0.06); border: 1px solid rgba(16,185,129,0.25); border-radius: 12px; padding: 1rem;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                            <span style="font-size: 0.75rem; color: #10b981; font-weight: 700;">📈 Rivalutazione &amp; Interessi</span>
                            <span style="font-size: 0.7rem; color: #10b981; font-weight: 600;">100% Azionario</span>
                        </div>
                        <div style="font-size: 1.3rem; font-weight: 800; color: #10b981; font-family: var(--mono);">+${formatEuro(penInterest)}</div>
                        <div style="font-size: 0.72rem; color: #94a3b8; margin-top: 4px;">
                            Ricalcolati in automatico: Valore Totale - Totale Versato.
                        </div>
                    </div>
                </div>

                <!-- Box Storico Contribuzioni e TFR (Collapsible) -->
                <div id="pension-history-drawer" style="display: none; margin-bottom: 1.25rem; background: rgba(0,0,0,0.4); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 1rem;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 8px;">
                        <strong style="color: #fff; font-size: 0.85rem; display: flex; align-items: center; gap: 6px;">
                            <span>📜</span> Cronologia Quote TFR e Versamenti Registrati
                        </strong>
                        <span style="font-size: 0.72rem; color: #94a3b8;">Totale movimenti tracciati: ${pHistory.length}</span>
                    </div>
                    <div style="overflow-x: auto;">
                        <table style="width: 100%; border-collapse: collapse; font-size: 0.8rem; text-align: left;">
                            <thead>
                                <tr style="color: #94a3b8; border-bottom: 1px solid rgba(255,255,255,0.06);">
                                    <th style="padding: 6px 8px;">Data</th>
                                    <th style="padding: 6px 8px;">Tipo</th>
                                    <th style="padding: 6px 8px; text-align: right;">Importo</th>
                                    <th style="padding: 6px 8px;">Note / Riferimento</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${pHistory.map(h => {
                                    const isTfr = h.type === 'tfr';
                                    const badgeBg = isTfr ? 'rgba(14,165,233,0.15)' : 'rgba(99,102,241,0.15)';
                                    const badgeColor = isTfr ? '#38bdf8' : '#a5b4fc';
                                    const badgeText = isTfr ? '🏢 Quota TFR' : '👤 Volontario';
                                    const dFormatted = h.date ? new Date(h.date).toLocaleDateString('it-IT') : '-';
                                    return `
                                        <tr style="border-bottom: 1px solid rgba(255,255,255,0.03);">
                                            <td style="padding: 8px; color: #cbd5e1; font-family: var(--mono);">${dFormatted}</td>
                                            <td style="padding: 8px;">
                                                <span style="padding: 2px 8px; border-radius: 4px; font-weight: 700; font-size: 0.7rem; background: ${badgeBg}; color: ${badgeColor};">
                                                    ${badgeText}
                                                </span>
                                            </td>
                                            <td style="padding: 8px; text-align: right; font-weight: 800; font-family: var(--mono); color: #fff;">
                                                +${formatEuro(h.amount)}
                                            </td>
                                            <td style="padding: 8px; color: #94a3b8; font-size: 0.75rem;">${h.note || '-'}</td>
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Box Deduzione Fiscale & Azione di Versamento Veloce -->
                <div style="background: rgba(0,0,0,0.3); border: 1px solid rgba(245,158,11,0.2); border-radius: 12px; padding: 1rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
                    <div style="flex: 1; min-width: 280px;">
                        <div style="display: flex; justify-content: space-between; font-size: 0.8rem; margin-bottom: 6px;">
                            <span style="color: #cbd5e1;">🛡️ Deduzione Fiscale ${new Date().getFullYear()} (Plafond € 5.300):</span>
                            <strong style="color: #fff; font-family: var(--mono);">${formatEuro(cfoDeduction.currentYearContributed)} / ${formatEuro(cfoDeduction.limit)}</strong>
                        </div>
                        <div style="height: 8px; background: rgba(255,255,255,0.1); border-radius: 4px; overflow: hidden; margin-bottom: 6px;">
                            <div style="width: ${cfoDeduction.percentage}%; height: 100%; background: linear-gradient(90deg, #f59e0b, #10b981);"></div>
                        </div>
                        <div style="display: flex; justify-content: space-between; font-size: 0.75rem;">
                            <span style="color: #94a3b8;">Quota residua deducibile: <strong style="color: #f59e0b; font-family: var(--mono);">${formatEuro(cfoDeduction.remaining)}</strong></span>
                            <span style="color: #10b981; font-weight: 600;">⚡ Rimborso IRPEF 43% (+${formatEuro(cfoDeduction.nextYearTaxRefund)} nel 730)</span>
                        </div>
                    </div>
                    <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
                        <button class="btn-wallet-action" data-action="TRANSFER" data-dest="w_pension_main" style="padding: 10px 16px; font-size: 0.82rem; background: linear-gradient(135deg, #f59e0b, #d97706); border: none; color: #fff; font-weight: 700; border-radius: 10px; cursor: pointer; white-space: nowrap; box-shadow: 0 4px 12px rgba(245,158,11,0.25);">
                            + Giroconto Bancario Fondo Pensione
                        </button>
                        <button class="btn-add-voluntary-pension" style="padding: 10px 14px; font-size: 0.82rem; background: rgba(99,102,241,0.15); border: 1px solid rgba(99,102,241,0.4); color: #a5b4fc; font-weight: 700; border-radius: 10px; cursor: pointer; white-space: nowrap;">
                            👤 + Registra Versamento Personale
                        </button>
                    </div>
                </div>
            `;
            containerEl.appendChild(pensionSection);

            pensionSection.querySelector('.btn-edit-pension-allianz')?.addEventListener('click', (e) => {
                e.preventDefault();
                openAllianzQuickUpdateModal('pension_fund');
            });

            pensionSection.querySelector('.btn-add-tfr-pension')?.addEventListener('click', (e) => {
                e.preventDefault();
                openPensionContributionModal('tfr');
            });

            pensionSection.querySelector('.btn-add-voluntary-pension')?.addEventListener('click', (e) => {
                e.preventDefault();
                openPensionContributionModal('voluntary');
            });

            pensionSection.querySelector('.btn-toggle-pension-history')?.addEventListener('click', (e) => {
                e.preventDefault();
                const drawer = pensionSection.querySelector('#pension-history-drawer');
                if (drawer) {
                    drawer.style.display = drawer.style.display === 'none' ? 'block' : 'none';
                }
            });

            pensionSection.querySelector('.btn-wallet-action')?.addEventListener('click', (e) => {
                e.preventDefault();
                openBankModal('TRANSFER', 'w_bpm_main', 'w_pension_main');
            });

            containerEl.querySelectorAll('.btn-card-analyze-fid').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const subtab = btn.dataset.subtab;
                    switchTrendSubtab(subtab);
                    document.querySelector('.sidebar-nav li[data-tab="trend"]')?.click();
                });
            });

            containerEl.querySelectorAll('.btn-card-report').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    window.open(btn.dataset.url, '_blank');
                });
            });

            containerEl.querySelectorAll('.btn-card-edit-fid').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    openEditInvestmentModal('allianz', btn.dataset.key);
                });
            });
        }

        renderMainInvestmentsTable = function(portfolio, market) {
            const tbody = document.getElementById('main-investments-tbody');
            const countBadge = document.getElementById('main-investments-count');
            if (!tbody) return;

            const bpmPort = portfolio?.bpm || portfolio || {};
            const trPort = portfolio?.traderepublic || {};
            const btpPort = portfolio?.btp || {};
            const allianzPort = portfolio?.allianz || {};

            const items = [];

            // 1. BPM assets
            ['equity', 'bond', 'gold'].forEach(a => {
                const assetObj = bpmPort[a];
                if (assetObj && (assetObj.lots > 0 || a === 'equity' || a === 'bond' || a === 'gold')) {
                    const lots = parseFloat(assetObj.lots || 0);
                    const pmc = parseFloat(assetObj.pmc || 0);
                    const isin = (assetObj.isin && assetObj.isin !== 'N/A') ? assetObj.isin : (a === 'equity' ? 'IE00BK5BQT80' : a === 'bond' ? 'IE00BDBRDM35' : 'IE00B4ND3602');
                    const price = getAssetPrice(bpmPort, a, market);
                    const curVal = lots * price;
                    const costVal = lots * pmc;
                    const pnl = curVal - costVal;
                    const pnlPct = costVal > 0 ? (pnl / costVal * 100) : 0;
                    const name = a === 'equity' ? 'Azionario Globale (VWCE)' : a === 'bond' ? 'Obbligazionario Globale (AGGH)' : 'Oro Fisico (SGLD)';
                    const icon = a === 'equity' ? '🌐' : a === 'bond' ? '💶' : '🪙';
                    const assetClass = a === 'equity' ? 'Azionario UCITS' : a === 'bond' ? 'Obbligazionario UCITS' : 'Materie Prime ETC';

                    items.push({
                        brokerKey: 'bpm',
                        brokerName: 'BPM',
                        badgeClass: 'badge-bpm',
                        assetKey: a,
                        name,
                        icon,
                        assetClass,
                        isin,
                        lots,
                        formattedLots: formatLots(lots),
                        pmc,
                        price,
                        value: curVal,
                        pnlVal: pnl,
                        pnlPct,
                        pnlSign: pnl >= 0 ? '+' : '',
                        pnlClass: pnl >= 0 ? 'positive' : 'negative',
                        reportUrl: assetObj.reportUrl || null,
                        notes: assetObj.note || ''
                    });
                }
            });

            // 2. Trade Republic assets
            ['equity', 'smallcap', 'dividend', 'scv_us', 'scv_eu', 'bond', 'gold'].forEach(a => {
                const assetObj = trPort[a];
                if (assetObj && (assetObj.lots > 0 || a === 'dividend' || a === 'scv_us' || a === 'scv_eu')) {
                    const lots = parseFloat(assetObj.lots || 0);
                    const pmc = parseFloat(assetObj.pmc || 0);
                    const isin = (assetObj.isin && assetObj.isin !== 'N/A') ? assetObj.isin : (a === 'smallcap' ? 'IE000VAHT5T0' : a === 'equity' ? 'IE00BK5BQT80' : a === 'dividend' ? 'IE00BK5BR626' : a === 'scv_us' ? 'IE00BSPLC413' : a === 'scv_eu' ? 'IE00BSPLC298' : a === 'bond' ? 'IE00BDBRDM35' : 'IE00B4ND3602');
                    const price = getAssetPrice(trPort, a, market);
                    const curVal = lots * price;
                    const costVal = lots * pmc;
                    const pnl = curVal - costVal;
                    const pnlPct = costVal > 0 ? (pnl / costVal * 100) : 0;
                    let name = a === 'smallcap' ? 'Vanguard FTSE Global All-Cap (VALL)' : a === 'equity' ? 'Azionario Globale (VWCE - Saveback)' : a === 'dividend' ? 'Vanguard All-World High Dividend (VHYA)' : a === 'scv_us' ? 'SPDR MSCI USA Small Cap Value (ZPRV)' : a === 'scv_eu' ? 'SPDR MSCI Europe Small Cap Value (ZPRX)' : a === 'bond' ? 'Obbligazionario (AGGH)' : 'Oro Fisico (SGLD)';
                    let icon = (a === 'smallcap' || a === 'equity') ? '🌐' : a === 'dividend' ? '💰' : a === 'scv_us' ? '🇺🇸' : a === 'scv_eu' ? '🇪🇺' : a === 'bond' ? '💶' : '🪙';
                    let assetClass = (a === 'smallcap' || a === 'equity') ? 'Azionario All-Cap' : a === 'dividend' ? 'Azionario High Dividend' : a === 'scv_us' ? 'Small Cap Value USA' : a === 'scv_eu' ? 'Small Cap Value Europa' : a === 'bond' ? 'Obbligazionario UCITS' : 'Materie Prime ETC';

                    items.push({
                        brokerKey: 'traderepublic',
                        brokerName: 'Trade Republic',
                        badgeClass: 'badge-tr',
                        assetKey: a,
                        name,
                        icon,
                        assetClass,
                        isin,
                        lots,
                        formattedLots: formatLots(lots),
                        pmc,
                        price,
                        value: curVal,
                        pnlVal: pnl,
                        pnlPct,
                        pnlSign: pnl >= 0 ? '+' : '',
                        pnlClass: pnl >= 0 ? 'positive' : 'negative',
                        reportUrl: assetObj.reportUrl || null,
                        notes: assetObj.note || ''
                    });
                }
            });

            // 3. BTP assets
            const btpItems = btpPort?.items || {};
            const btpKeys = Object.keys(btpItems);
            if (btpKeys.length > 0) {
                btpKeys.forEach(bk => {
                    const b = btpItems[bk];
                    const nom = parseFloat(b.nominal || 0);
                    if (nom > 0) {
                        items.push({
                            brokerKey: 'btp',
                            brokerName: 'BTP Tesoro',
                            badgeClass: 'badge-btp',
                            assetKey: bk,
                            name: b.name || bk,
                            icon: '🇮🇹',
                            assetClass: `Titolo di Stato Step-Up (${b.maturity || 'Scadenza'})`,
                            isin: b.isin || 'N/A',
                            lots: nom,
                            formattedLots: formatEuro(nom),
                            pmc: 100.0,
                            price: 100.0,
                            value: nom,
                            pnlVal: 0,
                            pnlPct: 0,
                            pnlSign: '',
                            pnlClass: 'positive',
                            reportUrl: b.reportUrl || `https://www.borsaitaliana.it/borsa/obbligazioni/mot/btp/scheda/${b.isin}.html`,
                            notes: b.note || `Cedola trimestrale netta: ${b.couponNet || ''}`
                        });
                    }
                });
            }

            // 4. Allianz Fidelity funds (Dossier 561827 - PIC)
            const fidelityFunds = allianzPort?.fidelity?.funds || allianzPort?.fidelity?.assets || {};
            const fidIcons = {
                fid_demographics: '👥',
                fid_focus: '🎯',
                fid_technology: '💻',
                fid_thematic: '🌐',
                fid_dividend: '💰'
            };

            Object.keys(fidelityFunds).forEach(fk => {
                const f = fidelityFunds[fk];
                const units = parseFloat(f.units !== undefined ? f.units : (f.lots || 0));
                const costNav = parseFloat(f.costNav !== undefined ? f.costNav : (f.pmc || 0));
                const currentNav = parseFloat(f.currentNav !== undefined ? f.currentNav : (f.price || 0));
                const curVal = parseFloat(f.marketValue !== undefined ? f.marketValue : (f.value || (units * currentNav)));
                const costVal = parseFloat(f.bookCost !== undefined ? f.bookCost : (f.invested || (units * costNav)));
                const pnl = curVal - costVal;
                const pnlPct = costVal > 0 ? (pnl / costVal * 100) : (f.performancePercent || f.plusMinusPct || 0);

                items.push({
                    brokerKey: 'allianz',
                    brokerName: 'Allianz (Fidelity)',
                    badgeClass: 'badge-allianz',
                    assetKey: fk,
                    name: f.name || fk,
                    icon: fidIcons[fk] || '🛡️',
                    assetClass: 'Fondo Comune Globale • <span class="badge-macro-equity">AZIONARIO</span>',
                    isin: f.isin || 'N/A',
                    lots: units,
                    formattedLots: formatLots(units),
                    pmc: costNav,
                    price: currentNav,
                    value: curVal,
                    pnlVal: pnl,
                    pnlPct,
                    pnlSign: pnl >= 0 ? '+' : '',
                    pnlClass: pnl >= 0 ? 'positive' : 'negative',
                    reportUrl: f.reportUrl || null,
                    notes: f.note || f.notes || 'Dossier Allianz 561827 - PIC'
                });
            });

            // 5. Allianz Darta Challenge Pro funds (Multiramo CHP - No ISIN di Borsa)
            const chpFunds = allianzPort?.challenge_pro?.assets || {};
            const chpIcons = {
                chp_algebris: '💶',
                chp_mg_hy: '🛡️',
                chp_metaverso: '🥽',
                chp_space: '🚀',
                chp_robotics: '🤖',
                chp_energy: '⚡'
            };

            Object.keys(chpFunds).forEach(ck => {
                const f = chpFunds[ck];
                const curVal = parseFloat(f.value || 0);
                const costVal = parseFloat(f.invested || 0);
                const pnl = curVal - costVal;
                const pnlPct = costVal > 0 ? (pnl / costVal * 100) : (f.plusMinusPct || 0);
                const isBond = f.category === 'bond';
                const macroLabel = isBond ? 'OBBLIGAZIONARIO' : 'AZIONARIO';
                const macroBadgeClass = isBond ? 'badge-macro-bond' : 'badge-macro-equity';

                items.push({
                    brokerKey: 'allianz',
                    brokerName: 'Allianz (Darta CHP)',
                    badgeClass: 'badge-allianz-chp',
                    assetKey: ck,
                    name: f.name || ck,
                    icon: chpIcons[ck] || (isBond ? '💶' : '📈'),
                    assetClass: `${f.assetClass || 'Fondo Unit-Linked'} • <span class="${macroBadgeClass}">${macroLabel}</span>`,
                    isin: 'Unit-Linked (No ISIN)',
                    lots: 1,
                    formattedLots: `${(f.weight || 0).toFixed(1)}% peso`,
                    pmc: costVal,
                    price: curVal,
                    value: curVal,
                    pnlVal: pnl,
                    pnlPct,
                    pnlSign: pnl >= 0 ? '+' : '',
                    pnlClass: pnl >= 0 ? 'positive' : 'negative',
                    reportUrl: f.reportUrl || null,
                    notes: f.notes || f.note || `Polizza Multiramo Darta Challenge Pro (${macroLabel})`
                });
            });

            if (countBadge) {
                countBadge.textContent = `${items.length} Strumenti Attivi`;
            }

            if (items.length === 0) {
                tbody.innerHTML = `<tr><td colspan="10" style="text-align: center; padding: 20px; color: var(--text-dim);">Nessun investimento registrato.</td></tr>`;
                return;
            }

            tbody.innerHTML = items.map(item => `
                <tr class="investment-row" data-broker="${item.brokerKey}" data-asset-key="${item.assetKey}" style="cursor: pointer;">
                    <td>
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <span style="font-size: 1.3rem;">${item.icon}</span>
                            <div>
                                <div style="font-weight: 700; color: #fff; font-size: 0.92rem;">${item.name}</div>
                                <div style="font-size: 0.72rem; color: var(--text-dim); margin-top: 2px;">${item.assetClass}</div>
                            </div>
                        </div>
                    </td>
                    <td>
                        <span class="broker-badge ${item.badgeClass}">${item.brokerName}</span>
                    </td>
                    <td style="font-family: var(--mono); font-size: 0.78rem;">
                        ${item.isin && item.isin !== 'N/A' && !item.isin.includes('No ISIN') ? `
                            <a href="${getMarketUrl(item.isin, item.assetKey)}" target="_blank" rel="noopener noreferrer" class="isin-market-link" title="Vedi andamento e quotazione di mercato (${item.isin})">
                                🌐 ${item.isin} ↗
                            </a>
                        ` : `<span style="color:#94a3b8;">${item.isin}</span>`}
                    </td>
                    <td style="text-align: right; font-family: var(--mono); font-weight: 700; color: #fff;">
                        ${item.formattedLots}
                    </td>
                    <td style="text-align: right; font-family: var(--mono); color: #cbd5e1;">
                        ${formatEuro(item.pmc)}
                    </td>
                    <td style="text-align: right; font-family: var(--mono); color: #818cf8; font-weight: 700;">
                        ${formatEuro(item.price)}
                    </td>
                    <td style="text-align: right; font-family: var(--mono); font-weight: 800; color: #fff; font-size: 0.95rem;">
                        ${formatEuro(item.value)}
                    </td>
                    <td style="text-align: right; font-family: var(--mono); font-weight: 700;" class="${item.pnlClass}">
                        ${item.pnlSign}${formatEuro(item.pnlVal)}
                        <span style="font-size: 0.75rem; display: block; opacity: 0.9;">(${item.pnlSign}${item.pnlPct.toFixed(2)}%)</span>
                    </td>
                    <td style="text-align: center;">
                        ${item.reportUrl ? `
                            <button class="report-link-icon-btn btn-table-report" data-url="${item.reportUrl}" title="Apri Report / Rendiconto (${item.reportUrl})" style="cursor: pointer; background: rgba(99,102,241,0.2); border: 1px solid #818cf8; color: #fff; border-radius: 6px; padding: 4px 8px; font-size: 0.9rem; transition: all 0.2s;">
                                📄
                            </button>
                        ` : `
                            <span style="opacity: 0.25; font-size: 0.9rem;" title="Nessun report allegato. Clicca la riga per inserire un link.">📄</span>
                        `}
                    </td>
                    <td style="text-align: center;">
                        <button class="btn-table-edit" data-broker="${item.brokerKey}" data-asset-key="${item.assetKey}" title="Modifica parametri dell'investimento" style="cursor: pointer; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.15); border-radius: 6px; color: #fff; padding: 4px 8px; font-size: 0.85rem;">
                            ✏️
                        </button>
                    </td>
                </tr>
            `).join('');

            // Listeners for rows and buttons
            tbody.querySelectorAll('.isin-market-link').forEach(link => {
                link.addEventListener('click', (e) => {
                    e.stopPropagation();
                });
            });

            tbody.querySelectorAll('.btn-table-report').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    window.open(btn.dataset.url, '_blank');
                });
            });

            tbody.querySelectorAll('.btn-table-edit').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    openEditInvestmentModal(btn.dataset.broker, btn.dataset.assetKey);
                });
            });

            tbody.querySelectorAll('.investment-row').forEach(row => {
                row.addEventListener('click', (e) => {
                    if (e.target.closest('a, button')) return;
                    openEditInvestmentModal(row.dataset.broker, row.dataset.assetKey);
                });
            });

            const quickAllianzBtn = document.getElementById('btn-quick-update-allianz-main');
            if (quickAllianzBtn && !quickAllianzBtn.dataset.wired) {
                quickAllianzBtn.dataset.wired = 'true';
                quickAllianzBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    openAllianzQuickUpdateModal('fidelity');
                });
            }
        }

        renderBrokerSection(bpmPort, dom.assetsGridBpm, dom.bpmSummaryBar, 'bpm');
        renderBrokerSection(trPort, dom.assetsGridTr, dom.trSummaryBar, 'traderepublic');
        renderBtpDashboardSection(portfolio.btp, dom.assetsGridBtp, dom.btpSummaryBar);
        renderAllianzDashboardSection(portfolio.allianz, dom.assetsGridAllianz, dom.allianzSummaryBar);
        renderMainInvestmentsTable(portfolio, market);

        renderDashboardAccountsSummary();

        updateHeaderInfo(portfolio, market);
        renderAllocationBalance(portfolio, market);
    }

    function refreshAccountDependentDashboard() {
        if (!portfolioData || !currentMarketData) return;
        updateHeaderInfo(portfolioData, currentMarketData);
        renderDashboardAccountsSummary();
    }

    function renderAccountIcon(icon) {
        if (!icon) return '💳';
        if (typeof icon === 'string') {
            if (icon.includes('building') || icon.includes('bank') || icon.includes('bpm')) return '🏛️';
            if (icon.includes('credit-card') || icon.includes('card')) return '💳';
            if (icon.includes('chart') || icon.includes('trade') || icon.includes('broker')) return '📈';
            if (icon.includes('shield') || icon.includes('piggy') || icon.includes('pension')) return '🛡️';
            if (icon.startsWith('fa-') || icon.startsWith('fa ')) return '💳';
        }
        return icon;
    }

    function renderDashboardAccountsSummary() {
        const container = document.getElementById('dashboard-accounts-summary-content');
        if (!container) return;

        const accounts = BankEngine.getAllAccountsRaw();
        const allBankTxs = BankEngine.getTransactions();

        let cardsHtml = '';
        accounts.forEach(acc => {
            // Escludi enti previdenziali / fondo pensione: la sezione riguarda solo conti bancari e liquidità disponibile
            if (acc.institutionType === 'PENSION' || acc.id === 'acc_pension') return;

            const accIcon = renderAccountIcon(acc.icon);
            acc.wallets.forEach(w => {
                const isPension = w.id === 'w_pension_main' || w.type === WalletTypes.PENSION_FUND;
                if (isPension) return;

                const isCreditCard = w.type === WalletTypes.CREDIT_CARD;
                const displayBalance = w.balance;
                const ccInfo = isCreditCard ? calculateCreditCardStatements(w, allBankTxs) : null;
                const ccSplitHtml = isCreditCard && ccInfo && ccInfo.unpaidStatements.length > 0
                    ? `<div style="margin-top:6px; padding-top:6px; border-top:1px dashed rgba(236,72,153,0.22); display:flex; flex-direction:column; gap:3px;">
                        ${ccInfo.unpaidStatements.map(st => `
                            <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.68rem;">
                                <span style="color:${st.status === 'OPEN' ? '#7dd3fc' : '#f9a8d4'};">${st.status === 'OPEN' ? '📅' : '⏳'} Addebito ${st.debitDateCompact} (${st.monthShortLabel})</span>
                                <strong style="color:#ef4444; font-family:var(--mono);">-${formatEuro(st.remainingDebt)}</strong>
                            </div>
                        `).join('')}
                    </div>`
                    : '';
                cardsHtml += `
                    <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-left: 3px solid ${acc.color}; border-radius: 12px; padding: 12px 16px; display: flex; flex-direction: column; justify-content: space-between;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
                            <span style="font-size: 0.8rem; font-weight: 600; color: #fff; display:flex; align-items:center; gap: 6px;">
                                <span style="font-size: 1rem;">${accIcon}</span> ${w.name}
                            </span>
                            <span style="font-size:0.68rem; color:var(--text-dim); font-weight:600;">${acc.name}</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:baseline;">
                            <strong style="font-size: 1.15rem; color: ${displayBalance < 0 ? '#ef4444' : acc.color}; font-family: var(--mono);">${formatEuro(displayBalance)}</strong>
                            ${isCreditCard ? '<span style="font-size:0.65rem; color:#ec4899;">Addebito auto il 15</span>' : w.interestRate > 0 ? `<span style="font-size:0.65rem; color:#10b981;">${w.interestRate}% annuo</span>` : ''}
                        </div>
                        ${ccSplitHtml}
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

    // ── Bilanciamento Portafoglio (Modello Target 60% Azioni [39% Core + 9% VHYA + 6% ZPRV + 6% ZPRX] - 35% Bond - 5% Oro) ──
    const ALLOCATION_TARGETS = {
        equity:    { label: 'Azionario Core (VALL/VWCE)', short: 'EQ',   color: '#6366f1', target: 0.39 },
        smallcap:  { label: 'Global All-Cap (VALL)',      short: 'AC',   color: '#10b981', target: 0.00 },
        dividend:  { label: 'High Dividend (VHYA)',       short: 'DIV',  color: '#14b8a6', target: 0.09 },
        scv_us:    { label: 'USA Small Cap Value (ZPRV)', short: 'ZPRV', color: '#f43f5e', target: 0.06 },
        scv_eu:    { label: 'EU Small Cap Value (ZPRX)',  short: 'ZPRX', color: '#a855f7', target: 0.06 },
        bond:      { label: 'Obbligazionario (AGGH)',     short: 'BO',   color: '#06b6d4', target: 0.35 },
        gold:      { label: 'Oro Fisico (SGLD)',          short: 'GO',   color: '#f59e0b', target: 0.05 },
        overnight: { label: 'Overnight',                  short: 'OV',   color: '#8b5cf6', target: 0.00 }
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

        // Includi anche eventuale valore smallcap residuo nel calcolo azionario
        const smallcapExtra = (!allowedAssets.includes('smallcap') && port.smallcap?.lots)
            ? ((port.smallcap.lots || 0) * getAssetPrice(port, 'smallcap', market))
            : 0;
        total += smallcapExtra;

        if (totalEl) totalEl.textContent = `Totale: ${formatEuro(total)}`;
        const calcTotal = total || 1;

        const items = allowedAssets.map(a => {
            let lots = port[a]?.lots || 0;
            let price = getAssetPrice(port, a, market);
            let val = lots * price;
            if (a === 'equity') val += smallcapExtra;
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
        const trPort = portfolio.traderepublic || { equity: {lots:0}, smallcap: {lots:0}, dividend: {lots:0}, scv_us: {lots:0}, scv_eu: {lots:0}, bond: {lots:0}, gold: {lots:0}, overnight: {lots:0}, cash:0 };

        // 1. Render BPM (Target 60% Azioni VWCE / 35% Bond AGGH / 5% Oro SGLN)
        renderSingleBrokerBalance(bpmPort, market, {
            totalEl: document.getElementById('balance-bpm-total') || document.getElementById('balance-total-value'),
            barEl: document.getElementById('balance-bpm-bar') || document.getElementById('balance-stacked-bar'),
            legendEl: document.getElementById('balance-bpm-legend') || document.getElementById('balance-legend'),
            vsTargetEl: document.getElementById('balance-bpm-vs-target') || document.getElementById('balance-vs-target'),
            targets: { equity: 0.60, bond: 0.35, gold: 0.05 },
            allowedAssets: ['equity', 'bond', 'gold'],
            defaultAssetNames: { equity: 'Azionario (VWCE)', bond: 'Obbligazionario (AGGH)', gold: 'Oro Fisico (SGLN)' }
        });

        // 2. Render Trade Republic (100% Azionario PAC: 65% VALL / 15% VHYA / 10% ZPRV / 10% ZPRX · AGGH/SGLD target 0%)
        renderSingleBrokerBalance(trPort, market, {
            totalEl: document.getElementById('balance-tr-total'),
            barEl: document.getElementById('balance-tr-bar'),
            legendEl: document.getElementById('balance-tr-legend'),
            vsTargetEl: document.getElementById('balance-tr-vs-target'),
            targets: { equity: 0.65, dividend: 0.15, scv_us: 0.10, scv_eu: 0.10, bond: 0.00, gold: 0.00 },
            allowedAssets: ['equity', 'dividend', 'scv_us', 'scv_eu', 'bond', 'gold'],
            defaultAssetNames: { equity: 'Core Globale (VALL)', dividend: 'High Dividend (VHYA)', scv_us: 'USA Small Cap Value (ZPRV)', scv_eu: 'EU Small Cap Value (ZPRX)', bond: 'Obbligazionario residuo (AGGH)', gold: 'Oro Fisico (SGLD)' }
        });

        // 3. Render Bilanciamento Globale Consolidato (BPM + Trade Republic + BTP + Allianz)
        const globalDecomposed = getDecomposedGlobalAssets(portfolio, market);
        const globalTotal = globalDecomposed.totalInvested || 1;
        
        const globalConfig = {
            totalEl: document.getElementById('balance-global-total'),
            barEl: document.getElementById('balance-global-bar'),
            legendEl: document.getElementById('balance-global-legend'),
            vsTargetEl: document.getElementById('balance-global-vs-target'),
            targets: { equity: 0.60, bond: 0.35, gold: 0.05 },
            allowedAssets: ['equity', 'bond', 'gold'],
            defaultAssetNames: { equity: 'Azionario Totale (60%)', bond: 'Obbligazionario (AGGH + BTP)', gold: 'Oro Fisico (SGLD)' }
        };

        if (globalConfig.barEl && globalConfig.legendEl) {
            if (globalConfig.totalEl) globalConfig.totalEl.textContent = `Totale: ${formatEuro(globalDecomposed.totalInvested)}`;

            // Stacked bar suddivisa su Azionario Core/Allianz, VHYA, ZPRV, ZPRX, BTP Valore, AGGH, Allianz CHP Obbl. e Oro
            const decomposedBarItems = [
                { id: 'equity', val: (globalDecomposed.coreEquity || 0) + (globalDecomposed.allianzEquity || 0), label: 'Azionario Core (VALL/VWCE + Allianz)', color: '#6366f1' },
                { id: 'dividend', val: globalDecomposed.dividend || 0, label: 'High Dividend (VHYA)', color: '#14b8a6' },
                { id: 'scv_us', val: globalDecomposed.scv_us || 0, label: 'USA Small Cap Value (ZPRV)', color: '#f43f5e' },
                { id: 'scv_eu', val: globalDecomposed.scv_eu || 0, label: 'EU Small Cap Value (ZPRX)', color: '#a855f7' },
                { id: 'btp', val: globalDecomposed.btp, label: 'BTP Valore (Nominale)', color: '#f59e0b' },
                { id: 'bondEtf', val: globalDecomposed.bondEtf, label: 'Obbligazionario (AGGH)', color: '#06b6d4' },
                { id: 'allianzBond', val: globalDecomposed.allianzBond || 0, label: 'Allianz CHP (Obbl.)', color: '#10b981' },
                { id: 'gold', val: globalDecomposed.gold, label: 'Oro Fisico (SGLD)', color: '#eab308' }
            ];

            globalConfig.barEl.innerHTML = decomposedBarItems.map(item => {
                const pct = (item.val / globalTotal) * 100;
                const pct100 = pct.toFixed(1);
                if (pct < 0.1) return '';
                return `<div class="bar-segment" style="width: ${pct100}%; background-color: ${item.color};" title="${item.label}: ${formatEuro(item.val)} (${pct100}%)"></div>`;
            }).join('');

            // Legenda con ripartizione chiara e trasparente
            const legendItems = [
                { id: 'equity', label: 'Azionario Totale (VALL/VWCE + VHYA + ZPRV + ZPRX + Allianz)', val: globalDecomposed.equity, pct: (globalDecomposed.equity / globalTotal) * 100, color: '#6366f1', detail: `(Core+Allianz ${((((globalDecomposed.coreEquity||0)+(globalDecomposed.allianzEquity||0))/globalTotal)*100).toFixed(1)}% · VHYA ${(((globalDecomposed.dividend||0)/globalTotal)*100).toFixed(1)}% · ZPRV ${(((globalDecomposed.scv_us||0)/globalTotal)*100).toFixed(1)}% · ZPRX ${(((globalDecomposed.scv_eu||0)/globalTotal)*100).toFixed(1)}%)` },
                { id: 'bond', label: 'Obbligazionario Totale (BTP + AGGH + Allianz CHP)', val: globalDecomposed.bond, pct: (globalDecomposed.bond / globalTotal) * 100, color: '#06b6d4', detail: `(BTP ${((globalDecomposed.btp/globalTotal)*100).toFixed(1)}% + AGGH ${((globalDecomposed.bondEtf/globalTotal)*100).toFixed(1)}% + Allianz ${(((globalDecomposed.allianzBond||0)/globalTotal)*100).toFixed(1)}%)` },
                { id: 'gold', label: 'Oro Fisico (SGLD)', val: globalDecomposed.gold, pct: (globalDecomposed.gold / globalTotal) * 100, color: '#eab308' }
            ];

            globalConfig.legendEl.innerHTML = legendItems.map(item => {
                const pct100 = item.pct.toFixed(1);
                return `
                    <div class="legend-item-pill">
                        <span class="legend-dot" style="background-color: ${item.color};"></span>
                        <span class="legend-name">${item.label} ${item.detail ? `<span style="font-size:0.75rem; color:var(--text-muted); font-weight:400;">${item.detail}</span>` : ''}</span>
                        <span class="legend-val">${formatEuro(item.val)}</span>
                        <span class="legend-pct">${pct100}%</span>
                    </div>
                `;
            }).join('');

            if (globalConfig.vsTargetEl) {
                const vsTargetItems = [
                    { id: 'equity', label: 'Azionario Totale (VALL/VWCE + VHYA + ZPRV + ZPRX + Allianz)', pct: globalDecomposed.equity / globalTotal, target: 0.60, color: '#6366f1', note: `Target azionario 60%: Core 39% · VHYA 9% · ZPRV 6% · ZPRX 6%` },
                    { id: 'bond', label: 'Obbligazionario Totale (BTP + AGGH + Allianz)', pct: globalDecomposed.bond / globalTotal, target: 0.35, color: '#06b6d4', note: `di cui BTP ${((globalDecomposed.btp/globalTotal)*100).toFixed(1)}%, AGGH ${((globalDecomposed.bondEtf/globalTotal)*100).toFixed(1)}%, Allianz ${(((globalDecomposed.allianzBond||0)/globalTotal)*100).toFixed(1)}%` },
                    { id: 'gold', label: 'Oro Fisico (SGLD)', pct: globalDecomposed.gold / globalTotal, target: 0.05, color: '#eab308' }
                ];

                globalConfig.vsTargetEl.innerHTML = vsTargetItems.map(item => {
                    const actualPct = (item.pct * 100).toFixed(1);
                    const targetPct = (item.target * 100).toFixed(1);
                    const diff      = (item.pct - item.target) * 100;
                    const diffEuro  = (item.pct - item.target) * globalTotal;
                    const diffEuroSign = diffEuro >= 0 ? '+' : '';
                    const diffStr   = (diff >= 0 ? '+' : '') + diff.toFixed(1) + '%';
                    const statusCls = Math.abs(diff) <= 3 ? 'neutral' : diff > 0 ? 'positive' : 'negative';

                    return `
                        <div class="vs-target-row">
                            <span class="vs-name">${item.label} ${item.note ? `<span style="font-size:0.72rem; color:var(--text-dim); display:block; font-weight:400;">${item.note}</span>` : ''}</span>
                            <div class="vs-bar-track">
                                <div class="vs-bar-actual" style="width: ${Math.min(100, actualPct)}%; background: ${item.color};"></div>
                                <div class="vs-target-line" style="left: ${Math.min(100, targetPct)}%;" title="Target: ${targetPct}%"></div>
                            </div>
                            <span class="vs-nums">${actualPct}% / target ${targetPct}%</span>
                            <span class="vs-diff ${statusCls}">${diffStr} (${diffEuroSign}${formatEuro(diffEuro)})</span>
                        </div>
                    `;
                }).join('');

                const pfValNote = Number(portfolioData?.allianz?.pension_fund?.totalValue) || 44300;
                globalConfig.vsTargetEl.innerHTML += `
                    <div style="margin-top: 10px; padding: 8px 12px; background: rgba(245,158,11,0.06); border: 1px solid rgba(245,158,11,0.25); border-radius: 8px; font-size: 0.75rem; color: #cbd5e1; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px;">
                        <span>🛡️ <strong>Previdenza Complementare:</strong> Il Fondo Pensione Allianz Insieme (${formatEuro(pfValNote)}) è investito al 100% sulla linea azionaria e costituisce il pilastro a lungo termine.</span>
                        <span style="color: #f59e0b; font-weight: 700; font-family: var(--mono);">${formatEuro(pfValNote)} (100% Az.)</span>
                    </div>
                `;
            }
        }
    }

    // ── VISTA GESTIONE CONTI BANCARI (Oeconomia Integrated) ──
    function renderAccountsView() {
        const container = document.getElementById('accounts-page-content');
        if (!container) return;

        BankEngine.applyDueRecurringFees();
        BankEngine.applyDueCreditCardSettlements();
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

        // Calcolo PAC nel periodo selezionato (con fallback su portfolioData.history se non presente tra i movimenti bancari)
        let pacInvestedForPeriod = cashFlow.totalPac || 0;
        if (pacInvestedForPeriod === 0) {
            const pacHistoryList = portfolioData?.history || portfolioData?.portfolio?.history || [];
            pacHistoryList.forEach(h => {
                if (h.date) {
                    const hDate = new Date(h.date);
                    const yearMatch = String(hDate.getFullYear()) === selectedAccountsYear;
                    const monthMatch = selectedAccountsMonth === 'all' || String(hDate.getMonth() + 1) === selectedAccountsMonth;
                    if (yearMatch && monthMatch) {
                        pacInvestedForPeriod += (h.totalAmount || 0);
                    }
                }
            });
        }

        // Calcolo Fondo Pensione nel periodo selezionato (mensile se selezionato il mese, annuale se Tutti i Mesi)
        const pensionContributedForPeriod = selectedAccountsMonth === 'all' 
            ? pension.currentYearContributed 
            : (cashFlow.totalPension || 0);

function renderIcon(icon) {
    return renderAccountIcon(icon);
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
        const pfData = portfolioData?.allianz?.pension_fund || {};
        const pensionFundMarketVal = Number(pfData.totalValue) || 44300;

        accounts.forEach(acc => {
            acc.wallets.forEach(w => {
                const isPension = w.id === 'w_pension_main' || w.type === WalletTypes.PENSION_FUND;
                const isCreditCard = w.type === WalletTypes.CREDIT_CARD;
                const displayBalance = isPension ? pensionFundMarketVal : w.balance;
                const ccRecap = isCreditCard ? calculateCreditCardStatements(w, transactions) : null;
                const ccBreakdownLine = isCreditCard && ccRecap && ccRecap.unpaidStatements.length > 0
                    ? `<div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:4px;">
                        ${ccRecap.unpaidStatements.map(st => `
                            <span style="font-size:0.63rem; padding:2px 6px; border-radius:4px; background:${st.status === 'OPEN' ? 'rgba(56,189,248,0.12)' : 'rgba(236,72,153,0.16)'}; border:1px solid ${st.status === 'OPEN' ? 'rgba(56,189,248,0.3)' : 'rgba(236,72,153,0.35)'}; color:${st.status === 'OPEN' ? '#7dd3fc' : '#f9a8d4'}; font-family:var(--mono); white-space:nowrap;">
                                ${st.debitDateCompact}: -${formatEuro(st.remainingDebt)}
                            </span>
                        `).join('')}
                    </div>`
                    : '';
                const subNote = isPension
                    ? `<span style="font-size:0.68rem; color:#f59e0b; font-weight:600;">Posizione Previdenziale (${formatEuro(pension.currentYearContributed)} dedotti nel ${selectedAccountsYear})</span>`
                    : `<span style="font-size:0.7rem; color:var(--text-dim);">${acc.name}${isCreditCard ? ' · Addebito auto il 15' : ''}</span>${ccBreakdownLine}`;

                allWalletsDetailedHtml += `
                    <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-left: 3px solid ${acc.color}; border-radius: 10px; padding: 10px 14px; display: flex; justify-content: space-between; align-items: center; transition: all 0.2s ease;">
                        <div style="display:flex; align-items:center; gap:10px; overflow:hidden;">
                            <span style="font-size:1.2rem; color:${acc.color};">${renderIcon(acc.icon)}</span>
                            <div style="overflow:hidden;">
                                <div style="font-size:0.85rem; font-weight:600; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${isPension ? 'Fondo Pensione (Allianz Insieme)' : w.name}</div>
                                ${subNote}
                            </div>
                        </div>
                        <div style="text-align: right; margin-left: 10px; white-space: nowrap;">
                            <strong style="font-size:1.05rem; color:${displayBalance < 0 ? '#ef4444' : acc.color}; font-weight:700; font-family: var(--mono);">${formatEuro(displayBalance)}</strong>
                            ${isPension ? `<span style="font-size:0.65rem; color:var(--text-dim); display:block;">Capitale Vincolato</span>` : isCreditCard ? `<span style="font-size:0.63rem; color:var(--text-dim); display:block;">Esposizione totale</span>` : ''}
                        </div>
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
                    <button id="btn-send-accounts-email" class="action-btn-neon" style="background: rgba(59,130,246,0.15); border: 1px solid #3b82f6; color: #60a5fa; font-weight: 700;" title="Invia il report completo di Conti, Saldi, Rendita Passiva e Interessi via Email">
                        ✉️ Invia Mail Conti
                    </button>
                    <button id="btn-open-giroconto-global" class="action-btn-neon" style="background: linear-gradient(135deg, #10b981, #059669); color: #fff; border-color: transparent; font-weight: 700;">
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
                        <strong style="font-size:1.4rem; color:#ec4899;">${formatEuro(pacInvestedForPeriod)}</strong>
                        ${selectedAccountsMonth !== 'all' ? `<div style="font-size:0.7rem; color:var(--text-dim); margin-top:2px;">Totale anno: ${formatEuro(netWorth.investedCapital)}</div>` : ''}
                    </div>
                    <div>
                        <span style="font-size:0.75rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.3rem;">🛡️ Versato Fondo Pensione</span>
                        <strong style="font-size:1.4rem; color:#f59e0b;">+${formatEuro(pensionContributedForPeriod)}</strong>
                        ${selectedAccountsMonth !== 'all' ? `<div style="font-size:0.7rem; color:var(--text-dim); margin-top:2px;">Totale anno: ${formatEuro(pension.currentYearContributed)}</div>` : ''}
                    </div>
                    <div>
                        <span style="font-size:0.75rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.3rem;">📥 Entrate Vere</span>
                        <strong style="font-size:1.4rem; color:#10b981;">+${formatEuro(cashFlow.totalIncome)}</strong>
                    </div>
                    <div>
                        <span style="font-size:0.75rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.3rem;">📤 Uscite Vere</span>
                        <strong style="font-size:1.4rem; color:#ef4444;">-${formatEuro(cashFlow.totalExpense)}</strong>
                    </div>
                    ${(cashFlow.totalInvestments || 0) > 0 ? `
                    <div>
                        <span style="font-size:0.75rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.3rem;">💎 Investimenti Titoli</span>
                        <strong style="font-size:1.4rem; color:#818cf8;">-${formatEuro(cashFlow.totalInvestments)}</strong>
                    </div>
                    ` : ''}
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
                            I versamenti sono esclusi dalle uscite e dal patrimonio liquido; con aliquota massima al 43% generano un rimborso IRPEF di ${formatEuro(pension.nextYearTaxRefund)} (fino a ${formatEuro(pension.maxPotentialTaxRefund)} a plafond pieno) accreditato nel 730 dell'anno successivo.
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
                    const dueCoupons = getDueBtpCoupons(new Date());
                    const uncreditedCoupons = dueCoupons.filter(c => 
                        !transactions.some(t => t.btpCouponKey === c.couponKey || (t.note && t.note.includes(c.isin) && t.note.includes(c.formattedDate)))
                    );
                    const uncreditedTotal = uncreditedCoupons.reduce((sum, c) => sum + c.amount, 0);
                    const pendingBadge = uncreditedCoupons.length > 0 ? ` (${uncreditedCoupons.length} in sospeso · +${formatEuro(uncreditedTotal)})` : '';

                    interestBtnHtml = `
                        <button class="btn-wallet-action btn-reconcile-btp-trigger" data-action="RECONCILE_BTP" data-wallet="${w.id}" style="padding: 4px 12px; font-size: 0.75rem; background: linear-gradient(135deg, #10b981, #059669); border: none; color: #fff; font-weight: 700; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; box-shadow: 0 2px 8px rgba(16,185,129,0.35); transition: all 0.2s;" title="Aggiungi / Accredita cedole BTP sul conto BPM a partire da oggi (18/10/2026)">
                            <span>⚡</span> Aggiungi Cedole BTP${pendingBadge}
                        </button>
                        <button class="btn-wallet-action" data-action="INTEREST" data-wallet="${w.id}" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.35); color:#f59e0b; border-radius:6px; cursor:pointer;" title="Inserimento manuale libero di interessi o cedole">+ Cedola Libera</button>
                    `;
                } else if (isSavings) {
                    interestBtnHtml = `<button class="btn-wallet-action" data-action="INTEREST" data-wallet="${w.id}" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(245,158,11,0.15); border:1px solid #f59e0b; color:#f59e0b; border-radius:6px; cursor:pointer;">+ Interessi Mese</button>`;
                }

                let salaryBtnHtml = '';
                if (w.id === 'w_bpm_main') {
                    salaryBtnHtml = `<button class="btn-wallet-action btn-bpm-salary" data-action="SALARY" data-wallet="${w.id}" style="padding: 4px 12px; font-size: 0.75rem; background: linear-gradient(135deg, rgba(16,185,129,0.22), rgba(5,150,105,0.28)); border:1px solid #10b981; color:#6ee7b7; font-weight:700; border-radius:6px; cursor:pointer; display:inline-flex; align-items:center; gap:5px; box-shadow:0 2px 6px rgba(16,185,129,0.2); transition:all 0.2s;" title="Registra subito l'accredito dello stipendio mensile sul conto BPM">💼 + Inserisci Stipendio</button>`;
                }

                // Calcolo live interessi maturati giorno per giorno nel mese selezionato (utile soprattutto per BBVA che non mostra il contatore live in app)
                let liveInterestBoxHtml = '';
                if (w.interestRate > 0 && w.id !== 'w_pension_main') {
                    const nowObj = new Date();
                    const calcYear = parseInt(selectedAccountsYear, 10) || nowObj.getFullYear();
                    const calcMonth = selectedAccountsMonth === 'all' ? (nowObj.getMonth() + 1) : (parseInt(selectedAccountsMonth, 10) || (nowObj.getMonth() + 1));
                    const stats = calculateWalletMonthlyInterestStats(w, transactions, calcYear, calcMonth);
                    const rateNet = (w.interestRate * 0.74).toFixed(2);
                    const sixMonthsNet = Math.max(0, w.balance || 0) * (w.interestRate / 100) * 0.74 * 0.5;

                    liveInterestBoxHtml = `
                        <div style="background: linear-gradient(135deg, rgba(16,185,129,0.07) 0%, rgba(2,132,199,0.08) 100%); border: 1px solid rgba(56,189,248,0.28); border-radius: 10px; padding: 10px 12px; margin-bottom: 0.85rem;">
                            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
                                <span style="font-size: 0.73rem; color: #38bdf8; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px;">
                                    ⚡ Contatore Interessi Live &bull; ${w.interestRate}% Lordo (${rateNet}% Netto)${w.promoMonths ? ` &bull; Promo ${w.promoMonths} Mesi` : ''}
                                </span>
                                <span style="font-size: 0.68rem; color: var(--text-dim); font-family: var(--mono);">
                                    +${formatEuro(stats.dailyNet)}/giorno netti (${stats.activeDaysInMonth}/${stats.daysInMonth} gg attivi in ${monthNames[calcMonth - 1]})
                                </span>
                            </div>
                            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(115px, 1fr)); gap: 8px; font-size: 0.75rem;">
                                <div style="background: rgba(0,0,0,0.25); padding: 6px 8px; border-radius: 6px;">
                                    <span style="color: var(--text-dim); font-size: 0.67rem; display: block;">Maturato a oggi (${stats.elapsedDays} gg)</span>
                                    <strong style="color: #10b981; font-family: var(--mono); font-size: 0.9rem;">+${formatEuro(stats.accruedToDateNet)}</strong>
                                    <span style="color: var(--text-muted); font-size: 0.65rem; display: block;">Lordo: +${formatEuro(stats.accruedToDateGross)}</span>
                                </div>
                                <div style="background: rgba(0,0,0,0.25); padding: 6px 8px; border-radius: 6px;">
                                    <span style="color: var(--text-dim); font-size: 0.67rem; display: block;">Stima Fine ${monthNames[calcMonth - 1]}</span>
                                    <strong style="color: #38bdf8; font-family: var(--mono); font-size: 0.9rem;">+${formatEuro(stats.projectedMonthEndNet)}</strong>
                                    <span style="color: var(--text-muted); font-size: 0.65rem; display: block;">Lordo: +${formatEuro(stats.projectedMonthEndGross)}</span>
                                </div>
                                <div style="background: rgba(0,0,0,0.25); padding: 6px 8px; border-radius: 6px;">
                                    <span style="color: var(--text-dim); font-size: 0.67rem; display: block;">A Regime (Mese Pieno)</span>
                                    <strong style="color: #f59e0b; font-family: var(--mono); font-size: 0.9rem;">+${formatEuro(stats.fullMonthRegimeNet)}/m</strong>
                                    <span style="color: var(--text-muted); font-size: 0.65rem; display: block;">${w.promoMonths ? `6 Mesi Netti: +${formatEuro(sixMonthsNet)}` : `Annuo Netto: +${formatEuro(stats.fullYearRegimeNet)}`}</span>
                                </div>
                            </div>
                        </div>
                    `;
                }

                // Calcolo estratti conto mensili distinti per Carta di Credito (addebito automatico il 15 del mese successivo su BPM)
                let creditCardStatementsHtml = '';
                let ccNextStmt = null;
                let creditCardMovementsHeading = 'Movimenti del Mese';
                if (isCreditCard) {
                    const ccSummary = calculateCreditCardStatements(w, transactions);
                    ccNextStmt = ccSummary.nextDebitStatement;

                    if (selectedAccountsMonth !== 'all') {
                        const selM = parseInt(selectedAccountsMonth, 10);
                        const selY = parseInt(selectedAccountsYear, 10);
                        const dM = selM === 12 ? 1 : selM + 1;
                        const dY = selM === 12 ? selY + 1 : selY;
                        const pad2 = n => String(n).padStart(2, '0');
                        creditCardMovementsHeading = `Movimenti ${monthNames[selM - 1]} ${selY} · Addebito il ${pad2(ccSummary.billingDay)}/${pad2(dM)}/${dY}`;
                    } else {
                        creditCardMovementsHeading = `Movimenti ${selectedAccountsYear} (tutti i mesi)`;
                    }

                    if (ccSummary.unpaidStatements.length > 0) {
                        const stmtRowsHtml = ccSummary.unpaidStatements.map(st => {
                            const isOpen = st.status === 'OPEN';
                            const isDue = st.status === 'DUE';
                            const isSelectedMonth =
                                String(st.year) === String(selectedAccountsYear) &&
                                String(st.month) === String(selectedAccountsMonth);
                            const badgeColor = isDue ? '#ef4444' : isOpen ? '#38bdf8' : '#ec4899';
                            const badgeBg = isDue ? 'rgba(239,68,68,0.16)' : isOpen ? 'rgba(56,189,248,0.14)' : 'rgba(236,72,153,0.16)';
                            const statusBadgeText = isDue
                                ? `⚡ IN ADDEBITO DAL ${st.debitDateShort}`
                                : isOpen
                                    ? `📅 MESE IN CORSO · ADDEBITO ${st.debitDateLabel.toUpperCase()}`
                                    : `⏳ CHIUSO · ADDEBITO AUTO IL ${st.debitDateLabel.toUpperCase()}`;

                            return `
                                <div style="background: rgba(0,0,0,0.28); border: 1px solid ${isSelectedMonth ? badgeColor : 'rgba(255,255,255,0.08)'}; border-left: 3px solid ${badgeColor}; border-radius: 8px; padding: 8px 10px; display:flex; flex-direction:column; gap:6px;">
                                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                                        <div>
                                            <span style="display:inline-block; font-size:0.62rem; font-weight:800; letter-spacing:0.3px; color:${badgeColor}; background:${badgeBg}; padding:2px 7px; border-radius:4px; margin-bottom:4px;">
                                                ${statusBadgeText}
                                            </span>
                                            <div style="font-size:0.8rem; font-weight:700; color:#fff;">
                                                Estratto Conto ${st.monthLabel}
                                                <span style="font-size:0.7rem; font-weight:500; color:var(--text-dim);">(${st.txCount} ${st.txCount === 1 ? 'movimento' : 'movimenti'})</span>
                                            </div>
                                            <div style="font-size:0.68rem; color:var(--text-dim); margin-top:2px;">
                                                Addebito automatico su Conto Principale BPM il <strong style="color:#e2e8f0;">${st.debitDateLabel}</strong>
                                            </div>
                                        </div>
                                        <div style="text-align:right; white-space:nowrap;">
                                            <strong style="font-size:0.98rem; color:#ef4444; font-family:var(--mono);">-${formatEuro(st.remainingDebt)}</strong>
                                            ${st.settledAmount > 0 ? `<div style="font-size:0.62rem; color:#10b981;">Già saldato: ${formatEuro(st.settledAmount)}</div>` : ''}
                                        </div>
                                    </div>
                                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; padding-top:4px; border-top:1px dashed rgba(255,255,255,0.07);">
                                        <button type="button" class="btn-cc-jump-month" data-year="${st.year}" data-month="${st.month}" style="padding:3px 8px; font-size:0.68rem; background:${isSelectedMonth ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)'}; border:1px solid rgba(255,255,255,0.15); color:${isSelectedMonth ? '#fff' : 'var(--text-dim)'}; border-radius:5px; cursor:pointer;">
                                            ${isSelectedMonth ? '👁️ Mese visualizzato sotto' : `🔍 Vedi movimenti ${st.monthShortLabel}`}
                                        </button>
                                        <button type="button" class="btn-wallet-action" data-action="TRANSFER" data-wallet="w_bpm_main" data-dest="${w.id}" data-statement-month="${st.monthKey}" data-statement-amount="${st.remainingDebt.toFixed(2)}" data-statement-date="${st.debitDateInput}" data-statement-label="${st.monthLabel}" style="padding:3px 9px; font-size:0.68rem; background:rgba(236,72,153,0.14); border:1px solid rgba(236,72,153,0.45); color:#f9a8d4; border-radius:5px; cursor:pointer; font-weight:600;">
                                            💳 Salda ${st.monthShortLabel} (${formatEuro(st.remainingDebt)})
                                        </button>
                                    </div>
                                </div>
                            `;
                        }).join('');

                        creditCardStatementsHtml = `
                            <div style="background: linear-gradient(135deg, rgba(236,72,153,0.07) 0%, rgba(56,189,248,0.06) 100%); border: 1px solid rgba(236,72,153,0.28); border-radius: 10px; padding: 10px 12px; margin-bottom: 0.85rem;">
                                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                                    <span style="font-size:0.72rem; color:#f472b6; font-weight:800; text-transform:uppercase; letter-spacing:0.4px;">
                                        💳 Scadenze Addebito Estratti Conto (il ${ccSummary.billingDay} su BPM)
                                    </span>
                                    <span style="font-size:0.68rem; color:var(--text-dim); font-family:var(--mono);">
                                        ${ccSummary.unpaidStatements.length} ${ccSummary.unpaidStatements.length === 1 ? 'ciclo aperto' : 'cicli distinti'}
                                    </span>
                                </div>
                                <div style="display:flex; flex-direction:column; gap:8px;">
                                    ${stmtRowsHtml}
                                </div>
                            </div>
                        `;
                    } else {
                        creditCardStatementsHtml = `
                            <div style="background: rgba(16,185,129,0.08); border: 1px solid rgba(16,185,129,0.28); border-radius: 8px; padding: 8px 10px; margin-bottom: 0.85rem; font-size: 0.74rem; color: #6ee7b7; display:flex; align-items:center; gap:6px;">
                                <span>✅</span> Nessun estratto conto in sospeso · Addebito automatico il ${ccSummary.billingDay} del mese successivo su Conto Principale BPM
                            </div>
                        `;
                    }
                }

                html += `
                    <div style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.06); border-radius: 12px; padding: 1rem; margin-bottom: 1rem;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 0.5rem;">
                            <div>
                                <strong style="color: #fff;">${w.name}</strong>
                                ${isCreditCard ? `<div style="font-size:0.67rem; color:var(--text-dim); margin-top:2px;">Esposizione complessiva su tutti i cicli aperti</div>` : ''}
                            </div>
                            <div style="display:flex; align-items:center; gap:8px;">
                                <strong style="font-size: 1.25rem; color: ${w.balance < 0 ? '#ef4444' : acc.color};">${formatEuro(w.balance)}</strong>
                                <button class="btn-edit-balance" data-wallet="${w.id}" data-name="${w.name}" data-balance="${w.balance}" style="background:none; border:none; color:var(--text-dim); cursor:pointer; font-size:0.9rem; padding: 2px 4px; border-radius:4px; transition: background 0.2s;" title="Imposta / Modifica Saldo Iniziale">✏️</button>
                            </div>
                        </div>
                        ${liveInterestBoxHtml}
                        ${creditCardStatementsHtml}
                        ${w.id === 'w_bpm_main' ? `<div style="font-size: 0.75rem; color: #f87171; margin-bottom: 0.75rem; display: flex; align-items: center; gap: 6px;"><span>💸</span> Canone Conto: <strong>-8,00 € / mese</strong> <span style="color:var(--text-dim);">(addebito automatico il 10 del mese)</span></div>` : ''}

                        <!-- Actions for this Wallet -->
                        <div style="display:flex; gap: 0.5rem; flex-wrap:wrap; margin-bottom: 1rem;">
                            ${salaryBtnHtml}
                            ${!isCreditCard ? `<button class="btn-wallet-action" data-action="INCOME" data-wallet="${w.id}" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(16,185,129,0.15); border:1px solid #10b981; color:#10b981; border-radius:6px; cursor:pointer;">+ Entrata</button>` : ''}
                            <button class="btn-wallet-action" data-action="EXPENSE" data-wallet="${w.id}" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(239,68,68,0.15); border:1px solid #ef4444; color:#ef4444; border-radius:6px; cursor:pointer;">- Uscita</button>
                            ${!isCreditCard ? `<button class="btn-wallet-action" data-action="INVESTMENT" data-wallet="${w.id}" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(129,140,248,0.15); border:1px solid #818cf8; color:#818cf8; border-radius:6px; cursor:pointer; font-weight:600;" title="Registra acquisto titoli o BTP">💎 Investimento</button>` : ''}
                            <button class="btn-upload-statement" data-wallet="${w.id}" data-name="${w.name}" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(99,102,241,0.15); border:1px solid #6366f1; color:#818cf8; border-radius:6px; cursor:pointer; font-weight:700;" title="Carica estratto conto (Excel/CSV) per estrarre e categorizzare automaticamente tutte le spese">📄 Carica Estratto Conto</button>
                            <button class="btn-wallet-action" data-action="ACCOUNT_FEE" data-wallet="${w.id}" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(239,68,68,0.08); border:1px solid rgba(239,68,68,0.4); color:#f87171; border-radius:6px; cursor:pointer; font-weight:700;" title="Registra costi fissi: bollo, giacienza, PAC fee, canone conto">💸 Costi Conto</button>
                            ${interestBtnHtml}
                            ${!isCreditCard ? `<button class="btn-wallet-action" data-action="TRANSFER" data-wallet="${w.id}" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(59,130,246,0.15); border:1px solid #3b82f6; color:#3b82f6; border-radius:6px; cursor:pointer;">⇄ Giroconto</button>` : ''}
                            ${isCreditCard ? `
                                <button class="btn-wallet-action" data-action="TRANSFER" data-wallet="${w.id}" data-dest="w_revolut_main" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(59,130,246,0.15); border:1px solid #3b82f6; color:#3b82f6; border-radius:6px; cursor:pointer;">⚡ Ricarica Revolut / Altro Conto</button>
                                <button class="btn-wallet-action" data-action="TRANSFER" data-wallet="w_bpm_main" data-dest="${w.id}" ${ccNextStmt ? `data-statement-month="${ccNextStmt.monthKey}" data-statement-amount="${ccNextStmt.remainingDebt.toFixed(2)}" data-statement-date="${ccNextStmt.debitDateInput}" data-statement-label="${ccNextStmt.monthLabel}"` : ''} style="padding: 4px 10px; font-size: 0.75rem; background: rgba(236,72,153,0.15); border:1px solid #ec4899; color:#ec4899; border-radius:6px; cursor:pointer;">
                                    ${ccNextStmt ? `💳 Salda ${ccNextStmt.monthShortLabel} (${ccNextStmt.debitDateCompact} · ${formatEuro(ccNextStmt.remainingDebt)})` : '💳 Salda Estratto Conto (il 15 da BPM)'}
                                </button>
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
                            <span style="font-size:0.7rem; color:var(--text-dim); display:block; margin-bottom:0.3rem;">${isCreditCard ? creditCardMovementsHeading : 'Movimenti del Mese'}</span>
                            ${walletTxs.length === 0 ? '<div style="font-size:0.75rem; color:var(--text-dim);">Nessun movimento in questo mese</div>' : walletTxs.map(t => `
                                <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.75rem; padding: 4px 0; border-bottom: 1px solid rgba(255,255,255,0.03);">
                                    <div>
                                        <span>${new Date(t.date).toLocaleDateString('it-IT')}</span> - 
                                        <span style="color:var(--text-dim);">${t.note || (t.type === 'EXPENSE' ? 'Spesa / Uscita' : t.type === 'INCOME' ? 'Entrata' : t.type === 'INTEREST' ? 'Interessi / Cedola' : t.type === 'INVESTMENT' ? 'Investimento Titoli' : 'Giroconto')}</span>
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

        // ── PROSPETTO MENSILE INTERESSI CONTI REMUNERATI (BBVA, REVOLUT & TRADE REPUBLIC) ──
        const remuneratedWallets = wallets.filter(w => (w.interestRate || 0) > 0);
        
        let revolutWallet = wallets.find(w => w.id === 'w_revolut_savings' || (w.name || '').toLowerCase().includes('revolut'));
        let trWallet = wallets.find(w => w.id === 'w_tr_main' || w.id === 'w_tr_savings' || (w.name || '').toLowerCase().includes('trade republic'));
        let bbvaWallet = wallets.find(w => w.id === 'w_bbva_main' || (w.accountName || '').toLowerCase().includes('bbva') || (w.name || '').toLowerCase().includes('bbva'));

        // Fallbacks if not found by specific id
        if (!revolutWallet) revolutWallet = remuneratedWallets[0] || { name: 'Revolut (Conto Deposito)', balance: 0, interestRate: 2.5 };
        if (!trWallet) trWallet = remuneratedWallets[1] || { name: 'Trade Republic (Conto Remunerato)', balance: 0, interestRate: 2.5 };
        if (!bbvaWallet) bbvaWallet = { name: 'BBVA (Conto Corrente Remunerato)', balance: 0, interestRate: 4.0, promoMonths: 6 };

        const revolutBal = Math.max(0, revolutWallet.balance || 0);
        const revolutRate = revolutWallet.interestRate || 2.5;
        const revolutGrossAnnual = revolutBal * (revolutRate / 100);
        const revolutNetAnnual = revolutGrossAnnual * 0.74; // 26% tax
        const revolutNetMonthly = revolutNetAnnual / 12;
        const revolutGrossMonthly = revolutGrossAnnual / 12;

        const trBal = Math.max(0, trWallet.balance || 0);
        const trRate = trWallet.interestRate || 2.5;
        const trGrossAnnual = trBal * (trRate / 100);
        const trNetAnnual = trGrossAnnual * 0.74; // 26% tax
        const trNetMonthly = trNetAnnual / 12;
        const trGrossMonthly = trGrossAnnual / 12;

        const bbvaBal = Math.max(0, bbvaWallet.balance || 0);
        const bbvaRate = bbvaWallet.interestRate || 4.0;
        const bbvaGrossAnnual = bbvaBal * (bbvaRate / 100);
        const bbvaNetAnnual = bbvaGrossAnnual * 0.74; // 26% tax
        const bbvaNetMonthly = bbvaNetAnnual / 12;
        const bbvaGrossMonthly = bbvaGrossAnnual / 12;

        const totalRemuneratedBalance = revolutBal + trBal + bbvaBal;
        const totalNetMonthly = revolutNetMonthly + trNetMonthly + bbvaNetMonthly;
        const totalGrossMonthly = revolutGrossMonthly + trGrossMonthly + bbvaGrossMonthly;
        const totalNetAnnual = revolutNetAnnual + trNetAnnual + bbvaNetAnnual;
        const totalGrossAnnual = revolutGrossAnnual + trGrossAnnual + bbvaGrossAnnual;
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
            const mBbvaNet = bbvaNetMonthly;
            const mTotalNet = mRevNet + mTrNet + mBbvaNet;
            cumulativeNetInterest += mTotalNet;

            interestScheduleRowsHtml += `
                <tr>
                    <td style="font-weight: 700; color: #fff;">${monthName} (${idx + 1})</td>
                    <td style="color: #38bdf8; font-weight: 600;">+${formatEuro(mBbvaNet)} <span style="font-size:0.7rem; color:var(--text-muted);">(Lordo: ${formatEuro(bbvaGrossMonthly)})</span></td>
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
                        <p class="tab-subheading">Stima dell'incasso mensile e annuale derivante dalla liquidità depositata su BBVA (4.0% promo 6 mesi), Revolut (2.5%) e Trade Republic (2.5%)</p>
                    </div>
                </div>

                <!-- Banner Summary Consolidated -->
                <div class="glass-panel" style="padding: 1.25rem; margin-bottom: 1.5rem; border-top: 4px solid #10b981; background: linear-gradient(135deg, rgba(16,185,129,0.04) 0%, rgba(6,182,212,0.03) 100%);">
                    <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 1.25rem;">
                        <div>
                            <span style="font-size: 0.78rem; color: #10b981; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 800; display: block; margin-bottom: 2px;">
                                💧 LIQUIDITÀ REMUNERATA TOTALE (BBVA + REVOLUT + TRADE REPUBLIC)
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
                                <th style="color: #38bdf8;">BBVA Promo 6M (${bbvaRate}% | Saldo: ${formatEuro(bbvaBal)})</th>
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
                                <td style="font-weight: 800; color: #38bdf8;">+${formatEuro(bbvaNetAnnual)} <span style="font-size:0.75rem; color:var(--text-muted);">(6m: +${formatEuro(bbvaNetMonthly * 6)})</span></td>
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
                if (action === 'RECONCILE_BTP') {
                    executeBtpCouponsReconciliation();
                    return;
                }
                const walletId = btn.dataset.wallet;
                const destId = btn.dataset.dest;
                const statementOptions = btn.dataset.statementMonth ? {
                    statementMonth: btn.dataset.statementMonth,
                    statementAmount: parseFloat(btn.dataset.statementAmount),
                    statementDate: btn.dataset.statementDate,
                    statementLabel: btn.dataset.statementLabel
                } : {};
                openBankModal(action, walletId, destId, statementOptions);
            });
        });

        container.querySelectorAll('.btn-cc-jump-month').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetY = btn.dataset.year;
                const targetM = btn.dataset.month;
                if (targetY && targetM) {
                    selectedAccountsYear = String(targetY);
                    selectedAccountsMonth = String(targetM);
                    renderAccountsView();
                }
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
            btn._hasDeleteListener = true;
            btn.addEventListener('click', async (e) => {
                e.preventDefault();
                e.stopPropagation();
                const txId = btn.dataset.id;
                if (!txId) return;

                const confirmed = await showAppConfirm({
                    title: "Elimina Movimento Bancario",
                    badge: "GESTIONE CONTI",
                    icon: "🗑️",
                    message: "Vuoi davvero eliminare questa transazione dal conto?",
                    question: "Il saldo contabile del conto verrà automaticamente ripristinato.",
                    confirmText: "🗑️ Elimina Movimento",
                    cancelText: "Annulla",
                    confirmType: "danger"
                });

                if (confirmed) {
                    try {
                        BankEngine.deleteTransaction(txId);
                        showToast("Transazione eliminata e saldo aggiornato.", "success", "Movimento Eliminato");
                        renderAccountsView();
                        refreshAccountDependentDashboard();
                    } catch (err) {
                        showToast("Errore eliminazione: " + err.message, "error", "Operazione Fallita");
                    }
                }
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

    // ── Custom Confirm Modal System (Compatibility Wrapper) ──
    async function showCustomConfirmModal({ title = "Conferma Operazione", message = "Sei sicuro di voler procedere?", icon = "🗑️", confirmText = "Elimina", cancelText = "Annulla", onConfirm }) {
        const confirmed = await showAppConfirm({
            title: title,
            badge: "GESTIONE CONTI",
            icon: icon,
            question: message,
            confirmText: confirmText,
            cancelText: cancelText,
            confirmType: "danger"
        });
        if (confirmed && typeof onConfirm === 'function') {
            onConfirm();
        }
        return confirmed;
    }

    // Global delegated listener for any delete bank transaction trash button
    document.addEventListener('click', async (e) => {
        const btn = e.target.closest('.btn-delete-bank-tx');
        if (!btn) return;
        if (btn._hasDeleteListener) return;
        e.preventDefault();
        e.stopPropagation();

        const txId = btn.dataset.id;
        if (!txId) return;

        const confirmed = await showAppConfirm({
            title: "Elimina Movimento Bancario",
            badge: "GESTIONE CONTI",
            icon: "🗑️",
            message: "Vuoi davvero eliminare questa transazione dal conto?",
            question: "Il saldo contabile del conto verrà automaticamente ripristinato.",
            confirmText: "🗑️ Elimina Movimento",
            cancelText: "Annulla",
            confirmType: "danger"
        });

        if (confirmed) {
            try {
                BankEngine.deleteTransaction(txId);
                showToast("Operazione eliminata e saldo ripristinato.", "success", "Movimento Eliminato");
                renderAccountsView();
                refreshAccountDependentDashboard();
                if (typeof renderAccountsHistoryView === 'function') {
                    renderAccountsHistoryView();
                }
            } catch (err) {
                showToast("Errore eliminazione: " + err.message, "error", "Operazione Fallita");
            }
        }
    });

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
                    showToast('Libreria SheetJS (XLSX) in caricamento... Riprova tra un secondo.', 'warning', 'Caricamento Libreria');
                    return;
                }
                const workbook = XLSX.read(data, { type: 'array' });
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                const rawRows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

                const parsedExpenses = parseBankStatementRows(rawRows);
                if (parsedExpenses.length === 0) {
                    showAppAlert({
                        title: 'Nessuna Spesa Rilevata',
                        icon: '⚠️',
                        type: 'warning',
                        message: 'Nessuna spesa in uscita trovata nel file caricato. Verifica le colonne ed il formato del file di estratto conto.'
                    });
                    return;
                }

                openImportStatementModal(parsedExpenses, walletId, walletName);

            } catch (err) {
                console.error('Errore lettura file estratto conto:', err);
                showAppAlert({
                    title: 'Errore Lettura File',
                    icon: '❌',
                    type: 'error',
                    message: `Impossibile analizzare il file selezionato:\n${err.message}`
                });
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
            showToast('Nessuna spesa selezionata per l\'importazione.', 'warning', 'Attenzione');
            return;
        }

        const createdTxs = BankEngine.importBatchExpenses(pendingImportWalletId, activeExpenses);
        document.getElementById('modal-import-statement')?.classList.add('hidden');

        const totalSum = activeExpenses.reduce((acc, e) => acc + e.amount, 0);
        showToast(`✅ Importate con successo ${createdTxs.length} spese per un totale di ${formatEuro(totalSum)}!`, 'success', 'Importazione Completata');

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
        let recapIncome = 0, recapExpense = 0, recapInterest = 0, recapInvested = 0, recapPac = 0, recapSecurities = 0, recapPension = 0, recapAccountFees = 0;
        monthlyData.forEach(m => {
            if (selectedRecapYear === 'ALL' || String(m.year) === selectedRecapYear) {
                recapIncome += m.totalIncome;
                recapExpense += m.totalExpense;
                recapInterest += m.totalInterest;
                recapInvested += m.totalInvested;
                recapPac += (m.totalPac || 0);
                recapSecurities += (m.totalInvestments || 0);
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
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 1.25rem;">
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
                        <strong style="font-size:1.35rem; color:#ec4899; font-family:var(--mono);">${formatEuro(recapPac)}</strong>
                    </div>
                    <div>
                        <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">💎 Investimenti Titoli (BTP)</span>
                        <strong style="font-size:1.35rem; color:#818cf8; font-family:var(--mono);">${recapSecurities > 0 ? '-' : ''}${formatEuro(recapSecurities)}</strong>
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
                            <th style="padding:12px;">PAC (€)</th>
                            <th style="padding:12px;">Titoli / BTP (€)</th>
                            <th style="padding:12px;">Fondo Pensione (€)</th>
                            <th style="padding:12px;">Giroconti</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        if (filteredTableRows.length === 0) {
            html += `<tr><td colspan="11" style="padding:20px; text-align:center; color:var(--text-dim);">Nessun movimento trovato per i filtri selezionati</td></tr>`;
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
                        <td style="padding:12px; color:#ec4899; font-weight:600;">${(m.totalPac || 0) > 0 ? formatEuro(m.totalPac) : '<span style="color:var(--text-dim);">—</span>'}</td>
                        <td style="padding:12px; color:#818cf8; font-weight:600;">${(m.totalInvestments || 0) > 0 ? `-${formatEuro(m.totalInvestments)}` : '<span style="color:var(--text-dim);">—</span>'}</td>
                        <td style="padding:12px; color:#f59e0b; font-weight:700;">+${formatEuro(m.totalPension)}</td>
                        <td style="padding:12px; font-family: var(--mono); color: #3b82f6; font-weight: 600;">
                            ${m.transfers.length > 0 ? formatEuro(m.transfers.reduce((acc, curr) => acc + Math.abs(curr.amount), 0)) : '<span style="color:var(--text-dim);">—</span>'}
                        </td>
                    </tr>
                    
                    <!-- Expanded Month Details Row -->
                    <tr id="details-row-${m.monthKey}" style="display: none; background: rgba(255, 255, 255, 0.01);">
                        <td colspan="11" style="padding: 12px 20px;">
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
                                              } else if (t.type === 'INVESTMENT') {
                                                  typeBadge = '💎 Investimento Titoli';
                                                  color = '#818cf8';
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
    function openBankModal(type = 'TRANSFER', sourceWalletId = null, targetDestWalletId = null, options = {}) {
        if (!dom.bankModal) return;

        dom.bankTxType.value = type;
        dom.bankTxAmount.value = '';
        dom.bankTxNote.value = '';
        if (dom.formBankTx) {
            dom.formBankTx.dataset.statementMonth = options?.statementMonth || '';
        }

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

        const submitBtn = dom.formBankTx?.querySelector('button[type="submit"]');

        if (type === 'SALARY') {
            dom.bankTxType.value = TransactionTypes.INCOME;
            dom.bankTxTitle.innerHTML = '💼 Accredito Stipendio <span style="font-size:0.8rem; color:#10b981; font-weight:normal;">(Banco BPM)</span>';
            dom.bankTxNote.value = 'Stipendio Mensile';
            dom.groupSourceWallet.style.display = 'block';
            dom.groupDestWallet.style.display = 'none';
            if (dom.bankSelectSource) {
                dom.bankSelectSource.value = sourceWalletId || 'w_bpm_main';
            }
            if (submitBtn) {
                submitBtn.innerHTML = '💼 Registra Stipendio';
                submitBtn.style.background = 'linear-gradient(135deg, #10b981, #059669)';
            }
        } else if (type === TransactionTypes.TRANSFER) {
            if (submitBtn) {
                submitBtn.innerText = 'Conferma Operazione';
                submitBtn.style.background = '';
            }
            if (targetDestWalletId === 'w_pension_main') {
                dom.bankTxTitle.innerText = "Versamento Deducibile Fondo Pensione";
                dom.bankTxNote.value = "Versamento Volontario Fondo Pensione (Deduzione IRPEF)";
            } else if (targetDestWalletId === 'w_bpm_card' || wallets.find(w => w.id === targetDestWalletId)?.type === WalletTypes.CREDIT_CARD) {
                const cardWallet = wallets.find(w => w.id === targetDestWalletId);
                const ccSummary = cardWallet ? calculateCreditCardStatements(cardWallet, BankEngine.getTransactions()) : null;
                const targetStmt = (options?.statementMonth && ccSummary)
                    ? ccSummary.allStatements.find(s => s.monthKey === options.statementMonth)
                    : (ccSummary?.nextDebitStatement || null);

                const debt = (options?.statementAmount && !isNaN(options.statementAmount))
                    ? options.statementAmount
                    : (targetStmt ? targetStmt.remainingDebt : (cardWallet && cardWallet.balance < 0 ? Math.abs(cardWallet.balance) : 0));
                const stmtLabel = options?.statementLabel || targetStmt?.monthLabel || '';
                const stmtDateInput = options?.statementDate || targetStmt?.debitDateInput || null;

                if (dom.formBankTx && (options?.statementMonth || targetStmt?.monthKey)) {
                    dom.formBankTx.dataset.statementMonth = options?.statementMonth || targetStmt.monthKey;
                }

                dom.bankTxTitle.innerHTML = stmtLabel
                    ? `💳 Saldo Estratto Conto ${stmtLabel} <span style="font-size:0.8rem; color:#ec4899; font-weight:normal;">(Addebito il 15 su BPM)</span>`
                    : '💳 Saldo Estratto Conto Carta di Credito <span style="font-size:0.8rem; color:#ec4899; font-weight:normal;">(Addebito il 15 su BPM)</span>';
                dom.bankTxNote.value = stmtLabel
                    ? `Saldo Estratto Conto Carta di Credito BPM (${stmtLabel})`
                    : 'Saldo Estratto Conto Carta di Credito BPM';
                if (debt > 0) {
                    dom.bankTxAmount.value = debt.toFixed(2);
                }
                if (dom.bankTxDate) {
                    if (stmtDateInput) {
                        dom.bankTxDate.value = stmtDateInput;
                    } else {
                        const d = new Date(dom.bankTxDate.value || new Date());
                        const year = d.getFullYear();
                        const month = String(d.getMonth() + 1).padStart(2, '0');
                        dom.bankTxDate.value = `${year}-${month}-15`;
                    }
                }
                if (submitBtn && debt > 0) {
                    submitBtn.innerHTML = stmtLabel
                        ? `💳 Salda ${stmtLabel} (${formatEuro(debt)})`
                        : `💳 Salda Estratto Conto (${formatEuro(debt)})`;
                    submitBtn.style.background = 'linear-gradient(135deg, #ec4899, #be185d)';
                }
            } else {
                dom.bankTxTitle.innerText = "Nuovo Giroconto / Trasferimento Tra Conti";
            }
            dom.groupSourceWallet.style.display = "block";
            dom.groupDestWallet.style.display = "block";
        } else if (type === TransactionTypes.INCOME) {
            if (submitBtn) {
                submitBtn.innerText = 'Conferma Operazione';
                submitBtn.style.background = '';
            }
            dom.bankTxTitle.innerText = "Nuova Entrata";
            dom.groupSourceWallet.style.display = "block";
            dom.groupDestWallet.style.display = "none";
        } else if (type === TransactionTypes.EXPENSE) {
            if (submitBtn) {
                submitBtn.innerText = 'Conferma Operazione';
                submitBtn.style.background = '';
            }
            dom.bankTxTitle.innerText = "Nuova Uscita";
            dom.groupSourceWallet.style.display = "block";
            dom.groupDestWallet.style.display = "none";
        } else if (type === TransactionTypes.INVESTMENT) {
            if (submitBtn) {
                submitBtn.innerText = 'Conferma Operazione';
                submitBtn.style.background = '';
            }
            dom.bankTxTitle.innerText = "💎 Nuovo Investimento Titoli";
            dom.groupSourceWallet.style.display = "block";
            dom.groupDestWallet.style.display = "none";
            if (dom.bankTxNote) dom.bankTxNote.value = 'Acquisto Titoli / BTP';
        } else if (type === TransactionTypes.INTEREST) {
            if (submitBtn) {
                submitBtn.innerText = 'Conferma Operazione';
                submitBtn.style.background = '';
            }
            const targetW = wallets.find(w => w.id === sourceWalletId);
            if (targetW && targetW.interestRate > 0 && targetW.id !== 'w_pension_main') {
                const nowObj = new Date();
                const calcYear = parseInt(selectedAccountsYear, 10) || nowObj.getFullYear();
                const calcMonth = selectedAccountsMonth === 'all' ? (nowObj.getMonth() + 1) : (parseInt(selectedAccountsMonth, 10) || (nowObj.getMonth() + 1));
                const stats = calculateWalletMonthlyInterestStats(targetW, BankEngine.getTransactions(), calcYear, calcMonth);
                const suggestedNet = stats.projectedMonthEndNet > 0 ? stats.projectedMonthEndNet : stats.accruedToDateNet;
                dom.bankTxTitle.innerHTML = `⚡ Accredito Interessi Mensili <span style="font-size:0.8rem; color:#38bdf8; font-weight:normal;">(${targetW.accountName} ${targetW.interestRate}%)</span>`;
                dom.bankTxNote.value = `Interessi Mensili ${targetW.accountName} (${targetW.interestRate}% lordo - Netto 26%)`;
                if (suggestedNet > 0) {
                    dom.bankTxAmount.value = suggestedNet.toFixed(2);
                }
            } else {
                dom.bankTxTitle.innerText = "Accredito Interessi / Cedole BTP";
                dom.bankTxNote.value = "Cedole BTP / Interessi";
            }
            dom.groupSourceWallet.style.display = "block";
            dom.groupDestWallet.style.display = "none";
        } else if (type === TransactionTypes.ACCOUNT_FEE) {
            if (submitBtn) {
                submitBtn.innerText = 'Conferma Operazione';
                submitBtn.style.background = '';
            }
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
                { label: '💳 Canone Conto (Auto BPM il 10)', note: 'Canone Mensile / Annuale Conto' },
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

        // Focus automatico sul campo Importo per digitazione immediata
        setTimeout(() => {
            if (dom.bankTxAmount) {
                dom.bankTxAmount.focus();
                dom.bankTxAmount.select();
            }
        }, 100);
    }

    function closeBankModal() {
        if (dom.bankModal) dom.bankModal.classList.add('hidden');
        if (dom.formBankTx) dom.formBankTx.dataset.statementMonth = '';
        // Pulizia chip costi conto (evita duplicazioni alla riapertura)
        const chips = document.getElementById('account-fee-chips');
        if (chips) chips.remove();
        if (dom.bankTxNote) dom.bankTxNote.placeholder = 'es. Accredito Interessi, Giroconto...';
        const submitBtn = dom.formBankTx?.querySelector('button[type="submit"]');
        if (submitBtn) {
            submitBtn.innerText = 'Conferma Operazione';
            submitBtn.style.background = '';
        }
    }

    dom.closeBankModal?.addEventListener('click', closeBankModal);
    dom.cancelBankTx?.addEventListener('click', closeBankModal);
    dom.bankModal?.addEventListener('click', (e) => {
        if (e.target === dom.bankModal) closeBankModal();
    });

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
            const pendingStatementMonth = dom.formBankTx?.dataset?.statementMonth || null;
            BankEngine.addTransaction({
                walletId: sourceWalletId,
                destinationWalletId: type === TransactionTypes.TRANSFER ? destWalletId : null,
                amount,
                type,
                note,
                date: txDate,
                creditCardStatementMonth: (type === TransactionTypes.TRANSFER && pendingStatementMonth) ? pendingStatementMonth : null
            });
            closeBankModal();

            // Se il versamento è al Fondo Pensione Allianz Insieme, incrementa in automatico i versamenti personali e il totale
            if (type === TransactionTypes.TRANSFER && destWalletId === 'w_pension_main') {
                fetch('/api/v2/allianz/pension-fund', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ addContribution: amount })
                }).then(res => res.json()).then(data => {
                    if (data?.portfolio) {
                        portfolioData = data.portfolio;
                        renderDashboard(portfolioData, currentMarketData);
                    }
                }).catch(err => console.warn('Sync pension contribution to Allianz error:', err));
            }

            renderAccountsView();
            refreshAccountDependentDashboard();
        } catch (err) {
            showToast(err.message, 'error', 'Errore Transazione');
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
                showToast(err.message, 'error', 'Errore Saldo');
            }
        }
    });

    // ════════════════════════════════════════════════════════════════
    // ── MODAL: MODIFICA INVESTIMENTO / PARAMETRI & REPORT LINK ──
    // ════════════════════════════════════════════════════════════════
    function openEditInvestmentModal(broker, assetKey) {
        const modal = document.getElementById('modal-edit-investment');
        if (!modal) return;

        const safePort = portfolioData || {};
        let displayName = assetKey;
        let isin = '';
        let lots = 0;
        let pmc = 0;
        let value = 0;
        let price = 0;
        let reportUrl = '';
        let notes = '';

        if (broker === 'allianz') {
            const chpAsset = safePort.allianz?.challenge_pro?.assets?.[assetKey];
            const fidFund = findFidelityFund(safePort, assetKey);
            const fund = chpAsset || fidFund || {};
            displayName = fund.name || assetKey;
            isin = fund.isin || (chpAsset ? 'Unit-Linked (No ISIN)' : '');
            lots = fund.units !== undefined ? fund.units : (fund.lots || 1);
            pmc = fund.costNav !== undefined ? fund.costNav : (fund.pmc || fund.invested || 0);
            price = fund.currentNav !== undefined ? fund.currentNav : (fund.price || fund.value || 0);
            value = fund.marketValue !== undefined ? fund.marketValue : (fund.value || (lots * price));
            reportUrl = fund.reportUrl || '';
            notes = fund.notes || fund.note || '';
        } else if (broker === 'btp') {
            const btp = safePort.btp?.items?.[assetKey] || {};
            displayName = btp.name || assetKey;
            isin = btp.isin || '';
            lots = btp.nominal || 0;
            pmc = 100.0;
            price = 100.0;
            value = btp.nominal || 0;
            reportUrl = btp.reportUrl || '';
            notes = btp.note || '';
        } else if (broker === 'bpm') {
            const ast = safePort.bpm?.[assetKey] || {};
            displayName = `BPM: ${assetKey.toUpperCase()}`;
            isin = ast.isin || '';
            lots = ast.lots || 0;
            pmc = ast.pmc || 0;
            price = getAssetPrice(safePort.bpm, assetKey, currentMarketData);
            value = lots * price;
            reportUrl = ast.reportUrl || '';
            notes = ast.note || '';
        } else if (broker === 'traderepublic') {
            const ast = safePort.traderepublic?.[assetKey] || {};
            displayName = `Trade Republic: ${assetKey.toUpperCase()}`;
            isin = ast.isin || '';
            lots = ast.lots || 0;
            pmc = ast.pmc || 0;
            price = getAssetPrice(safePort.traderepublic, assetKey, currentMarketData);
            value = lots * price;
            reportUrl = ast.reportUrl || '';
            notes = ast.note || '';
        }

        const brokerInput = document.getElementById('edit-inv-broker');
        const keyInput = document.getElementById('edit-inv-key');
        const nameInput = document.getElementById('edit-inv-name');
        const isinInput = document.getElementById('edit-inv-isin');
        const lotsInput = document.getElementById('edit-inv-lots');
        const pmcInput = document.getElementById('edit-inv-pmc');
        const valInput = document.getElementById('edit-inv-value');
        const priceInput = document.getElementById('edit-inv-price');
        const reportInput = document.getElementById('edit-inv-report-url');
        const notesInput = document.getElementById('edit-inv-notes');

        if (brokerInput) brokerInput.value = broker;
        if (keyInput) keyInput.value = assetKey;
        if (nameInput) nameInput.value = displayName;
        if (isinInput) isinInput.value = isin;
        if (lotsInput) lotsInput.value = lots;
        if (pmcInput) pmcInput.value = pmc;
        if (valInput) valInput.value = value ? value.toFixed(2) : '0.00';
        if (priceInput) priceInput.value = price ? price.toFixed(2) : '0.00';
        const brokerDisplay = document.getElementById('edit-inv-broker-display');
        if (brokerDisplay) {
            const bLabels = { allianz: 'Allianz Bank', btp: 'BTP Valore (MOT)', bpm: 'Banco BPM', traderepublic: 'Trade Republic' };
            brokerDisplay.value = bLabels[broker] || broker.toUpperCase();
        }

        modal.classList.remove('hidden');
    }

    function closeEditInvestmentModal() {
        const modal = document.getElementById('modal-edit-investment');
        if (modal) modal.classList.add('hidden');
    }

    document.getElementById('close-modal-edit-inv')?.addEventListener('click', closeEditInvestmentModal);
    document.getElementById('close-modal-edit-investment')?.addEventListener('click', closeEditInvestmentModal);
    document.getElementById('btn-cancel-edit-investment')?.addEventListener('click', closeEditInvestmentModal);
    document.getElementById('modal-edit-investment')?.addEventListener('click', (e) => {
        if (e.target.id === 'modal-edit-investment') {
            closeEditInvestmentModal();
        }
    });

    document.getElementById('form-edit-investment')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById('btn-save-edit-investment');
        const originalText = submitBtn?.innerText || 'Salva';

        try {
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerText = 'Salvataggio in corso...';
            }

            const payload = {
                broker: document.getElementById('edit-inv-broker')?.value,
                assetKey: document.getElementById('edit-inv-key')?.value,
                lots: parseFloat(document.getElementById('edit-inv-lots')?.value) || 0,
                pmc: parseFloat(document.getElementById('edit-inv-pmc')?.value) || 0,
                isin: document.getElementById('edit-inv-isin')?.value || '',
                marketValue: parseFloat(document.getElementById('edit-inv-value')?.value) || 0,
                unitPrice: parseFloat(document.getElementById('edit-inv-price')?.value) || 0,
                reportUrl: document.getElementById('edit-inv-report-url')?.value || '',
                notes: document.getElementById('edit-inv-notes')?.value || ''
            };

            const res = await fetch('/api/v2/portfolio/investment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Errore durante il salvataggio dei parametri');

            closeEditInvestmentModal();
            showToast(data.message || 'Investimento aggiornato su portfolio.json con successo!', 'success', 'Salvataggio Eseguito');

            const pRes = await fetch(`/api/v2/portfolio?t=${Date.now()}`);
            portfolioData = await pRes.json();
            renderDashboard(portfolioData, currentMarketData);
        } catch (err) {
            console.error('Save Investment Error:', err);
            showToast(err.message, 'error', 'Errore Salvataggio');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerText = originalText;
            }
        }
    });

    // ════════════════════════════════════════════════════════════════
    // ── MODAL: AGGIORNAMENTO RAPIDO TOTALE ALLIANZ WEALTH ──
    // ════════════════════════════════════════════════════════════════
    function updateAllianzQuickModalDisplay() {
        const select = document.getElementById('allianz-quick-dossier-select');
        const disp = document.getElementById('allianz-quick-current-display');
        const input = document.getElementById('allianz-quick-new-total');
        const note = document.getElementById('allianz-quick-note');
        if (!disp || !input) return;

        const dKey = select ? select.value : 'challenge_pro';
        const cpVal = portfolioData?.allianz?.challenge_pro?.totalValue || 36824.09;
        const fidVal = portfolioData?.allianz?.fidelity?.totalValue || 30017.24;
        const penVal = portfolioData?.allianz?.pension_fund?.totalValue || 44300.00;
        const totalVal = portfolioData?.totalAllianzValue || (cpVal + fidVal + penVal);

        let curVal = cpVal;
        if (dKey === 'challenge_pro') {
            curVal = cpVal;
            if (note) note.textContent = 'Le 6 linee interne di Challenge Pro e i comparti Obbligazionario (29,7%) e Azionario (70,3%) verranno proporzionati in automatico.';
        } else if (dKey === 'fidelity') {
            curVal = fidVal;
            if (note) note.textContent = 'I 5 fondi Fidelity (100% Azionario) verranno proporzionati in base ai pesi effettivi.';
        } else if (dKey === 'pension_fund') {
            curVal = penVal;
            if (note) note.textContent = 'Aggiorna il controvalore totale del Fondo Pensione Allianz Insieme: la crescita azionaria aggiornerà in tempo reale la plusvalenza e gli interessi maturati rispetto ai versamenti (personali + TFR).';
        } else {
            curVal = totalVal;
            if (note) note.textContent = 'Tutti i dossier Allianz verranno ricalibrati proporzionalmente al loro controvalore.';
        }

        disp.textContent = formatEuro(curVal);
        input.value = curVal.toFixed(2);
    }

    function openAllianzQuickUpdateModal(dossierKey = null) {
        const modal = document.getElementById('modal-allianz-quick-update');
        if (!modal) return;

        const select = document.getElementById('allianz-quick-dossier-select');
        if (select && dossierKey) {
            select.value = dossierKey;
        }

        updateAllianzQuickModalDisplay();

        const input = document.getElementById('allianz-quick-new-total');
        if (input) {
            setTimeout(() => {
                input.focus();
                input.select();
            }, 100);
        }

        modal.classList.remove('hidden');
    }

    function closeAllianzQuickUpdateModal() {
        const modal = document.getElementById('modal-allianz-quick-update');
        if (modal) modal.classList.add('hidden');
    }

    document.getElementById('allianz-quick-dossier-select')?.addEventListener('change', updateAllianzQuickModalDisplay);
    document.getElementById('close-modal-allianz-quick')?.addEventListener('click', closeAllianzQuickUpdateModal);
    document.getElementById('btn-cancel-allianz-quick')?.addEventListener('click', closeAllianzQuickUpdateModal);

    document.addEventListener('click', (e) => {
        if (e.target.closest('#btn-quick-update-allianz-main') || e.target.closest('#btn-open-allianz-quick-modal') || e.target.closest('#btn-quick-update-from-cockpit')) {
            e.preventDefault();
            openAllianzQuickUpdateModal();
        }
    });

    document.getElementById('form-allianz-quick-update')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById('btn-confirm-allianz-quick');
        const originalText = submitBtn?.innerText || 'Ricalcola e Salva';

        try {
            const valInput = document.getElementById('allianz-quick-new-total');
            const select = document.getElementById('allianz-quick-dossier-select');
            const dossierKey = select ? select.value : 'challenge_pro';
            const newTotal = parseFloat(valInput?.value);
            if (isNaN(newTotal) || newTotal <= 0) {
                throw new Error('Inserisci un importo totale valido per il dossier Allianz');
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerText = 'Ricalcolo in corso...';
            }

            const res = await fetch('/api/v2/allianz/quick-update', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ dossierKey, newTotal })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Errore durante l\'aggiornamento del dossier Allianz');

            closeAllianzQuickUpdateModal();
            showToast(data.message || `Dossier ${dossierKey} aggiornato a ${formatEuro(newTotal)} con successo!`, 'success', 'Allianz Aggiornato');

            const pRes = await fetch(`/api/v2/portfolio?t=${Date.now()}`);
            portfolioData = await pRes.json();
            renderDashboard(portfolioData, currentMarketData);
        } catch (err) {
            console.error('Quick Update Allianz Error:', err);
            showToast(err.message, 'error', 'Errore Aggiornamento');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerText = originalText;
            }
        }
    });

    // ════════════════════════════════════════════════════════════════
    // ── MODAL: AGGIUNGI QUOTA TFR / VERSAMENTO FONDO PENSIONE ──
    // ════════════════════════════════════════════════════════════════
    function openPensionContributionModal(defaultType = 'tfr') {
        const modal = document.getElementById('modal-pension-tfr-contribution');
        if (!modal) return;

        const typeSelect = document.getElementById('pension-contrib-type');
        const titleEl = document.getElementById('pension-modal-title');
        const iconEl = document.getElementById('pension-modal-icon');
        const descEl = document.getElementById('pension-contrib-desc');
        const dateInput = document.getElementById('pension-contrib-date');
        const amtInput = document.getElementById('pension-contrib-amount');
        const noteInput = document.getElementById('pension-contrib-note');
        const chkTotal = document.getElementById('pension-contrib-update-total');

        if (typeSelect) typeSelect.value = defaultType;
        if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
        if (amtInput) {
            amtInput.value = '';
            setTimeout(() => amtInput.focus(), 100);
        }
        if (chkTotal) chkTotal.checked = true;

        const updateTypeUI = () => {
            const curType = typeSelect ? typeSelect.value : 'tfr';
            if (curType === 'tfr') {
                if (iconEl) iconEl.textContent = '🏢';
                if (titleEl) titleEl.textContent = 'Aggiungi Quota TFR Fondo Pensione';
                if (descEl) descEl.textContent = "Il TFR versato dall'azienda gode di tassazione agevolata al 9-15% a scadenza ed è esente dall'imposta sui capital gain ordinari del 26%.";
                if (noteInput && (!noteInput.value || noteInput.value.includes('Versamento'))) noteInput.value = 'Quota TFR aziendale';
            } else {
                if (iconEl) iconEl.textContent = '👤';
                if (titleEl) titleEl.textContent = 'Registra Versamento Volontario';
                if (descEl) descEl.textContent = "I versamenti volontari sono deducibili dall'IRPEF fino a € 5.300/anno (aliquota marginale 43% = fino a € 2.279 di rimborso 730).";
                if (noteInput && (!noteInput.value || noteInput.value.includes('TFR'))) noteInput.value = 'Versamento volontario deducibile';
            }
        };

        if (typeSelect && !typeSelect.dataset.wired) {
            typeSelect.dataset.wired = 'true';
            typeSelect.addEventListener('change', updateTypeUI);
        }
        updateTypeUI();

        modal.classList.remove('hidden');
    }

    function closePensionContributionModal() {
        const modal = document.getElementById('modal-pension-tfr-contribution');
        if (modal) modal.classList.add('hidden');
    }

    document.getElementById('close-modal-pension-tfr')?.addEventListener('click', closePensionContributionModal);
    document.getElementById('btn-cancel-pension-contrib')?.addEventListener('click', closePensionContributionModal);

    document.getElementById('form-pension-tfr-contribution')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById('btn-confirm-pension-contrib');
        const originalText = submitBtn?.innerText || 'Salva e Ricalcola';

        try {
            const type = document.getElementById('pension-contrib-type')?.value || 'tfr';
            const amount = parseFloat(document.getElementById('pension-contrib-amount')?.value);
            const date = document.getElementById('pension-contrib-date')?.value || new Date().toISOString();
            const note = document.getElementById('pension-contrib-note')?.value?.trim();
            const updateTotalValue = document.getElementById('pension-contrib-update-total')?.checked ?? true;

            if (isNaN(amount) || amount <= 0) {
                throw new Error('Inserisci un importo valido');
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerText = 'Registrazione in corso...';
            }

            const res = await fetch('/api/v2/allianz/pension-fund', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contributionType: type,
                    amount,
                    note,
                    date,
                    updateTotalValue
                })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Errore durante la registrazione del contributo');

            closePensionContributionModal();
            const typeLabel = type === 'tfr' ? 'Quota TFR' : 'Versamento volontario';
            showToast(`${typeLabel} di ${formatEuro(amount)} registrata con successo! Interessi ricalcolati: ${formatEuro(data.pensionFund.accruedInterest)}`, 'success', 'Fondo Pensione Aggiornato');

            const pRes = await fetch(`/api/v2/portfolio?t=${Date.now()}`);
            portfolioData = await pRes.json();
            renderDashboard(portfolioData, currentMarketData);
        } catch (err) {
            console.error('Pension contribution error:', err);
            showToast(err.message, 'error', 'Errore Contributo');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerText = originalText;
            }
        }
    });

    // ── Asset PAC Modal Execution ──
    const PAC_ASSETS = ['equity', 'dividend', 'scv_us', 'scv_eu', 'bond', 'gold'];

    dom.btnCloseModal?.addEventListener('click', () => {
        dom.modal.classList.add('hidden');
    });

    function updatePacModalForBroker() {
        const broker = dom.pacBrokerSelect?.value || 'bpm';
        const isTR = broker === 'traderepublic';

        const monthsList = ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"];
        if (dom.orderMonth) {
            dom.orderMonth.value = monthsList[new Date().getMonth()];
        }

        if (isTR) {
            const trEqPrice    = getAssetPrice(portfolioData?.traderepublic, 'smallcap', currentMarketData) || currentMarketData?.isinPrices?.['IE000VAHT5T0'] || 4.285;
            const trDivPrice   = getAssetPrice(portfolioData?.traderepublic, 'dividend', currentMarketData) || currentMarketData?.isinPrices?.['IE00BK5BR626'] || 93.30;
            const trScvUsPrice = getAssetPrice(portfolioData?.traderepublic, 'scv_us', currentMarketData)   || currentMarketData?.isinPrices?.['IE00BSPLC413'] || 85.10;
            const trScvEuPrice = getAssetPrice(portfolioData?.traderepublic, 'scv_eu', currentMarketData)   || currentMarketData?.isinPrices?.['IE00BSPLC298'] || 70.67;
            if (dom.manualPriceEquity)   dom.manualPriceEquity.value   = trEqPrice;
            if (dom.manualPriceDividend) dom.manualPriceDividend.value = trDivPrice;
            if (dom.manualPriceScvUs)    dom.manualPriceScvUs.value    = trScvUsPrice;
            if (dom.manualPriceScvEu)    dom.manualPriceScvEu.value    = trScvEuPrice;

            if (dom.manualPriceSmallcap)  dom.manualPriceSmallcap.closest('.mini-form-group').style.display  = 'none';
            if (dom.manualPriceDividend)  dom.manualPriceDividend.closest('.mini-form-group').style.display  = 'block';
            if (dom.manualPriceScvUs)     dom.manualPriceScvUs.closest('.mini-form-group').style.display     = 'block';
            if (dom.manualPriceScvEu)     dom.manualPriceScvEu.closest('.mini-form-group').style.display     = 'block';
            if (dom.manualPriceBond)      dom.manualPriceBond.closest('.mini-form-group').style.display      = 'none';
            if (dom.manualPriceOvernight) dom.manualPriceOvernight.closest('.mini-form-group').style.display = 'none';
            if (dom.manualPriceGold)      dom.manualPriceGold.closest('.mini-form-group').style.display      = 'none';
            
            const eqLabel    = dom.manualPriceEquity?.previousElementSibling;
            if (eqLabel) eqLabel.innerText = 'VALL (Vanguard All-Cap) €';
            const divLabel   = dom.manualPriceDividend?.previousElementSibling;
            if (divLabel) divLabel.innerText = 'VHYA (High Dividend) €';
            const scvUsLabel = dom.manualPriceScvUs?.previousElementSibling;
            if (scvUsLabel) scvUsLabel.innerText = 'ZPRV (USA SCV) €';
            const scvEuLabel = dom.manualPriceScvEu?.previousElementSibling;
            if (scvEuLabel) scvEuLabel.innerText = 'ZPRX (EU SCV) €';

            if (dom.s3CommSmallcap)  dom.s3CommSmallcap.closest('.mini-form-group').style.display  = 'none';
            if (dom.s3CommDividend)  dom.s3CommDividend.closest('.mini-form-group').style.display  = 'block';
            if (dom.s3CommScvUs)     dom.s3CommScvUs.closest('.mini-form-group').style.display     = 'block';
            if (dom.s3CommScvEu)     dom.s3CommScvEu.closest('.mini-form-group').style.display     = 'block';
            if (dom.s3CommBond)      dom.s3CommBond.closest('.mini-form-group').style.display      = 'none';
            if (dom.s3CommOvernight) dom.s3CommOvernight.closest('.mini-form-group').style.display = 'none';
            if (dom.s3CommGold)      dom.s3CommGold.closest('.mini-form-group').style.display      = 'none';
            if (dom.s3CommEquity)    dom.s3CommEquity.previousElementSibling.innerText   = 'Comm. VALL €';
            if (dom.s3CommDividend)  dom.s3CommDividend.previousElementSibling.innerText = 'Comm. VHYA €';
            if (dom.s3CommScvUs)     dom.s3CommScvUs.previousElementSibling.innerText    = 'Comm. ZPRV €';
            if (dom.s3CommScvEu)     dom.s3CommScvEu.previousElementSibling.innerText    = 'Comm. ZPRX €';

            if (dom.s3PriceSmallcap)  dom.s3PriceSmallcap.closest('.mini-form-group').style.display  = 'none';
            if (dom.s3PriceDividend)  dom.s3PriceDividend.closest('.mini-form-group').style.display  = 'block';
            if (dom.s3PriceScvUs)     dom.s3PriceScvUs.closest('.mini-form-group').style.display     = 'block';
            if (dom.s3PriceScvEu)     dom.s3PriceScvEu.closest('.mini-form-group').style.display     = 'block';
            if (dom.s3PriceBond)      dom.s3PriceBond.closest('.mini-form-group').style.display      = 'none';
            if (dom.s3PriceOvernight) dom.s3PriceOvernight.closest('.mini-form-group').style.display = 'none';
            if (dom.s3PriceGold)      dom.s3PriceGold.closest('.mini-form-group').style.display      = 'none';
            if (dom.s3PriceEquity)    dom.s3PriceEquity.previousElementSibling.innerText   = 'VALL €';
            if (dom.s3PriceDividend)  dom.s3PriceDividend.previousElementSibling.innerText = 'VHYA €';
            if (dom.s3PriceScvUs)     dom.s3PriceScvUs.previousElementSibling.innerText    = 'ZPRV €';
            if (dom.s3PriceScvEu)     dom.s3PriceScvEu.previousElementSibling.innerText    = 'ZPRX €';
        } else {
            const bpmEqPrice = getAssetPrice(portfolioData?.bpm, 'equity', currentMarketData) || currentMarketData?.prices?.equity || 166.28;
            const bpmBoPrice = getAssetPrice(portfolioData?.bpm, 'bond', currentMarketData) || currentMarketData?.prices?.bond || 4.8875;
            const bpmGoPrice = getAssetPrice(portfolioData?.bpm, 'gold', currentMarketData) || currentMarketData?.prices?.gold || 76.53;
            if (dom.manualPriceEquity)   dom.manualPriceEquity.value   = bpmEqPrice;
            if (dom.manualPriceBond)     dom.manualPriceBond.value     = bpmBoPrice;
            if (dom.manualPriceGold)     dom.manualPriceGold.value     = bpmGoPrice;

            if (dom.manualPriceSmallcap)  dom.manualPriceSmallcap.closest('.mini-form-group').style.display  = 'none';
            if (dom.manualPriceDividend)  dom.manualPriceDividend.closest('.mini-form-group').style.display  = 'none';
            if (dom.manualPriceScvUs)     dom.manualPriceScvUs.closest('.mini-form-group').style.display     = 'none';
            if (dom.manualPriceScvEu)     dom.manualPriceScvEu.closest('.mini-form-group').style.display     = 'none';
            if (dom.manualPriceBond)      dom.manualPriceBond.closest('.mini-form-group').style.display      = 'block';
            if (dom.manualPriceOvernight) dom.manualPriceOvernight.closest('.mini-form-group').style.display = 'none';
            if (dom.manualPriceGold)      dom.manualPriceGold.closest('.mini-form-group').style.display      = 'block';
            
            const eqLabel = dom.manualPriceEquity?.previousElementSibling;
            if (eqLabel) eqLabel.innerText = 'VWCE (Azionario Globale) €';
            const boLabel = dom.manualPriceBond?.previousElementSibling;
            if (boLabel) boLabel.innerText = 'AGGH (Obbligazionario) €';
            const goLabel = dom.manualPriceGold?.previousElementSibling;
            if (goLabel) goLabel.innerText = 'SGLN (Oro Fisico) €';

            if (dom.s3CommSmallcap)  dom.s3CommSmallcap.closest('.mini-form-group').style.display  = 'none';
            if (dom.s3CommDividend)  dom.s3CommDividend.closest('.mini-form-group').style.display  = 'none';
            if (dom.s3CommScvUs)     dom.s3CommScvUs.closest('.mini-form-group').style.display     = 'none';
            if (dom.s3CommScvEu)     dom.s3CommScvEu.closest('.mini-form-group').style.display     = 'none';
            if (dom.s3CommBond)      dom.s3CommBond.closest('.mini-form-group').style.display      = 'block';
            if (dom.s3CommOvernight) dom.s3CommOvernight.closest('.mini-form-group').style.display = 'none';
            if (dom.s3CommGold)      dom.s3CommGold.closest('.mini-form-group').style.display      = 'block';
            if (dom.s3CommEquity)    dom.s3CommEquity.previousElementSibling.innerText = 'Comm. VWCE €';
            if (dom.s3CommBond)      dom.s3CommBond.previousElementSibling.innerText   = 'Comm. AGGH €';
            if (dom.s3CommGold)      dom.s3CommGold.previousElementSibling.innerText   = 'Comm. SGLN €';

            if (dom.s3PriceSmallcap)  dom.s3PriceSmallcap.closest('.mini-form-group').style.display  = 'none';
            if (dom.s3PriceDividend)  dom.s3PriceDividend.closest('.mini-form-group').style.display  = 'none';
            if (dom.s3PriceScvUs)     dom.s3PriceScvUs.closest('.mini-form-group').style.display     = 'none';
            if (dom.s3PriceScvEu)     dom.s3PriceScvEu.closest('.mini-form-group').style.display     = 'none';
            if (dom.s3PriceBond)      dom.s3PriceBond.closest('.mini-form-group').style.display      = 'block';
            if (dom.s3PriceOvernight) dom.s3PriceOvernight.closest('.mini-form-group').style.display = 'none';
            if (dom.s3PriceGold)      dom.s3PriceGold.closest('.mini-form-group').style.display      = 'block';
            if (dom.s3PriceEquity)    dom.s3PriceEquity.previousElementSibling.innerText = 'VWCE €';
            if (dom.s3PriceBond)      dom.s3PriceBond.previousElementSibling.innerText   = 'AGGH €';
            if (dom.s3PriceGold)      dom.s3PriceGold.previousElementSibling.innerText   = 'SGLN €';
        }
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
                smallcap: 'Global All-Cap (VALL)',
                dividend: 'High Dividend (VHYA)',
                scv_us: 'USA Small Cap Value (ZPRV)',
                scv_eu: 'EU Small Cap Value (ZPRX)',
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
            showToast("Inserisci un importo valido.", "warning", "Dati Incompleti");
            return;
        }

        const asset = portfolioData.traderepublic[assetKey];
        const isin = asset?.isin;
        const livePrice = (isin && currentMarketData?.isinPrices?.[isin]) ? currentMarketData.isinPrices[isin] : (currentMarketData?.prices?.[assetKey] || 0);

        if (livePrice <= 0) {
            showToast("Prezzo dell'asset non disponibile per calcolare i lotti.", "warning", "Prezzo Non Disponibile");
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
                showToast(`✅ Cashback di ${formatEuro(amount)} registrato con successo!`, "success", "Cashback Registrato");
                loadAllData();
            } else {
                showToast("Errore registrazione cashback", "error", "Operazione Fallita");
            }
        } catch (err) {
            console.error(err);
            showToast("Errore di connessione durante la registrazione del cashback", "error", "Errore Rete");
        }
    });

    // ═══ LOGICA VENDITA QUOTE ETF (SELL MODAL) ═══
    function getSellLivePrice() {
        const broker = document.getElementById('sell-broker-select')?.value || 'bpm';
        const assetKey = document.getElementById('sell-asset-select')?.value || 'equity';
        const brokerPort = portfolioData?.[broker] || portfolioData?.bpm;
        if (!brokerPort || !brokerPort[assetKey]) return 0;
        const isin = brokerPort[assetKey].isin;
        const pmc = Number(brokerPort[assetKey].pmc) || 0;
        return (isin && currentMarketData?.isinPrices?.[isin]) ? currentMarketData.isinPrices[isin] : (currentMarketData?.prices?.[assetKey] || pmc || 0);
    }

    function updateSellPositionInfo() {
        const broker = document.getElementById('sell-broker-select')?.value || 'bpm';
        const assetKey = document.getElementById('sell-asset-select')?.value || 'equity';
        const brokerPort = portfolioData?.[broker] || portfolioData?.bpm;
        
        if (!brokerPort || !brokerPort[assetKey]) return;

        const assetData = brokerPort[assetKey];
        const lots = Number(assetData.lots) || 0;
        const pmc = Number(assetData.pmc) || 0;
        const price = getSellLivePrice();
        const estVal = lots * price;

        const infoLotsEl = document.getElementById('sell-info-lots');
        const infoPmcEl = document.getElementById('sell-info-pmc');
        const infoValEl = document.getElementById('sell-info-val');

        if (infoLotsEl) infoLotsEl.innerText = `${lots} lotti`;
        if (infoPmcEl) infoPmcEl.innerText = `€${pmc.toFixed(2)}`;
        if (infoValEl) infoValEl.innerText = `€${estVal.toFixed(2)} (Borsa €${price.toFixed(2)})`;
    }

    function openSellModal() {
        const months = ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"];
        const now = new Date();
        const currentMonthLabel = `${months[now.getMonth()]} ${now.getFullYear()}`;

        const monthInput = document.getElementById('sell-input-month');
        const lotsInput = document.getElementById('sell-input-lots');
        const netInput = document.getElementById('sell-input-net-amount');
        const noteInput = document.getElementById('sell-input-note');
        const modal = document.getElementById('modal-sell-order');

        if (monthInput) monthInput.value = currentMonthLabel;
        if (lotsInput) lotsInput.value = '';
        if (netInput) netInput.value = '';
        if (noteInput) noteInput.value = '';

        updateSellPositionInfo();
        modal?.classList.remove('hidden');
    }

    document.getElementById('btn-vendi-etf')?.addEventListener('click', openSellModal);
    document.getElementById('close-sell-modal')?.addEventListener('click', () => document.getElementById('modal-sell-order')?.classList.add('hidden'));
    document.getElementById('btn-cancel-sell')?.addEventListener('click', () => document.getElementById('modal-sell-order')?.classList.add('hidden'));
    document.getElementById('sell-broker-select')?.addEventListener('change', updateSellPositionInfo);
    document.getElementById('sell-asset-select')?.addEventListener('change', updateSellPositionInfo);

    // Auto-calcola i lotti quando l'utente digita l'importo netto incassato
    document.getElementById('sell-input-net-amount')?.addEventListener('input', (e) => {
        const netAmount = parseFloat(e.target.value);
        const price = getSellLivePrice();
        const lotsInput = document.getElementById('sell-input-lots');
        if (!isNaN(netAmount) && netAmount > 0 && price > 0 && lotsInput) {
            lotsInput.value = (netAmount / price).toFixed(3);
        }
    });

    // Auto-calcola l'importo netto quando l'utente digita i lotti
    document.getElementById('sell-input-lots')?.addEventListener('input', (e) => {
        const lots = parseFloat(e.target.value);
        const price = getSellLivePrice();
        const netInput = document.getElementById('sell-input-net-amount');
        if (!isNaN(lots) && lots > 0 && price > 0 && netInput) {
            netInput.value = (lots * price).toFixed(2);
        }
    });

    document.getElementById('sell-order-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const broker = document.getElementById('sell-broker-select')?.value || 'bpm';
        const asset = document.getElementById('sell-asset-select')?.value || 'equity';
        let netAmount = parseFloat(document.getElementById('sell-input-net-amount')?.value);
        let lots = parseFloat(document.getElementById('sell-input-lots')?.value);
        const month = document.getElementById('sell-input-month')?.value;
        const note = document.getElementById('sell-input-note')?.value;
        const price = getSellLivePrice();

        if (isNaN(netAmount) || netAmount <= 0) {
            showToast("Inserisci un importo netto incassato valido (€).", "warning", "Importo Non Valido");
            return;
        }

        if (isNaN(lots) || lots <= 0) {
            if (price > 0) {
                lots = Math.round((netAmount / price) * 1000) / 1000;
            } else {
                showToast("Prezzo di borsa non disponibile. Inserisci manualmente le quote.", "warning", "Prezzo Non Disponibile");
                return;
            }
        }

        try {
            const res = await fetch('/api/v2/sell', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ broker, asset, lots, netAmount, month, note })
            });
            const data = await res.json();
            if (data.success) {
                document.getElementById('modal-sell-order')?.classList.add('hidden');
                await loadAllData();
                showToast(`✅ Vendita di ${lots} quote (${asset.toUpperCase()}) registrata! Accreditati €${netAmount.toFixed(2)} su ${broker.toUpperCase()}.`, "success", "Vendita Registrata");
            } else {
                showAppAlert({
                    title: 'Errore Registrazione Vendita',
                    icon: '❌',
                    type: 'error',
                    message: data.error || 'Impossibile completare la vendita.'
                });
            }
        } catch (err) {
            console.error("Sell Order Error:", err);
            showToast("Errore durante l'invio della vendita.", "error", "Errore Rete");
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

    async function runPacAllocation(customOverridePrices = null) {
        const amount = parseFloat(dom.inputAmount?.value);
        const broker = dom.pacBrokerSelect?.value || 'bpm';
        if (isNaN(amount) || amount < 100) {
            showToast("Inserisci un importo valido (almeno 100 €).", "warning", "Importo Non Valido");
            return;
        }

        const overridePrices = {};
        const activeAssets = broker === 'traderepublic' ? ['equity', 'dividend', 'scv_us', 'scv_eu'] : ['equity', 'bond', 'gold'];

        activeAssets.forEach(a => {
            const cap = toCamelCap(a);
            // Su Trade Republic la chiave PAC 'equity' corrisponde a VALL ('smallcap', IE000VAHT5T0), NON a VWCE
            const priceLookupKey = (broker === 'traderepublic' && a === 'equity') ? 'smallcap' : a;
            const livePrice = getAssetPrice(portfolioData?.[broker], priceLookupKey, currentMarketData)
                || (currentMarketData?.prices?.[priceLookupKey] || 0);
            const customVal = customOverridePrices ? parseFloat(customOverridePrices[a]) : NaN;
            const manualVal = parseFloat(dom[`manualPrice${cap}`]?.value);
            overridePrices[a] = (!isNaN(customVal) && customVal > 0)
                ? customVal
                : ((!isNaN(manualVal) && manualVal > 0) ? manualVal : livePrice);
        });

        if (activeAssets.some(a => overridePrices[a] <= 0)) {
            showToast("Inserisci prezzi validi (maggiori di zero) per gli asset del conto selezionato.", "warning", "Prezzi Non Validi");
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
                        result.split[id].amount = amount * (result.split[id].purchaseWeight || 0);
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
                const cap = toCamelCap(a);
                if (dom[`s3Price${cap}`] && result.split[a]) dom[`s3Price${cap}`].value = result.split[a].price || 0;
                if (dom[`s3Comm${cap}`]) dom[`s3Comm${cap}`].value = 0;
            });

            result.amount = amount;
            currentSplitResult = result;

            renderResults(result);
            showStep(3);

        } catch (error) {
            console.error(error);
            showAppAlert({
                title: 'Errore Riparto PAC',
                icon: '❌',
                type: 'error',
                message: `Impossibile completare il calcolo del riparto:\n${error.message}`
            });
            showStep(1);
        }
    }

    function updatePacDistributionSummary() {
        const summaryEl = document.getElementById('pac-distribution-summary');
        if (!summaryEl || !currentSplitResult) return;

        const isTR = currentSplitResult.broker === 'traderepublic';
        const budget = parseFloat(currentSplitResult.amount) || 0;
        const activeInputs = dom.resultsContainer?.querySelectorAll(isTR ? '.manual-amount-tr' : '.lots-input') || [];

        let totalDistributed = 0;
        const perAsset = {};
        activeInputs.forEach(inp => {
            const aId = inp.dataset.asset;
            const price = parseFloat(inp.dataset.price) || 0;
            const val = isTR ? Math.max(0, parseFloat(inp.value) || 0) : Math.max(0, (parseInt(inp.value) || 0) * price);
            perAsset[aId] = val;
            totalDistributed += val;
        });

        // Aggiorna la % di ogni card in tempo reale
        Object.entries(perAsset).forEach(([aId, val]) => {
            const pctEl = document.getElementById(`alloc-pct-${aId}`);
            if (pctEl) {
                const pct = totalDistributed > 0 ? ((val / totalDistributed) * 100).toFixed(1) : '0.0';
                pctEl.textContent = `${pct}%`;
            }
        });

        const diff = Math.round((budget - totalDistributed) * 100) / 100;
        const diffColor = Math.abs(diff) <= 0.05 ? '#10b981' : (diff > 0 ? '#f59e0b' : '#ef4444');
        const diffLabel = Math.abs(diff) <= 0.05
            ? '✅ 100% Distribuito'
            : (diff > 0 ? `Residuo / Cassa: ${formatEuro(diff)}` : `Eccedenza: +${formatEuro(Math.abs(diff))}`);

        summaryEl.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                <span style="font-size:0.82rem; color:var(--text-dim);">
                    Budget PAC: <strong style="color:#fff; font-family:var(--mono);">${formatEuro(budget)}</strong> &bull;
                    Totale Distribuito: <strong style="color:#818cf8; font-family:var(--mono);">${formatEuro(totalDistributed)}</strong>
                </span>
                <span style="font-size:0.82rem; font-weight:700; color:${diffColor}; font-family:var(--mono);">
                    ${diffLabel}
                </span>
            </div>
        `;
    }

    dom.btnCalcola?.addEventListener('click', () => runPacAllocation());

    dom.btnBack?.addEventListener('click', () => {
        showStep(1);
    });

    dom.btnCloseSuccess?.addEventListener('click', () => {
        dom.modal?.classList.add('hidden');
    });

    dom.btnRecalculateS3?.addEventListener('click', async () => {
        const broker = dom.pacBrokerSelect?.value || 'bpm';
        const activeAssets = broker === 'traderepublic' ? ['equity', 'dividend', 'scv_us', 'scv_eu'] : ['equity', 'bond', 'gold'];
        const customPrices = {};
        activeAssets.forEach(a => {
            const cap = toCamelCap(a);
            const val = parseFloat(dom[`s3Price${cap}`]?.value);
            if (!isNaN(val) && val > 0) {
                customPrices[a] = val;
                if (dom[`manualPrice${cap}`]) dom[`manualPrice${cap}`].value = val;
            }
        });
        await runPacAllocation(customPrices);
    });

    dom.btnRefreshPacPrices?.addEventListener('click', async () => {
        if (!dom.btnRefreshPacPrices) return;
        const originalText = dom.btnRefreshPacPrices.innerText;
        dom.btnRefreshPacPrices.disabled = true;
        dom.btnRefreshPacPrices.innerText = '⌛';
        try {
            const res = await fetch('/api/v2/refresh-market', { method: 'POST' });
            const data = await res.json();
            if (!data.error) {
                currentMarketData = data;
                updatePacModalForBroker();
                await runPacAllocation();
                showToast("Prezzi PAC aggiornati e riparto ricalcolato!", "success", "Prezzi Aggiornati");
            }
        } catch (err) {
            console.error('[Refresh PAC Prices Error]', err);
            showToast("Impossibile aggiornare i prezzi di mercato.", "error", "Errore Aggiornamento");
        } finally {
            dom.btnRefreshPacPrices.disabled = false;
            dom.btnRefreshPacPrices.innerText = originalText;
        }
    });

    dom.btnRetryAI?.addEventListener('click', () => runPacAllocation());

    function renderResults(res) {
        if (dom.pacLastUpdate) dom.pacLastUpdate.innerText = formatMarketUpdate(currentMarketData);
        dom.aiText.innerText = res.explanation || "Analisi completata.";

        dom.resultsContainer.innerHTML = '';
        if (res.strongBondOverweightMode) {
            dom.resultsContainer.innerHTML += `
                <div style="grid-column: 1 / -1; background: rgba(99,102,241,0.12); border: 1px solid #6366f1; border-radius: 12px; padding: 1rem 1.25rem; margin-bottom: 0.75rem; display: flex; align-items: center; gap: 1rem;">
                    <div style="font-size: 1.6rem;">🛡️</div>
                    <div>
                        <div style="color: #6366f1; font-weight: 700; font-size: 0.95rem;">PROTEZIONE ASSET ALLOCATION ATTIVA (BTP 100.000€)</div>
                        <div style="color: var(--text-dim); font-size: 0.82rem; margin-top: 2px;">
                            Rilevato marcato sovrappeso obbligazionario per effetto dei titoli di stato BTP a valore nominale. Per ribilanciare verso i pesi target (60% Azioni / 35% Bond / 5% Oro), il <strong>100%</strong> dell'acquisto PAC viene direzionato sull'Azionario.
                        </div>
                    </div>
                </div>
            `;
        }
        const isTR = res.broker === 'traderepublic';
        const assetsInfo = {
            equity: { 
                name: isTR ? 'VALL (Vanguard FTSE Global All-Cap · 0.07%)' : 'VWCE (Azionario Globale)', 
                icon: '📈' 
            },
            dividend: { name: 'VHYA (Vanguard All-World High Dividend · 0.29%)', icon: '💰' },
            scv_us: { name: 'ZPRV (SPDR USA Small Cap Value · 0.30%)', icon: '🇺🇸' },
            scv_eu: { name: 'ZPRX (SPDR Europe Small Cap Value · 0.30%)', icon: '🇪🇺' },
            bond: { name: 'AGGH (Obbligazionario Globale EUR Hedged)', icon: '📜' },
            gold: { name: 'SGLD (Oro Fisico ETC)', icon: '🏆' }
        };

        const allowedForBroker = isTR ? ['equity', 'dividend', 'scv_us', 'scv_eu'] : ['equity', 'bond', 'gold'];
        const pacAssetKeys = allowedForBroker.filter(k => res.split[k]);
        pacAssetKeys.forEach(assetId => {
            const a = { id: assetId, ...assetsInfo[assetId] };
            const data = res.split[a.id];
            const purchaseWeight = (data.purchaseWeight !== undefined) ? data.purchaseWeight : (data.weight || 0);
            const purchasePct = (purchaseWeight * 100).toFixed(1);
            const isPaused = (data.amount || 0) <= 0;

            let inputHtml = '';
            if (isTR) {
                inputHtml = `
                    <div class="manual-lots-row" style="margin-top:0.5rem;">
                        <label class="lots-label">Importo:</label>
                        <input type="number" step="0.01" class="lots-input manual-amount-tr" id="manual-amount-${a.id}" data-asset="${a.id}" data-price="${data.price}" value="${(data.amount || 0).toFixed(2)}" min="0">
                        <span class="lots-price-tag">€ (Lotti stimati: ${formatLots(data.lots || 0)})</span>
                    </div>
                `;
            } else {
                inputHtml = `
                    <div class="manual-lots-row" style="margin-top:0.5rem;">
                        <label class="lots-label">Lotti:</label>
                        <input type="number" class="lots-input" id="manual-lots-${a.id}" data-asset="${a.id}" data-price="${data.price}" value="${data.lots || 0}" min="0">
                        <span class="lots-price-tag">× ${formatEuro(data.price)}</span>
                    </div>
                `;
            }

            dom.resultsContainer.innerHTML += `
                <div class="alloc-card-premium" style="${isPaused ? 'opacity: 0.65;' : ''}">
                    <div class="alloc-card-header">
                        <span class="alloc-icon-mini">${a.icon}</span>
                        <div class="alloc-title-wrap">
                            <span class="alloc-name">${a.name}</span>
                            <span class="alloc-weight">Acquisto PAC: <strong id="alloc-pct-${a.id}">${purchasePct}%</strong>${isPaused ? ' · <em style="color:var(--text-dim);">In pausa</em>' : ''}</span>
                        </div>
                    </div>
                    <div class="alloc-card-body">
                        <div class="alloc-main-value" id="alloc-amount-${a.id}">${formatEuro(data.amount || 0)}</div>
                        ${inputHtml}
                    </div>
                </div>
            `;
        });

        dom.resultsContainer.innerHTML += `
            <div id="pac-distribution-summary" style="grid-column: 1 / -1; background: rgba(15,23,42,0.7); border: 1px solid rgba(99,102,241,0.3); border-radius: 10px; padding: 0.85rem 1.15rem; margin-top: 0.25rem;"></div>
        `;
        updatePacDistributionSummary();
    }

    dom.btnConferma?.addEventListener('click', async () => {
        const selectedBroker = dom.pacBrokerSelect?.value || 'bpm';
        const amount = currentSplitResult.amount;
        const isTR = (selectedBroker === 'traderepublic');
        const activeAssets = isTR ? ['equity', 'smallcap', 'dividend', 'scv_us', 'scv_eu'] : ['equity', 'smallcap', 'bond', 'gold'];

        const prices = {};
        const commissions = {};
        activeAssets.forEach(a => {
            const cap = toCamelCap(a);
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

        // Se l'ordine è su Trade Republic, assicuriamoci che l'acquisto azionario (VALL) sia salvato come smallcap
        if (selectedBroker === 'traderepublic' && split.equity && !split.smallcap) {
            split.smallcap = split.equity;
            delete split.equity;
        }

        try {
            const res = await fetch('/api/v2/execute', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    broker: selectedBroker,
                    split: split,
                    totalAmount: actualInvestedAmount,
                    month: dom.orderMonth?.value || ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"][new Date().getMonth()]
                })
            });
            const result = await res.json();
            
            if (result.success) {
                // Scalare l'importo effettivo investito in titoli dal wallet Oeconomia corrispondente
                deductFromOeconomiaWallet(selectedBroker, actualInvestedAmount, `Ordine PAC (${selectedBroker.toUpperCase()})`);
                showToast(`✅ Ordine PAC di ${formatEuro(actualInvestedAmount)} registrato su ${selectedBroker.toUpperCase()}!`, "success", "Ordine Eseguito");
                showStep(4);
                loadAllData();
            } else {
                throw new Error(result.error || 'Impossibile registrare l\'ordine PAC');
            }
        } catch (error) {
            showToast("Errore esecuzione ordine: " + (error.message || error), "error", "Operazione Fallita");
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

    // ── Calcolo Interessi Giornalieri Maturati nel Mese per Singolo Wallet (es. BBVA 4%, TR 2.5%, Revolut 2.5%) ──
    function calculateWalletMonthlyInterestStats(wallet, transactions = [], year = new Date().getFullYear(), month = new Date().getMonth() + 1) {
        const rate = Number(wallet?.interestRate) || 0;
        const currentBal = Number(wallet?.balance) || 0;
        const daysInMonth = new Date(year, month, 0).getDate();
        const now = new Date();
        const isCurrentMonth = (year === now.getFullYear() && month === (now.getMonth() + 1));
        const isPastMonth = (year < now.getFullYear() || (year === now.getFullYear() && month < (now.getMonth() + 1)));
        const elapsedDays = isCurrentMonth ? now.getDate() : (isPastMonth ? daysInMonth : 0);

        const walletTxs = (transactions || []).filter(tx => tx.walletId === wallet?.id && !isNaN(new Date(tx.date).getTime()));

        let accruedToDateGross = 0;
        let projectedMonthEndGross = 0;
        let activeDaysInMonth = 0;

        for (let d = 1; d <= daysInMonth; d++) {
            const endOfDay = new Date(year, month - 1, d, 23, 59, 59, 999);
            // Ricostruisce il saldo a fine giornata d sottraendo i movimenti successivi a endOfDay
            let balAtDay = currentBal;
            if (endOfDay < now) {
                const subsequentSum = walletTxs
                    .filter(tx => new Date(tx.date) > endOfDay)
                    .reduce((s, tx) => s + (Number(tx.amount) || 0), 0);
                balAtDay = currentBal - subsequentSum;
            }
            const positiveBal = Math.max(0, balAtDay);
            if (positiveBal > 0) activeDaysInMonth++;
            const dayGross = positiveBal * (rate / 100) / 365;
            projectedMonthEndGross += dayGross;
            if (d <= elapsedDays) {
                accruedToDateGross += dayGross;
            }
        }

        const taxFactor = 0.74; // Ritenuta fiscale 26%
        const fullYearRegimeGross = Math.max(0, currentBal) * (rate / 100);
        const fullYearRegimeNet = fullYearRegimeGross * taxFactor;
        const fullMonthRegimeNet = fullYearRegimeNet / 12;
        const dailyNet = fullYearRegimeNet / 365;

        return {
            daysInMonth,
            elapsedDays,
            activeDaysInMonth,
            accruedToDateGross: Math.round(accruedToDateGross * 100) / 100,
            accruedToDateNet: Math.round(accruedToDateGross * taxFactor * 100) / 100,
            projectedMonthEndGross: Math.round(projectedMonthEndGross * 100) / 100,
            projectedMonthEndNet: Math.round(projectedMonthEndGross * taxFactor * 100) / 100,
            fullMonthRegimeNet: Math.round(fullMonthRegimeNet * 100) / 100,
            fullYearRegimeNet: Math.round(fullYearRegimeNet * 100) / 100,
            dailyNet: Math.round(dailyNet * 100) / 100
        };
    }

    // ── Storico PAC Table ──
    function renderHistory(history) {
        if (!dom.historyTable) return;
        dom.historyTable.innerHTML = '';

        const fmtLotsIt = (val) => {
            const num = parseFloat(val);
            if (!num || isNaN(num) || num <= 0) return '0';
            return new Intl.NumberFormat('it-IT', {
                minimumFractionDigits: Number.isInteger(num) ? 0 : 3,
                maximumFractionDigits: 3
            }).format(num);
        };

        const renderAssetCell = (assetSplit, accentColor = '#fff') => {
            const lots = parseFloat(assetSplit?.lots) || 0;
            if (lots <= 0) {
                return `<span style="color: rgba(255,255,255,0.22);">—</span>`;
            }
            const price = parseFloat(assetSplit?.price) || 0;
            const amount = parseFloat(assetSplit?.amount) || (lots * price);
            return `
                <div style="line-height: 1.3;">
                    <strong style="color: ${accentColor}; font-family: var(--mono);">${fmtLotsIt(lots)} quote</strong>
                    <div style="font-size: 0.72rem; color: var(--text-dim); font-family: var(--mono);">
                        ${amount > 0 ? `<span style="color:#cbd5e1; font-weight:600;">${formatEuro(amount)}</span> &bull; ` : ''}@${formatEuro(price)}
                    </div>
                </div>
            `;
        };

        history.forEach(item => {
            const tr = document.createElement('tr');
            const dateObj = new Date(item.date);
            const dateStr = `${dateObj.getDate()}/${dateObj.getMonth()+1}/${dateObj.getFullYear()}`;
            const brokerName = (item.broker || 'bpm').toUpperCase();
            const isCashback = !!item.isCashback;
            const tagColor = isCashback ? '#10b981' : 'var(--accent)';
            const brokerTag = isCashback ? `${brokerName} CASHBACK` : brokerName;

            const split = item.split || {};
            const orderCommission = ['equity', 'smallcap', 'dividend', 'scv_us', 'scv_eu', 'bond', 'overnight', 'gold']
                .reduce((sum, k) => sum + (parseFloat(split[k]?.commission) || 0), 0);

            tr.innerHTML = `
                <td>${dateStr} <span style="font-size:0.7rem; color:${tagColor}; font-weight:bold;">[${brokerTag}]</span></td>
                <td style="font-weight:bold; font-family:var(--mono);">${formatEuro(item.totalAmount)}</td>
                <td>${renderAssetCell(split.equity, '#818cf8')}</td>
                <td>${renderAssetCell(split.smallcap, '#10b981')}</td>
                <td>${renderAssetCell(split.dividend, '#14b8a6')}</td>
                <td>${renderAssetCell(split.scv_us, '#f43f5e')}</td>
                <td>${renderAssetCell(split.scv_eu, '#a855f7')}</td>
                <td>${renderAssetCell(split.bond, '#38bdf8')}</td>
                <td>${renderAssetCell(split.overnight, '#a78bfa')}</td>
                <td>${renderAssetCell(split.gold, '#fbbf24')}</td>
                <td style="font-family:var(--mono); color:var(--text-dim);">${formatEuro(split.cashBuffer || 0)}</td>
                <td style="font-family:var(--mono); color:${orderCommission > 0 ? '#f87171' : 'var(--text-dim)'};">${formatEuro(orderCommission)}</td>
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
                        showToast("Operazione PAC eliminata con successo.", "success", "Operazione Eliminata");
                        loadAllData();
                    }
                } catch (err) {
                    showToast("Errore eliminazione operazione", "error", "Operazione Fallita");
                }
            });

            // Toggle Storico PAC ETF vs Fondo Pensione & TFR vs Altri Investimenti (BTP)
            const switchHistorySection = (view) => {
                const btnPac = document.getElementById('btn-toggle-hist-pac');
                const btnPension = document.getElementById('btn-toggle-hist-pension');
                const btnOther = document.getElementById('btn-toggle-hist-other');
                const pacSec = document.getElementById('history-pac-section');
                const penSec = document.getElementById('history-pension-section');
                const otherSec = document.getElementById('history-other-section');

                btnPac?.classList.toggle('active', view === 'pac');
                btnPension?.classList.toggle('active', view === 'pension');
                btnOther?.classList.toggle('active', view === 'other');

                if (pacSec) pacSec.style.display = (view === 'pac') ? 'block' : 'none';
                if (penSec) penSec.style.display = (view === 'pension') ? 'block' : 'none';
                if (otherSec) otherSec.style.display = (view === 'other') ? 'block' : 'none';

                if (view === 'pension') {
                    renderPensionHistoryInHistoryTab();
                } else if (view === 'other') {
                    renderOtherInvestmentsHistoryTab();
                }
            };

            document.getElementById('btn-toggle-hist-pac')?.addEventListener('click', () => switchHistorySection('pac'));
            document.getElementById('btn-toggle-hist-pension')?.addEventListener('click', () => switchHistorySection('pension'));
            document.getElementById('btn-toggle-hist-other')?.addEventListener('click', () => switchHistorySection('other'));

            dom.historyTable._hasListener = true;
        }

        renderPensionHistoryInHistoryTab();
        renderOtherInvestmentsHistoryTab();
    }

    function renderOtherInvestmentsHistoryTab() {
        const btpData = portfolioData?.btp || {};
        const btp1 = btpData?.btp1 || { nominal: 20000, isin: 'IT0005565400', maturityDate: '2028-10-10', emissionDate: '2023-10-10' };
        const btp2 = btpData?.btp2 || { nominal: 50000, isin: 'IT0005672024', maturityDate: '2032-10-28', emissionDate: '2025-10-28' };
        const btp3 = btpData?.btp3 || { nominal: 30000, isin: 'IT0005735201', maturityDate: '2031-10-27', emissionDate: '2026-10-27' };
        const btpNominalTotal = (btp1.nominal || 20000) + (btp2.nominal || 50000) + (btp3.nominal || 30000);

        const chp = portfolioData?.allianz?.challenge_pro || {};
        const chpInvested = Number(chp.totalInvested) || 29893.08;
        const chpValue = Number(chp.totalValue) || 36824.09;
        const chpGain = chpValue - chpInvested;
        const chpGainPct = chpInvested > 0 ? (chpGain / chpInvested) * 100 : 0;

        const fidelity = portfolioData?.allianz?.fidelity || {};
        const fidInvested = Number(fidelity.totalInvested) || 19937.30;
        const fidValue = Number(fidelity.totalValue) || 30105.22;
        const fidGain = fidValue - fidInvested;
        const fidGainPct = fidInvested > 0 ? (fidGain / fidInvested) * 100 : 0;

        const otherInvested = btpNominalTotal + chpInvested + fidInvested;
        const otherValue = btpNominalTotal + chpValue + fidValue;

        const totalInvEl = document.getElementById('hist-other-total-inv');
        const totalValEl = document.getElementById('hist-other-total-val');
        const totalCouponsEl = document.getElementById('hist-other-total-coupons');

        if (totalInvEl) totalInvEl.textContent = formatEuro(otherInvested);
        if (totalValEl) totalValEl.textContent = formatEuro(otherValue);
        if (totalCouponsEl) totalCouponsEl.textContent = `~${formatEuro(getActiveBtpSummary(new Date(), portfolioData?.btp).totalAnnualNet)} / anno`;

        // Render BTP Table
        const btpTbody = document.getElementById('other-btp-history-tbody');
        if (btpTbody) {
            const btpRows = [
                {
                    name: 'BTP Valore (Ottobre 2023 - 2028 | 5y)',
                    isin: btp1.isin || 'IT0005565400',
                    emission: '10/10/2023',
                    maturity: '10/10/2028 (5 anni)',
                    nominal: btp1.nominal || 20000,
                    netRates: '3,59% ➔ 3,94%',
                    grossRates: '4,10% - 4,50%',
                    couponQuarterly: '179,38 € ➔ 196,88 €',
                    fidelityBonus: '+0,50% a scadenza',
                    status: '🟢 In Portafoglio BPM'
                },
                {
                    name: 'BTP Valore (Ottobre 2025 - 2032 | 7y)',
                    isin: btp2.isin || 'IT0005672024',
                    emission: '28/10/2025',
                    maturity: '28/10/2032 (7 anni)',
                    nominal: btp2.nominal || 50000,
                    netRates: '2,28% ➔ 3,50%',
                    grossRates: '2,60% - 3,10% - 4,00%',
                    couponQuarterly: '284,38 € ➔ 437,50 €',
                    fidelityBonus: '+0,80% a scadenza',
                    status: '🟢 In Portafoglio BPM'
                },
                {
                    name: 'BTP Valore (Ottobre 2026 - 2031 | 5y)',
                    isin: btp3.isin || 'IT0005735201',
                    emission: '27/10/2026',
                    maturity: '27/10/2031 (5 anni)',
                    nominal: btp3.nominal || 30000,
                    netRates: '3,28% ➔ 4,16%',
                    grossRates: '3,75% - 4,20% - 4,75%',
                    couponQuarterly: '246,09 € ➔ 311,72 €',
                    fidelityBonus: '+0,70% a scadenza',
                    status: '🟡 In Portafoglio BPM'
                }
            ];

            btpTbody.innerHTML = btpRows.map(b => `
                <tr style="border-bottom:1px solid rgba(255,255,255,0.05); font-size:0.85rem;">
                    <td style="padding:12px 16px;">
                        <strong style="color:#fff;">${b.name}</strong>
                        <div style="display:flex; align-items:center; gap:6px; margin-top:3px;">
                            <span style="color:var(--text-dim); font-family:var(--mono); font-size:0.75rem;">${b.isin}</span>
                            <a href="https://www.borsaitaliana.it/borsa/obbligazioni/mot/btp/scheda/${b.isin}.html" target="_blank" rel="noopener noreferrer" class="justetf-link-btn" style="padding:1px 6px; font-size:0.68rem;" title="Vedi scheda su Borsa Italiana MOT">MOT ↗</a>
                        </div>
                    </td>
                    <td style="padding:12px 16px; font-family:var(--mono); color:#cbd5e1;">${b.emission}</td>
                    <td style="padding:12px 16px; font-family:var(--mono); color:#cbd5e1;">${b.maturity}</td>
                    <td style="padding:12px 16px; font-family:var(--mono); font-weight:700; color:#fff; font-size:0.95rem;">${formatEuro(b.nominal)}</td>
                    <td style="padding:12px 16px; font-family:var(--mono); color:#60a5fa;" title="Tassi cedolari lordi: ${b.grossRates} (aliquota agevolata 12,5%)">${b.netRates}</td>
                    <td style="padding:12px 16px; font-family:var(--mono); font-weight:700; color:#10b981;">${b.couponQuarterly}</td>
                    <td style="padding:12px 16px;">
                        <span style="background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.3); color:#10b981; padding:2px 8px; border-radius:4px; font-size:0.75rem; font-weight:700; font-family:var(--mono);">${b.fidelityBonus}</span>
                    </td>
                    <td style="padding:12px 16px; white-space:nowrap;">
                        <button class="action-btn-neon btn-go-btp-sim" style="font-size:0.72rem; padding:4px 10px; background:rgba(99,102,241,0.15); border-color:rgba(99,102,241,0.4); color:#818cf8; cursor:pointer;" title="Vai al simulatore e calendario cedole BTP">
                            Simula Cedole 📊
                        </button>
                    </td>
                </tr>
            `).join('');

            // Event listener for BTP sim buttons
            btpTbody.querySelectorAll('.btn-go-btp-sim').forEach(btn => {
                btn.addEventListener('click', () => {
                    switchTab('btp-valore');
                });
            });
        }

        // Render PIC / Wealth Table
        const wealthTbody = document.getElementById('other-wealth-history-tbody');
        if (wealthTbody) {
            const wealthRows = [
                {
                    key: 'chp',
                    name: chp.name || 'DARTA CHALLENGE PRO (CHP)',
                    sub: 'Polizza Vita Unit-Linked Multiramo (Allianz Ireland / BPM)',
                    date: chp.investmentDate ? new Date(chp.investmentDate).toLocaleDateString('it-IT') : '25/11/2024',
                    typeBadge: '<span class="section-badge" style="background:rgba(56,189,248,0.15); color:#38bdf8; font-weight:700;">PIC Unit-Linked</span>',
                    invested: chpInvested,
                    value: chpValue,
                    gain: chpGain,
                    gainPct: chpGainPct,
                    trendTarget: 'chp'
                },
                {
                    key: 'fidelity',
                    name: fidelity.name || 'Dossier Titoli 561827 - Fidelity SICAV',
                    sub: 'Allianz Wealth Management (5 Fondi Azionari/Tematici SICAV)',
                    date: fidelity.investmentDate ? new Date(fidelity.investmentDate).toLocaleDateString('it-IT') : '09/05/2022',
                    typeBadge: '<span class="section-badge" style="background:rgba(129,140,248,0.15); color:#818cf8; font-weight:700;">PIC Fondi SICAV</span>',
                    invested: fidInvested,
                    value: fidValue,
                    gain: fidGain,
                    gainPct: fidGainPct,
                    trendTarget: 'allianz'
                }
            ];

            wealthTbody.innerHTML = wealthRows.map(w => {
                const isGainPos = w.gain >= 0;
                const gainColor = isGainPos ? '#10b981' : '#ef4444';
                const sign = isGainPos ? '+' : '';
                return `
                    <tr style="border-bottom:1px solid rgba(255,255,255,0.05); font-size:0.85rem;">
                        <td style="padding:12px 16px;">
                            <strong style="color:#fff;">${w.name}</strong>
                            <div style="color:var(--text-dim); font-size:0.75rem; margin-top:2px;">${w.sub}</div>
                        </td>
                        <td style="padding:12px 16px; font-family:var(--mono); color:#cbd5e1;">${w.date}</td>
                        <td style="padding:12px 16px;">${w.typeBadge}</td>
                        <td style="padding:12px 16px; font-family:var(--mono); color:#cbd5e1;">${formatEuro(w.invested)}</td>
                        <td style="padding:12px 16px; font-family:var(--mono); font-weight:700; color:#38bdf8; font-size:0.95rem;">${formatEuro(w.value)}</td>
                        <td style="padding:12px 16px; font-family:var(--mono); font-weight:700; color:${gainColor};">${sign}${formatEuro(w.gain)}</td>
                        <td style="padding:12px 16px; font-family:var(--mono); font-weight:700; color:${gainColor};">${sign}${w.gainPct.toFixed(2)}%</td>
                        <td style="padding:12px 16px; white-space:nowrap;">
                            <div style="display:flex; gap:6px;">
                                <button class="action-btn-neon btn-go-wealth-trend" data-target="${w.trendTarget}" style="font-size:0.72rem; padding:4px 8px; border-color:rgba(56,189,248,0.4); color:#38bdf8; cursor:pointer;" title="Visualizza grafico andamento storico">
                                    Andamento 📈
                                </button>
                                <button class="action-btn-neon btn-go-allianz-tab" style="font-size:0.72rem; padding:4px 8px; border-color:rgba(16,185,129,0.4); color:#10b981; cursor:pointer;" title="Vai al tab Allianz dedicato">
                                    Dettagli 🛡️
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');

            // Event listeners
            wealthTbody.querySelectorAll('.btn-go-wealth-trend').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const target = e.currentTarget.dataset.target;
                    switchTab('trend');
                    if (typeof switchTrendSubtab === 'function') {
                        switchTrendSubtab(target);
                    }
                });
            });

            wealthTbody.querySelectorAll('.btn-go-allianz-tab').forEach(btn => {
                btn.addEventListener('click', () => {
                    switchTab('allianz');
                });
            });
        }
    }

    function renderPensionHistoryInHistoryTab() {
        const pf = portfolioData?.allianz?.pension_fund || {};
        const penVal = Number(pf.totalValue) || 44300;
        const penPersonal = Number(pf.personalContributions) || 12800;
        const penTfr = Number(pf.tfrContributions) || 25000;
        const penInv = Number(pf.totalInvested) || (penPersonal + penTfr);
        const penInterest = Number(pf.accruedInterest) || (penVal - penInv);

        const totalInvEl = document.getElementById('hist-pension-total-inv');
        const totalValEl = document.getElementById('hist-pension-total-val');
        const totalInterestEl = document.getElementById('hist-pension-total-interest');
        if (totalInvEl) totalInvEl.textContent = formatEuro(penInv);
        if (totalValEl) totalValEl.textContent = formatEuro(penVal);
        if (totalInterestEl) totalInterestEl.textContent = `+${formatEuro(penInterest)}`;

        const tbody = document.getElementById('pension-history-full-tbody');
        if (!tbody) return;

        const pHistory = Array.isArray(pf.contributionsHistory) && pf.contributionsHistory.length > 0
            ? pf.contributionsHistory
            : [
                { id: 'tfr_init', date: '2022-05-11T00:00:00.000Z', type: 'tfr', amount: penTfr, note: "Quota TFR complessiva conferita dall'azienda da inizio rapporto (11/05/2022)" },
                { id: 'vol_init', date: '2022-05-11T00:00:00.000Z', type: 'voluntary', amount: penPersonal, note: 'Versamenti volontari personali deducibili IRPEF' }
            ];

        tbody.innerHTML = pHistory.map(item => {
            const dateObj = new Date(item.date);
            const dateStr = !isNaN(dateObj.getTime()) ? dateObj.toLocaleDateString('it-IT') : (item.date || '—');
            const isTfr = item.type === 'tfr';
            const typeBadge = isTfr
                ? '<span style="background:rgba(14,165,233,0.15); border:1px solid rgba(14,165,233,0.3); color:#38bdf8; font-weight:700; padding:3px 8px; border-radius:6px; font-size:0.75rem;">🏢 Quota TFR Aziendale</span>'
                : '<span style="background:rgba(99,102,241,0.15); border:1px solid rgba(99,102,241,0.3); color:#a5b4fc; font-weight:700; padding:3px 8px; border-radius:6px; font-size:0.75rem;">👤 Versamento Personale</span>';
            const fiscalNote = isTfr
                ? '<span style="color:#38bdf8; font-size:0.78rem;">Tassazione agevolata 9-15% a liquidazione pensione</span>'
                : '<span style="color:#10b981; font-size:0.78rem;">Deducibile IRPEF fino a € 5.300 / anno (Scudo 43%)</span>';

            return `
                <tr style="border-bottom:1px solid rgba(255,255,255,0.05); font-size:0.85rem;">
                    <td style="padding:12px 16px; font-family:var(--mono); color:#cbd5e1;">${dateStr}</td>
                    <td style="padding:12px 16px;">${typeBadge}</td>
                    <td style="padding:12px 16px; font-family:var(--mono); font-weight:700; color:#fff; font-size:0.95rem;">+${formatEuro(item.amount)}</td>
                    <td style="padding:12px 16px;">${fiscalNote}</td>
                    <td style="padding:12px 16px; color:var(--text-dim); font-size:0.8rem;">${item.note || 'Conferimento Fondo Pensione'}</td>
                </tr>
            `;
        }).join('');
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

            // Rinfresca le viste attive correlate a mercati e Allianz
            if (typeof renderAllianzDedicatedTab === 'function') {
                renderAllianzDedicatedTab();
            }
            if (typeof renderMainInvestmentsTable === 'function') {
                renderMainInvestmentsTable(portfolioData, currentMarketData);
            }
            if (typeof switchTrendSubtab === 'function' && typeof currentTrendSubtab !== 'undefined') {
                switchTrendSubtab(currentTrendSubtab || 'consolidated');
            }
            if (typeof renderCharts === 'function') {
                renderCharts();
            }

            if (data.ai_status === 'online') {
                dom.btnRefreshMarket.innerText = '✅ AI Online';
            } else {
                dom.btnRefreshMarket.innerText = '✅ Prezzi Aggiornati';
            }
            setTimeout(() => {
                dom.btnRefreshMarket.innerText = '↻ Aggiorna Prezzi';
                dom.btnRefreshMarket.classList.remove('btn-loading');
            }, 3000);

        } catch (error) {
            console.error('Refresh error:', error);
            dom.btnRefreshMarket.innerText = '❌ Errore';
            setTimeout(() => {
                dom.btnRefreshMarket.innerText = '↻ Aggiorna Prezzi';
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
            showToast("Email riepilogo inviata con successo!", "success", "Email Inviata");
            setTimeout(() => {
                btnSendEmail.innerText = '✉️ Invia Mail';
                btnSendEmail.classList.remove('btn-loading');
            }, 3000);

        } catch (error) {
            console.error('Send email error:', error);
            btnSendEmail.innerText = '❌ Errore Invio';
            showToast(`Errore invio email: ${error.message}`, 'error', 'Invio Fallito');
            setTimeout(() => {
                btnSendEmail.innerText = '✉️ Invia Mail';
                btnSendEmail.classList.remove('btn-loading');
            }, 3000);
        } finally {
            btnSendEmail.disabled = false;
            if (dom.globalLoader) dom.globalLoader.style.display = 'none';
        }
    });

    // ── Send Accounts & Analytics Email Listener ──
    document.addEventListener('click', async (e) => {
        const btn = e.target.closest('#btn-send-analytics-email, #btn-send-accounts-email');
        if (!btn) return;

        const originalLabel = btn.id === 'btn-send-accounts-email' ? '✉️ Invia Mail Conti' : '✉️ Invia Report';
        const allWallets = BankEngine.getWallets(true);
        const walletMap = {};
        allWallets.forEach(w => {
            walletMap[w.id] = {
                accountName: w.accountName,
                name: w.name,
                interestRate: w.interestRate,
                promoMonths: w.promoMonths,
                balance: w.balance,
                type: w.type,
                icon: w.accountIcon
            };
        });

        const payload = window._lastAnalyticsData
            ? { ...window._lastAnalyticsData, walletMap: { ...walletMap, ...(window._lastAnalyticsData.walletMap || {}) } }
            : { walletMap };

        btn.disabled = true;
        btn.innerText = '⌛ Invio...';

        try {
            const res = await fetch('/api/v2/send-analytics-email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const result = await res.json();
            if (!res.ok || result.error) throw new Error(result.error || 'Server error');
            btn.innerText = '✅ Inviata!';
            showToast("Report conti e interessi inviato con successo via email!", "success", "Email Inviata");
            setTimeout(() => { btn.innerText = originalLabel; btn.disabled = false; }, 3000);
        } catch (err) {
            console.error('Analytics email error:', err);
            btn.innerText = '❌ Errore';
            showToast(`Errore invio report: ${err.message}`, 'error', 'Invio Fallito');
            setTimeout(() => { btn.innerText = originalLabel; btn.disabled = false; }, 3000);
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
            equity: 'Equity (Azionario VWCE)',
            smallcap: 'Vanguard FTSE Global All-Cap (VALL)',
            dividend: 'Vanguard All-World High Dividend (VHYA)',
            scv_us: 'SPDR MSCI USA Small Cap Value (ZPRV)',
            scv_eu: 'SPDR MSCI Europe Small Cap Value (ZPRX)',
            bond: 'Bond (Obbligazionario AGGH)',
            overnight: 'Overnight (Liquidità XEON)',
            gold: 'Gold (Oro Fisico SGLN/SGLD)'
        };

        const assetIcons = {
            equity: '📈', smallcap: '🌐', dividend: '💰', scv_us: '🇺🇸', scv_eu: '🇪🇺', bond: '🛡️', overnight: '⚡', gold: '🥇'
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
                configAssetMap[a].lots = parseFloat(e.target.value) || 0;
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
                    forceShow: (item.lots > 0 || item.pmc > 0 || (currentConfigBroker === 'traderepublic' && (a === 'dividend' || a === 'scv_us' || a === 'scv_eu')))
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
        else if (isinValue === 'IE00BK5BR626') assetId = 'dividend';
        else if (isinValue === 'IE00BSPLC413') assetId = 'scv_us';
        else if (isinValue === 'IE00BSPLC298') assetId = 'scv_eu';
        else if (isinValue === 'IE000VAHT5T0' || isinValue === 'IE00BF4RFH31' || isinValue === 'IE000F354Q61') assetId = 'smallcap';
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
            const cap = toCamelCap(a);
            const low = toCamelLower(a);
            const data = configAssetMap[a] || { lots: 0, isin: '', pmc: 0 };
            body[`${low}Lots`] = data.lots || 0;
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
                showToast("Configurazione portafoglio salvata con successo!", "success", "Portafoglio Salvato");
                loadAllData();
            }
        } catch (error) {
            showToast("Errore salvataggio portafoglio: " + (error.message || error), "error", "Operazione Fallita");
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
        const btpNominalVal = globalDecomposed.btp || 100000;
        const allianzVal = globalDecomposed.allianz || 0;
        const allianzInitial = (portfolioData.allianz?.fidelity?.totalInvested || 0) + (portfolioData.allianz?.challenge_pro?.totalInvested || 0);

        let etfInitial = 0;
        let etfCurrentOnly = 0;
        ASSETS.forEach(a => {
            const bpmLots = bpmPort[a]?.lots ?? 0;
            const bpmPmc = bpmPort[a]?.pmc ?? 0;
            const trLots = trPort[a]?.lots ?? 0;
            const trPmc = trPort[a]?.pmc ?? 0;
            const bpmPrice = getAssetPrice(bpmPort, a, currentMarketData);
            const trPrice = getAssetPrice(trPort, a, currentMarketData);
            etfInitial += (bpmLots * bpmPmc) + (trLots * trPmc);
            etfCurrentOnly += (bpmLots * bpmPrice) + (trLots * trPrice);
        });

        const totalInitial = etfInitial + btpNominalVal + allianzInitial + (bpmPort.cash || 0) + (trPort.cash || 0);
        const investedRiskAssets = etfInitial + allianzInitial;

        const allCommissions = parseFloat(bpmPort.totalCommissions || 0) + parseFloat(trPort.totalCommissions || 0);
        const bpmCommissions = parseFloat(bpmPort.totalCommissions || 0);
        const trCommissions = parseFloat(trPort.totalCommissions || 0);

        // P&L calcolato su tutte le componenti a rischio variabile (ETF + Allianz)
        const grossPnL = (etfCurrentOnly - etfInitial) + (allianzVal - allianzInitial);
        const grossPercPnL = investedRiskAssets > 0 ? (grossPnL / investedRiskAssets) * 100 : 0;
        const grossPnLTotPct = totalInitial > 0 ? (grossPnL / totalInitial) * 100 : 0;

        const capitalGainTax = grossPnL > 0 ? grossPnL * 0.26 : 0;
        const netPnL = grossPnL - capitalGainTax;
        const percPnL = investedRiskAssets > 0 ? (netPnL / investedRiskAssets) * 100 : 0;
        const netPnLTotPct = totalInitial > 0 ? (netPnL / totalInitial) * 100 : 0;

        // Render Macro Summary Grid
        const gridEl = document.getElementById('analytics-metrics-grid');
        if (gridEl) {
            const anaWallets = BankEngine.getWallets(true);
            const anaPassive = calculateConsolidatedPassiveIncome(anaWallets, new Date(), portfolioData?.btp);
            const eqVal = globalDecomposed.equity || 0;
            const boVal = globalDecomposed.bond || 0;
            const btpVal = btpNominalVal;
            const bondEtfVal = globalDecomposed.bondEtf || 0;
            const allianzBondVal = globalDecomposed.allianzBond || 0;
            const goVal = globalDecomposed.gold || 0;

            const eqTargetVal = totalVal * 0.60;
            const boTargetVal = totalVal * 0.35;
            const goTargetVal = totalVal * 0.05;

            const eqGapEur = eqVal - eqTargetVal;
            const boGapEur = boVal - boTargetVal;
            const goGapEur = goVal - goTargetVal;

            const eqPct = totalVal > 0 ? ((eqVal / totalVal) * 100).toFixed(1) : '0.0';
            const boPct = totalVal > 0 ? ((boVal / totalVal) * 100).toFixed(1) : '0.0';
            const btpPct = totalVal > 0 ? ((btpVal / totalVal) * 100).toFixed(1) : '0.0';
            const bondEtfPct = totalVal > 0 ? ((bondEtfVal / totalVal) * 100).toFixed(1) : '0.0';
            const allianzBondPct = totalVal > 0 ? ((allianzBondVal / totalVal) * 100).toFixed(1) : '0.0';
            const goPct = totalVal > 0 ? ((goVal / totalVal) * 100).toFixed(1) : '0.0';

            const eqGapPct = (parseFloat(eqPct) - 60.0).toFixed(1);
            const boGapPct = (parseFloat(boPct) - 35.0).toFixed(1);
            const goGapPct = (parseFloat(goPct) - 5.0).toFixed(1);

            const pf = portfolioData?.allianz?.pension_fund || {};
            const pensionFundVal = Number(pf.totalValue) || 44300;
            const pensionPersonal = Number(pf.personalContributions) || 12800;
            const pensionTfr = Number(pf.tfrContributions) || 25000;
            const pensionInvested = Number(pf.totalInvested) || (pensionPersonal + pensionTfr);
            const pensionInterest = Number(pf.accruedInterest) || (pensionFundVal - pensionInvested);

            gridEl.innerHTML = `
                <div>
                    <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">💎 Patrimonio Titoli</span>
                    <strong style="font-size:1.35rem; color:#fff; font-family:var(--mono);">${formatEuro(totalVal)}</strong>
                    <span style="font-size:0.72rem; color:var(--text-dim); display:block; margin-top:2px;">Iniziale: ${formatEuro(totalInitial)} (ETF ${formatEuro(etfInitial)} + Allianz ${formatEuro(allianzInitial)} + BTP ${formatEuro(btpNominalVal)})</span>
                </div>
                <div>
                    <span style="font-size:0.72rem; color:#f59e0b; text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem; font-weight:700;">🛡️ Fondo Pensione Allianz</span>
                    <strong style="font-size:1.35rem; color:#f59e0b; font-family:var(--mono);">${formatEuro(pensionFundVal)}</strong>
                    <span style="font-size:0.72rem; color:var(--text-dim); display:block; margin-top:2px;">Versato: ${formatEuro(pensionInvested)} (Vol. ${formatEuro(pensionPersonal)} + TFR ${formatEuro(pensionTfr)}) &bull; Rend: +${formatEuro(pensionInterest)}</span>
                </div>
                <div>
                    <span style="font-size:0.72rem; color:#10b981; text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem; font-weight:700;">⚡ Rendita BTP + Interessi</span>
                    <strong style="font-size:1.35rem; color:#10b981; font-family:var(--mono);">+${formatEuro(anaPassive.totalAnnualNet)}<span style="font-size:0.75rem; color:var(--text-dim); font-weight:500;">/anno</span></strong>
                    <span style="font-size:0.72rem; color:var(--text-dim); display:block; margin-top:2px;">Previsto: ~+${formatEuro(anaPassive.totalMonthlyNet)}/mese (BTP ${formatEuro(anaPassive.totalBtpAnnualNet)} + Conti ${formatEuro(anaPassive.totalAccountAnnualNet)})</span>
                </div>
                <div>
                    <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">📊 P&amp;L Lordo Titoli</span>
                    <strong style="font-size:1.35rem; font-family:var(--mono);" class="${grossPnL >= 0 ? 'positive' : 'negative'}">${grossPnL >= 0 ? '+' : ''}${formatEuro(grossPnL)} (${grossPercPnL >= 0 ? '+' : ''}${grossPercPnL.toFixed(2)}%)</strong>
                    <span style="font-size:0.72rem; color:var(--text-dim); display:block; margin-top:2px;">Plusvalenza lorda (${grossPnLTotPct >= 0 ? '+' : ''}${grossPnLTotPct.toFixed(2)}% su tot.)</span>
                </div>
                <div>
                    <span style="font-size:0.72rem; color:#f59e0b; text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">⚖️ Ritenuta 26% Cap. Gain</span>
                    <strong style="font-size:1.35rem; color:#f59e0b; font-family:var(--mono);">${capitalGainTax > 0 ? '-' : ''}${formatEuro(capitalGainTax)}</strong>
                    <span style="font-size:0.72rem; color:var(--text-dim); display:block; margin-top:2px;">Imposta stimata plusvalenze (26%)</span>
                </div>
                <div>
                    <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">📈 Net P&amp;L (dopo 26% CG)</span>
                    <strong style="font-size:1.35rem; font-family:var(--mono);" class="${netPnL >= 0 ? 'positive' : 'negative'}">${netPnL >= 0 ? '+' : ''}${formatEuro(netPnL)} (${percPnL >= 0 ? '+' : ''}${percPnL.toFixed(2)}%)</strong>
                    <span style="font-size:0.72rem; color:var(--text-dim); display:block; margin-top:2px;">Al netto fiscale (${netPnLTotPct >= 0 ? '+' : ''}${netPnLTotPct.toFixed(2)}% su tot.)</span>
                </div>
                <div class="clickable-commissions" onclick="(document.getElementById('btn-config-portfolio') || document.getElementById('sidebar-config-portfolio')).click()" style="cursor:pointer;" title="Commissioni totali pagate ai broker">
                    <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">💳 Commissioni Broker</span>
                    <strong style="font-size:1.35rem; color:#fff; font-family:var(--mono);">${formatEuro(allCommissions)}</strong>
                    <span style="font-size:0.72rem; color:var(--text-dim); display:block; margin-top:2px;">BPM: ${formatEuro(bpmCommissions)} &bull; TR: ${formatEuro(trCommissions)}</span>
                </div>
                <div>
                    <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">🟣 Azionario vs Target</span>
                    <strong style="font-size:1.2rem; color:#6366f1; font-family:var(--mono);">${eqPct}% <span style="font-size:0.75rem; color:var(--text-dim);">(Target 60%)</span></strong>
                    <span style="font-size:0.72rem; color:${parseFloat(eqGapPct) >= 0 ? '#10b981' : '#f59e0b'}; display:block; margin-top:2px; font-family:var(--mono); font-weight:600;">
                        Gap: ${parseFloat(eqGapPct) >= 0 ? '+' : ''}${eqGapPct}% (${parseFloat(eqGapEur) >= 0 ? '+' : ''}${formatEuro(eqGapEur)})
                    </span>
                    <span style="font-size:0.68rem; color:var(--text-dim); display:block; margin-top:1px;">Valore: ${formatEuro(eqVal)} (39% Core · 9% VHYA · 6% ZPRV · 6% ZPRX)</span>
                </div>
                <div>
                    <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">🔵 Obbligazionario vs Target</span>
                    <strong style="font-size:1.2rem; color:#06b6d4; font-family:var(--mono);">${boPct}% <span style="font-size:0.75rem; color:var(--text-dim);">(Target 35%)</span></strong>
                    <span style="font-size:0.72rem; color:${parseFloat(boGapPct) >= 0 ? '#10b981' : '#f59e0b'}; display:block; margin-top:2px; font-family:var(--mono); font-weight:600;">
                        Gap: ${parseFloat(boGapPct) >= 0 ? '+' : ''}${boGapPct}% (${parseFloat(boGapEur) >= 0 ? '+' : ''}${formatEuro(boGapEur)})
                    </span>
                    <span style="font-size:0.68rem; color:var(--text-dim); display:block; margin-top:1px;">BTP ${btpPct}% (${formatEuro(btpVal)}) + AGGH ${bondEtfPct}% (${formatEuro(bondEtfVal)})${allianzBondVal > 0 ? ` + Allianz CHP ${allianzBondPct}% (${formatEuro(allianzBondVal)})` : ''}</span>
                </div>
                <div>
                    <span style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; display:block; margin-bottom:0.25rem;">🟠 Oro vs Target</span>
                    <strong style="font-size:1.2rem; color:#f59e0b; font-family:var(--mono);">${goPct}% <span style="font-size:0.75rem; color:var(--text-dim);">(Target 5%)</span></strong>
                    <span style="font-size:0.72rem; color:${parseFloat(goGapPct) >= 0 ? '#ef4444' : '#10b981'}; display:block; margin-top:2px; font-family:var(--mono); font-weight:600;">
                        Gap: ${parseFloat(goGapPct) >= 0 ? '+' : ''}${goGapPct}% (${parseFloat(goGapEur) >= 0 ? '+' : ''}${formatEuro(goGapEur)})
                    </span>
                    <span style="font-size:0.68rem; color:var(--text-dim); display:block; margin-top:1px;">Valore: ${formatEuro(goVal)}</span>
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

            const rawSlices = [
                { label: 'Azionario Core + Allianz (VALL/VWCE)', val: Math.round((globalDecomposed.coreEquity || 0) + (globalDecomposed.allianzEquity || 0)), color: '#6366f1' },
                { label: 'High Dividend (VHYA)', val: Math.round(globalDecomposed.dividend || 0), color: '#14b8a6' },
                { label: 'USA Small Cap Value (ZPRV)', val: Math.round(globalDecomposed.scv_us || 0), color: '#f43f5e' },
                { label: 'EU Small Cap Value (ZPRX)', val: Math.round(globalDecomposed.scv_eu || 0), color: '#a855f7' },
                { label: 'BTP Valore (Titoli di Stato)', val: Math.round(btpNominalVal), color: '#0284c7' },
                { label: 'Obbligazionario Globale (AGGH)', val: Math.round(globalDecomposed.bondEtf || 0), color: '#06b6d4' },
                { label: 'Allianz CHP (Obbligazionario)', val: Math.round(globalDecomposed.allianzBond || 0), color: '#10b981' },
                { label: 'Oro Fisico (SGLD)', val: Math.round(globalDecomposed.gold || 0), color: '#f59e0b' },
                { label: 'Cassa Liquida', val: Math.round(globalDecomposed.cash || 0), color: '#64748b' }
            ].filter(s => s.val > 0);

            const allocLabels = rawSlices.map(s => s.label);
            const allocData   = rawSlices.map(s => s.val);
            const allocColors = rawSlices.map(s => s.color);
            const donutTotal  = allocData.reduce((s, v) => s + v, 0) || 1;

            chartInstances['allocationChart'] = new Chart(allocCanvas, {
                type: 'doughnut',
                data: {
                    labels: allocLabels,
                    datasets: [{
                        data: allocData,
                        backgroundColor: allocColors,
                        borderWidth: 2,
                        borderColor: '#0f172a'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '70%',
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: { color: '#e2e8f0', font: chartFont, padding: 14, usePointStyle: true }
                        },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => {
                                    const val = ctx.raw || 0;
                                    const pct = ((val / donutTotal) * 100).toFixed(1);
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

        // Raggruppamento cronologico per mese solare (evita duplicati se nello stesso mese ci sono sia Ordine PAC che Cashback)
        const monthlyAggregated = {};
        historyList.forEach((h, i) => {
            if (h.type === 'SELL' || h.type === 'BTP_REDEEM') return;
            const mName = h.month || (`Ord #${i+1}`);
            const d = new Date(h.date);
            const year = !isNaN(d.getTime()) ? d.getFullYear() : '';
            const sortKey = !isNaN(d.getTime())
                ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
                : `9999-${String(i).padStart(3, '0')}`;
            const groupKey = `${sortKey}_${mName}`;
            
            if (!monthlyAggregated[groupKey]) {
                monthlyAggregated[groupKey] = {
                    sortKey,
                    groupKey,
                    monthName: mName,
                    year,
                    equity: 0,
                    dividend: 0,
                    scv_us: 0,
                    scv_eu: 0,
                    bond: 0,
                    gold: 0,
                    totalAmount: 0,
                    ordersCount: 0
                };
            }
            const m = monthlyAggregated[groupKey];
            const eqAmt    = (h.split?.equity?.amount || 0) + (h.split?.smallcap?.amount || 0);
            const divAmt   = (h.split?.dividend?.amount || 0);
            const scvUsAmt = (h.split?.scv_us?.amount || 0);
            const scvEuAmt = (h.split?.scv_eu?.amount || 0);
            const boAmt    = (h.split?.bond?.amount || 0) + (h.split?.overnight?.amount || 0);
            const goAmt    = (h.split?.gold?.amount || 0);

            m.equity   += eqAmt;
            m.dividend += divAmt;
            m.scv_us   += scvUsAmt;
            m.scv_eu   += scvEuAmt;
            m.bond     += boAmt;
            m.gold     += goAmt;
            m.totalAmount += (h.totalAmount || (eqAmt + divAmt + scvUsAmt + scvEuAmt + boAmt + goAmt));
            m.ordersCount++;
        });

        const aggregatedMonths = Object.values(monthlyAggregated).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
        const barLabels   = aggregatedMonths.map(m => m.monthName);
        const eqData      = aggregatedMonths.map(m => Math.round(m.equity));
        const divData     = aggregatedMonths.map(m => Math.round(m.dividend));
        const scvUsData   = aggregatedMonths.map(m => Math.round(m.scv_us));
        const scvEuData   = aggregatedMonths.map(m => Math.round(m.scv_eu));
        const boData      = aggregatedMonths.map(m => Math.round(m.bond));
        const goData      = aggregatedMonths.map(m => Math.round(m.gold));

        const perfCanvas = document.getElementById('performanceChart');
        if (perfCanvas) {
            destroyChart('performanceChart');

            chartInstances['performanceChart'] = new Chart(perfCanvas, {
                type: 'bar',
                data: {
                    labels: barLabels.length > 0 ? barLabels : ['Nessun Ordine'],
                    datasets: [
                        { label: 'Azionario Core VALL/VWCE (€)', data: eqData.length > 0 ? eqData : [0], backgroundColor: '#6366f1', borderRadius: 6 },
                        { label: 'High Dividend VHYA (€)', data: divData.length > 0 ? divData : [0], backgroundColor: '#14b8a6', borderRadius: 6 },
                        { label: 'USA SCV ZPRV (€)', data: scvUsData.length > 0 ? scvUsData : [0], backgroundColor: '#f43f5e', borderRadius: 6 },
                        { label: 'EU SCV ZPRX (€)', data: scvEuData.length > 0 ? scvEuData : [0], backgroundColor: '#a855f7', borderRadius: 6 },
                        { label: 'Bond AGGH (€)', data: boData.length > 0 ? boData : [0], backgroundColor: '#06b6d4', borderRadius: 6 },
                        { label: 'Oro SGLD (€)', data: goData.length > 0 ? goData : [0], backgroundColor: '#f59e0b', borderRadius: 6 }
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
            const labels = ['Inizio', ...aggregatedMonths.map(m => m.monthName)];
            const wealthData = [0, ...aggregatedMonths.map(m => {
                runningSum += (m.totalAmount || 0);
                return Math.round(runningSum);
            })];

            if (wealthData.length === 1) wealthData.push(Math.round(totalVal));

            chartInstances['wealthChart'] = new Chart(wealthCanvas, {
                type: 'line',
                data: {
                    labels,
                    datasets: [{
                        label: 'Versamenti PAC Cumulati (€)',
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

        // 3.5 CFO Cash Flow & Andamento Liquidità Conti
        const liqTrend = BankEngine.getLiquidityAndCashflowTrend ? BankEngine.getLiquidityAndCashflowTrend(BankEngine.getWallets(true), BankEngine.getTransactions()) : null;
        if (liqTrend) {
            // Header badges
            const headerBadgesEl = document.getElementById('liquidity-cfo-header-badges');
            if (headerBadgesEl) {
                headerBadgesEl.innerHTML = `
                    <span style="background: rgba(16,185,129,0.15); border: 1px solid rgba(16,185,129,0.3); color: #10b981; font-size: 0.75rem; font-weight: 700; padding: 4px 10px; border-radius: 8px;">
                        💧 Cassa Attuale: ${formatEuro(liqTrend.currentLiquidity)}
                    </span>
                    <span style="background: rgba(99,102,241,0.15); border: 1px solid rgba(99,102,241,0.3); color: #818cf8; font-size: 0.75rem; font-weight: 700; padding: 4px 10px; border-radius: 8px;">
                        🛡️ Autonomia: ${liqTrend.runwayMonths} mesi
                    </span>
                    <span style="background: rgba(245,158,11,0.15); border: 1px solid rgba(245,158,11,0.3); color: #f59e0b; font-size: 0.75rem; font-weight: 700; padding: 4px 10px; border-radius: 8px;">
                        📊 Savings Rate: ${liqTrend.avgSavingsRate}%
                    </span>
                `;
            }

            // KPI Grid
            const kpiGridEl = document.getElementById('liquidity-kpi-grid');
            if (kpiGridEl) {
                const bpmBal = (liqTrend.currentAccounts['BPM'] ?? 0);
                const revBal = (liqTrend.currentAccounts['Revolut'] ?? 0);
                const trBal = (liqTrend.currentAccounts['Trade Republic'] ?? 0);
                const bbvaBal = (liqTrend.currentAccounts['BBVA'] ?? 0);
                const allzBal = (liqTrend.currentAccounts['Allianz Bank'] ?? 0);

                kpiGridEl.innerHTML = `
                    <div style="background: rgba(16,185,129,0.06); border: 1px solid rgba(16,185,129,0.25); border-radius: 12px; padding: 14px;">
                        <span style="font-size: 0.72rem; color: #10b981; text-transform: uppercase; font-weight: 800; letter-spacing: 0.5px; display: block; margin-bottom: 4px;">
                            💧 Liquidità Conti Attuale
                        </span>
                        <div style="font-size: 1.4rem; font-weight: 800; color: #10b981; font-family: var(--mono);">
                            ${formatEuro(liqTrend.currentLiquidity)}
                        </div>
                        <div style="font-size: 0.72rem; color: var(--text-dim); margin-top: 6px; line-height: 1.35;">
                            BBVA: <strong style="color:#38bdf8;">${formatEuro(bbvaBal)}</strong> &bull; TR: <strong style="color:#fff;">${formatEuro(trBal)}</strong> &bull; BPM: <strong style="color:#fff;">${formatEuro(bpmBal)}</strong> &bull; Rev: <strong style="color:#fff;">${formatEuro(revBal)}</strong>${allzBal > 0 ? ` &bull; Allz: <strong style="color:#fff;">${formatEuro(allzBal)}</strong>` : ''}
                        </div>
                    </div>

                    <div style="background: rgba(239,68,68,0.06); border: 1px solid rgba(239,68,68,0.25); border-radius: 12px; padding: 14px;">
                        <span style="font-size: 0.72rem; color: #ef4444; text-transform: uppercase; font-weight: 800; letter-spacing: 0.5px; display: block; margin-bottom: 4px;">
                            💸 Spesa Media (Burn Rate)
                        </span>
                        <div style="font-size: 1.4rem; font-weight: 800; color: #ef4444; font-family: var(--mono);">
                            ${formatEuro(liqTrend.avgMonthlyExpense)} <span style="font-size: 0.75rem; color: var(--text-dim); font-weight: 500;">/ mese</span>
                        </div>
                        <div style="font-size: 0.72rem; color: var(--text-dim); margin-top: 6px;">
                            Costo reale dello stile di vita (esclusi investimenti e fondi)
                        </div>
                    </div>

                    <div style="background: rgba(56,189,248,0.06); border: 1px solid rgba(56,189,248,0.25); border-radius: 12px; padding: 14px;">
                        <span style="font-size: 0.72rem; color: #38bdf8; text-transform: uppercase; font-weight: 800; letter-spacing: 0.5px; display: block; margin-bottom: 4px;">
                            📈 Risparmio Netto Organico
                        </span>
                        <div style="font-size: 1.4rem; font-weight: 800; color: #38bdf8; font-family: var(--mono);">
                            +${formatEuro(liqTrend.totalOrganicSavings)}
                        </div>
                        <div style="font-size: 0.72rem; color: var(--text-dim); margin-top: 6px;">
                            Cassa creata dal lavoro (Entrate reali - Spese reali)
                        </div>
                    </div>

                    <div style="background: rgba(245,158,11,0.06); border: 1px solid rgba(245,158,11,0.25); border-radius: 12px; padding: 14px;">
                        <span style="font-size: 0.72rem; color: #f59e0b; text-transform: uppercase; font-weight: 800; letter-spacing: 0.5px; display: block; margin-bottom: 4px;">
                            📊 Savings Rate Storico
                        </span>
                        <div style="font-size: 1.4rem; font-weight: 800; color: #f59e0b; font-family: var(--mono);">
                            ${liqTrend.avgSavingsRate}%
                        </div>
                        <div style="font-size: 0.72rem; color: var(--text-dim); margin-top: 6px;">
                            Percentuale media di stipendio/entrate risparmiata
                        </div>
                    </div>

                    <div style="background: rgba(99,102,241,0.06); border: 1px solid rgba(99,102,241,0.25); border-radius: 12px; padding: 14px;">
                        <span style="font-size: 0.72rem; color: #818cf8; text-transform: uppercase; font-weight: 800; letter-spacing: 0.5px; display: block; margin-bottom: 4px;">
                            🛡️ Cash Runway Autonomia
                        </span>
                        <div style="font-size: 1.4rem; font-weight: 800; color: #818cf8; font-family: var(--mono);">
                            ${liqTrend.runwayMonths} Mesi
                        </div>
                        <div style="font-size: 0.72rem; color: var(--text-dim); margin-top: 6px;">
                            Copertura spese fisse a zero entrate (Liquidità / Burn Rate)
                        </div>
                    </div>
                `;
            }

            // CFO Callout: Risparmio Reale vs Fluttuazioni di Borsa
            const calloutEl = document.getElementById('cfo-market-vs-savings-callout');
            if (calloutEl) {
                calloutEl.innerHTML = `
                    <div style="background: linear-gradient(135deg, rgba(99,102,241,0.08) 0%, rgba(16,185,129,0.08) 100%); border: 1px solid rgba(16,185,129,0.25); border-radius: 12px; padding: 14px 18px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 14px;">
                        <div style="max-width: 680px;">
                            <div style="font-size: 0.72rem; color: #10b981; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; display: flex; align-items: center; gap: 6px;">
                                <span>⚖️</span> DIAGNOSI CFO: RISPARMIO REALE (IL TUO MERITO) vs VOLATILITÀ DI MERCATO
                            </div>
                            <p style="margin: 4px 0 0 0; font-size: 0.82rem; color: #e2e8f0; line-height: 1.45;">
                                Hai generato <strong>+${formatEuro(liqTrend.totalOrganicSavings)}</strong> di <strong>Risparmio Netto Reale</strong> (${liqTrend.avgSavingsRate}% medio di savings rate). Di questa nuova cassa, <strong>${formatEuro(liqTrend.totalInvestedInPeriod)}</strong> sono stati trasferiti negli investimenti di lungo periodo (PAC ETF, BTP e Fondo Pensione).
                                L'oscillazione di borsa dei titoli (<strong>${grossPnL >= 0 ? '+' : ''}${formatEuro(grossPnL)}</strong>) è un effetto prezzo di mercato: <em>il tuo conto economico familiare dimostra che stai accumulando capitale in modo solido e sostenibile.</em>
                            </p>
                        </div>
                        <div style="display: flex; gap: 16px; font-family: var(--mono); font-size: 0.85rem; align-items: center;">
                            <div style="text-align: right;">
                                <span style="font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; display: block;">Risparmio Netto</span>
                                <strong style="color: #10b981; font-size: 1.2rem;">+${formatEuro(liqTrend.totalOrganicSavings)}</strong>
                            </div>
                            <div style="border-left: 1px solid rgba(255,255,255,0.12); padding-left: 16px; text-align: right;">
                                <span style="font-size: 0.68rem; color: var(--text-dim); text-transform: uppercase; display: block;">P&amp;L Mercato</span>
                                <strong style="color: ${grossPnL >= 0 ? '#818cf8' : '#ef4444'}; font-size: 1.2rem;">${grossPnL >= 0 ? '+' : ''}${formatEuro(grossPnL)}</strong>
                            </div>
                        </div>
                    </div>
                `;
            }

            // Grafico 1: Traiettoria Saldo Liquidità Conti
            const liqCanvas = document.getElementById('liquidityTrendChart');
            if (liqCanvas) {
                destroyChart('liquidityTrendChart');
                const labels = liqTrend.months.map(m => m.monthName);
                const totalLiqData = liqTrend.months.map(m => m.endOfMonthLiquidity);
                const bbvaData = liqTrend.months.map(m => m.accountBalances['BBVA'] ?? 0);
                const trData = liqTrend.months.map(m => m.accountBalances['Trade Republic'] ?? 0);
                const bpmData = liqTrend.months.map(m => m.accountBalances['BPM'] ?? 0);
                const revData = liqTrend.months.map(m => m.accountBalances['Revolut'] ?? 0);

                chartInstances['liquidityTrendChart'] = new Chart(liqCanvas, {
                    type: 'line',
                    data: {
                        labels,
                        datasets: [
                            {
                                label: 'Liquidità Totale Conti (€)',
                                data: totalLiqData,
                                borderColor: '#10b981',
                                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                                fill: true,
                                tension: 0.3,
                                borderWidth: 2.5,
                                pointRadius: 5,
                                pointBackgroundColor: '#10b981'
                            },
                            {
                                label: 'BBVA Remunerato (4.0%)',
                                data: bbvaData,
                                borderColor: '#38bdf8',
                                backgroundColor: 'transparent',
                                borderDash: [4, 4],
                                borderWidth: 1.8,
                                pointRadius: 3,
                                pointBackgroundColor: '#38bdf8'
                            },
                            {
                                label: 'Trade Republic (2.5%)',
                                data: trData,
                                borderColor: '#8b5cf6',
                                backgroundColor: 'transparent',
                                borderDash: [5, 5],
                                borderWidth: 1.8,
                                pointRadius: 3,
                                pointBackgroundColor: '#8b5cf6'
                            },
                            {
                                label: 'BPM (Conto + Carta)',
                                data: bpmData,
                                borderColor: '#06b6d4',
                                backgroundColor: 'transparent',
                                borderDash: [3, 3],
                                borderWidth: 1.8,
                                pointRadius: 3,
                                pointBackgroundColor: '#06b6d4'
                            },
                            {
                                label: 'Revolut (C/C + Deposito)',
                                data: revData,
                                borderColor: '#3b82f6',
                                backgroundColor: 'transparent',
                                borderDash: [2, 2],
                                borderWidth: 1.8,
                                pointRadius: 3,
                                pointBackgroundColor: '#3b82f6'
                            }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        interaction: { intersect: false, mode: 'index' },
                        scales: {
                            x: { grid: darkGrid, ticks: { color: textDim, font: chartFont } },
                            y: { grid: darkGrid, ticks: { color: textDim, font: chartFont, callback: v => '€' + (v >= 1000 ? (v/1000).toFixed(0) + 'k' : v) } }
                        },
                        plugins: {
                            legend: { position: 'bottom', labels: { color: '#e2e8f0', font: chartFont, usePointStyle: true, boxWidth: 8 } },
                            tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${formatEuro(ctx.raw)}` } }
                        }
                    }
                });
            }

            // Grafico 2: Cash Flow: Entrate vs Spese vs Risparmio Netto
            const cfCanvas = document.getElementById('cashflowTrendChart');
            if (cfCanvas) {
                destroyChart('cashflowTrendChart');
                const labels = liqTrend.months.map(m => m.monthName);
                const incomeData = liqTrend.months.map(m => m.totalIncome);
                const expenseData = liqTrend.months.map(m => m.totalExpense);
                const netSavingsData = liqTrend.months.map(m => m.netSavings);

                chartInstances['cashflowTrendChart'] = new Chart(cfCanvas, {
                    type: 'bar',
                    data: {
                        labels,
                        datasets: [
                            {
                                type: 'bar',
                                label: 'Entrate Reali (€)',
                                data: incomeData,
                                backgroundColor: 'rgba(16, 185, 129, 0.65)',
                                borderColor: '#10b981',
                                borderWidth: 1.5,
                                borderRadius: 6
                            },
                            {
                                type: 'bar',
                                label: 'Spese Operative (€)',
                                data: expenseData,
                                backgroundColor: 'rgba(239, 68, 68, 0.65)',
                                borderColor: '#ef4444',
                                borderWidth: 1.5,
                                borderRadius: 6
                            },
                            {
                                type: 'line',
                                label: 'Risparmio Netto Organico (€)',
                                data: netSavingsData,
                                borderColor: '#38bdf8',
                                backgroundColor: '#38bdf8',
                                borderWidth: 2.5,
                                tension: 0.25,
                                pointRadius: 5,
                                pointBackgroundColor: '#38bdf8'
                            }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        interaction: { intersect: false, mode: 'index' },
                        scales: {
                            x: { grid: darkGrid, ticks: { color: textDim, font: chartFont } },
                            y: { grid: darkGrid, ticks: { color: textDim, font: chartFont, callback: v => '€' + (v >= 1000 ? (v/1000).toFixed(0) + 'k' : v) } }
                        },
                        plugins: {
                            legend: { position: 'bottom', labels: { color: '#e2e8f0', font: chartFont, usePointStyle: true, boxWidth: 8 } },
                            tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${formatEuro(ctx.raw)}` } }
                        }
                    }
                });
            }

            // Dettaglio Mensile Tabellare CFO
            const tblWrapper = document.getElementById('liquidity-monthly-breakdown-wrapper');
            if (tblWrapper) {
                tblWrapper.innerHTML = `
                    <div style="background: rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.06); border-radius: 10px; overflow: hidden;">
                        <div style="padding: 10px 14px; background: rgba(255,255,255,0.02); border-bottom: 1px solid rgba(255,255,255,0.06); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
                            <span style="font-size: 0.8rem; font-weight: 700; color: #fff;">📋 Registro Mensile di Cassa &amp; Tasso di Risparmio</span>
                            <span style="font-size: 0.72rem; color: var(--text-dim);">Spese e introiti esclusi i rendimenti di borsa</span>
                        </div>
                        <div style="overflow-x: auto;">
                            <table style="width: 100%; border-collapse: collapse; font-size: 0.78rem; text-align: left;">
                                <thead>
                                    <tr style="border-bottom: 1px solid rgba(255,255,255,0.08); color: var(--text-dim);">
                                        <th style="padding: 8px 12px;">Mese</th>
                                        <th style="padding: 8px 12px; text-align: right;">Entrate</th>
                                        <th style="padding: 8px 12px; text-align: right;">Spese Reali</th>
                                        <th style="padding: 8px 12px; text-align: right;">Risparmio Netto</th>
                                        <th style="padding: 8px 12px; text-align: center;">Savings Rate</th>
                                        <th style="padding: 8px 12px; text-align: right;">Dirottato a Investimenti</th>
                                        <th style="padding: 8px 12px; text-align: right;">Saldo Cassa Fine Mese</th>
                                        <th style="padding: 8px 12px; text-align: center;">Diagnosi CFO</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${[...liqTrend.months].reverse().map(m => {
                                        const isHighSaver = m.savingsRate >= 50;
                                        const isPositive = m.netSavings >= 0;
                                        const statusBadge = isHighSaver 
                                            ? '<span style="background:rgba(16,185,129,0.15); color:#10b981; padding:2px 8px; border-radius:4px; font-weight:700;">🟢 Super Risparmio</span>'
                                            : (isPositive 
                                                ? '<span style="background:rgba(56,189,248,0.15); color:#38bdf8; padding:2px 8px; border-radius:4px; font-weight:700;">🔵 In Surplus</span>'
                                                : '<span style="background:rgba(239,68,68,0.15); color:#ef4444; padding:2px 8px; border-radius:4px; font-weight:700;">🔴 In Deficit</span>');

                                        return `
                                            <tr style="border-bottom: 1px solid rgba(255,255,255,0.04);">
                                                <td style="padding: 8px 12px; font-weight: 700; color: #fff;">${m.monthName}</td>
                                                <td style="padding: 8px 12px; text-align: right; color: #10b981; font-family: var(--mono); font-weight: 600;">+${formatEuro(m.totalIncome)}</td>
                                                <td style="padding: 8px 12px; text-align: right; color: #ef4444; font-family: var(--mono);">${m.totalExpense > 0 ? '-' : ''}${formatEuro(m.totalExpense)}</td>
                                                <td style="padding: 8px 12px; text-align: right; font-family: var(--mono); font-weight: 700; color: ${m.netSavings >= 0 ? '#10b981' : '#ef4444'};">
                                                    ${m.netSavings >= 0 ? '+' : ''}${formatEuro(m.netSavings)}
                                                </td>
                                                <td style="padding: 8px 12px; text-align: center; font-family: var(--mono); font-weight: 700; color: ${m.savingsRate >= 40 ? '#10b981' : (m.savingsRate > 0 ? '#f59e0b' : 'var(--text-dim)')};">
                                                    ${m.totalIncome > 0 ? `${m.savingsRate}%` : '—'}
                                                </td>
                                                <td style="padding: 8px 12px; text-align: right; color: #818cf8; font-family: var(--mono);">
                                                    ${m.totalInvestedFlow > 0 ? `-${formatEuro(m.totalInvestedFlow)}` : '€ 0,00'}
                                                </td>
                                                <td style="padding: 8px 12px; text-align: right; color: #fff; font-family: var(--mono); font-weight: 700;">
                                                    ${formatEuro(m.endOfMonthLiquidity)}
                                                </td>
                                                <td style="padding: 8px 12px; text-align: center;">
                                                    ${statusBadge}
                                                </td>
                                            </tr>
                                        `;
                                    }).join('')}
                                </tbody>
                            </table>
                        </div>
                    </div>
                `;
            }
        }

        // 4. Chart Bar & Analytics: Commissioni Mensili & Efficienza Broker (CFO Level)
        const commCanvas = document.getElementById('commissionsChart');
        if (commCanvas) {
            destroyChart('commissionsChart');

            // Raggruppamento rigoroso per mese solare (evita duplicati es. due ordini nello stesso mese)
            const monthlyCommMap = {};

            historyList.forEach((h, i) => {
                const d = new Date(h.date);
                const monthName = h.month || (isNaN(d.getTime()) ? `Ord #${i+1}` : d.toLocaleDateString('it-IT', { month: 'long' }));
                const year = !isNaN(d.getTime()) ? d.getFullYear() : '';
                const monthKey = !isNaN(d.getTime()) 
                    ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` 
                    : `${monthName}_${year || i}`;

                if (!monthlyCommMap[monthKey]) {
                    monthlyCommMap[monthKey] = {
                        monthKey,
                        monthLabel: monthName.charAt(0).toUpperCase() + monthName.slice(1),
                        year,
                        commissions: 0,
                        invested: 0,
                        orderCount: 0,
                        isBpm: false,
                        isTradeRepublic: false
                    };
                }

                const m = monthlyCommMap[monthKey];
                let orderComm = 0;
                ASSETS.forEach(a => {
                    orderComm += (h.split?.[a]?.commission || 0);
                });
                if (orderComm === 0 && h.commission) orderComm = h.commission;

                const orderInvested = h.totalAmount || 0;
                const broker = (h.broker || (orderComm > 0 ? 'bpm' : 'traderepublic')).toLowerCase();
                if (broker === 'bpm' || orderComm > 0) m.isBpm = true;
                if (broker === 'traderepublic' || broker === 'tr') m.isTradeRepublic = true;

                m.commissions += orderComm;
                m.invested += orderInvested;
                m.orderCount++;
            });

            const monthsData = Object.values(monthlyCommMap);
            const labels = monthsData.map(m => m.monthLabel);
            const commData = monthsData.map(m => Math.round(m.commissions * 100) / 100);

            // Calcolo metriche aggregate
            const totalHistoryCommissions = commData.reduce((acc, c) => acc + c, 0);
            const totalCommissionsAll = Math.max(allCommissions, totalHistoryCommissions);
            const zeroFeeMonths = monthsData.filter(m => m.commissions === 0).length;
            const zeroFeeRate = monthsData.length > 0 ? Math.round((zeroFeeMonths / monthsData.length) * 100) : 100;
            // Risparmio stimato con Trade Republic: gli ordini eseguiti a 0€ avrebbero pagato ~21€ ciascuno su BPM
            const trOrdersCount = historyList.filter(h => (h.broker === 'traderepublic' || !h.broker) && !(ASSETS.some(a => (h.split?.[a]?.commission || 0) > 0))).length;
            const trSavedFees = trOrdersCount * 21;

            // Render KPI Badges in testata
            const badgesContainer = document.getElementById('commissions-kpi-badges');
            if (badgesContainer) {
                badgesContainer.innerHTML = `
                    <div style="background: rgba(239,68,68,0.08); border: 1px dashed rgba(239,68,68,0.3); padding: 5px 12px; border-radius: 10px;">
                        <span style="font-size: 0.68rem; color: #f87171; text-transform: uppercase; letter-spacing: 0.5px; display: block;">Totale Commissioni</span>
                        <strong style="font-size: 1.05rem; color: #fff; font-family: var(--mono);">${formatEuro(totalCommissionsAll)}</strong>
                    </div>
                    <div style="background: rgba(16,185,129,0.08); border: 1px dashed rgba(16,185,129,0.3); padding: 5px 12px; border-radius: 10px;">
                        <span style="font-size: 0.68rem; color: #10b981; text-transform: uppercase; letter-spacing: 0.5px; display: block;">Efficienza Zero-Fee</span>
                        <strong style="font-size: 1.05rem; color: #10b981; font-family: var(--mono);">${zeroFeeRate}%</strong>
                    </div>
                    <div style="background: rgba(99,102,241,0.08); border: 1px dashed rgba(99,102,241,0.3); padding: 5px 12px; border-radius: 10px;">
                        <span style="font-size: 0.68rem; color: #818cf8; text-transform: uppercase; letter-spacing: 0.5px; display: block;">Risparmio con PAC TR</span>
                        <strong style="font-size: 1.05rem; color: #818cf8; font-family: var(--mono);">+${formatEuro(trSavedFees)}</strong>
                    </div>
                `;
            }

            // Colori raffinati per le barre: rosso corallo per le commissioni, verde soft glow per i mesi 0€
            const barColors = monthsData.map(m => m.commissions > 0 ? 'rgba(239, 68, 68, 0.85)' : 'rgba(16, 185, 129, 0.25)');
            const borderColors = monthsData.map(m => m.commissions > 0 ? '#f87171' : '#10b981');

            chartInstances['commissionsChart'] = new Chart(commCanvas, {
                type: 'bar',
                data: {
                    labels: labels.length > 0 ? labels : ['Nessun Ordine'],
                    datasets: [{
                        label: 'Commissioni Eseguite (€)',
                        data: commData.length > 0 ? commData : [0],
                        backgroundColor: barColors,
                        borderColor: borderColors,
                        borderWidth: 1.5,
                        borderRadius: 8,
                        maxBarThickness: 38,
                        barPercentage: 0.55
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    layout: { padding: { top: 10 } },
                    scales: {
                        x: { 
                            grid: { display: false }, 
                            ticks: { color: textDim, font: { ...chartFont, weight: '600' } } 
                        },
                        y: { 
                            grid: darkGrid, 
                            ticks: { 
                                color: textDim, 
                                font: chartFont, 
                                callback: v => '€' + v 
                            },
                            suggestedMax: Math.max(...commData, 10) * 1.15
                        }
                    },
                    plugins: {
                        legend: { 
                            display: false 
                        },
                        tooltip: { 
                            callbacks: { 
                                title: (items) => {
                                    const idx = items[0]?.dataIndex;
                                    const m = monthsData[idx];
                                    return m ? `${m.monthLabel} ${m.year}` : '';
                                },
                                label: ctx => {
                                    const idx = ctx.dataIndex;
                                    const m = monthsData[idx];
                                    if (!m) return ` Commissioni: ${formatEuro(ctx.raw)}`;
                                    if (m.commissions === 0) {
                                        return [
                                            ` Commissioni: € 0,00 (100% Gratuito)`,
                                            ` Capitale Investito: ${formatEuro(m.invested)} (${m.orderCount} ordini)`,
                                            ` Broker: Trade Republic (PAC a 0€)`
                                        ];
                                    }
                                    const drag = m.invested > 0 ? ((m.commissions / m.invested) * 100).toFixed(2) : '0';
                                    return [
                                        ` Commissioni: ${formatEuro(m.commissions)}`,
                                        ` Capitale Investito: ${formatEuro(m.invested)}`,
                                        ` Incidenza sul Capitale: ${drag}%`,
                                        ` Broker: BPM (Ordini manuali @ 21€)`
                                    ];
                                }
                            } 
                        }
                    }
                }
            });

            // Render Footer Insights
            const insightsFooter = document.getElementById('commissions-footer-insights');
            if (insightsFooter) {
                insightsFooter.innerHTML = `
                    <div style="background: rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.05); border-radius: 10px; padding: 12px;">
                        <div style="font-size: 0.72rem; color: #ef4444; font-weight: 700; text-transform: uppercase; margin-bottom: 3px;">🏛️ Broker Tradizionale (BPM)</div>
                        <div style="font-size: 0.82rem; color: #cbd5e1; line-height: 1.4;">
                            Tariffa standard: <strong style="color:#fff;">21,00 €</strong> / eseguito. A Maggio ha comportato 63,00 € di commissioni (drag iniziale del 2,10%).
                        </div>
                    </div>
                    <div style="background: rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.05); border-radius: 10px; padding: 12px;">
                        <div style="font-size: 0.72rem; color: #10b981; font-weight: 700; text-transform: uppercase; margin-bottom: 3px;">📱 Broker Moderno (Trade Republic)</div>
                        <div style="font-size: 0.82rem; color: #cbd5e1; line-height: 1.4;">
                            Tariffa PAC: <strong style="color:#10b981;">0,00 €</strong> (Zero Commissioni). Risparmio accumulato: <strong style="color:#10b981;">+${formatEuro(trSavedFees)}</strong> rispetto a BPM.
                        </div>
                    </div>
                    <div style="background: rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.05); border-radius: 10px; padding: 12px;">
                        <div style="font-size: 0.72rem; color: #6366f1; font-weight: 700; text-transform: uppercase; margin-bottom: 3px;">💡 Ottimizzazione Capitale (CFO Verdict)</div>
                        <div style="font-size: 0.82rem; color: #cbd5e1; line-height: 1.4;">
                            Drag commissionale corrente: <strong style="color:#10b981;">0,00%</strong>. Tutti i versamenti PAC mensili entrano al 100% nel mercato senza attriti contabili.
                        </div>
                    </div>
                `;
            }
        }

        // 5. Advisory Analysis Report
        const advisoryContainer = document.getElementById('advisory-analysis-container');
        if (advisoryContainer) {
            const wallets = BankEngine.getWallets(true);
            const transactions = BankEngine.getTransactions();

            // Calculate total net worth including Pension Fund
            const totalCash = wallets.reduce((acc, w) => acc + (w.id === 'w_pension_main' ? 0 : w.balance), 0);
            const totalAssetsVal = globalDecomposed.totalInvested || 0;
            const pf = portfolioData?.allianz?.pension_fund || {};
            const pensionFundVal = Number(pf.totalValue) || 44300;
            const netWorth = totalCash + totalAssetsVal + pensionFundVal;
            const safeNetWorth = netWorth > 0 ? netWorth : 1;
            const safeAssetsVal = totalAssetsVal > 0 ? totalAssetsVal : 1;
            const cashPct = ((totalCash / safeNetWorth) * 100).toFixed(1);
            const assetsPct = ((totalAssetsVal / safeNetWorth) * 100).toFixed(1);
            const pensionPct = ((pensionFundVal / safeNetWorth) * 100).toFixed(1);

            // Gaps vs Targets
            const eqPct = parseFloat(((globalDecomposed.equity / safeAssetsVal) * 100).toFixed(1)) || 0;
            const boPct = parseFloat(((globalDecomposed.bond / safeAssetsVal) * 100).toFixed(1)) || 0;
            const goPct = parseFloat(((globalDecomposed.gold / safeAssetsVal) * 100).toFixed(1)) || 0;

            const eqGap = (eqPct - 60.0).toFixed(1);
            const boGap = (boPct - 33.0).toFixed(1);
            const goGap = (goPct - 7.0).toFixed(1);

            // Interests calculation (Revolut Conto Deposito 2.5% - w_revolut_savings, TR Remunerato 2.5% - w_tr_main)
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
            const pensionContributions = BankEngine.calculatePensionTaxDeduction ? BankEngine.calculatePensionTaxDeduction(transactions, currentYear) : { currentYearContributed: 0, limit: 5300.00, remaining: 5300.00 };
            const pensionContrVal = pensionContributions.currentYearContributed || 0;
            const pensionLimit = pensionContributions.limit || 5300.00;
            const pensionRemaining = Math.max(0, pensionLimit - pensionContrVal);

            // BPM Bollo tax check
            const hasBpmBollo = bpmMain > 5000;
            const bpmBolloFee = 34.20;

            // Calcolo unificato rendita passiva (Cedole BTP + Interessi Conti)
            const passiveIncome = calculateConsolidatedPassiveIncome(wallets, new Date(), portfolioData?.btp);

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
                                    <strong style="color: #fff; font-family: var(--mono);">${formatEuro(netWorth)}</strong>
                                </div>
                                <div style="display: flex; justify-content: space-between; font-size: 0.8rem;">
                                    <span style="color: var(--text-dim);">Investito (Titoli):</span>
                                    <strong style="color: #10b981; font-family: var(--mono);">${formatEuro(totalAssetsVal)} (${assetsPct}%)</strong>
                                </div>
                                <div style="display: flex; justify-content: space-between; font-size: 0.8rem;">
                                    <span style="color: var(--text-dim);">Fondo Pensione (Allianz):</span>
                                    <strong style="color: #f59e0b; font-family: var(--mono);">${formatEuro(pensionFundVal)} (${pensionPct}%)</strong>
                                </div>
                                <div style="display: flex; justify-content: space-between; font-size: 0.8rem;">
                                    <span style="color: var(--text-dim);">Liquidità (Conti):</span>
                                    <strong style="color: #64748b; font-family: var(--mono);">${formatEuro(totalCash)} (${cashPct}%)</strong>
                                </div>
                                <div style="height: 7px; background: rgba(255,255,255,0.06); border-radius: 4px; overflow: hidden; display: flex; margin-top: 4px; gap: 1px;" title="Titoli ${assetsPct}% | Fondo Pensione ${pensionPct}% | Liquidità ${cashPct}%">
                                    <div style="width: ${assetsPct}%; height: 100%; background: #10b981;" title="Titoli: ${formatEuro(totalAssetsVal)} (${assetsPct}%)"></div>
                                    <div style="width: ${pensionPct}%; height: 100%; background: #f59e0b;" title="Fondo Pensione: ${formatEuro(pensionFundVal)} (${pensionPct}%)"></div>
                                    <div style="width: ${cashPct}%; height: 100%; background: #64748b;" title="Liquidità: ${formatEuro(totalCash)} (${cashPct}%)"></div>
                                </div>
                                <p style="font-size: 0.72rem; color: var(--text-dim); margin-top: 6px; line-height: 1.35;">
                                    Patrimonio investito e previdenziale al <strong>${(parseFloat(assetsPct) + parseFloat(pensionPct)).toFixed(1)}%</strong> (${assetsPct}% Titoli + ${pensionPct}% Fondo Pensione). Liquidità al <strong>${cashPct}%</strong> per riserva e flessibilità.
                                </p>
                            </div>
                        </div>

                        <!-- Colonna Destra: Rendimenti Liquidità & Inefficienze -->
                        <div>
                            <h4 style="font-size: 0.85rem; font-weight: 700; color: #fff; margin: 0 0 10px 0;">🏦 Efficienza Conti &amp; Rendimenti</h4>
                            <div style="display: flex; flex-direction: column; gap: 8px;">
                                <div style="display: flex; justify-content: space-between; font-size: 0.8rem;">
                                    <span style="color: var(--text-dim);">Liquidità Remunerata:</span>
                                    <strong style="color: #3b82f6;">${formatEuro(passiveIncome.totalAccountBalance)} (${totalCash > 0 ? ((passiveIncome.totalAccountBalance)/totalCash * 100).toFixed(0) : 0}%)</strong>
                                </div>
                                <div style="display: flex; justify-content: space-between; font-size: 0.8rem;">
                                    <span style="color: var(--text-dim);">Interessi Conti Netti:</span>
                                    <strong style="color: #f59e0b;">+${formatEuro(passiveIncome.totalAccountAnnualNet)} / anno <span style="font-size:0.72rem; color:var(--text-dim); font-weight:400;">(+${formatEuro(passiveIncome.totalAccountMonthlyNet)}/m)</span></strong>
                                </div>
                                <div style="display: flex; justify-content: space-between; font-size: 0.8rem;">
                                    <span style="color: var(--text-dim);">Cedole BTP Nette:</span>
                                    <strong style="color: #60a5fa;">+${formatEuro(passiveIncome.totalBtpAnnualNet)} / anno <span style="font-size:0.72rem; color:var(--text-dim); font-weight:400;">(+${formatEuro(passiveIncome.totalBtpMonthlyNet)}/m)</span></strong>
                                </div>
                                <div style="display: flex; justify-content: space-between; font-size: 0.8rem;">
                                    <span style="color: var(--text-dim);">Giacenza BPM (Infruttifera):</span>
                                    <strong style="color: ${hasBpmBollo ? '#ef4444' : '#10b981'};">${formatEuro(bpmMain)}</strong>
                                </div>
                                <p style="font-size: 0.72rem; color: var(--text-dim); margin-top: 6px; line-height: 1.35;">
                                    La liquidità remunerata (BBVA 4.0% + TR 2.5% + Revolut 2.5%) genera <strong>${formatEuro(passiveIncome.totalAccountAnnualNet)} netti/anno</strong>. Il saldo BPM di ${formatEuro(bpmMain)} è ${hasBpmBollo ? 'sopra soglia bollo' : 'sotto soglia bollo'}.
                                </p>
                            </div>
                        </div>
                    </div>

                    <!-- ══════════════ SEZIONE UNIFICATA: PREVISTO ANNUALE RENDITA PASSIVA (BTP + INTERESSI CONTI) ══════════════ -->
                    <div style="margin-top: 1.5rem; padding-top: 1.25rem; border-top: 1px dashed rgba(255,255,255,0.08);">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:1rem;">
                            <div>
                                <h4 style="font-size: 0.95rem; font-weight: 800; color: #10b981; margin: 0; display:flex; align-items:center; gap:8px;">
                                    <span>⚡</span> Quadro Unico Rendita Passiva Prevista (Cedole BTP + Interessi Conti)
                                </h4>
                                <p style="font-size: 0.75rem; color: var(--text-dim); margin: 3px 0 0 0;">
                                    Flusso di cassa passivo ricorrente stimato a regime sul capitale a reddito fisso e liquidità depositata (${formatEuro(passiveIncome.totalCapital)})
                                </p>
                            </div>
                            <div style="background: rgba(16,185,129,0.12); border: 1px solid rgba(16,185,129,0.3); padding: 4px 12px; border-radius: 20px; font-size: 0.75rem; color: #10b981; font-weight: 700;">
                                Rendimento Netto Ponderato: ${passiveIncome.weightedNetYield}% / anno
                            </div>
                        </div>

                        <!-- 3 Cards Riepilogative Macro -->
                        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem; margin-bottom: 1.25rem;">
                            <!-- Card 1: BTP Valore -->
                            <div style="background: rgba(59,130,246,0.06); border: 1px solid rgba(59,130,246,0.25); border-radius: 10px; padding: 12px 14px;">
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 4px;">
                                    <span style="font-size: 0.72rem; color: #60a5fa; text-transform: uppercase; font-weight: 700;">🇮🇹 Cedole BTP Valore</span>
                                    <span style="font-size: 0.7rem; color: var(--text-dim);">${formatEuro(passiveIncome.totalBtpNominal)} nom.</span>
                                </div>
                                <div style="font-size: 1.35rem; font-weight: 800; color: #60a5fa; font-family: var(--mono);">
                                    +${formatEuro(passiveIncome.totalBtpAnnualNet)} <span style="font-size: 0.75rem; color: var(--text-dim); font-weight: 500;">/ anno</span>
                                </div>
                                <div style="font-size: 0.72rem; color: var(--text-dim); margin-top: 4px; display:flex; justify-content:space-between;">
                                    <span>Trimestrale: <strong style="color:#60a5fa;">+${formatEuro(passiveIncome.totalBtpQuarterlyNet)}</strong></span>
                                    <span>Mensile: <strong style="color:#60a5fa;">+${formatEuro(passiveIncome.totalBtpMonthlyNet)}</strong></span>
                                </div>
                                <div style="font-size: 0.68rem; color: #10b981; margin-top: 3px;">
                                    Tassazione agevolata 12.5% (${passiveIncome.btpWeightedNetYield}% netto)
                                </div>
                            </div>

                            <!-- Card 2: Interessi Conti -->
                            <div style="background: rgba(245,158,11,0.06); border: 1px solid rgba(245,158,11,0.25); border-radius: 10px; padding: 12px 14px;">
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 4px;">
                                    <span style="font-size: 0.72rem; color: #f59e0b; text-transform: uppercase; font-weight: 700;">💧 Interessi Liquidità</span>
                                    <span style="font-size: 0.7rem; color: var(--text-dim);">${formatEuro(passiveIncome.totalAccountBalance)} dep.</span>
                                </div>
                                <div style="font-size: 1.35rem; font-weight: 800; color: #f59e0b; font-family: var(--mono);">
                                    +${formatEuro(passiveIncome.totalAccountAnnualNet)} <span style="font-size: 0.75rem; color: var(--text-dim); font-weight: 500;">/ anno</span>
                                </div>
                                <div style="font-size: 0.72rem; color: var(--text-dim); margin-top: 4px; display:flex; justify-content:space-between;">
                                    <span>Lordo: <strong>+${formatEuro(passiveIncome.totalAccountAnnualGross)}</strong></span>
                                    <span>Mensile: <strong style="color:#f59e0b;">+${formatEuro(passiveIncome.totalAccountMonthlyNet)}</strong></span>
                                </div>
                                <div style="font-size: 0.68rem; color: #94a3b8; margin-top: 3px;">
                                    BBVA (4.0%) + TR (2.5%) + Revolut (2.5%), al netto 26% (${passiveIncome.accountWeightedNetYield}% netto)
                                </div>
                            </div>

                            <!-- Card 3: Totale Consolidato -->
                            <div style="background: linear-gradient(135deg, rgba(16,185,129,0.12), rgba(99,102,241,0.12)); border: 1px solid rgba(16,185,129,0.35); border-radius: 10px; padding: 12px 14px;">
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 4px;">
                                    <span style="font-size: 0.72rem; color: #10b981; text-transform: uppercase; font-weight: 800; letter-spacing: 0.5px;">💎 Totale Rendita Passiva</span>
                                    <span style="font-size: 0.7rem; color: #10b981; font-weight: 700;">BTP + Conti</span>
                                </div>
                                <div style="font-size: 1.45rem; font-weight: 800; color: #fff; font-family: var(--mono); background: linear-gradient(90deg, #10b981, #60a5fa); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">
                                    +${formatEuro(passiveIncome.totalAnnualNet)} <span style="font-size: 0.78rem; -webkit-text-fill-color: var(--text-dim); font-weight: 500;">/ anno</span>
                                </div>
                                <div style="font-size: 0.72rem; color: #e2e8f0; margin-top: 4px; display:flex; justify-content:space-between;">
                                    <span>Flusso Mensile: <strong style="color:#10b981;">+${formatEuro(passiveIncome.totalMonthlyNet)} / mese</strong></span>
                                    <span>Lordo: <strong style="color:#94a3b8;">+${formatEuro(passiveIncome.totalAnnualGross)}</strong></span>
                                </div>
                                <div style="font-size: 0.68rem; color: var(--text-dim); margin-top: 3px;">
                                    Rendimento netto totale del capitale: <strong>${passiveIncome.weightedNetYield}% annuo</strong>
                                </div>
                            </div>
                        </div>

                        <!-- Tabella Dettaglio Analitico Singoli Strumenti -->
                        <div style="background: rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.06); border-radius: 8px; overflow: hidden;">
                            <div style="padding: 8px 12px; background: rgba(255,255,255,0.02); border-bottom: 1px solid rgba(255,255,255,0.06); font-size: 0.78rem; font-weight: 700; color: #e2e8f0; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                                <span>📋 Dettaglio Analitico per Singolo Titolo e Conto</span>
                                <span style="font-size: 0.7rem; color: var(--text-dim); font-weight: 500;">Flussi al netto della relativa ritenuta fiscale (12.5% BTP, 26% Conti)</span>
                            </div>
                            <div style="overflow-x:auto;">
                                <table style="width:100%; border-collapse:collapse; font-size:0.78rem; text-align:left;">
                                    <thead>
                                        <tr style="border-bottom: 1px solid rgba(255,255,255,0.08); color: var(--text-dim);">
                                            <th style="padding: 8px 10px;">Strumento / Conto</th>
                                            <th style="padding: 8px 10px;">Capitale / Nominale</th>
                                            <th style="padding: 8px 10px;">Tasso Lordo</th>
                                            <th style="padding: 8px 10px;">Stacco / Frequenza</th>
                                            <th style="padding: 8px 10px; text-align:right;">Flusso Periodico Netto</th>
                                            <th style="padding: 8px 10px; text-align:right;">Rendita Annuale Netta</th>
                                            <th style="padding: 8px 10px; text-align:center;">Ritenuta</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${passiveIncome.btpDetails.map(b => `
                                            <tr style="border-bottom: 1px solid rgba(255,255,255,0.04);">
                                                <td style="padding: 8px 10px; font-weight: 600; color: #fff;">
                                                    🇮🇹 ${b.name} <span style="font-size:0.68rem; color:var(--text-dim); font-family:var(--mono);">(${b.isin})</span>
                                                </td>
                                                <td style="padding: 8px 10px; font-family:var(--mono);">${formatEuro(b.nominal)}</td>
                                                <td style="padding: 8px 10px; color:#60a5fa; font-weight:600;">${b.grossRate.toFixed(2)}%</td>
                                                <td style="padding: 8px 10px; color:var(--text-dim);">Trimestrale (Gen/Apr/Lug/Ott)</td>
                                                <td style="padding: 8px 10px; text-align:right; color:#10b981; font-family:var(--mono); font-weight:600;">+${formatEuro(b.netQuarterly)} <span style="font-size:0.68rem; color:var(--text-dim);">/ trim</span></td>
                                                <td style="padding: 8px 10px; text-align:right; color:#10b981; font-family:var(--mono); font-weight:700;">+${formatEuro(b.netAnnual)}</td>
                                                <td style="padding: 8px 10px; text-align:center;"><span style="background:rgba(16,185,129,0.12); color:#10b981; padding:2px 6px; border-radius:4px; font-size:0.7rem; font-weight:700;">12.5%</span></td>
                                            </tr>
                                        `).join('')}
                                        ${passiveIncome.accountDetails.map(a => `
                                            <tr style="border-bottom: 1px solid rgba(255,255,255,0.04);">
                                                <td style="padding: 8px 10px; font-weight: 600; color: #fff;">
                                                    💧 ${a.accountName} - ${a.name}
                                                </td>
                                                <td style="padding: 8px 10px; font-family:var(--mono);">${formatEuro(a.balance)}</td>
                                                <td style="padding: 8px 10px; color:#f59e0b; font-weight:600;">${a.rate.toFixed(2)}%</td>
                                                <td style="padding: 8px 10px; color:var(--text-dim);">Mensile (accredito fine mese)</td>
                                                <td style="padding: 8px 10px; text-align:right; color:#10b981; font-family:var(--mono); font-weight:600;">+${formatEuro(a.netMonthly)} <span style="font-size:0.68rem; color:var(--text-dim);">/ mese</span></td>
                                                <td style="padding: 8px 10px; text-align:right; color:#10b981; font-family:var(--mono); font-weight:700;">+${formatEuro(a.netAnnual)}</td>
                                                <td style="padding: 8px 10px; text-align:center;"><span style="background:rgba(239,68,68,0.12); color:#f87171; padding:2px 6px; border-radius:4px; font-size:0.7rem; font-weight:700;">26%</span></td>
                                            </tr>
                                        `).join('')}
                                    </tbody>
                                    <tfoot>
                                        <tr style="background: rgba(255,255,255,0.04); font-weight: 700; border-top: 1px solid rgba(255,255,255,0.12);">
                                            <td style="padding: 10px; color:#fff;">TOTALE CONSOLIDATO FLUSSI PASSIVI</td>
                                            <td style="padding: 10px; font-family:var(--mono); color:#fff;">${formatEuro(passiveIncome.totalCapital)}</td>
                                            <td style="padding: 10px; color:#10b981;">${passiveIncome.weightedGrossYield}% lordo</td>
                                            <td style="padding: 10px; color:var(--text-dim);">Trim. + Mensile</td>
                                            <td style="padding: 10px; text-align:right; color:#10b981; font-family:var(--mono);">+${formatEuro(passiveIncome.totalMonthlyNet)} / mese</td>
                                            <td style="padding: 10px; text-align:right; color:#10b981; font-family:var(--mono); font-size:0.9rem;">+${formatEuro(passiveIncome.totalAnnualNet)}</td>
                                            <td style="padding: 10px; text-align:center; color:#10b981;">${passiveIncome.weightedNetYield}% netto</td>
                                        </tr>
                                    </tfoot>
                                </table>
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
                                    Hai un saldo di <strong>${formatEuro(bpmMain)}</strong> infruttifero. Il superamento della giacenza media di 5.000€ comporta il pagamento statale di <strong>${formatEuro(bpmBolloFee)}/anno</strong>. Si raccomanda di spostare la quota eccedente su <strong>BBVA Conto Remunerato (4.0% promo 6m)</strong> o <strong>Trade Republic (2.5%)</strong> per azzerare l'imposta di bollo e massimizzare gli interessi.
                                </div>
                            ` : ''}

                            ${pensionRemaining > 100 ? `
                                <div style="background: rgba(245, 158, 11, 0.08); border-left: 3px solid #f59e0b; padding: 10px 12px; border-radius: 6px; font-size: 0.78rem; line-height: 1.45;">
                                    <strong style="color: #f59e0b; display:block; margin-bottom:2px;">🛡️ Ottimizzazione Fiscale Fondo Pensione (${currentYear})</strong>
                                    Hai versato finora <strong>${formatEuro(pensionContrVal)}</strong> su <strong>${formatEuro(pensionLimit)}</strong> deducibili. Effettuare un versamento integrativo di <strong>${formatEuro(pensionRemaining)}</strong> ti permetterebbe di massimizzare la deduzione IRPEF, generando un rimborso fiscale netto di <strong>${formatEuro(pensionRemaining * 0.43)}</strong> (con la tua aliquota massima al 43%) che verrà accreditato nel 730 dell'anno successivo.
                                </div>
                            ` : ''}

                            <div style="background: rgba(99, 102, 241, 0.08); border-left: 3px solid #6366f1; padding: 10px 12px; border-radius: 6px; font-size: 0.78rem; line-height: 1.45;">
                                <strong style="color: #6366f1; display:block; margin-bottom:2px;">📈 Ribilanciamento Asset Allocation (60% Azioni / 35% Bond / 5% Oro)</strong>
                                L'azionario totale si attesta al <strong>${eqPct}%</strong> (vs target 60%: 39% Core VALL/VWCE · 9% VHYA High Dividend · 6% ZPRV USA SCV · 6% ZPRX EU SCV), l'obbligazionario totale è al <strong>${boPct}%</strong> (composto da <strong>${((globalDecomposed.btp/safeAssetsVal)*100).toFixed(1)}%</strong> BTP Valore per ${formatEuro(globalDecomposed.btp)}, <strong>${((globalDecomposed.bondEtf/safeAssetsVal)*100).toFixed(1)}%</strong> AGGH per ${formatEuro(globalDecomposed.bondEtf)}${globalDecomposed.allianzBond > 0 ? ` e <strong>${((globalDecomposed.allianzBond/safeAssetsVal)*100).toFixed(1)}%</strong> Allianz CHP Obbl. per ${formatEuro(globalDecomposed.allianzBond)}` : ''}, vs target 35%), mentre l'oro SGLD è al <strong>${goPct}%</strong> (vs target 5%).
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
            // Calculate theoretical interests from wallet rates for delta (BTP from today)
            const interestProjectionAna = calculateInterestProjection(allWallets, allTx, new Date(), { btpStartDate: BTP_COUPONS_START_DATE });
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
            updatePacDistributionSummary();
        }
    });

    // ── VISTA ANDAMENTO & PERFORMANCE TEMPORALE (3M / 6M / 1Y / ALL) ──
    let currentTrendTimeframe = '3m';
    let trendIncludeBtp = false; // false = Solo Mercato (ETF + Allianz), true = Totale con BTP (100k date-aware)
    let cachedHistoricalData = null;
    let cachedHistoricalPeriod = null;

    // Helper: lookup prezzo a una data (o ultimo giorno utile precedente; null se prima del lancio)
    function getPriceAtOrBeforeDate(histObj, dateStr) {
        if (!histObj?.dates || !histObj?.prices || histObj.dates.length === 0) return null;
        const targetIso = String(dateStr).slice(0, 10);
        const exactIdx = histObj.dates.indexOf(targetIso);
        if (exactIdx >= 0) return histObj.prices[exactIdx];
        for (let i = histObj.dates.length - 1; i >= 0; i--) {
            if (histObj.dates[i] <= targetIso) {
                return histObj.prices[i];
            }
        }
        return null;
    }

    // Helper: valore nominale BTP effettivamente detenuto a una certa data (date-aware)
    function getBtpNominalAtDate(dateStr, portData = portfolioData) {
        const btpRoot = portData?.btp;
        if (!btpRoot) return 0;
        const targetIso = String(dateStr || new Date().toISOString()).slice(0, 10);
        const entries = Object.values(btpRoot).filter(v => v && typeof v === 'object' && typeof v.nominal === 'number');
        if (entries.length === 0) {
            return parseFloat(btpRoot.totalNominal || 0);
        }
        let sum = 0;
        entries.forEach(b => {
            const nom = parseFloat(b.nominal || 0);
            if (nom <= 0) return;
            const em = b.emissionDate ? String(b.emissionDate).slice(0, 10) : null;
            const mat = b.maturityDate ? String(b.maturityDate).slice(0, 10) : null;
            if ((!em || targetIso >= em) && (!mat || targetIso <= mat)) {
                sum += nom;
            }
        });
        return sum;
    }

    // Helper: nuovi BTP emessi/sottoscritti nell'intervallo (startDateIso, endDateIso] (flusso di cassa, non guadagno!)
    function getBtpCashFlowsInPeriod(startDateIso, endDateIso, portData = portfolioData) {
        const btpRoot = portData?.btp;
        if (!btpRoot) return [];
        const sIso = String(startDateIso).slice(0, 10);
        const eIso = String(endDateIso).slice(0, 10);
        const entries = Object.values(btpRoot).filter(v => v && typeof v === 'object' && typeof v.nominal === 'number');
        const flows = [];
        entries.forEach(b => {
            const nom = parseFloat(b.nominal || 0);
            const em = b.emissionDate ? String(b.emissionDate).slice(0, 10) : null;
            if (nom > 0 && em && em > sIso && em <= eIso) {
                flows.push({ date: em, amount: nom, name: b.name || b.id || 'BTP Valore' });
            }
        });
        return flows;
    }

    // Helper: Metriche di rischio reali da serie storica giornaliera (Max Drawdown % & Volatilità Annua %)
    function calculateRiskMetrics(seriesValues = []) {
        const vals = (seriesValues || []).filter(v => typeof v === 'number' && isFinite(v) && v > 0);
        if (vals.length < 3) {
            return { maxDrawdownPct: null, annualizedVolPct: null };
        }
        let peak = vals[0];
        let maxDD = 0;
        const dailyReturns = [];
        for (let i = 0; i < vals.length; i++) {
            const v = vals[i];
            if (v > peak) peak = v;
            const dd = peak > 0 ? ((v - peak) / peak) * 100 : 0;
            if (dd < maxDD) maxDD = dd;
            if (i > 0 && vals[i - 1] > 0) {
                dailyReturns.push((v - vals[i - 1]) / vals[i - 1]);
            }
        }
        let annualizedVolPct = null;
        if (dailyReturns.length >= 2) {
            const mean = dailyReturns.reduce((a, b) => a + b, 0) / dailyReturns.length;
            const variance = dailyReturns.reduce((acc, r) => acc + Math.pow(r - mean, 2), 0) / (dailyReturns.length - 1);
            annualizedVolPct = Math.sqrt(Math.max(0, variance)) * Math.sqrt(252) * 100;
        }
        return {
            maxDrawdownPct: Math.round(maxDD * 100) / 100,
            annualizedVolPct: annualizedVolPct !== null ? Math.round(annualizedVolPct * 100) / 100 : null
        };
    }

    // Helper: dettaglio breakdown PMC multi-broker (BPM + Trade Republic)
    function formatBrokerPmcBreakdown(assetKey, portData = portfolioData) {
        if (!assetKey || assetKey === 'challenge_pro' || assetKey.startsWith('fid_')) {
            return { isMultiBroker: false, htmlCompact: '', textCompact: '' };
        }
        const bpmObj = portData?.bpm?.[assetKey] || {};
        const trObj = portData?.traderepublic?.[assetKey] || {};
        const bpmLots = parseFloat(bpmObj.lots || 0);
        const trLots = parseFloat(trObj.lots || 0);
        const bpmPmc = parseFloat(bpmObj.pmc || 0);
        const trPmc = parseFloat(trObj.pmc || 0);
        const totalLots = bpmLots + trLots;
        const globalPmc = totalLots > 0 ? ((bpmLots * bpmPmc) + (trLots * trPmc)) / totalLots : (bpmPmc || trPmc || 0);
        const isMultiBroker = bpmLots > 0 && trLots > 0;
        if (!isMultiBroker) {
            return { isMultiBroker: false, bpmLots, bpmPmc, trLots, trPmc, totalLots, globalPmc, htmlCompact: '', textCompact: '' };
        }
        const fmtQ = (q) => q.toLocaleString('it-IT', { maximumFractionDigits: Number.isInteger(q) ? 0 : 2 });
        const textCompact = `BPM: ${fmtQ(bpmLots)} q. @ €${bpmPmc.toFixed(2)} · TR: ${fmtQ(trLots)} q. @ €${trPmc.toFixed(2)}`;
        const htmlCompact = `<span style="color:#94a3b8;">BPM:</span> <strong style="color:#e2e8f0;">${fmtQ(bpmLots)} q. @ €${bpmPmc.toFixed(2)}</strong> <span style="color:#475569;">·</span> <span style="color:#94a3b8;">TR:</span> <strong style="color:#e2e8f0;">${fmtQ(trLots)} q. @ €${trPmc.toFixed(2)}</strong>`;
        return { isMultiBroker: true, bpmLots, bpmPmc, trLots, trPmc, totalLots, globalPmc, htmlCompact, textCompact };
    }

    async function fetchHistoricalPrices(period) {
        // Use cache if same period
        if (cachedHistoricalPeriod === period && cachedHistoricalData) {
            return cachedHistoricalData;
        }
        try {
            const res = await fetch(`/api/v2/historical-prices?period=${period}`);
            if (res.ok) {
                cachedHistoricalData = await res.json();
                cachedHistoricalPeriod = period;
                return cachedHistoricalData;
            }
        } catch (e) {
            console.error('[fetchHistoricalPrices]', e);
        }
        return null;
    }

    const PORTFOLIO_INCEPTION_DATE = '2026-04-01';

    // Baseline di avvio portafoglio ad Aprile 2026 (quote e PMC originali pre-PAC)
    const PORTFOLIO_INCEPTION_BASELINE = {
        equity: { lots: 88, pmc: 151.25, capitalInvested: 88 * 151.25 }, // 13.310,00 €
        bond: { lots: 1998, pmc: 4.85, capitalInvested: 1998 * 4.85 },    // 9.690,30 €
        gold: { lots: 20, pmc: 74.50, capitalInvested: 20 * 74.50 },      // 1.490,00 €
        smallcap: { lots: 0, pmc: 0, capitalInvested: 0 },
        dividend: { lots: 0, pmc: 0, capitalInvested: 0 },
        scv_us: { lots: 0, pmc: 0, capitalInvested: 0 },
        scv_eu: { lots: 0, pmc: 0, capitalInvested: 0 },
        overnight: { lots: 0, pmc: 0, capitalInvested: 0 }
    };

    // Calculate portfolio value at a given date using historical prices and real lots at that date
    function calcPortfolioValueAtDate(dateStr, historicalData) {
        if (!portfolioData || !historicalData?.data) return null;
        const targetDate = new Date(dateStr);
        if (targetDate < new Date(PORTFOLIO_INCEPTION_DATE + 'T00:00:00.000Z')) {
            return null; // Prima di Aprile 2026 l'utente non aveva posizioni
        }

        const ASSETS = ['equity', 'smallcap', 'dividend', 'scv_us', 'scv_eu', 'bond', 'overnight', 'gold'];
        let totalValue = 0;
        let found = false;

        ASSETS.forEach(asset => {
            const pos = getAssetPositionAtDate(asset, dateStr, portfolioData);
            if (pos.lots <= 0) return;

            const meta = USER_PORTFOLIO_ETFS_META[asset];
            const isin = meta?.isin;
            if (!isin) return;

            const etfData = historicalData.data[isin];
            if (!etfData?.dates || !etfData?.prices) return;

            // Find price for this date (or nearest previous date)
            let price = null;
            const idx = etfData.dates.indexOf(dateStr);
            if (idx >= 0) {
                price = etfData.prices[idx];
            } else {
                // Find nearest date before
                for (let i = etfData.dates.length - 1; i >= 0; i--) {
                    if (etfData.dates[i] <= dateStr) {
                        price = etfData.prices[i];
                        break;
                    }
                }
            }

            if (price !== null) {
                totalValue += pos.lots * price;
                found = true;
            }
        });

        // Fondi Allianz Fidelity (ricerca da storico prezzi per ciascun ISIN)
        const FID_KEYS = ['fid_technology', 'fid_thematic', 'fid_focus', 'fid_demographics', 'fid_dividend'];
        FID_KEYS.forEach(fKey => {
            const pos = getAssetPositionAtDate(fKey, dateStr, portfolioData);
            if (pos.lots <= 0) return;
            const meta = USER_PORTFOLIO_ETFS_META[fKey];
            const isin = meta?.isin;
            let price = null;
            if (isin && historicalData.data[isin]?.dates) {
                const fData = historicalData.data[isin];
                const idx = fData.dates.indexOf(dateStr);
                if (idx >= 0) {
                    price = fData.prices[idx];
                } else {
                    for (let i = fData.dates.length - 1; i >= 0; i--) {
                        if (fData.dates[i] <= dateStr) {
                            price = fData.prices[i];
                            break;
                        }
                    }
                }
            }
            if (price !== null) {
                totalValue += pos.lots * price;
                found = true;
            } else if (pos.capitalInvested > 0) {
                totalValue += pos.capitalInvested;
                found = true;
            }
        });

        // Allianz Challenge Pro (in portafoglio da 25/11/2024, lookup da serie storica o storico valutazioni)
        if (new Date(dateStr) >= new Date('2024-11-25T00:00:00.000Z')) {
            let chpPrice = null;
            const chpHist = historicalData?.data?.['DARTA-CHP'] || historicalData?.data?.['challenge_pro'];
            if (chpHist?.dates && chpHist.dates.length > 0) {
                const idx = chpHist.dates.indexOf(dateStr);
                if (idx >= 0) {
                    chpPrice = chpHist.prices[idx];
                } else {
                    for (let i = chpHist.dates.length - 1; i >= 0; i--) {
                        if (chpHist.dates[i] <= dateStr) {
                            chpPrice = chpHist.prices[i];
                            break;
                        }
                    }
                }
            }
            if (chpPrice === null) {
                const chpHistoryList = portfolioData?.allianz?.challenge_pro?.history || [];
                for (let i = chpHistoryList.length - 1; i >= 0; i--) {
                    if (chpHistoryList[i].date <= dateStr) {
                        chpPrice = chpHistoryList[i].value;
                        break;
                    }
                }
            }
            const finalChpVal = chpPrice !== null ? chpPrice : (portfolioData?.allianz?.challenge_pro?.totalValue || 36824.09);
            totalValue += finalChpVal;
            found = true;
        }

        return found ? totalValue : null;
    }

    async function renderTrendView(timeframe = '3m') {
        currentTrendTimeframe = timeframe;
        if (!portfolioData) return;

        // Update active button state on all consolidated timeframe bars & BTP scope toggle
        document.querySelectorAll('.timeframe-btn[data-tf]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tf === timeframe);
        });
        document.querySelectorAll('#trend-btp-scope-toggle .timeframe-btn[data-trend-btp]').forEach(btn => {
            btn.classList.toggle('active', (btn.dataset.trendBtp === 'all') === trendIncludeBtp);
        });

        // Popola e gestisce il selettore del mese per la vista consolidata
        const monthSelectEl = document.getElementById('trend-month-select');
        if (monthSelectEl) {
            const availableMonths = buildAvailableMonths();

            monthSelectEl.innerHTML = availableMonths.map(m => 
                `<option value="${m.value}" ${m.value === selectedSingleEtfMonth ? 'selected' : ''} style="background:#1e293b; color:#fff;">${m.label}</option>`
            ).join('');
        }

        const monthLabelsMap = buildMonthLabelsMap();
        const currentMonthLabel = monthLabelsMap[selectedSingleEtfMonth] || '1 Mese';

        const timeframeLabels = {
            '1m': currentMonthLabel,
            '3m': 'Ultimi 3 Mesi',
            '6m': 'Ultimi 6 Mesi',
            '1y': 'Ultimi 12 Mesi',
            'all': 'Da Inizio (da Aprile)'
        };
        const periodBadge = document.getElementById('trend-period-badge');
        if (periodBadge) periodBadge.innerText = timeframeLabels[timeframe] || 'Periodo Selezionato';

        // Fetch real historical data (scarica lo storico completo se è stato scelto un mese specifico)
        const isSpecificMonth = (timeframe === '1m' && selectedSingleEtfMonth && selectedSingleEtfMonth !== 'current');
        const fetchTf = isSpecificMonth ? 'all' : timeframe;
        const historicalData = await fetchHistoricalPrices(fetchTf);

        // Get current portfolio value (real from prices × lots)
        const globalDecomposed = getDecomposedGlobalAssets(portfolioData, currentMarketData || {});
        const totalInvestedCurrent = globalDecomposed.totalInvested || 0;

        // Get wallet cash
        const wallets = typeof BankEngine !== 'undefined' && BankEngine.getWallets ? BankEngine.getWallets(true) : [];
        const totalCashCurrent = wallets.reduce((acc, w) => acc + (w.id === 'w_pension_main' ? 0 : (w.balance || 0)), 0);
        const currentNetWorth = totalCashCurrent + totalInvestedCurrent;

        // Filter PAC history by timeframe
        const historyList = portfolioData.history || [];
        
        let mStartStr = PORTFOLIO_INCEPTION_DATE;
        let mEndStr = '9999-12-31';
        let cutoffDate;
        let refEndDate = new Date();

        if (isSpecificMonth) {
            const parts = selectedSingleEtfMonth.split('-');
            const y = parseInt(parts[0], 10);
            const m = parseInt(parts[1], 10);
            const lastDay = new Date(y, m, 0).getDate();
            mStartStr = `${selectedSingleEtfMonth}-01`;
            mEndStr = `${selectedSingleEtfMonth}-${String(lastDay).padStart(2, '0')}T23:59:59`;
            cutoffDate = new Date(`${selectedSingleEtfMonth}-01T00:00:00`);
            refEndDate = new Date(mEndStr);
        } else {
            let monthsToInclude = 3;
            if (timeframe === '1m') monthsToInclude = 1;
            else if (timeframe === '6m') monthsToInclude = 6;
            else if (timeframe === '1y') monthsToInclude = 12;
            else if (timeframe === 'all') monthsToInclude = 999;

            cutoffDate = new Date();
            cutoffDate.setMonth(cutoffDate.getMonth() - monthsToInclude);
            const inceptionDateObj = new Date(PORTFOLIO_INCEPTION_DATE + 'T00:00:00.000Z');
            if (cutoffDate < inceptionDateObj) {
                cutoffDate.setTime(inceptionDateObj.getTime());
            }
        }

        const filteredHistory = historyList.filter(h => {
            const hDate = new Date(h.date);
            return hDate >= cutoffDate && hDate <= refEndDate;
        });

        // Calculate total PAC deposits in the period
        let totalDepositsInPeriod = 0;
        filteredHistory.forEach(h => {
            totalDepositsInPeriod += (h.totalAmount || 0);
        });

        // Capital deployed at start (PMC × lots, reflecting what was invested)
        const ASSETS_LIST = ['equity', 'smallcap', 'dividend', 'scv_us', 'scv_eu', 'bond', 'overnight', 'gold'];
        const cutoffStrIso = cutoffDate.toISOString().split('T')[0];
        const endStrIso = (refEndDate || new Date()).toISOString().split('T')[0];
        const btpNominalAtEnd = trendIncludeBtp ? getBtpNominalAtDate(endStrIso, portfolioData) : 0;
        const btpNominalFullCurrent = globalDecomposed.btp || getBtpNominalAtDate(new Date().toISOString().split('T')[0], portfolioData);

        let etfCostBase = 0;
        let etfCurrentOnly = 0;
        ['bpm', 'traderepublic'].forEach(bk => {
            const broker = portfolioData[bk];
            if (!broker) return;
            ASSETS_LIST.forEach(asset => {
                const assetData = broker[asset];
                if (assetData) {
                    const lots = parseFloat(assetData.lots) || 0;
                    const pmc = parseFloat(assetData.pmc) || 0;
                    const price = getAssetPrice(broker, asset, currentMarketData);
                    etfCostBase += lots * pmc;
                    etfCurrentOnly += lots * price;
                }
            });
        });

        const allianzInitial = (portfolioData.allianz?.fidelity?.totalInvested || 0) + (portfolioData.allianz?.challenge_pro?.totalInvested || 0);
        const allianzVal = (portfolioData.allianz?.fidelity?.totalValue || 0) + (portfolioData.allianz?.challenge_pro?.totalValue || 0);
        const marketInvestedCurrent = etfCurrentOnly + allianzVal;
        const totalCapitalDeployedAtStart = etfCostBase + allianzInitial + btpNominalAtEnd;

        // Calculate starting portfolio value from historical prices (with date-aware BTP if enabled)
        let startValue = null;
        let actualStartDateIso = cutoffStrIso;
        if (historicalData?.data) {
            const allDates = [];
            Object.values(historicalData.data).forEach(etf => {
                if (etf.dates && etf.dates.length > 0) {
                    const validDates = etf.dates.filter(d => new Date(d) >= cutoffDate);
                    if (validDates.length > 0) allDates.push(validDates[0]);
                }
            });
            if (allDates.length > 0) {
                actualStartDateIso = allDates.sort()[0];
                const portValAtStart = calcPortfolioValueAtDate(actualStartDateIso, historicalData);
                if (portValAtStart !== null) {
                    const btpAtStart = trendIncludeBtp ? getBtpNominalAtDate(actualStartDateIso, portfolioData) : 0;
                    startValue = portValAtStart + btpAtStart;
                }
            }
        }

        // BTP sottoscritti dentro il periodo (es. BTP Valore 30.000 € emesso il 27/10/2026) -> flussi di cassa, non guadagno
        const btpCashFlows = trendIncludeBtp ? getBtpCashFlowsInPeriod(actualStartDateIso, endStrIso, portfolioData) : [];
        const totalBtpDepositsInPeriod = btpCashFlows.reduce((s, f) => s + f.amount, 0);
        const totalCombinedDeposits = totalDepositsInPeriod + totalBtpDepositsInPeriod;

        // If timeframe is 'all', startValue is the initial capital invested at inception (deployed minus PAC & BTP added in period)
        if (timeframe === 'all') {
            startValue = Math.max(1, totalCapitalDeployedAtStart - totalCombinedDeposits);
        }

        // Calculate ending portfolio value for period (if specific month, use price at end of that month)
        let effectiveInvestedEnd = trendIncludeBtp ? (marketInvestedCurrent + btpNominalAtEnd) : marketInvestedCurrent;
        if (isSpecificMonth && historicalData?.data) {
            const endValMonth = calcPortfolioValueAtDate(mEndStr, historicalData);
            if (endValMonth && endValMonth > 0) effectiveInvestedEnd = endValMonth + btpNominalAtEnd;
        }

        // Fallback: estimate start value
        if (!startValue || startValue <= 0) {
            startValue = Math.max(1, effectiveInvestedEnd - totalCombinedDeposits);
        }

        // P&L market = current/period value - capital deployed (PMC based)
        const pnlMarket = effectiveInvestedEnd - totalCapitalDeployedAtStart;
        const etfPnL = etfCurrentOnly - etfCostBase;
        const etfPnLPct = etfCostBase > 0 ? (etfPnL / etfCostBase) * 100 : 0;
        const allianzPnL = allianzVal - allianzInitial;
        const allianzPnLPct = allianzInitial > 0 ? (allianzPnL / allianzInitial) * 100 : 0;

        // Variation in the period (includes deposits + BTP additions + market movement)
        const netDeltaPeriod = effectiveInvestedEnd - startValue;
        
        // Market performance in the period = variation - new PAC deposits - new BTP emissions
        const marketPerformance = netDeltaPeriod - totalCombinedDeposits;

        // Modified Dietz Return for the period
        // R = (V_end - V_begin - ΣCF) / (V_begin + Σ(CF × w))
        const now = refEndDate || new Date();
        const totalDaysInPeriod = Math.max(1, Math.round((now - cutoffDate) / (1000 * 60 * 60 * 24)));
        let weightedCashFlows = 0;
        filteredHistory.forEach(h => {
            const hDate = new Date(h.date);
            const daysRemaining = Math.max(0, Math.round((now - hDate) / (1000 * 60 * 60 * 24)));
            const weight = daysRemaining / totalDaysInPeriod;
            weightedCashFlows += (h.totalAmount || 0) * weight;
        });
        btpCashFlows.forEach(bf => {
            const bDate = new Date(bf.date + 'T00:00:00.000Z');
            const daysRemaining = Math.max(0, Math.round((now - bDate) / (1000 * 60 * 60 * 24)));
            const weight = daysRemaining / totalDaysInPeriod;
            weightedCashFlows += bf.amount * weight;
        });

        let modifiedDietzDenominator = startValue + weightedCashFlows;
        if (startValue <= 0) {
            modifiedDietzDenominator = totalCombinedDeposits > 0 ? totalCombinedDeposits : effectiveInvestedEnd;
        }
        const investorReturn = modifiedDietzDenominator > 0 
            ? ((effectiveInvestedEnd - startValue - totalCombinedDeposits) / modifiedDietzDenominator) * 100 
            : 0;

        // Market TWR from weighted ETF + Allianz Fidelity + Darta Challenge Pro returns in the selected period
        let portfolioTWR = 0;
        if (historicalData?.data) {
            let totalWeight = 0;
            const cutoffStr = cutoffStrIso;
            const endStr = endStrIso;
            const FID_KEYS = ['fid_technology', 'fid_thematic', 'fid_focus', 'fid_demographics', 'fid_dividend'];

            const addTwrComponent = (histSeries, weightValue) => {
                if (!histSeries?.dates || !histSeries?.prices || histSeries.dates.length === 0 || weightValue <= 0) return;
                let startIdx = 0;
                for (let i = 0; i < histSeries.dates.length; i++) {
                    if (histSeries.dates[i] >= cutoffStr) {
                        startIdx = i;
                        break;
                    }
                }
                let endIdx = histSeries.dates.length - 1;
                for (let i = histSeries.dates.length - 1; i >= 0; i--) {
                    if (histSeries.dates[i] <= endStr) {
                        endIdx = i;
                        break;
                    }
                }
                const sPrice = histSeries.prices[startIdx] || 0;
                const ePrice = histSeries.prices[endIdx] || sPrice;
                if (sPrice > 0) {
                    const compReturn = ((ePrice - sPrice) / sPrice) * 100;
                    portfolioTWR += compReturn * weightValue;
                    totalWeight += weightValue;
                }
            };

            // 1. ETF (BPM + Trade Republic)
            const seenEtfIsins = new Set();
            ['bpm', 'traderepublic'].forEach(bk => {
                const broker = portfolioData[bk];
                if (!broker) return;
                ASSETS_LIST.forEach(asset => {
                    const isin = broker[asset]?.isin || USER_PORTFOLIO_ETFS_META[asset]?.isin;
                    if (!isin || seenEtfIsins.has(isin) || !historicalData.data[isin]) return;
                    seenEtfIsins.add(isin);
                    let etfValue = 0;
                    ['bpm', 'traderepublic'].forEach(bk2 => {
                        const b2 = portfolioData[bk2];
                        if (!b2) return;
                        ASSETS_LIST.forEach(a2 => {
                            if ((b2[a2]?.isin || USER_PORTFOLIO_ETFS_META[a2]?.isin) === isin) {
                                const lots = parseFloat(b2[a2]?.lots) || 0;
                                const ePrice = getPriceAtOrBeforeDate(historicalData.data[isin], endStr) || historicalData.data[isin].prices[historicalData.data[isin].prices.length - 1] || 0;
                                etfValue += lots * ePrice;
                            }
                        });
                    });
                    addTwrComponent(historicalData.data[isin], etfValue);
                });
            });

            // 2. Fondi Allianz Fidelity (5 comparti)
            FID_KEYS.forEach(fKey => {
                const meta = USER_PORTFOLIO_ETFS_META[fKey];
                const isin = meta?.isin;
                if (!isin || !historicalData.data[isin]) return;
                const fidFund = findFidelityFund(portfolioData, fKey, isin);
                const units = parseFloat(fidFund?.units || fidFund?.lots || 0);
                const fHist = historicalData.data[isin];
                const ePrice = getPriceAtOrBeforeDate(fHist, endStr) || parseFloat(fidFund?.currentNav || fidFund?.price || 0);
                const fidVal = units > 0 && ePrice > 0 ? units * ePrice : parseFloat(fidFund?.marketValue || fidFund?.value || 0);
                addTwrComponent(fHist, fidVal);
            });

            // 3. Polizza Allianz Darta Challenge Pro
            const chpHist = historicalData.data['DARTA-CHP'] || historicalData.data['challenge_pro'];
            const chpVal = getPriceAtOrBeforeDate(chpHist, endStr) || parseFloat(portfolioData?.allianz?.challenge_pro?.totalValue || 0);
            if (chpHist && chpVal > 0) {
                addTwrComponent(chpHist, chpVal);
            }

            if (totalWeight > 0) portfolioTWR /= totalWeight;
        }

        // Build full daily date array in period for Risk Metrics (Max Drawdown & Annualized Volatility) and Chart 1
        const dateSet = new Set();
        if (historicalData?.data) {
            Object.values(historicalData.data).forEach(etf => {
                if (etf.dates) {
                    etf.dates.forEach(d => {
                        if (isSpecificMonth) {
                            if (d >= mStartStr && d <= mEndStr) dateSet.add(d);
                        } else {
                            if (new Date(d) >= cutoffDate && new Date(d) <= refEndDate) dateSet.add(d);
                        }
                    });
                }
            });
        }
        const allDatesArr = Array.from(dateSet).sort();

        // Map daily cash flows (PAC + BTP emissions) by ISO date to compute clean TWR daily index for Max DD & Vol
        const dailyFlowsMap = {};
        filteredHistory.forEach(h => {
            const dIso = String(h.date || '').slice(0, 10);
            if (dIso) dailyFlowsMap[dIso] = (dailyFlowsMap[dIso] || 0) + (h.totalAmount || 0);
        });
        btpCashFlows.forEach(bf => {
            dailyFlowsMap[bf.date] = (dailyFlowsMap[bf.date] || 0) + bf.amount;
        });

        let portfolioRisk = { maxDrawdownPct: null, annualizedVolPct: null };
        if (allDatesArr.length >= 3 && historicalData?.data) {
            const twrIndex = [];
            let prevVal = null;
            let idxVal = 100;
            allDatesArr.forEach(dStr => {
                const mktV = calcPortfolioValueAtDate(dStr, historicalData);
                if (mktV === null) return;
                const btpV = trendIncludeBtp ? getBtpNominalAtDate(dStr, portfolioData) : 0;
                const curTotal = mktV + btpV;
                if (prevVal !== null && prevVal > 0) {
                    const cfDay = dailyFlowsMap[dStr] || 0;
                    const dayRet = (curTotal - prevVal - cfDay) / prevVal;
                    if (isFinite(dayRet) && dayRet > -0.5 && dayRet < 0.5) {
                        idxVal = idxVal * (1 + dayRet);
                    }
                }
                twrIndex.push(idxVal);
                prevVal = curTotal;
            });
            portfolioRisk = calculateRiskMetrics(twrIndex);
        }

        // ═══ Render KPI Grid ═══
        const kpiGrid = document.getElementById('trend-kpi-grid');
        if (kpiGrid) {
            const pnlClass = pnlMarket >= 0 ? '#10b981' : '#ef4444';
            const pnlSign = pnlMarket >= 0 ? '+' : '';
            const twrClass = portfolioTWR >= 0 ? '#10b981' : '#ef4444';
            const twrSign = portfolioTWR >= 0 ? '+' : '';
            const irClass = investorReturn >= 0 ? '#10b981' : '#ef4444';
            const irSign = investorReturn >= 0 ? '+' : '';
            const mktPerfClass = marketPerformance >= 0 ? '#10b981' : '#ef4444';
            const mktPerfSign = marketPerformance >= 0 ? '+' : '';
            const scopeBadgeHtml = trendIncludeBtp
                ? `<span style="display:inline-block; margin-left:6px; padding:2px 8px; border-radius:6px; font-size:0.68rem; font-weight:700; background:rgba(2,132,199,0.2); color:#38bdf8; border:1px solid rgba(56,189,248,0.35);">🏛️ Con BTP (${formatEuro(btpNominalAtEnd)})</span>`
                : `<span style="display:inline-block; margin-left:6px; padding:2px 8px; border-radius:6px; font-size:0.68rem; font-weight:700; background:rgba(99,102,241,0.2); color:#a5b4fc; border:1px solid rgba(99,102,241,0.4);">📈 Solo Mercato · BTP (${formatEuro(btpNominalFullCurrent)}) esclusi</span>`;
            const capitalBreakdownText = trendIncludeBtp
                ? `Capitale versato: ${formatEuro(totalCapitalDeployedAtStart)} (ETF ${formatEuro(etfCostBase)} + Allianz ${formatEuro(allianzInitial)} + BTP ${formatEuro(btpNominalAtEnd)})`
                : `Capitale mercato versato: ${formatEuro(totalCapitalDeployedAtStart)} (ETF ${formatEuro(etfCostBase)} + Allianz ${formatEuro(allianzInitial)})`;
            const maxDdDisplay = portfolioRisk.maxDrawdownPct !== null ? `${portfolioRisk.maxDrawdownPct.toFixed(2)}%` : 'N/D';
            const volDisplay = portfolioRisk.annualizedVolPct !== null ? `${portfolioRisk.annualizedVolPct.toFixed(1)}%` : 'N/D';
            const depositsSubText = totalBtpDepositsInPeriod > 0
                ? `${filteredHistory.length} ordini PAC (${formatEuro(totalDepositsInPeriod)}) + BTP ${formatEuro(totalBtpDepositsInPeriod)}`
                : `${filteredHistory.length} ordini PAC nel periodo`;

            kpiGrid.innerHTML = `
                <div style="display: flex; flex-direction: column; gap: 1.25rem;">
                    <!-- Top Row: Overview Cards -->
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1rem;">
                        <div class="stat-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 18px;">
                            <span class="stat-label">${isSpecificMonth ? 'VALORE PORTAFOGLIO A FINE MESE' : (trendIncludeBtp ? 'PATRIMONIO INVESTITO TOTALE' : 'PORTAFOGLIO DI MERCATO (ETF + ALLIANZ)')}${scopeBadgeHtml}</span>
                            <div class="stat-value" style="font-size: 1.45rem; color: #fff; margin-top: 6px;">${formatEuro(effectiveInvestedEnd)}</div>
                            <span style="font-size: 0.76rem; color: var(--text-dim); margin-top: 6px; display: block; line-height: 1.3;">
                                ${capitalBreakdownText}
                            </span>
                        </div>

                        <div class="stat-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 18px;">
                            <span class="stat-label">P&amp;L TOTALE STORICO (VS PMC)</span>
                            <div class="stat-value" style="font-size: 1.45rem; color: ${pnlClass}; margin-top: 6px;">
                                ${pnlSign}${formatEuro(pnlMarket)}
                            </div>
                            <span style="font-size: 0.76rem; color: ${pnlClass}; font-family: var(--mono); margin-top: 6px; display: block; line-height: 1.3;">
                                ${pnlSign}${(totalCapitalDeployedAtStart > 0 ? ((pnlMarket / totalCapitalDeployedAtStart) * 100) : 0).toFixed(2)}% sul perimetro (ETF ${etfPnLPct >= 0 ? '+' : ''}${etfPnLPct.toFixed(2)}% &bull; Allianz ${allianzPnLPct >= 0 ? '+' : ''}${allianzPnLPct.toFixed(2)}%)
                            </span>
                        </div>
                    </div>

                    <!-- Second Row: Side-by-Side Market vs Personal Blocks -->
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 1.25rem;">
                        <!-- Blocco 1: Metriche di Mercato & Rischio -->
                        <div style="background: rgba(15, 23, 42, 0.6); border: 1px solid rgba(6, 182, 212, 0.3); border-radius: var(--radius); padding: 18px; display: flex; flex-direction: column; gap: 12px;">
                            <div style="font-weight: 800; font-size: 0.82rem; color: #06b6d4; letter-spacing: 0.05em; display: flex; align-items: center; gap: 6px; text-transform: uppercase;">
                                <span>📈</span> Metriche di Mercato &amp; Rischio
                            </div>
                            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); gap: 10px;">
                                <div class="stat-card" style="background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.06); border-radius: 8px; padding: 14px;">
                                    <span class="stat-label">RENDIMENTO (% TWR)</span>
                                    <div class="stat-value" style="font-size: 1.3rem; color: ${twrClass}; margin-top: 4px;">
                                        ${twrSign}${portfolioTWR.toFixed(2)}%
                                    </div>
                                    <span style="font-size: 0.7rem; color: var(--text-dim); margin-top: 4px; display: block; line-height: 1.2; clear: both;">
                                        Media pesata ETF + Allianz
                                    </span>
                                </div>
                                <div class="stat-card" style="background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.06); border-radius: 8px; padding: 14px;">
                                    <span class="stat-label">GUADAGNO TITOLI (€)</span>
                                    <div class="stat-value" style="font-size: 1.3rem; color: ${mktPerfClass}; margin-top: 4px;">
                                        ${mktPerfSign}${formatEuro(marketPerformance)}
                                    </div>
                                    <span style="font-size: 0.7rem; color: var(--text-dim); margin-top: 4px; display: block; line-height: 1.2; clear: both;">
                                        Profitto netto da prezzi di borsa
                                    </span>
                                </div>
                                <div class="stat-card" style="background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.06); border-radius: 8px; padding: 14px;">
                                    <span class="stat-label">MAX DRAWDOWN</span>
                                    <div class="stat-value" style="font-size: 1.3rem; color: ${portfolioRisk.maxDrawdownPct !== null && portfolioRisk.maxDrawdownPct < -5 ? '#ef4444' : '#f59e0b'}; margin-top: 4px;">
                                        ${maxDdDisplay}
                                    </div>
                                    <span style="font-size: 0.7rem; color: var(--text-dim); margin-top: 4px; display: block; line-height: 1.2; clear: both;">
                                        Calo max picco-valle nel periodo
                                    </span>
                                </div>
                                <div class="stat-card" style="background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.06); border-radius: 8px; padding: 14px;">
                                    <span class="stat-label">VOLATILITÀ ANNUA</span>
                                    <div class="stat-value" style="font-size: 1.3rem; color: #38bdf8; margin-top: 4px;">
                                        ${volDisplay}
                                    </div>
                                    <span style="font-size: 0.7rem; color: var(--text-dim); margin-top: 4px; display: block; line-height: 1.2; clear: both;">
                                        Deviazione std annualizzata
                                    </span>
                                </div>
                            </div>
                        </div>

                        <!-- Blocco 2: Metriche Personali -->
                        <div style="background: rgba(15, 23, 42, 0.6); border: 1px solid rgba(99, 102, 241, 0.3); border-radius: var(--radius); padding: 18px; display: flex; flex-direction: column; gap: 12px;">
                            <div style="font-weight: 800; font-size: 0.82rem; color: #818cf8; letter-spacing: 0.05em; display: flex; align-items: center; gap: 6px; text-transform: uppercase;">
                                <span>👤</span> Metriche Personali (Tuo Capitale)
                            </div>
                            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px;">
                                <div class="stat-card" style="background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.06); border-radius: 8px; padding: 14px;">
                                    <span class="stat-label">TUO RENDIMENTO (% DIETZ)</span>
                                    <div class="stat-value" style="font-size: 1.35rem; color: ${irClass}; margin-top: 4px;">
                                        ${irSign}${investorReturn.toFixed(2)}%
                                    </div>
                                    <span style="font-size: 0.72rem; color: var(--text-dim); margin-top: 4px; display: block; line-height: 1.2; clear: both;">
                                        ${trendIncludeBtp ? 'Include BTP a nominale fisso (escluse cedole)' : 'Puro mercato (non diluito dai BTP)'}
                                    </span>
                                </div>
                                <div class="stat-card" style="background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.06); border-radius: 8px; padding: 14px;">
                                    <span class="stat-label">NUOVI VERSAMENTI (€)</span>
                                    <div class="stat-value" style="font-size: 1.35rem; color: #6366f1; margin-top: 4px;">
                                        +${formatEuro(totalCombinedDeposits)}
                                    </div>
                                    <span style="font-size: 0.72rem; color: var(--text-dim); margin-top: 4px; display: block; line-height: 1.2; clear: both;">
                                        ${depositsSubText}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Third Row: Guided Explanatory Banner -->
                    <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: var(--radius); padding: 16px; margin-top: 2px;">
                        <div style="font-weight: 800; font-size: 0.82rem; color: #f59e0b; display: flex; align-items: center; gap: 8px; margin-bottom: 10px; text-transform: uppercase;">
                            <span>💡</span> Guida Comparativa Metriche: Storico Totale vs Periodo
                        </div>
                        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 12px; font-size: 0.78rem; color: #cbd5e1; line-height: 1.45;">
                            <div style="background: rgba(0,0,0,0.25); padding: 12px; border-radius: 8px; border-left: 3px solid #10b981;">
                                <strong style="color: #fff; display: block; margin-bottom: 4px;">📜 P&amp;L Totale Storico vs PMC (${pnlSign}${formatEuro(pnlMarket)})</strong>
                                Rappresenta il guadagno <strong>cumulativo complessivo dal primo giorno ad oggi</strong> (Valore Attuale − Totale Versato a PMC). È il bilancio globale della storia del portafoglio.
                            </div>
                            <div style="background: rgba(0,0,0,0.25); padding: 12px; border-radius: 8px; border-left: 3px solid #06b6d4;">
                                <strong style="color: #fff; display: block; margin-bottom: 4px;">📈 Guadagno Titoli nel Periodo (${mktPerfSign}${formatEuro(marketPerformance)})</strong>
                                Rappresenta il profitto generato dai mercati <strong>esclusivamente nel periodo selezionato</strong>, depurato da nuovi PAC ed eventuali emissioni BTP. Usa il selettore in alto per confrontare <em>Solo Mercato</em> vs <em>Totale con BTP</em>.
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }

        // ═══ Chart 1: Line Chart Evoluzione Patrimonio con dati reali ═══
        const trendCanvas = document.getElementById('trendWealthChart');
        if (trendCanvas && typeof Chart !== 'undefined') {
            destroyChart('trendWealthChart');

            let labels = [];
            let portfolioValues = [];
            let capitalInvestedLine = [];

            if (historicalData?.data && allDatesArr.length > 0) {
                // Sample dates to keep chart readable (max ~60 points)
                const maxPoints = 60;
                const step = Math.max(1, Math.floor(allDatesArr.length / maxPoints));
                const sampledDates = allDatesArr.filter((_, i) => i % step === 0);
                if (allDatesArr.length > 0 && sampledDates[sampledDates.length - 1] !== allDatesArr[allDatesArr.length - 1]) {
                    sampledDates.push(allDatesArr[allDatesArr.length - 1]);
                }

                sampledDates.forEach(dateStr => {
                    const val = calcPortfolioValueAtDate(dateStr, historicalData);
                    if (val !== null) {
                        const btpAtDate = trendIncludeBtp ? getBtpNominalAtDate(dateStr, portfolioData) : 0;
                        const d = new Date(dateStr);
                        labels.push(d.toLocaleDateString('it-IT', { day: '2-digit', month: 'short' }));
                        portfolioValues.push(Math.round(val + btpAtDate));
                        
                        let costAtDate = 0;
                        ASSETS_LIST.forEach(a => {
                            const p = getAssetPositionAtDate(a, dateStr, portfolioData);
                            costAtDate += p.capitalInvested;
                        });
                        const FID_KEYS = ['fid_technology', 'fid_thematic', 'fid_focus', 'fid_demographics', 'fid_dividend'];
                        FID_KEYS.forEach(fKey => {
                            const p = getAssetPositionAtDate(fKey, dateStr, portfolioData);
                            costAtDate += p.capitalInvested;
                        });
                        const chpInv = portfolioData?.allianz?.challenge_pro?.totalInvested || 0;
                        costAtDate += chpInv;

                        capitalInvestedLine.push(Math.round(costAtDate + btpAtDate));
                    }
                });
            }

            // Fallback if no historical data
            if (labels.length === 0) {
                labels = ['Inizio', 'Attuale'];
                portfolioValues = [Math.round(startValue), Math.round(effectiveInvestedEnd)];
                capitalInvestedLine = [Math.round(totalCapitalDeployedAtStart), Math.round(totalCapitalDeployedAtStart)];
            }

            const chartFont = { family: 'Inter', size: 11 };
            const darkGrid = { color: 'rgba(255, 255, 255, 0.06)' };
            const textDim = '#94a3b8';

            chartInstances['trendWealthChart'] = new Chart(trendCanvas, {
                type: 'line',
                data: {
                    labels,
                    datasets: [
                        {
                            label: 'Valore di Mercato Portafoglio',
                            data: portfolioValues,
                            borderColor: '#6366f1',
                            backgroundColor: 'rgba(99, 102, 241, 0.12)',
                            fill: true,
                            tension: 0.3,
                            pointRadius: labels.length > 30 ? 0 : 4,
                            pointHoverRadius: 6,
                            pointBackgroundColor: '#6366f1',
                            pointBorderColor: '#fff',
                            pointBorderWidth: 2,
                            borderWidth: 2.5
                        },
                        {
                            label: 'Capitale Investito (PMC)',
                            data: capitalInvestedLine,
                            borderColor: '#f59e0b',
                            backgroundColor: 'transparent',
                            borderDash: [6, 3],
                            fill: false,
                            tension: 0,
                            pointRadius: 0,
                            borderWidth: 1.5
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    interaction: { intersect: false, mode: 'index' },
                    scales: {
                        x: { grid: darkGrid, ticks: { color: textDim, font: chartFont, maxTicksLimit: 12 } },
                        y: { grid: darkGrid, ticks: { color: textDim, font: chartFont, callback: v => '€' + v.toLocaleString('it-IT') } }
                    },
                    plugins: {
                        legend: { position: 'bottom', labels: { color: '#e2e8f0', font: chartFont, usePointStyle: true } },
                        tooltip: {
                            callbacks: {
                                label: ctx => ` ${ctx.dataset.label}: ${formatEuro(ctx.raw)}`
                            }
                        }
                    }
                }
            });
        }

        // ═══ Chart 2: Bar Chart Ripartizione Asset (valori reali attuali) ═══
        const trendAssetCanvas = document.getElementById('trendAssetChart');
        if (trendAssetCanvas && typeof Chart !== 'undefined') {
            destroyChart('trendAssetChart');

            // Show actual asset distribution from current portfolio
            const assetNames = [];
            const assetValues = [];
            const assetColors = [];

            const coreEqCombined = (globalDecomposed.coreEquity || 0) + (globalDecomposed.allianzEquity || 0);
            if (coreEqCombined > 0) {
                assetNames.push('Azionario Core + Allianz (VALL/VWCE)');
                assetValues.push(Math.round(coreEqCombined));
                assetColors.push('#6366f1');
            }
            if (globalDecomposed.dividend > 0) {
                assetNames.push('High Dividend (VHYA)');
                assetValues.push(Math.round(globalDecomposed.dividend));
                assetColors.push('#14b8a6');
            }
            if (globalDecomposed.scv_us > 0) {
                assetNames.push('USA Small Cap Value (ZPRV)');
                assetValues.push(Math.round(globalDecomposed.scv_us));
                assetColors.push('#f43f5e');
            }
            if (globalDecomposed.scv_eu > 0) {
                assetNames.push('EU Small Cap Value (ZPRX)');
                assetValues.push(Math.round(globalDecomposed.scv_eu));
                assetColors.push('#a855f7');
            }
            if (trendIncludeBtp && btpNominalFullCurrent > 0) {
                assetNames.push('BTP Valore (Titoli di Stato)');
                assetValues.push(Math.round(btpNominalFullCurrent));
                assetColors.push('#0284c7');
            }
            if (globalDecomposed.bondEtf > 0) {
                assetNames.push('Obbligazionario Globale (AGGH)');
                assetValues.push(Math.round(globalDecomposed.bondEtf));
                assetColors.push('#06b6d4');
            }
            if (globalDecomposed.allianzBond > 0) {
                assetNames.push('Allianz CHP (Obbligazionario)');
                assetValues.push(Math.round(globalDecomposed.allianzBond));
                assetColors.push('#10b981');
            }
            if (globalDecomposed.gold > 0) {
                assetNames.push('Oro Fisico (SGLD)');
                assetValues.push(Math.round(globalDecomposed.gold));
                assetColors.push('#f59e0b');
            }
            if (globalDecomposed.cash > 0) {
                assetNames.push('Cassa Liquida');
                assetValues.push(Math.round(globalDecomposed.cash));
                assetColors.push('#64748b');
            }

            // Also show PAC contributions breakdown if we have history
            const pacByAsset = {};
            filteredHistory.forEach(h => {
                if (h.split) {
                    Object.keys(h.split).forEach(key => {
                        if (key !== 'cashBuffer') {
                            pacByAsset[key] = (pacByAsset[key] || 0) + (h.split[key]?.amount || 0);
                        }
                    });
                }
            });

            const chartFont = { family: 'Inter', size: 11 };
            const darkGrid = { color: 'rgba(255, 255, 255, 0.06)' };
            const textDim = '#94a3b8';

            chartInstances['trendAssetChart'] = new Chart(trendAssetCanvas, {
                type: 'bar',
                data: {
                    labels: assetNames.length > 0 ? assetNames : ['Nessun Dato'],
                    datasets: [{
                        label: 'Valore di Mercato Attuale',
                        data: assetValues.length > 0 ? assetValues : [0],
                        backgroundColor: assetColors.slice(0, assetValues.length),
                        borderRadius: 8,
                        borderSkipped: false
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    indexAxis: 'y',
                    scales: {
                        x: { grid: darkGrid, ticks: { color: textDim, font: chartFont, callback: v => '€' + v.toLocaleString('it-IT') } },
                        y: { grid: { display: false }, ticks: { color: '#e2e8f0', font: { ...chartFont, weight: 600 } } }
                    },
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: ctx => {
                                    const total = assetValues.reduce((a, b) => a + b, 0);
                                    const pct = total > 0 ? ((ctx.raw / total) * 100).toFixed(1) : '0';
                                    return ` ${formatEuro(ctx.raw)} (${pct}%)`;
                                }
                            }
                        }
                    }
                }
            });
        }

        // ═══ Tabella Dettaglio Mensile nel Periodo ═══
        const tbody = document.getElementById('trend-period-table-body');
        if (tbody) {
            tbody.innerHTML = '';
            
            if (filteredHistory.length === 0 && (!historicalData?.data || Object.keys(historicalData.data).length === 0)) {
                tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 20px; color: var(--text-dim);">Nessun movimento registrato nel periodo selezionato.</td></tr>`;
            } else {
                // Build monthly summary from historical data
                const monthlyData = {};
                
                // Group PAC by month (using full historyList so all months show their PAC deposits)
                historyList.forEach(h => {
                    const hDate = new Date(h.date);
                    const monthKey = `${hDate.getFullYear()}-${String(hDate.getMonth() + 1).padStart(2, '0')}`;
                    if (!monthlyData[monthKey]) {
                        const [y, m] = monthKey.split('-');
                        const dateObj = new Date(parseInt(y), parseInt(m) - 1, 1);
                        monthlyData[monthKey] = { 
                            deposits: 0, 
                            depositDetails: [],
                            month: dateObj.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })
                        };
                    }
                    monthlyData[monthKey].deposits += (h.totalAmount || 0);
                    monthlyData[monthKey].depositDetails.push({
                        date: h.date,
                        amount: h.totalAmount || 0
                    });
                });

                // Calculate monthly portfolio values from historical prices
                const fullHistData = (timeframe === 'all' || timeframe === '1y') ? historicalData : await fetchHistoricalPrices('all');
                if (fullHistData?.data) {
                    // Inclusion di tutti i mesi dall'inizio del portafoglio (Aprile 2026) ad oggi
                    const monthSet = new Set();
                    const startIncMonth = new Date('2026-04-01T00:00:00.000Z');
                    const nowMonth = new Date();
                    let iterDate = new Date(startIncMonth);
                    while (iterDate <= nowMonth || (iterDate.getFullYear() === nowMonth.getFullYear() && iterDate.getMonth() === nowMonth.getMonth())) {
                        const mKey = `${iterDate.getFullYear()}-${String(iterDate.getMonth() + 1).padStart(2, '0')}`;
                        monthSet.add(mKey);
                        iterDate.setMonth(iterDate.getMonth() + 1);
                    }

                    const months = Array.from(monthSet).sort();
                    
                    months.forEach(monthKey => {
                        if (!monthlyData[monthKey]) {
                            const [y, m] = monthKey.split('-');
                            const dateObj = new Date(parseInt(y), parseInt(m) - 1, 1);
                            monthlyData[monthKey] = {
                                deposits: 0,
                                depositDetails: [],
                                month: dateObj.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })
                            };
                        }

                        // Trova la prima e l'ultima data disponibile del mese nello storico completo
                        let monthFirstDate = null, monthLastDate = null;
                        Object.values(fullHistData.data).forEach(etf => {
                            if (etf.dates) {
                                etf.dates.forEach(d => {
                                    if (d.startsWith(monthKey)) {
                                        if (!monthFirstDate || d < monthFirstDate) monthFirstDate = d;
                                        if (!monthLastDate || d > monthLastDate) monthLastDate = d;
                                    }
                                });
                            }
                        });

                        if (!monthFirstDate) monthFirstDate = `${monthKey}-01T00:00:00.000Z`;
                        if (!monthLastDate) {
                            const [y, m] = monthKey.split('-');
                            const lastDay = new Date(parseInt(y), parseInt(m), 0).getDate();
                            monthLastDate = `${monthKey}-${String(lastDay).padStart(2, '0')}T23:59:59.000Z`;
                        }

                        const mStartMkt = calcPortfolioValueAtDate(monthFirstDate, fullHistData);
                        const mEndMkt = calcPortfolioValueAtDate(monthLastDate, fullHistData);
                        const btpMonthStart = trendIncludeBtp ? getBtpNominalAtDate(monthFirstDate, portfolioData) : 0;
                        const btpMonthEnd = trendIncludeBtp ? getBtpNominalAtDate(monthLastDate, portfolioData) : 0;
                        const btpMonthFlows = trendIncludeBtp ? getBtpCashFlowsInPeriod(monthFirstDate, monthLastDate, portfolioData) : [];
                        const btpMonthDep = btpMonthFlows.reduce((s, f) => s + f.amount, 0);

                        monthlyData[monthKey].startValue = mStartMkt !== null ? (mStartMkt + btpMonthStart) : null;
                        monthlyData[monthKey].endValue = mEndMkt !== null ? (mEndMkt + btpMonthEnd) : null;
                        monthlyData[monthKey].btpDeposits = btpMonthDep;
                        if (btpMonthFlows.length > 0) {
                            btpMonthFlows.forEach(bf => {
                                monthlyData[monthKey].depositDetails.push({ date: bf.date, amount: bf.amount });
                            });
                        }
                    });
                }

                // Render table rows strictly for months >= 2026-04
                const sortedMonths = Object.keys(monthlyData).filter(m => m >= '2026-04').sort();
                sortedMonths.forEach(monthKey => {
                    const md = monthlyData[monthKey];
                    const startV = md.startValue || 0;
                    const endV = md.endValue || 0;
                    const pacDep = md.deposits || 0;
                    const btpDep = md.btpDeposits || 0;
                    const dep = pacDep + btpDep;

                    // P&L Market = End - Start - Deposits
                    const pnlMarketMonth = startV > 0 ? (endV - startV - dep) : 0;

                    // TWR Market (simple period return of ETFs for this month)
                    const twrMonth = startV > 0 ? ((endV - dep - startV) / startV) * 100 : 0;

                    // Modified Dietz for investor return
                    const [y, m] = monthKey.split('-');
                    const daysInMonth = new Date(parseInt(y), parseInt(m), 0).getDate();
                    let weightedCF = 0;
                    (md.depositDetails || []).forEach(dd => {
                        const ddDate = new Date(dd.date);
                        const dayOfMonth = ddDate.getDate();
                        const daysRemaining = daysInMonth - dayOfMonth;
                        const weight = daysRemaining / daysInMonth;
                        weightedCF += dd.amount * weight;
                    });
                    const dietzDenom = startV + weightedCF;
                    const investorReturnMonth = dietzDenom > 0 ? ((endV - startV - dep) / dietzDenom) * 100 : 0;

                    const pnlColor = pnlMarketMonth >= 0 ? '#10b981' : '#ef4444';
                    const pnlMSign = pnlMarketMonth >= 0 ? '+' : '';
                    const twrColor = twrMonth >= 0 ? '#10b981' : '#ef4444';
                    const twrMSign = twrMonth >= 0 ? '+' : '';
                    const irColor = investorReturnMonth >= 0 ? '#10b981' : '#ef4444';
                    const irMSign = investorReturnMonth >= 0 ? '+' : '';

                    const hasData = startV > 0;

                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td style="font-weight: 700; color: #fff; text-transform: capitalize;">${md.month}</td>
                        <td>${hasData ? formatEuro(startV) : '<span style="color:var(--text-dim)">—</span>'}</td>
                        <td style="color: #6366f1; font-weight: 700;">${dep > 0 ? '+' + formatEuro(dep) : '—'}</td>
                        <td style="font-weight: 700; color: #fff;">${hasData ? formatEuro(endV) : '<span style="color:var(--text-dim)">—</span>'}</td>
                        <td style="color: ${pnlColor}; font-weight: 700;">${hasData ? pnlMSign + formatEuro(pnlMarketMonth) : '—'}</td>
                        <td><span style="background: ${hasData ? `rgba(${twrMonth >= 0 ? '16,185,129' : '239,68,68'},0.15)` : 'transparent'}; border: 1px solid ${twrColor}; color: ${twrColor}; padding: 2px 8px; border-radius: 6px; font-weight: 700;">${hasData ? twrMSign + twrMonth.toFixed(2) + '%' : '—'}</span></td>
                        <td><span style="background: ${hasData ? `rgba(${investorReturnMonth >= 0 ? '99,102,241' : '239,68,68'},0.15)` : 'transparent'}; border: 1px solid ${irColor}; color: ${irColor}; padding: 2px 8px; border-radius: 6px; font-weight: 700;">${hasData ? irMSign + investorReturnMonth.toFixed(2) + '%' : '—'}</span></td>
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
        },
        btp3: {
            id: 'btp3',
            name: 'BTP Valore (Ottobre 2026)',
            fullTitle: '3. BTP Valore (Emissione 27.10.2026 – Scadenza 27.10.2031)',
            emissionDate: '27/10/2026',
            maturityDate: '27/10/2031',
            durationYears: 5,
            startYear: 2027,
            structureText: '3,75% (Anni 1-2) ➔ 4,20% (Anni 3-4) ➔ 4,75% (Anno 5)',
            rates: [0.0375, 0.0375, 0.0420, 0.0420, 0.0475],
            loyaltyRate: 0.0, // Nessun premio fedeltà
            badge: '5 Anni Step-Up (2+2+1)',
            color: '#f59e0b',
            isin: 'IT0005735201'
        }
    };

    let activeBtpScheduleTab = 'btp1';

    function calculateBtpSchedule(btp, amount, includeLoyalty) {
        const TAX_RATE = 0.125;
        const NET_FACTOR = 1 - TAX_RATE; // 0.875

        let cumulativeGross = 0;
        let cumulativeNet = 0;
        const schedule = [];
        const startYear = btp.startYear || (btp.id === 'btp1' ? 2024 : (btp.id === 'btp2' ? 2026 : 2027));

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

        const totalNetReturnPct = amount > 0 ? (totalNetGain / amount) * 100 : 0;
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

    // ════════════════════════════════════════════════════════════════
    // ── TAB DEDICATA: ALLIANZ WEALTH, PREVIDENZA & CONTO CORRENTE ──
    // ════════════════════════════════════════════════════════════════
    function renderAllianzDedicatedTab() {
        const container = document.getElementById('allianz-dedicated-tab-content');
        if (!container) return;

        const allianzData = portfolioData?.allianz || {};
        const fidelity = allianzData.fidelity || {};
        const challengePro = allianzData.challenge_pro || {};
        const pensionFund = allianzData.pension_fund || {};

        const wallets = BankEngine.getWallets(true);
        const allianzWallet = wallets.find(w => w.id === 'w_allianz_main') || { id: 'w_allianz_main', balance: 1100, name: 'Conto Corrente' };
        const allianzBalance = Number(allianzWallet.balance) || 0;

        const fidVal = Number(fidelity.totalValue) || 30017.24;
        const fidInv = Number(fidelity.totalInvested) || 24830.38;
        const fidGain = fidVal - fidInv;
        const fidGainPct = fidInv > 0 ? (fidGain / fidInv * 100) : 20.89;

        const cpVal = Number(challengePro.totalValue) || 36824.09;
        const cpInv = Number(challengePro.totalInvested) || 25000.00;
        const cpGain = cpVal - cpInv;
        const cpGainPct = cpInv > 0 ? (cpGain / cpInv * 100) : 47.30;
        const cpEqVal = challengePro.allocation?.equity?.value ?? (cpVal * 0.7028);
        const cpBoVal = challengePro.allocation?.bond?.value ?? (cpVal * 0.2972);

        const dossierTotalVal = fidVal + cpVal;
        const dossierTotalInv = fidInv + cpInv;
        const dossierGain = dossierTotalVal - dossierTotalInv;
        const dossierGainPct = dossierTotalInv > 0 ? (dossierGain / dossierTotalInv * 100) : 26.83;

        const penVal = Number(pensionFund.totalValue) || 44300;
        const penPersonal = Number(pensionFund.personalContributions) || 21000;
        const penTfr = Number(pensionFund.tfrContributions) || 16800;
        const penInv = Number(pensionFund.totalInvested) || (penPersonal + penTfr);
        const penInterest = Number(pensionFund.accruedInterest) || (penVal - penInv);
        const penGainPct = penInv > 0 ? (penInterest / penInv * 100) : 17.20;

        const allianzGrandTotal = allianzBalance + dossierTotalVal + penVal;
        const allianzGrandGain = dossierGain + penInterest;

        const allTransactions = BankEngine.getTransactions();
        const allianzTxs = allTransactions.filter(t => t.walletId === 'w_allianz_main' || t.destinationWalletId === 'w_allianz_main').reverse();

        const curYear = new Date().getFullYear();
        const pensionDeduction = BankEngine.calculatePensionTaxDeduction ? BankEngine.calculatePensionTaxDeduction(allTransactions, curYear) : { currentYearContributed: 0, limit: 5300, remaining: 5300 };

        // 1. Dettaglio 5 Fondi Fidelity
        const fidFunds = fidelity.funds || fidelity.assets || {};
        const fidFundsHtml = Object.keys(fidFunds).map(fk => {
            const f = fidFunds[fk];
            const units = parseFloat(f.units !== undefined ? f.units : (f.lots || 0));
            const costNav = parseFloat(f.costNav !== undefined ? f.costNav : (f.pmc || 0));
            const currentNav = parseFloat(f.currentNav !== undefined ? f.currentNav : (f.price || 0));
            const val = parseFloat(f.marketValue !== undefined ? f.marketValue : (f.value || (units * currentNav)));
            const costVal = parseFloat(f.bookCost !== undefined ? f.bookCost : (f.invested || (units * costNav)));
            const pnl = val - costVal;
            const pnlPct = costVal > 0 ? (pnl / costVal * 100) : (f.performancePercent || 0);

            return `
                <tr class="investment-row" data-broker="allianz" data-asset-key="${fk}" style="cursor: pointer;">
                    <td style="padding: 10px 14px;">
                        <div style="display:flex; align-items:center; gap:8px;">
                            <span style="font-size:1.1rem;">🛡️</span>
                            <div>
                                <strong style="color:#fff; font-size:0.9rem;">${f.name || fk}</strong>
                                <div style="margin-top:2px;">
                                    ${f.isin && f.isin !== 'N/A' ? `
                                        <a href="${getMarketUrl(f.isin, fk)}" target="_blank" rel="noopener noreferrer" class="isin-market-link" title="Vedi andamento di mercato su Financial Times / Morningstar">
                                            🌐 ${f.isin} ↗
                                        </a>
                                    ` : `<span style="font-size:0.72rem; color:var(--text-dim); font-family:var(--mono);">LU...</span>`}
                                </div>
                            </div>
                        </div>
                    </td>
                    <td style="padding: 10px 14px; font-family: var(--mono); color:#cbd5e1;">${formatLots(units)}</td>
                    <td style="padding: 10px 14px; font-family: var(--mono); color:#94a3b8;">${formatEuro(costNav)}</td>
                    <td style="padding: 10px 14px; font-family: var(--mono); color:#38bdf8; font-weight:700;">${formatEuro(currentNav)}</td>
                    <td style="padding: 10px 14px; font-family: var(--mono); color:#fff; font-weight:700;">${formatEuro(val)}</td>
                    <td style="padding: 10px 14px; font-family: var(--mono); color:${pnl >= 0 ? '#10b981' : '#ef4444'}; font-weight:700;">
                        ${pnl >= 0 ? '+' : ''}${formatEuro(pnl)} (${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(2)}%)
                    </td>
                    <td style="padding: 10px 14px; text-align:right;">
                        <div style="display:inline-flex; gap:6px; align-items:center;">
                            <a href="${getMarketUrl(f.isin, fk)}" target="_blank" rel="noopener noreferrer" class="action-btn-neon" style="background:rgba(56,189,248,0.12); border:1px solid #38bdf8; color:#38bdf8; padding:4px 8px; border-radius:6px; cursor:pointer; font-size:0.75rem; text-decoration:none; display:inline-flex; align-items:center; gap:4px;" title="Vedi quotazione live di mercato">
                                🌐 Mercato ↗
                            </a>
                            <button class="btn-action-view-report btn-edit-fid-asset" data-broker="allianz" data-key="${fk}" style="background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.15); color:#cbd5e1; padding:4px 8px; border-radius:6px; cursor:pointer; font-size:0.75rem;">✏️ Modifica</button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        // 2. Dettaglio 6 Linee Challenge Pro
        const chpAssets = challengePro.assets || {};
        const chpAssetsHtml = Object.keys(chpAssets).map(ck => {
            const a = chpAssets[ck];
            const isBond = a.category === 'bond';
            const val = parseFloat(a.value || 0);
            const inv = parseFloat(a.invested || 0);
            const pnl = val - inv;
            const pnlPct = inv > 0 ? (pnl / inv * 100) : (a.plusMinusPct || 0);

            return `
                <tr class="investment-row" data-broker="allianz" data-asset-key="${ck}" style="cursor: pointer;">
                    <td style="padding: 10px 14px;">
                        <div style="display:flex; align-items:center; gap:8px;">
                            <span style="font-size:1.1rem;">${isBond ? '💶' : '🚀'}</span>
                            <div>
                                <strong style="color:#fff; font-size:0.9rem;">${a.name || ck}</strong>
                                <div style="font-size:0.72rem; color:var(--text-dim);">${a.assetClass || 'Fondo Unit-Linked'}</div>
                            </div>
                        </div>
                    </td>
                    <td style="padding: 10px 14px;">
                        <span class="${isBond ? 'badge-macro-bond' : 'badge-macro-equity'}" style="font-size:0.7rem; padding:2px 8px; border-radius:10px;">${isBond ? 'OBBLIGAZIONARIO' : 'AZIONARIO'}</span>
                    </td>
                    <td style="padding: 10px 14px; font-family: var(--mono); color:#cbd5e1;">${(a.weight || 0).toFixed(1)}%</td>
                    <td style="padding: 10px 14px; font-family: var(--mono); color:#94a3b8;">${formatEuro(inv)}</td>
                    <td style="padding: 10px 14px; font-family: var(--mono); color:#38bdf8; font-weight:700;">${formatEuro(val)}</td>
                    <td style="padding: 10px 14px; font-family: var(--mono); color:${pnl >= 0 ? '#10b981' : '#ef4444'}; font-weight:700;">
                        ${pnl >= 0 ? '+' : ''}${formatEuro(pnl)} (${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(2)}%)
                    </td>
                    <td style="padding: 10px 14px; text-align:right;">
                        <button class="btn-action-view-report btn-edit-chp-asset" data-broker="allianz" data-key="${ck}" style="background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.15); color:#cbd5e1; padding:4px 8px; border-radius:6px; cursor:pointer; font-size:0.75rem;">✏️ Modifica</button>
                    </td>
                </tr>
            `;
        }).join('');

        // 3. Storico Fondo Pensione & TFR
        const penHistory = pensionFund.history || [];
        const penHistoryHtml = penHistory.length === 0 ? `
            <tr><td colspan="5" style="text-align:center; padding:15px; color:var(--text-dim);">Nessun versamento registrato nel fondo pensione.</td></tr>
        ` : penHistory.map(h => {
            const isTfr = h.type === 'tfr';
            return `
                <tr>
                    <td style="padding: 8px 12px; font-size: 0.85rem; color:#cbd5e1;">${h.date ? new Date(h.date).toLocaleDateString('it-IT') : '-'}</td>
                    <td style="padding: 8px 12px;">
                        <span style="font-size:0.72rem; padding: 2px 8px; border-radius: 8px; background: ${isTfr ? 'rgba(59,130,246,0.15)' : 'rgba(245,158,11,0.15)'}; color:${isTfr ? '#60a5fa' : '#f59e0b'}; font-weight: 700;">
                            ${isTfr ? '🏢 Quota TFR Aziendale' : '👤 Versamento Volontario'}
                        </span>
                    </td>
                    <td style="padding: 8px 12px; font-family:var(--mono); color:#10b981; font-weight:700; font-size:0.9rem;">+${formatEuro(h.amount)}</td>
                    <td style="padding: 8px 12px; font-family:var(--mono); color:#94a3b8; font-size:0.85rem;">${formatEuro(h.totalAfter || h.cumulatedAfter || penVal)}</td>
                    <td style="padding: 8px 12px; font-size:0.8rem; color:var(--text-dim);">${h.note || (isTfr ? 'Accredito quota TFR' : 'Versamento deducibile IRPEF')}</td>
                </tr>
            `;
        }).join('');

        // 4. Movimenti Conto Corrente Allianz Bank
        const allianzTxsHtml = allianzTxs.length === 0 ? `
            <div style="font-size:0.8rem; color:var(--text-dim); padding:10px 0;">Nessun movimento registrato su Allianz Bank.</div>
        ` : allianzTxs.slice(0, 5).map(t => `
            <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 0; border-bottom:1px solid rgba(255,255,255,0.04); font-size:0.8rem;">
                <div>
                    <span style="color:#cbd5e1;">${new Date(t.date).toLocaleDateString('it-IT')}</span> - 
                    <span style="color:var(--text-dim);">${t.note || (t.type === 'TRANSFER' ? 'Giroconto' : t.type === 'INCOME' ? 'Entrata' : 'Uscita')}</span>
                </div>
                <strong style="font-family:var(--mono); color:${t.amount >= 0 ? '#10b981' : '#ef4444'};">
                    ${t.amount >= 0 ? '+' : ''}${formatEuro(t.amount)}
                </strong>
            </div>
        `).join('');

        container.innerHTML = `
            <!-- Top Banner Header -->
            <div class="glass-panel" style="padding: 1.5rem; margin-bottom: 1.5rem; border-top: 4px solid #0ea5e9; background: linear-gradient(135deg, rgba(2,132,199,0.06) 0%, rgba(14,165,233,0.02) 100%); border-radius: 16px;">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; margin-bottom: 1rem;">
                    <div>
                        <div style="font-size: 0.72rem; letter-spacing: 1.5px; text-transform: uppercase; color: #38bdf8; font-weight: 800; margin-bottom: 4px; display: flex; align-items: center; gap: 6px;">
                            <span>🛡️</span> ALLIANZ ASSET MANAGEMENT &bull; WEALTH &amp; PREVIDENZA HUB
                        </div>
                        <h2 style="margin: 0; font-size: 1.45rem; font-weight: 800; color: #fff; letter-spacing: -0.3px;">
                            Ecosistema Integrato Allianz
                        </h2>
                        <p style="margin: 4px 0 0 0; font-size: 0.85rem; color: var(--text-dim);">
                            Panoramica consolidata di tutte le tue posizioni Allianz: Conto Corrente, Dossier Titoli (Fidelity &amp; Challenge Pro) e Fondo Pensione Insieme.
                        </p>
                    </div>
                    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                        <button id="btn-allianz-tab-quick-update" class="action-btn-neon" style="background: rgba(14,165,233,0.18); border: 1px solid #0ea5e9; color: #38bdf8; font-weight: 700; font-size: 0.8rem; padding: 6px 14px; border-radius: 8px; cursor: pointer;">
                            ⚡ Aggiorna Valori Allianz
                        </button>
                        <button id="btn-allianz-tab-add-pension" class="action-btn-primary" style="background: linear-gradient(135deg, #f59e0b, #d97706); border: none; font-size: 0.8rem; padding: 6px 14px; border-radius: 8px; font-weight: 700; cursor: pointer;">
                            + Versamento Fondo Pensione
                        </button>
                        <button id="btn-allianz-tab-giroconto" class="action-btn-primary" style="background: rgba(59,130,246,0.2); border: 1px solid #3b82f6; color: #60a5fa; font-size: 0.8rem; padding: 6px 14px; border-radius: 8px; font-weight: 700; cursor: pointer;">
                            ⇄ Giroconto C/C
                        </button>
                    </div>
                </div>

                <!-- 4 Top KPI Cards Allianz -->
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem; margin-top: 1.25rem;">
                    <!-- Card 1: Totale Allianz -->
                    <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(14,165,233,0.25); border-left: 3px solid #0ea5e9; border-radius: 12px; padding: 14px 16px;">
                        <span style="font-size:0.7rem; color:#38bdf8; font-weight:700; text-transform:uppercase; letter-spacing:0.5px;">Patrimonio Consolidato Allianz</span>
                        <div style="font-size: 1.55rem; font-weight: 800; color: #fff; font-family: var(--mono); margin: 4px 0;">${formatEuro(allianzGrandTotal)}</div>
                        <div style="font-size: 0.72rem; color: var(--text-dim);">Dossier: <strong style="color:#38bdf8;">${formatEuro(dossierTotalVal)}</strong> &bull; Previdenza: <strong style="color:#f59e0b;">${formatEuro(penVal)}</strong></div>
                    </div>
                    <!-- Card 2: Conto Corrente Allianz Bank -->
                    <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(0,55,129,0.3); border-left: 3px solid #0284c7; border-radius: 12px; padding: 14px 16px;">
                        <span style="font-size:0.7rem; color:#38bdf8; font-weight:700; text-transform:uppercase; letter-spacing:0.5px;">🏦 Conto Corrente Allianz Bank</span>
                        <div style="font-size: 1.45rem; font-weight: 800; color: #0284c7; font-family: var(--mono); margin: 4px 0;">${formatEuro(allianzBalance)}</div>
                        <div style="font-size: 0.72rem; color: #10b981;">Disponibile &bull; Appoggio operativo</div>
                    </div>
                    <!-- Card 3: Dossier Titoli & Fondi -->
                    <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(16,185,129,0.25); border-left: 3px solid #10b981; border-radius: 12px; padding: 14px 16px;">
                        <span style="font-size:0.7rem; color:#10b981; font-weight:700; text-transform:uppercase; letter-spacing:0.5px;">📈 Dossier Titoli (Fidelity + CHP)</span>
                        <div style="font-size: 1.45rem; font-weight: 800; color: #10b981; font-family: var(--mono); margin: 4px 0;">${formatEuro(dossierTotalVal)}</div>
                        <div style="font-size: 0.72rem; color: #10b981;">P&amp;L Investimenti: <strong>+${formatEuro(dossierGain)} (+${dossierGainPct.toFixed(1)}%)</strong></div>
                    </div>
                    <!-- Card 4: Fondo Pensione -->
                    <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(245,158,11,0.25); border-left: 3px solid #f59e0b; border-radius: 12px; padding: 14px 16px;">
                        <span style="font-size:0.7rem; color:#f59e0b; font-weight:700; text-transform:uppercase; letter-spacing:0.5px;">🛡️ Fondo Pensione Allianz Insieme</span>
                        <div style="font-size: 1.45rem; font-weight: 800; color: #f59e0b; font-family: var(--mono); margin: 4px 0;">${formatEuro(penVal)}</div>
                        <div style="font-size: 0.72rem; color: #f59e0b;">Rendimento: <strong>+${formatEuro(penInterest)} (+${penGainPct.toFixed(1)}%)</strong> &bull; 100% AZ</div>
                    </div>
                </div>
            </div>

            <!-- Griglia a 2 Colonne: C/C Allianz Bank + Deduzione Fiscale Previdenza -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 1.5rem; margin-bottom: 1.5rem;">
                
                <!-- Box 1: Allianz Bank C/C -->
                <div class="glass-panel" style="padding: 1.25rem; border-top: 3px solid #003781; background: rgba(255,255,255,0.02); border-radius: 14px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.8rem;">
                        <h3 style="margin: 0; font-size: 1.05rem; color: #fff; display: flex; align-items: center; gap: 8px;">
                            <span>🏦</span> Allianz Bank Financial Advisors
                        </h3>
                        <span style="font-size: 0.7rem; background: rgba(0,55,129,0.2); color: #38bdf8; border: 1px solid rgba(0,55,129,0.4); padding: 2px 8px; border-radius: 10px; font-weight: 600;">Conto Corrente</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 0.75rem;">
                        <span style="font-size: 0.8rem; color: var(--text-dim);">Saldo Attuale Disponibile:</span>
                        <strong style="font-size: 1.4rem; color: #38bdf8; font-family: var(--mono);">${formatEuro(allianzBalance)}</strong>
                    </div>

                    <!-- Bottoni Operativi C/C -->
                    <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 1rem;">
                        <button class="btn-allianz-cc-action" data-action="INCOME" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(16,185,129,0.15); border:1px solid #10b981; color:#10b981; border-radius:6px; cursor:pointer;">+ Entrata</button>
                        <button class="btn-allianz-cc-action" data-action="EXPENSE" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(239,68,68,0.15); border:1px solid #ef4444; color:#ef4444; border-radius:6px; cursor:pointer;">- Uscita</button>
                        <button class="btn-allianz-cc-action" data-action="TRANSFER" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(59,130,246,0.15); border:1px solid #3b82f6; color:#3b82f6; border-radius:6px; cursor:pointer;">⇄ Giroconto</button>
                        <button id="btn-edit-allianz-cc-balance" style="padding: 4px 10px; font-size: 0.75rem; background: rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.15); color:#cbd5e1; border-radius:6px; cursor:pointer;">✏️ Rettifica Saldo</button>
                    </div>

                    <!-- Ultimi Movimenti C/C -->
                    <div style="border-top: 1px dashed rgba(255,255,255,0.08); padding-top: 0.6rem;">
                        <span style="font-size: 0.72rem; color: var(--text-dim); text-transform: uppercase; font-weight: 700; display: block; margin-bottom: 4px;">Ultimi Movimenti Allianz Bank</span>
                        ${allianzTxsHtml}
                    </div>
                </div>

                <!-- Box 2: Monitoraggio Deducibilità Fondo Pensione -->
                <div class="glass-panel" style="padding: 1.25rem; border-top: 3px solid #f59e0b; background: rgba(255,255,255,0.02); border-radius: 14px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.8rem;">
                        <h3 style="margin: 0; font-size: 1.05rem; color: #fff; display: flex; align-items: center; gap: 8px;">
                            <span>🛡️</span> Deducibilità Fiscale ${curYear} (Art. 51 TUIR)
                        </h3>
                        <span style="font-size: 0.7rem; background: rgba(245,158,11,0.15); color: #f59e0b; border: 1px solid rgba(245,158,11,0.3); padding: 2px 8px; border-radius: 10px; font-weight: 700;">Aliquota 43%</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; font-size: 0.85rem; margin-bottom: 0.4rem;">
                        <span style="color: var(--text-dim);">Versamenti Volontari Dedotti:</span>
                        <strong style="color: #fff; font-family: var(--mono);">${formatEuro(pensionDeduction.currentYearContributed)} / ${formatEuro(pensionDeduction.limit)}</strong>
                    </div>
                    <div style="height: 10px; background: rgba(255,255,255,0.08); border-radius: 6px; overflow: hidden; margin-bottom: 0.6rem;">
                        <div style="width: ${pensionDeduction.percentage}%; height: 100%; background: linear-gradient(90deg, #f59e0b, #10b981);" title="${pensionDeduction.percentage}% completato"></div>
                    </div>
                    <div style="display: flex; justify-content: space-between; font-size: 0.78rem; margin-bottom: 0.8rem;">
                        <span style="color: #cbd5e1;">Plafond Residuo: <strong style="color: #f59e0b; font-family: var(--mono);">${formatEuro(pensionDeduction.remaining)}</strong></span>
                        <span style="color: #10b981;">Rimborso IRPEF Stimato: <strong style="font-family: var(--mono);">+${formatEuro(pensionDeduction.maxPotentialTaxRefund)}</strong></span>
                    </div>
                    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                        <button id="btn-tab-allianz-add-personal" style="flex:1; padding: 6px 12px; font-size: 0.75rem; background: rgba(245,158,11,0.18); border: 1px solid #f59e0b; color: #f59e0b; border-radius: 6px; font-weight: 700; cursor: pointer;">
                            + Versamento Volontario (Deduzione)
                        </button>
                        <button id="btn-tab-allianz-add-tfr" style="flex:1; padding: 6px 12px; font-size: 0.75rem; background: rgba(59,130,246,0.18); border: 1px solid #3b82f6; color: #60a5fa; border-radius: 6px; font-weight: 700; cursor: pointer;">
                            + Quota TFR Aziendale
                        </button>
                    </div>
                </div>
            </div>

            <!-- Sezione Dossier Challenge Pro (Darta Multiramo) -->
            <div class="glass-panel" style="padding: 1.5rem; margin-bottom: 1.5rem; border-top: 3px solid #38bdf8; border-radius: 14px;">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 1rem;">
                    <div>
                        <h3 style="margin: 0; font-size: 1.15rem; color: #fff; display: flex; align-items: center; gap: 8px;">
                            <span>💼</span> Darta Challenge Pro (Polizza Multiramo)
                        </h3>
                        <p style="margin: 3px 0 0 0; font-size: 0.78rem; color: var(--text-dim);">
                            Controvalore: <strong style="color: #38bdf8; font-family: var(--mono);">${formatEuro(cpVal)}</strong> &bull; 
                            Versato: <strong style="color: #94a3b8; font-family: var(--mono);">${formatEuro(cpInv)}</strong> &bull; 
                            Plusvalenza: <strong style="color: #10b981; font-family: var(--mono);">+${formatEuro(cpGain)} (+${cpGainPct.toFixed(1)}%)</strong> &bull;
                            Ripartizione: <strong style="color: #a855f7;">70,3% Azionario (${formatEuro(cpEqVal)}) &bull; 29,7% Obbligazionario (${formatEuro(cpBoVal)})</strong>
                        </p>
                    </div>
                    <button id="btn-tab-allianz-quick-cp" class="action-btn-neon" style="background: rgba(14,165,233,0.18); border: 1px solid #0ea5e9; color: #38bdf8; font-weight: 700; font-size: 0.75rem; padding: 5px 12px; border-radius: 6px; cursor: pointer;">
                        ⚡ Aggiorna Valore Challenge Pro
                    </button>
                </div>

                <div class="table-wrapper" style="overflow-x: auto;">
                    <table style="width: 100%; border-collapse: collapse; text-align: left;">
                        <thead>
                            <tr style="border-bottom: 1px solid rgba(255,255,255,0.08); font-size: 0.75rem; color: var(--text-dim); text-transform: uppercase;">
                                <th style="padding: 10px 14px;">Linea di Investimento</th>
                                <th style="padding: 10px 14px;">Classe Macro</th>
                                <th style="padding: 10px 14px;">Peso %</th>
                                <th style="padding: 10px 14px;">Capitale Versato</th>
                                <th style="padding: 10px 14px;">Controvalore Attuale</th>
                                <th style="padding: 10px 14px;">Plusvalenza (€ / %)</th>
                                <th style="padding: 10px 14px; text-align:right;">Azioni</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${chpAssetsHtml}
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Sezione Dossier Fidelity Fondi Comuni -->
            <div class="glass-panel" style="padding: 1.5rem; margin-bottom: 1.5rem; border-top: 3px solid #10b981; border-radius: 14px;">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 1rem;">
                    <div>
                        <h3 style="margin: 0; font-size: 1.15rem; color: #fff; display: flex; align-items: center; gap: 8px;">
                            <span>📈</span> Fidelity Fondi Comuni (Dossier Titoli 561827 - 100% Azionario)
                        </h3>
                        <p style="margin: 3px 0 0 0; font-size: 0.78rem; color: var(--text-dim);">
                            Controvalore: <strong style="color: #10b981; font-family: var(--mono);">${formatEuro(fidVal)}</strong> &bull; 
                            Versato: <strong style="color: #94a3b8; font-family: var(--mono);">${formatEuro(fidInv)}</strong> &bull; 
                            Plusvalenza: <strong style="color: #10b981; font-family: var(--mono);">+${formatEuro(fidGain)} (+${fidGainPct.toFixed(1)}%)</strong>
                        </p>
                    </div>
                    <button id="btn-tab-allianz-quick-fid" class="action-btn-neon" style="background: rgba(16,185,129,0.18); border: 1px solid #10b981; color: #10b981; font-weight: 700; font-size: 0.75rem; padding: 5px 12px; border-radius: 6px; cursor: pointer;">
                        ⚡ Aggiorna Valore Fidelity
                    </button>
                </div>

                <div class="table-wrapper" style="overflow-x: auto;">
                    <table style="width: 100%; border-collapse: collapse; text-align: left;">
                        <thead>
                            <tr style="border-bottom: 1px solid rgba(255,255,255,0.08); font-size: 0.75rem; color: var(--text-dim); text-transform: uppercase;">
                                <th style="padding: 10px 14px;">Fondo Comune</th>
                                <th style="padding: 10px 14px;">Quote</th>
                                <th style="padding: 10px 14px;">NAV Carico</th>
                                <th style="padding: 10px 14px;">NAV Attuale</th>
                                <th style="padding: 10px 14px;">Controvalore</th>
                                <th style="padding: 10px 14px;">Plusvalenza (€ / %)</th>
                                <th style="padding: 10px 14px; text-align:right;">Azioni</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${fidFundsHtml}
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Sezione Cronologia Fondo Pensione & TFR -->
            <div class="glass-panel" style="padding: 1.5rem; margin-bottom: 1.5rem; border-top: 3px solid #f59e0b; border-radius: 14px;">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 1rem;">
                    <div>
                        <h3 style="margin: 0; font-size: 1.15rem; color: #fff; display: flex; align-items: center; gap: 8px;">
                            <span>📜</span> Registro Storico Fondo Pensione Allianz Insieme
                        </h3>
                        <p style="margin: 3px 0 0 0; font-size: 0.78rem; color: var(--text-dim);">
                            Cronologia di tutti i conferimenti di quote TFR e versamenti personali deducibili effettuati
                        </p>
                    </div>
                    <button id="btn-tab-allianz-quick-pen" class="action-btn-neon" style="background: rgba(245,158,11,0.18); border: 1px solid #f59e0b; color: #f59e0b; font-weight: 700; font-size: 0.75rem; padding: 5px 12px; border-radius: 6px; cursor: pointer;">
                        ⚡ Aggiorna Valore Fondo Pensione
                    </button>
                </div>

                <div class="table-wrapper" style="overflow-x: auto;">
                    <table style="width: 100%; border-collapse: collapse; text-align: left;">
                        <thead>
                            <tr style="border-bottom: 1px solid rgba(255,255,255,0.08); font-size: 0.75rem; color: var(--text-dim); text-transform: uppercase;">
                                <th style="padding: 8px 12px;">Data Conferimento</th>
                                <th style="padding: 8px 12px;">Tipologia</th>
                                <th style="padding: 8px 12px;">Importo Conferito</th>
                                <th style="padding: 8px 12px;">Valore Cumulato</th>
                                <th style="padding: 8px 12px;">Note / Riferimenti Fiscali</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${penHistoryHtml}
                        </tbody>
                    </table>
                </div>
            </div>
        `;

        // ── Event Listeners Interni alla Tab Allianz ──
        document.getElementById('btn-allianz-tab-quick-update')?.addEventListener('click', () => {
            openAllianzQuickUpdateModal('challenge_pro');
        });
        document.getElementById('btn-allianz-tab-add-pension')?.addEventListener('click', () => {
            openPensionContributionModal('personal');
        });
        document.getElementById('btn-allianz-tab-giroconto')?.addEventListener('click', () => {
            openBankModal('TRANSFER', 'w_bpm_main', 'w_allianz_main');
        });

        document.getElementById('btn-tab-allianz-quick-cp')?.addEventListener('click', () => {
            openAllianzQuickUpdateModal('challenge_pro');
        });
        document.getElementById('btn-tab-allianz-quick-fid')?.addEventListener('click', () => {
            openAllianzQuickUpdateModal('fidelity');
        });
        document.getElementById('btn-tab-allianz-quick-pen')?.addEventListener('click', () => {
            openAllianzQuickUpdateModal('pension_fund');
        });

        document.getElementById('btn-tab-allianz-add-personal')?.addEventListener('click', () => {
            openPensionContributionModal('personal');
        });
        document.getElementById('btn-tab-allianz-add-tfr')?.addEventListener('click', () => {
            openPensionContributionModal('tfr');
        });

        // Azioni C/C Allianz Bank
        container.querySelectorAll('.btn-allianz-cc-action').forEach(btn => {
            btn.addEventListener('click', () => {
                const action = btn.dataset.action;
                openBankModal(action, 'w_allianz_main');
            });
        });
        document.getElementById('btn-edit-allianz-cc-balance')?.addEventListener('click', () => {
            const newBal = prompt('Inserisci il nuovo saldo per Allianz Bank Conto Corrente (€):', allianzBalance);
            if (newBal !== null && !isNaN(parseFloat(newBal))) {
                BankEngine.updateWalletBalanceDirect('w_allianz_main', parseFloat(newBal));
                showToast(`Saldo Allianz Bank aggiornato a € ${parseFloat(newBal).toFixed(2)}`, 'success');
                renderAllianzDedicatedTab();
                refreshAccountDependentDashboard();
            }
        });

        // Click Modifica Strumenti Tabella Fidelity & CHP
        container.querySelectorAll('.btn-edit-fid-asset, .btn-edit-chp-asset').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                openEditInvestmentModal(btn.dataset.broker, btn.dataset.key);
            });
        });
        container.querySelectorAll('.investment-row').forEach(row => {
            row.addEventListener('click', (e) => {
                if (e.target.closest('a, button')) return;
                openEditInvestmentModal(row.dataset.broker, row.dataset.assetKey);
            });
        });
    }

    function renderBtpValoreSimulation() {
        const input1El = document.getElementById('btp1-sim-amount');
        const input2El = document.getElementById('btp2-sim-amount');
        const input3El = document.getElementById('btp3-sim-amount');
        const loyalty1El = document.getElementById('btp1-sim-loyalty');
        const loyalty2El = document.getElementById('btp2-sim-loyalty');
        const loyalty3El = document.getElementById('btp3-sim-loyalty');

        let amount1 = parseFloat(input1El?.value || 20000);
        if (isNaN(amount1) || amount1 < 0) amount1 = 0;

        let amount2 = parseFloat(input2El?.value || 50000);
        if (isNaN(amount2) || amount2 < 0) amount2 = 0;

        let amount3 = parseFloat(input3El?.value || 30000);
        if (isNaN(amount3) || amount3 < 0) amount3 = 0;

        const includeLoyalty1 = loyalty1El ? loyalty1El.checked : true;
        const includeLoyalty2 = loyalty2El ? loyalty2El.checked : true;
        const includeLoyalty3 = (BTP_SPECS.btp3.loyaltyRate > 0 && loyalty3El) ? loyalty3El.checked : false;

        const sim1 = calculateBtpSchedule(BTP_SPECS.btp1, amount1, includeLoyalty1);
        const sim2 = calculateBtpSchedule(BTP_SPECS.btp2, amount2, includeLoyalty2);
        const sim3 = calculateBtpSchedule(BTP_SPECS.btp3, amount3, includeLoyalty3);

        const totalInvestedConsolidated = amount1 + amount2 + amount3;
        const totalNetGainConsolidated = sim1.totalNetGain + sim2.totalNetGain + sim3.totalNetGain;
        const totalGrossGainConsolidated = sim1.totalGrossGain + sim2.totalGrossGain + sim3.totalGrossGain;
        const totalReturnedConsolidated = sim1.totalReturnedAtMaturity + sim2.totalReturnedAtMaturity + sim3.totalReturnedAtMaturity;
        const weightedNetReturnPct = totalInvestedConsolidated > 0 ? (totalNetGainConsolidated / totalInvestedConsolidated) * 100 : 0;
        const averageAnnualNetEuroConsolidated = sim1.averageAnnualNetEuro + sim2.averageAnnualNetEuro + sim3.averageAnnualNetEuro;

        // 1. Render Consolidated Portfolio Banner
        const banner = document.getElementById('btp-consolidated-banner');
        if (banner) {
            banner.innerHTML = `
                <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 1.25rem;">
                    <div>
                        <span style="font-size: 0.78rem; color: #f59e0b; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 800; display: block; margin-bottom: 2px;">
                            🌐 PORTAFOGLIO BTP CONSOLIDATO (BTP 2028 + BTP 2031 + BTP 2032)
                        </span>
                        <div style="display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap;">
                            <strong style="font-size: 1.6rem; color: #fff; font-family: var(--mono);">${formatEuro(totalInvestedConsolidated)}</strong>
                            <span style="font-size: 0.85rem; color: var(--text-dim);">Capitale Totale Investito (Fisso Nominale)</span>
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

                <!-- CARD 3: BTP VALORE 2026 -->
                <div class="glass-panel" style="padding: 1.5rem; position: relative; border-top: 3px solid #f59e0b;">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1rem;">
                        <div>
                            <span class="section-badge" style="background: rgba(245,158,11,0.15); color: #f59e0b; border-color: rgba(245,158,11,0.3); margin-bottom: 6px; display: inline-block;">
                                ${sim3.btp.badge}
                            </span>
                            <h4 style="font-size: 1.05rem; font-weight: 700; color: #fff;">${sim3.btp.name}</h4>
                            <span style="font-size: 0.76rem; color: var(--text-muted);">${sim3.btp.emissionDate} ➔ ${sim3.btp.maturityDate}</span>
                        </div>
                        <div style="text-align: right;">
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Investimento</span>
                            <strong style="font-size: 1.2rem; color: #fff; font-family: var(--mono);">${formatEuro(sim3.amount)}</strong>
                        </div>
                    </div>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; margin-bottom: 1.25rem; background: rgba(10,12,18,0.6); padding: 1rem; border-radius: 12px; border: 1px solid var(--border);">
                        <div>
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Cedole Nette Totali</span>
                            <strong style="font-size: 0.95rem; color: #fff;">${formatEuro(sim3.totalNetCoupons)}</strong>
                            <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">Lordo: ${formatEuro(sim3.totalGrossCoupons)}</span>
                        </div>
                        <div>
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Premio Fedeltà Netto</span>
                            <strong style="font-size: 0.95rem; color: ${sim3.totalNetLoyalty > 0 ? '#10b981' : 'var(--text-muted)'};">${sim3.totalNetLoyalty > 0 ? '+' + formatEuro(sim3.totalNetLoyalty) : 'Non previsto (0 €)'}</strong>
                            <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">${sim3.totalNetLoyalty > 0 ? 'Lordo: ' + formatEuro(sim3.totalGrossLoyalty) : 'Nessun extra bonus'}</span>
                        </div>
                        <div>
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Guadagno Netto Tot.</span>
                            <strong style="font-size: 1.05rem; color: #10b981;">${formatEuro(sim3.totalNetGain)}</strong>
                        </div>
                        <div>
                            <span style="font-size: 0.75rem; color: var(--text-dim); display: block;">Media Netta Annua</span>
                            <strong style="font-size: 0.95rem; color: #f59e0b;">${formatEuro(sim3.averageAnnualNetEuro)}/anno</strong>
                            <span style="font-size: 0.7rem; color: var(--text-muted); display: block;">${sim3.annualNetReturnPct.toFixed(2)}% / anno</span>
                        </div>
                    </div>

                    <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 0.75rem; border-top: 1px solid var(--border);">
                        <span style="font-size: 0.85rem; color: var(--text-dim); font-weight: 600;">Totale Incassato a Scadenza:</span>
                        <strong style="font-size: 1.2rem; color: #fff; font-family: var(--mono);">${formatEuro(sim3.totalReturnedAtMaturity)}</strong>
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

            const labels = ['2026', '2027', '2028', '2029', '2030', '2031', '2032'];
            const years = [2026, 2027, 2028, 2029, 2030, 2031, 2032];

            let running1 = 0, running2 = 0, running3 = 0;
            const data1 = [];
            const data2 = [];
            const data3 = [];
            const dataConsolidated = [];

            years.forEach(y => {
                const s1 = sim1.schedule.find(item => item.calendarYear === y);
                const s2 = sim2.schedule.find(item => item.calendarYear === y);
                const s3 = sim3 ? sim3.schedule.find(item => item.calendarYear === y) : null;

                if (s1) running1 += s1.yearNetTotal;
                if (s2) running2 += s2.yearNetTotal;
                if (s3) running3 += s3.yearNetTotal;

                data1.push(Math.round(running1));
                data2.push(Math.round(running2));
                data3.push(Math.round(running3));
                dataConsolidated.push(Math.round(running1 + running2 + running3));
            });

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
                            label: `BTP Valore 2031 (€ ${sim3.amount.toLocaleString('it-IT')})`,
                            data: data3,
                            borderColor: '#f59e0b',
                            backgroundColor: 'rgba(245,158,11,0.08)',
                            borderWidth: 2.5,
                            fill: false,
                            tension: 0.25,
                            pointRadius: 4
                        },
                        {
                            label: `🌐 Totale Portafoglio Consolidato (€ ${totalInvestedConsolidated.toLocaleString('it-IT')})`,
                            data: dataConsolidated,
                            borderColor: '#38bdf8',
                            backgroundColor: 'rgba(56,189,248,0.12)',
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
                        <th style="width: 22%;">Caratteristica / Parametro</th>
                        <th style="width: 26%; color: #6366f1;">1. BTP Valore (2023 - 2028 | 5 Anni)</th>
                        <th style="width: 26%; color: #10b981;">2. BTP Valore (2025 - 2032 | 7 Anni)</th>
                        <th style="width: 26%; color: #f59e0b;">3. BTP Valore (2026 - 2031 | 5 Anni)</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td><strong>Codice ISIN Ufficiale</strong></td>
                        <td><code style="background: rgba(99,102,241,0.15); color: #6366f1; padding: 2px 8px; border-radius: 6px; font-weight: 700; font-family: var(--mono);">IT0005565400</code></td>
                        <td><code style="background: rgba(16,185,129,0.15); color: #10b981; padding: 2px 8px; border-radius: 6px; font-weight: 700; font-family: var(--mono);">IT0005672024</code></td>
                        <td><code style="background: rgba(245,158,11,0.15); color: #f59e0b; padding: 2px 8px; border-radius: 6px; font-weight: 700; font-family: var(--mono);">IT0005735201</code></td>
                    </tr>
                    <tr>
                        <td><strong>Capitale Investito Personalizzato</strong></td>
                        <td style="font-size: 1.1rem; font-weight: 800; color: #fff;">${formatEuro(sim1.amount)}</td>
                        <td style="font-size: 1.1rem; font-weight: 800; color: #fff;">${formatEuro(sim2.amount)}</td>
                        <td style="font-size: 1.1rem; font-weight: 800; color: #fff;">${formatEuro(sim3.amount)}</td>
                    </tr>
                    <tr>
                        <td><strong>Meccanismo Tassi Lordi</strong></td>
                        <td>4,10% (Anni 1-3) ➔ 4,50% (Anni 4-5)</td>
                        <td>2,60% (Anni 1-3) ➔ 3,10% (Anni 4-5) ➔ 4,00% (Anni 6-7)</td>
                        <td>3,75% (Anni 1-2) ➔ 4,20% (Anni 3-4) ➔ 4,75% (Anno 5)</td>
                    </tr>
                    <tr>
                        <td><strong>Premio Extra Fedeltà Netto</strong></td>
                        <td>${sim1.includeLoyalty ? '+' + formatEuro(sim1.totalNetLoyalty) + ' (0.5% lordo)' : 'Escluso'}</td>
                        <td>${sim2.includeLoyalty ? '+' + formatEuro(sim2.totalNetLoyalty) + ' (0.8% lordo)' : 'Escluso'}</td>
                        <td>${sim3.includeLoyalty && sim3.btp.loyaltyRate > 0 ? '+' + formatEuro(sim3.totalNetLoyalty) + ' (' + (sim3.btp.loyaltyRate * 100).toFixed(1) + '% lordo)' : 'Non previsto (0 €)'}</td>
                    </tr>
                    <tr>
                        <td><strong>Totale Cedole Nette Incassate</strong></td>
                        <td style="font-weight: 700;">${formatEuro(sim1.totalNetCoupons)} <span style="font-size:0.75rem; color:var(--text-muted);">(Lordo: ${formatEuro(sim1.totalGrossCoupons)})</span></td>
                        <td style="font-weight: 700;">${formatEuro(sim2.totalNetCoupons)} <span style="font-size:0.75rem; color:var(--text-muted);">(Lordo: ${formatEuro(sim2.totalGrossCoupons)})</span></td>
                        <td style="font-weight: 700;">${formatEuro(sim3.totalNetCoupons)} <span style="font-size:0.75rem; color:var(--text-muted);">(Lordo: ${formatEuro(sim3.totalGrossCoupons)})</span></td>
                    </tr>
                    <tr>
                        <td><strong>Guadagno Netto Totale (Cedole + Premio)</strong></td>
                        <td style="color: #10b981; font-size: 1.05rem; font-weight: 800;">${formatEuro(sim1.totalNetGain)}</td>
                        <td style="color: #10b981; font-size: 1.05rem; font-weight: 800;">${formatEuro(sim2.totalNetGain)}</td>
                        <td style="color: #10b981; font-size: 1.05rem; font-weight: 800;">${formatEuro(sim3.totalNetGain)}</td>
                    </tr>
                    <tr>
                        <td><strong>Rendimento Netto Totale %</strong></td>
                        <td><span style="background: rgba(99,102,241,0.15); border: 1px solid #6366f1; color: #6366f1; padding: 2px 8px; border-radius: 6px; font-weight: 700;">+${sim1.totalNetReturnPct.toFixed(2)}%</span></td>
                        <td><span style="background: rgba(16,185,129,0.15); border: 1px solid #10b981; color: #10b981; padding: 2px 8px; border-radius: 6px; font-weight: 700;">+${sim2.totalNetReturnPct.toFixed(2)}%</span></td>
                        <td><span style="background: rgba(245,158,11,0.15); border: 1px solid #f59e0b; color: #f59e0b; padding: 2px 8px; border-radius: 6px; font-weight: 700;">+${sim3.totalNetReturnPct.toFixed(2)}%</span></td>
                    </tr>
                    <tr>
                        <td><strong>Media Annua Netta (€ e %)</strong></td>
                        <td>${formatEuro(sim1.averageAnnualNetEuro)}/anno (${sim1.annualNetReturnPct.toFixed(2)}%/anno)</td>
                        <td>${formatEuro(sim2.averageAnnualNetEuro)}/anno (${sim2.annualNetReturnPct.toFixed(2)}%/anno)</td>
                        <td>${formatEuro(sim3.averageAnnualNetEuro)}/anno (${sim3.annualNetReturnPct.toFixed(2)}%/anno)</td>
                    </tr>
                    <tr style="background: rgba(255,255,255,0.03);">
                        <td><strong>TOTALE RIMBORSATO A SCADENZA</strong></td>
                        <td style="font-size: 1.15rem; font-weight: 800; color: #fff;">${formatEuro(sim1.totalReturnedAtMaturity)}</td>
                        <td style="font-size: 1.15rem; font-weight: 800; color: #fff;">${formatEuro(sim2.totalReturnedAtMaturity)}</td>
                        <td style="font-size: 1.15rem; font-weight: 800; color: #fff;">${formatEuro(sim3.totalReturnedAtMaturity)}</td>
                    </tr>
                </tbody>
            `;
        }

        // 5. Render Annual Schedule Table
        if (activeBtpScheduleTab === 'btp1') {
            renderBtpScheduleTable(sim1);
        } else if (activeBtpScheduleTab === 'btp2') {
            renderBtpScheduleTable(sim2);
        } else if (activeBtpScheduleTab === 'btp3') {
            renderBtpScheduleTable(sim3);
        } else {
            renderConsolidatedScheduleTable(sim1, sim2, sim3);
        }
    }

    function renderConsolidatedScheduleTable(sim1, sim2, sim3) {
        const table = document.getElementById('btp-schedule-table');
        if (!table) return;

        let cumulativeNetPortfolio = 0;
        let rowsHtml = '';

        let runningFlow1 = 0;
        let runningFlow2 = 0;
        let runningFlow3 = 0;

        for (let year = 1; year <= 7; year++) {
            const calendarYear = 2026 + (year - 1);
            const s1 = sim1.schedule.find(item => item.calendarYear === calendarYear);
            const s2 = sim2.schedule.find(item => item.calendarYear === calendarYear);
            const s3 = sim3 ? sim3.schedule.find(item => item.calendarYear === calendarYear) : null;

            const q1 = s1 ? s1.netCouponQuarterly : 0;
            const q2 = s2 ? s2.netCouponQuarterly : 0;
            const q3 = s3 ? s3.netCouponQuarterly : 0;
            const totalQuarterly = q1 + q2 + q3;

            const flow1 = s1 ? s1.yearNetTotal : 0;
            const flow2 = s2 ? s2.yearNetTotal : 0;
            const flow3 = s3 ? s3.yearNetTotal : 0;

            runningFlow1 += flow1;
            runningFlow2 += flow2;
            runningFlow3 += flow3;

            const yearTotalFlow = flow1 + flow2 + flow3;
            cumulativeNetPortfolio += yearTotalFlow;

            const notes = [];
            if (calendarYear === 2026) {
                notes.push('Cedole: BTP 2028 (4,10% | 179,38 €/trim) + BTP 2032 (2,60% | 284,38 €/trim). BTP 2031 emesso a Ottobre 2026 (1ª cedola a Gennaio 2027)');
            } else if (calendarYear === 2027) {
                notes.push('Attivi tutti e 3 i BTP. Step-Up BTP 2028 (4,50%) + BTP 2032 (2,60%) + 1° anno BTP 2031 (3,75% | 246,09 €/trim)');
            } else if (calendarYear === 2028) {
                notes.push(`Attivi tutti e 3 i BTP · 🏆 Rimborso capitale BTP 2028 (€ ${sim1.amount.toLocaleString('it-IT')}) + Premio Fedeltà a Ottobre 2028`);
            } else if (calendarYear === 2029) {
                notes.push('BTP 2028 concluso · Attivi BTP 2032 (Step-Up 3,10% | 339,06 €/trim) e BTP 2031 (Step-Up 4,20% | 275,63 €/trim)');
            } else if (calendarYear === 2030) {
                notes.push('Attivi BTP 2032 (3,10%) e BTP 2031 (4,20%)');
            } else if (calendarYear === 2031) {
                notes.push(`BTP 2032 (Step-Up 4,00% | 437,50 €/trim) + BTP 2031 (Step-Up 4,75% | 311,72 €/trim) · 🏆 Rimborso capitale BTP 2031 (€ ${(sim3?.amount || 0).toLocaleString('it-IT')}) a Ottobre 2031`);
            } else if (calendarYear === 2032) {
                notes.push(`Cedole solo BTP 2032 (4,00%) · 🏆 Rimborso finale BTP 2032 (€ ${sim2.amount.toLocaleString('it-IT')}) + Premio Fedeltà a Ottobre 2032`);
            }

            rowsHtml += `
                <tr>
                    <td style="font-weight: 700; color: #fff;">${calendarYear} <span style="font-size:0.75rem; color:var(--text-dim); font-weight:400;">(Anno ${year})</span></td>
                    <td style="font-size: 0.8rem; color: var(--gold); font-weight: 600;">Gen, Apr, Lug, Ott</td>
                    <td style="color: #6366f1; font-weight: 600;">${q1 > 0 ? formatEuro(q1) + '/trim' : '-'}</td>
                    <td style="color: #10b981; font-weight: 600;">${q2 > 0 ? formatEuro(q2) + '/trim' : '-'}</td>
                    <td style="color: #f59e0b; font-weight: 600;">${q3 > 0 ? formatEuro(q3) + '/trim' : '-'}</td>
                    <td style="font-weight: 700; color: #38bdf8;">${totalQuarterly > 0 ? formatEuro(totalQuarterly) + ' / trim' : '-'}</td>
                    <td style="font-weight: 800; color: #fff;">${formatEuro(yearTotalFlow)}</td>
                    <td style="font-weight: 800; color: #10b981;">${formatEuro(cumulativeNetPortfolio)}</td>
                    <td style="font-size: 0.78rem; color: var(--text-dim);">${notes.join(' · ')}</td>
                </tr>
            `;
        }

        const totalInvestedConsolidated = sim1.amount + sim2.amount + (sim3?.amount || 0);

        table.innerHTML = `
            <thead>
                <tr>
                    <th>Anno Solare</th>
                    <th style="color: var(--gold);">Mesi Stacco</th>
                    <th style="color: #6366f1;">Trim. BTP 2028 (€ ${sim1.amount.toLocaleString('it-IT')})</th>
                    <th style="color: #10b981;">Trim. BTP 2032 (€ ${sim2.amount.toLocaleString('it-IT')})</th>
                    <th style="color: #f59e0b;">Trim. BTP 2031 (€ ${(sim3?.amount || 0).toLocaleString('it-IT')})</th>
                    <th style="color: #38bdf8;">Incasso Trim. Totale</th>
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
                    <td colspan="2" style="font-weight: 800;">TOTALI CONSOLIDATI (Flussi 2026–2032)</td>
                    <td style="font-weight: 800; color: #6366f1;" title="Flusso netto 2026-2028: ${formatEuro(runningFlow1)} (Totale complessivo 5 anni: ${formatEuro(sim1.totalNetGain)})">+${formatEuro(runningFlow1)}</td>
                    <td style="font-weight: 800; color: #10b981;">+${formatEuro(sim2.totalNetGain)}</td>
                    <td style="font-weight: 800; color: #f59e0b;">+${formatEuro(sim3?.totalNetGain || 0)}</td>
                    <td style="font-weight: 800; color: #38bdf8;">Rendimento %: ${((cumulativeNetPortfolio/totalInvestedConsolidated)*100).toFixed(2)}%</td>
                    <td style="font-weight: 800; color: #10b981; font-size: 1.05rem;">+${formatEuro(cumulativeNetPortfolio)}</td>
                    <td style="font-weight: 800; color: #10b981; font-size: 1.05rem;">${formatEuro(cumulativeNetPortfolio)}</td>
                    <td style="font-weight: 800; color: #fff;">Investito: ${formatEuro(totalInvestedConsolidated)} ➔ Flusso Cedolare Futuro: ${formatEuro(cumulativeNetPortfolio)}</td>
                </tr>
            </tfoot>
        `;
    }

    function renderBtpScheduleTable(sim) {
        const table = document.getElementById('btp-schedule-table');
        if (!table) return;

        const couponDatesStr = sim.btp.id === 'btp1' 
            ? '10 Gen, 10 Apr, 10 Lug, 10 Ott' 
            : (sim.btp.id === 'btp2' ? '28 Gen, 28 Apr, 28 Lug, 28 Ott' : '27 Gen, 27 Apr, 27 Lug, 27 Ott');

        let rowsHtml = '';
        sim.schedule.forEach(s => {
            const isLast = (s.year === sim.btp.durationYears);
            const notes = [];
            if (sim.btp.id === 'btp1') {
                if (s.year <= 3) notes.push('Anni 1-3 (4,10% lordo)');
                else notes.push('Anni 4-5 (4,50% lordo)');
            } else if (sim.btp.id === 'btp2') {
                if (s.year <= 3) notes.push('Step 1: Anni 1-3 (2,60% lordo)');
                else if (s.year <= 5) notes.push('Step 2: Anni 4-5 (3,10% lordo)');
                else notes.push('Step 3: Anni 6-7 (4,00% lordo)');
            } else {
                if (s.year <= 2) notes.push('Step 1: Anni 1-2 (3,75% lordo)');
                else if (s.year <= 4) notes.push('Step 2: Anni 3-4 (4,20% lordo)');
                else notes.push('Step 3: Anno 5 (4,75% lordo)');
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
        if (e.target && (e.target.id === 'btp1-sim-amount' || e.target.id === 'btp2-sim-amount' || e.target.id === 'btp3-sim-amount')) {
            renderBtpValoreSimulation();
        }
    });

    document.addEventListener('change', (e) => {
        if (e.target && (e.target.id === 'btp1-sim-amount' || e.target.id === 'btp2-sim-amount' || e.target.id === 'btp3-sim-amount' || e.target.id === 'btp1-sim-loyalty' || e.target.id === 'btp2-sim-loyalty' || e.target.id === 'btp3-sim-loyalty')) {
            renderBtpValoreSimulation();
        }
        if (e.target && (e.target.id === 'single-etf-month-select' || e.target.id === 'single-etf-table-month-select' || e.target.id === 'held-etfs-month-select' || e.target.id === 'trend-month-select')) {
            selectedSingleEtfMonth = e.target.value;
            ['single-etf-month-select', 'single-etf-table-month-select', 'held-etfs-month-select', 'trend-month-select'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = selectedSingleEtfMonth;
            });
            renderTrendView('1m');
            renderHeldEtfsTrendView('1m');
            if (currentTrendSubtab !== 'consolidated') {
                renderSingleEtfTrendView(currentTrendSubtab, '1m');
            }
        }
    });

    // Listener generico click per BTP e timeframe
    document.addEventListener('click', (e) => {
        const timeframeBtn = e.target.closest('.timeframe-btn[data-tf]');
        if (timeframeBtn) {
            const tf = timeframeBtn.dataset.tf;
            if (tf) renderTrendView(tf);
        }

        const trendBtpBtn = e.target.closest('#trend-btp-scope-toggle .timeframe-btn[data-trend-btp]');
        if (trendBtpBtn) {
            trendIncludeBtp = (trendBtpBtn.dataset.trendBtp === 'all');
            renderTrendView(currentTrendTimeframe);
            return;
        }

        const compareRow = e.target.closest('.etf-compare-row[data-subtab]');
        if (compareRow && compareRow.dataset.subtab) {
            switchTrendSubtab(compareRow.dataset.subtab);
            return;
        }

        const subtabBtn = e.target.closest('.trend-subtab-btn');
        if (subtabBtn) {
            switchTrendSubtab(subtabBtn.dataset.subtab);
        }

        const etfPeriodTile = e.target.closest('.etf-period-tile[data-subtab][data-etf-tf]');
        if (etfPeriodTile) {
            const targetSubtab = etfPeriodTile.dataset.subtab;
            const targetTf = etfPeriodTile.dataset.etfTf || '3m';
            currentSingleEtfTimeframe = targetTf;
            switchTab('trend');
            switchTrendSubtab(targetSubtab);
            return;
        }

        const etfTfBtn = e.target.closest('.timeframe-btn[data-etf-tf], [data-clickable-etf-tf]');
        if (etfTfBtn) {
            const tf = etfTfBtn.dataset.etfTf || etfTfBtn.dataset.clickableEtfTf;
            if (tf) renderSingleEtfTrendView(currentTrendSubtab, tf);
        }

        const heldTfBtn = e.target.closest('[data-held-tf]');
        if (heldTfBtn) {
            renderHeldEtfsTrendView(heldTfBtn.dataset.heldTf);
        }

        const chartModeBtn = e.target.closest('#single-etf-chart-mode-selector .timeframe-btn');
        if (chartModeBtn && chartModeBtn.dataset.chartMode) {
            currentSingleChartMode = chartModeBtn.dataset.chartMode;
            renderSingleEtfTrendView(currentTrendSubtab, currentSingleEtfTimeframe);
        }

        const heldModeBtn = e.target.closest('#held-chart-mode-selector .timeframe-btn');
        if (heldModeBtn && heldModeBtn.dataset.heldMode) {
            currentHeldChartMode = heldModeBtn.dataset.heldMode;
            renderHeldEtfsTrendView(currentHeldEtfsTimeframe);
        }

        const cardAnalyzeBtn = e.target.closest('.trend-card-analyze-btn');
        if (cardAnalyzeBtn && cardAnalyzeBtn.dataset.subtab) {
            switchTrendSubtab(cardAnalyzeBtn.dataset.subtab);
        }

        const presetBtn = e.target.closest('.btp-preset-btn');
        if (presetBtn) {
            const btpTarget = presetBtn.dataset.btp; // 'btp1', 'btp2' or 'btp3'
            const containerId = btpTarget === 'btp3' ? '#btp3-preset-container' : (btpTarget === 'btp2' ? '#btp2-preset-container' : '#btp1-preset-container');
            document.querySelectorAll(`${containerId} .btp-preset-btn`).forEach(b => b.classList.remove('active'));
            presetBtn.classList.add('active');
            
            const amt = presetBtn.dataset.amount;
            const inputId = btpTarget === 'btp3' ? 'btp3-sim-amount' : (btpTarget === 'btp2' ? 'btp2-sim-amount' : 'btp1-sim-amount');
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
// 🌐 BORSA ETF, HELD ETFs TREND & SMART ADVISOR ENGINE (PAC vs PIC)
// ══════════════════════════════════════════════════════════════

let currentHeldEtfsTimeframe = '3m';
let currentTrendSubtab = 'consolidated';
let currentSingleEtfTimeframe = '3m';
let selectedSingleEtfMonth = 'current';
let currentSingleChartMode = 'wealth';
let currentHeldChartMode = 'values';
let currentMarketCategoryFilter = 'all';
let cachedHeldEtfsData = {};

const USER_PORTFOLIO_ETFS_META = {
    'equity': {
        name: 'Vanguard FTSE All-World UCITS ETF (VWCE)',
        ticker: 'VWCE.MI',
        isin: 'IE00BK5BQT80',
        category: 'equity',
        categoryLabel: '🌐 Azionario Globale',
        assetClass: 'Azionario Globale',
        basePrice: 166.28,
        returns: { '1m': null, '3m': null, '6m': null, '1y': null },
        advisorSignal: '🟢 PRIORITÀ ACQUISTO PAC (Catch-Up Gap)',
        advisorColor: '#10b981'
    },
    'smallcap': {
        name: 'Vanguard FTSE Global All-Cap UCITS ETF (VALL)',
        ticker: 'VGLA.DE',
        isin: 'IE000VAHT5T0',
        category: 'equity',
        categoryLabel: '🌐 Azionario Core (TR)',
        assetClass: 'Azionario Globale All-Cap',
        basePrice: 4.285,
        returns: { '1m': null, '3m': null, '6m': null, '1y': null },
        advisorSignal: '🟢 CORE PAC TR 65% (TER 0.07% · Globale 39%)',
        advisorColor: '#10b981'
    },
    'dividend': {
        name: 'Vanguard FTSE All-World High Dividend Yield Acc (VHYA)',
        ticker: 'VGWE.DE',
        isin: 'IE00BK5BR626',
        category: 'equity',
        categoryLabel: '💰 Azionario High Dividend (TR)',
        assetClass: 'Azionario Globale Difensivo / Value',
        basePrice: 93.30,
        returns: { '1m': null, '3m': null, '6m': null, '1y': null },
        advisorSignal: '💰 TARGET PAC TR 15% (TER 0.29% · Globale 9%)',
        advisorColor: '#14b8a6'
    },
    'scv_us': {
        name: 'SPDR MSCI USA Small Cap Value Weighted (ZPRV)',
        ticker: 'ZPRV.DE',
        isin: 'IE00BSPLC413',
        category: 'equity',
        categoryLabel: '🇺🇸 Small Cap Value USA (TR)',
        assetClass: 'Azionario Small Cap Value USA',
        basePrice: 85.10,
        returns: { '1m': null, '3m': null, '6m': null, '1y': null },
        advisorSignal: '🇺🇸 TARGET PAC TR 10% (TER 0.30% · Globale 6%)',
        advisorColor: '#f43f5e'
    },
    'scv_eu': {
        name: 'SPDR MSCI Europe Small Cap Value Weighted (ZPRX)',
        ticker: 'ZPRX.DE',
        isin: 'IE00BSPLC298',
        category: 'equity',
        categoryLabel: '🇪🇺 Small Cap Value Europa (TR)',
        assetClass: 'Azionario Small Cap Value Europa',
        basePrice: 70.67,
        returns: { '1m': null, '3m': null, '6m': null, '1y': null },
        advisorSignal: '🇪🇺 TARGET PAC TR 10% (TER 0.30% · Globale 6%)',
        advisorColor: '#a855f7'
    },
    'bond': {
        name: 'iShares Core Global Aggregate Bond UCITS ETF (AGGH)',
        ticker: 'AGGH.MI',
        isin: 'IE00BDBRDM35',
        category: 'bond',
        categoryLabel: '💶 Obbligazionario',
        assetClass: 'Obbligazionario Globale',
        basePrice: 4.8875,
        returns: { '1m': null, '3m': null, '6m': null, '1y': null },
        advisorSignal: '⚪ IN PAUSA PAC (BTP 100k già sovrappesati)',
        advisorColor: '#06b6d4'
    },
    'gold': {
        name: 'iShares Physical Gold ETC (SGLD)',
        ticker: 'PPFB.DE',
        isin: 'IE00B4ND3602',
        category: 'gold',
        categoryLabel: '🪙 Oro & Metalli',
        assetClass: 'Oro Fisico ETC',
        basePrice: 76.53,
        returns: { '1m': null, '3m': null, '6m': null, '1y': null },
        advisorSignal: '🟡 TARGET 5% (Monitoraggio Prezzo vs PMC)',
        advisorColor: '#f59e0b'
    },
    'overnight': {
        name: 'Xtrackers EUR Overnight Rate Swap UCITS ETF (XEON)',
        ticker: 'XEON.DE',
        isin: 'LU0290358497',
        category: 'overnight',
        categoryLabel: '🏦 Monetario Euro',
        assetClass: 'Liquidità Remunerata (€STR)',
        basePrice: 149.9881,
        returns: { '1m': null, '3m': null, '6m': null, '1y': null },
        advisorSignal: '🏦 RISERVA DI LIQUIDITÀ (ESTER)',
        advisorColor: '#8b5cf6'
    },
    'challenge_pro': {
        name: 'Darta Challenge Pro (Multiramo CHP)',
        ticker: 'DARTA-CHP',
        isin: 'DARTA-CHP',
        category: 'allianz',
        categoryLabel: '📜 Multiramo Allianz Darta',
        assetClass: 'Unit-Linked Multiramo (70% Eq / 30% Bond)',
        basePrice: 36824.09,
        returns: { '1m': null, '3m': null, '6m': null, '1y': null },
        advisorSignal: '📜 POLIZZA MULTIRAMO DARTA (+23% Gain)',
        advisorColor: '#38bdf8'
    },
    'fid_demographics': {
        name: 'Fidelity Global Demographics A-Dis-EUR (Hdg)',
        ticker: '0P0000XA12.F',
        isin: 'LU0528228157',
        category: 'fidelity',
        categoryLabel: '🛡️ Fidelity Azionario (Allianz)',
        assetClass: 'Azionario Tematico Demografia',
        basePrice: 28.28,
        returns: { '1m': 1.8, '3m': 4.2, '6m': 8.5, '1y': 15.2 },
        advisorSignal: '🛡️ PIC ALLIANZ WEALTH (+33% Gain)',
        advisorColor: '#0ea5e9'
    },
    'fid_focus': {
        name: 'Fidelity Global Focus A-Dis-EUR (Hdg)',
        ticker: '0P00018088.F',
        isin: 'LU1366333174',
        category: 'fidelity',
        categoryLabel: '🛡️ Fidelity Azionario (Allianz)',
        assetClass: 'Azionario Globale Focus',
        basePrice: 22.11,
        returns: { '1m': 2.1, '3m': 5.4, '6m': 10.8, '1y': 18.5 },
        advisorSignal: '🛡️ PIC ALLIANZ WEALTH (+42% Gain)',
        advisorColor: '#0ea5e9'
    },
    'fid_technology': {
        name: 'Fidelity Global Technology A-Dis-EUR',
        ticker: 'FPIF.F',
        isin: 'LU0115773425',
        category: 'fidelity',
        categoryLabel: '🛡️ Fidelity Azionario (Allianz)',
        assetClass: 'Azionario Globale Tecnologia',
        basePrice: 86.69,
        returns: { '1m': 3.4, '3m': 7.8, '6m': 16.5, '1y': 32.4 },
        advisorSignal: '🚀 TOP PERFORMER (+111% Gain)',
        advisorColor: '#10b981'
    },
    'fid_thematic': {
        name: 'Fidelity Global Thematic Opportunities A-Dis-EUR',
        ticker: 'XC4M.F',
        isin: 'LU0251129895',
        category: 'fidelity',
        categoryLabel: '🛡️ Fidelity Azionario (Allianz)',
        assetClass: 'Azionario Tematico Opportunità',
        basePrice: 34.70,
        returns: { '1m': 2.2, '3m': 5.1, '6m': 11.2, '1y': 21.0 },
        advisorSignal: '🛡️ PIC ALLIANZ WEALTH (+51% Gain)',
        advisorColor: '#0ea5e9'
    },
    'fid_dividend': {
        name: 'Fidelity Global Dividend E-Acc-EUR',
        ticker: '0P00012BR9.F',
        isin: 'LU1038895451',
        category: 'fidelity',
        categoryLabel: '🛡️ Fidelity Azionario (Allianz)',
        assetClass: 'Azionario Globale Dividendi',
        investmentDate: '2026-12-07',
        basePrice: 31.43,
        returns: { '1m': -0.16, '3m': 0, '6m': 0, '1y': 0 },
        advisorSignal: '🛡️ SWITCH ALLIANZ (07/12/2026)',
        advisorColor: '#0ea5e9'
    }
};

// ═══ HELPER LOOKUP FONDI ALLIANZ FIDELITY ═══
function findFidelityFund(safePort, assetKey, isin) {
    const fid = safePort?.allianz?.fidelity;
    if (!fid) return null;
    if (fid.funds && fid.funds[assetKey]) return fid.funds[assetKey];
    if (fid.assets && isin && fid.assets[isin]) return fid.assets[isin];
    if (fid.assets && fid.assets[assetKey]) return fid.assets[assetKey];
    if (fid.assets) {
        return Object.values(fid.assets).find(a => a.id === assetKey || (isin && a.isin === isin)) || null;
    }
    return null;
}

// ═══ MOTORE CONTABILE PERSONALE PER SINGOLO ETF (CFO LEVEL) ═══
function getAssetPositionAtDate(assetKey, dateStr, portData = portfolioData) {
    if (assetKey === 'challenge_pro') {
        const targetDate = new Date(dateStr);
        if (targetDate < new Date('2024-11-25T00:00:00.000Z')) {
            return { lots: 0, capitalInvested: 0, pmc: 0 };
        }
        const chp = portData?.allianz?.challenge_pro || {};
        const capitalInvested = parseFloat(chp.totalInvested || 29893.08);
        return { lots: 1, capitalInvested, pmc: capitalInvested };
    }

    if (assetKey && assetKey.startsWith('fid_')) {
        const meta = USER_PORTFOLIO_ETFS_META[assetKey];
        const isin = meta?.isin;
        const fidFund = findFidelityFund(portData, assetKey, isin) || {};
        const fidStartStr = fidFund.investmentDate || meta?.investmentDate || '2022-05-09';
        const targetDate = new Date(dateStr);
        if (targetDate < new Date(`${fidStartStr}T00:00:00.000Z`)) {
            return { lots: 0, capitalInvested: 0, pmc: 0 };
        }
        const lots = parseFloat(fidFund.units || fidFund.lots || 0);
        const capitalInvested = parseFloat(fidFund.bookCost || fidFund.invested || (lots * (fidFund.costNav || fidFund.pmc || 0)));
        const pmc = parseFloat(fidFund.costNav || fidFund.pmc || (lots > 0 ? capitalInvested / lots : 0));
        return { lots, capitalInvested, pmc };
    }

    const targetDate = new Date(dateStr);
    // Prima di Aprile 2026 l'utente non aveva posizioni
    if (targetDate < new Date(PORTFOLIO_INCEPTION_DATE + 'T00:00:00.000Z')) {
        return { lots: 0, capitalInvested: 0, pmc: 0 };
    }

    // Ricostruzione cronologica esatta a partire dalla baseline reale di Aprile 2026
    const baseline = PORTFOLIO_INCEPTION_BASELINE[assetKey] || { lots: 0, pmc: 0, capitalInvested: 0 };
    let lots = baseline.lots;
    let capitalInvested = baseline.capitalInvested;

    const safePort = portData || {};
    const historyList = (safePort.history || [])
        .slice()
        .sort((a, b) => new Date(a.date) - new Date(b.date));

    // Applica tutti gli acquisti PAC / cashback e le vendite avvenuti fino a targetDate (su TUTTI i broker: BPM + TR)
    const applyTxToPosition = (state, tx) => {
        if (tx.type === 'SELL' && tx.asset === assetKey) {
            const soldLots = parseFloat(tx.lotsSold || 0);
            if (soldLots > 0 && state.lots > 0) {
                const avgPmc = state.capitalInvested / state.lots;
                const actualSold = Math.min(state.lots, soldLots);
                state.lots = Math.max(0, state.lots - actualSold);
                state.capitalInvested = Math.max(0, state.capitalInvested - (actualSold * avgPmc));
            }
        } else if (tx.split && tx.split[assetKey]) {
            const lotsDelta = parseFloat(tx.split[assetKey].lots || 0);
            const priceTx = parseFloat(tx.split[assetKey].price || 0);
            const amtDelta = parseFloat(tx.split[assetKey].amount || 0) || (lotsDelta * priceTx);
            state.lots += lotsDelta;
            state.capitalInvested += amtDelta;
        }
    };

    const stateAtDate = { lots, capitalInvested };
    const stateFullHistory = { lots: baseline.lots, capitalInvested: baseline.capitalInvested };

    historyList.forEach(tx => {
        const txDate = new Date(tx.date);
        applyTxToPosition(stateFullHistory, tx);
        if (txDate <= targetDate) {
            applyTxToPosition(stateAtDate, tx);
        }
    });

    // Riconciliazione globale multi-broker (BPM + Trade Republic):
    // garantisce che anche acquisti o rettifiche manuali da "Configura Portafoglio" (es. Oro su TR + BPM)
    // confluiscano sempre nella media ponderata globale del PMC.
    const bpmObj = safePort.bpm?.[assetKey] || {};
    const trObj  = safePort.traderepublic?.[assetKey] || {};
    const bpmLots = parseFloat(bpmObj.lots || 0);
    const trLots  = parseFloat(trObj.lots || 0);
    const liveGlobalLots = bpmLots + trLots;
    const liveGlobalCapital = (bpmLots * (parseFloat(bpmObj.pmc || 0))) + (trLots * (parseFloat(trObj.pmc || 0)));

    const nowMs = Date.now();
    const isCurrentSnapshot = targetDate.getTime() >= (nowMs - 24 * 60 * 60 * 1000);
    const hasManualDelta = Math.abs(liveGlobalLots - stateFullHistory.lots) > 0.0005
                        || Math.abs(liveGlobalCapital - stateFullHistory.capitalInvested) > 0.5;

    if (isCurrentSnapshot && hasManualDelta && (safePort.bpm || safePort.traderepublic)) {
        stateAtDate.lots = liveGlobalLots;
        stateAtDate.capitalInvested = liveGlobalCapital;
    }

    const pmc = stateAtDate.lots > 0 ? (stateAtDate.capitalInvested / stateAtDate.lots) : 0;
    return { lots: stateAtDate.lots, capitalInvested: stateAtDate.capitalInvested, pmc };
}

function getAssetPersonalPerformance(assetKey, timeframe, historicalData, portData = portfolioData, targetMonthStr = selectedSingleEtfMonth) {
    const meta = USER_PORTFOLIO_ETFS_META[assetKey];
    const isin = meta?.isin;
    const etfHist = historicalData?.data?.[isin];
    
    const safeMarket = currentMarketData || {};
    const isinPrices = safeMarket.isinPrices || {};
    const marketPrices = safeMarket.prices || {};
    let currentPrice = parseFloat(isinPrices[isin] || marketPrices[assetKey] || meta?.basePrice || 0);

    const isFid = Boolean(assetKey && assetKey.startsWith('fid_'));
    let fidFund = null;
    if (isFid) {
        fidFund = findFidelityFund(portData, assetKey, isin);
        if (fidFund) {
            const officialNav = parseFloat(fidFund.currentNav || fidFund.price || (fidFund.lots > 0 ? fidFund.value / fidFund.lots : 0));
            if (!isinPrices[isin] && officialNav > 0) {
                currentPrice = officialNav;
            }
        }
    }

    const now = new Date();

    const isSpecificMonth = (timeframe === '1m' && targetMonthStr && targetMonthStr !== 'current');
    let monthStartDate = null;
    let monthEndDate = null;

    let monthEndStr = '9999-12-31';
    if (isSpecificMonth) {
        const parts = targetMonthStr.split('-');
        const year = parseInt(parts[0], 10);
        const monthIdx = parseInt(parts[1], 10);
        const lastDay = new Date(year, monthIdx, 0).getDate();
        monthEndStr = `${targetMonthStr}-${String(lastDay).padStart(2, '0')}`;
        monthStartDate = new Date(Date.UTC(year, monthIdx - 1, 1, 0, 0, 0));
        monthEndDate = new Date(Date.UTC(year, monthIdx, 0, 23, 59, 59));
        if (monthEndDate > now) monthEndDate = new Date(now.getTime());
    }

    const refEndDate = isSpecificMonth ? monthEndDate : now;
    const endPos = getAssetPositionAtDate(assetKey, refEndDate.toISOString(), portData);

    let endPrice = currentPrice;
    if (isSpecificMonth && etfHist?.dates && etfHist?.prices) {
        let lastIdx = -1;
        for (let i = 0; i < etfHist.dates.length; i++) {
            if (etfHist.dates[i] <= monthEndStr) {
                lastIdx = i;
            }
        }
        if (lastIdx >= 0) endPrice = etfHist.prices[lastIdx];
    }

    let currentValue = endPos.lots * endPrice;
    let currentCost = endPos.capitalInvested;
    if (assetKey === 'challenge_pro') {
        const chp = portData?.allianz?.challenge_pro || {};
        currentValue = parseFloat(chp.totalValue || 36824.09);
        currentCost = parseFloat(chp.totalInvested || 29893.08);
    } else if (isFid && fidFund) {
        if (fidFund.marketValue || fidFund.value) {
            currentValue = parseFloat(fidFund.marketValue || fidFund.value);
        }
        if (fidFund.bookCost || fidFund.invested) {
            currentCost = parseFloat(fidFund.bookCost || fidFund.invested);
        }
    }
    const totalPnl = currentValue - currentCost;
    const totalPnlPct = currentCost > 0 ? ((totalPnl / currentCost) * 100) : (endPos.pmc > 0 ? ((endPrice - endPos.pmc) / endPos.pmc) * 100 : 0);

    if (endPos.lots <= 0 && (!isSpecificMonth || getAssetPositionAtDate(assetKey, monthStartDate.toISOString(), portData).lots <= 0)) {
        const tfHist = cachedHeldEtfsData?.[timeframe]?.data?.[isin] || etfHist;
        const mktRet = tfHist?.summary?.periodReturn ?? meta?.returns?.[timeframe] ?? etfHist?.summary?.periodReturn ?? 0;
        return {
            hasPosition: false,
            currentLots: 0,
            currentValue: 0,
            currentCost: 0,
            pmc: 0,
            startLots: 0,
            startPmc: 0,
            startCost: 0,
            periodLotsAdded: 0,
            periodAvgPacPrice: 0,
            pmcDelta: 0,
            totalPnl: 0,
            totalPnlPct: 0,
            periodGainEuro: 0,
            periodReturnPct: 0,
            periodDeposits: 0,
            startValue: 0,
            marketReturn: mktRet,
            startPrice: tfHist?.summary?.firstPrice ?? currentPrice,
            currentPrice: endPrice,
            cagr: null
        };
    }

    let cutoffDate = new Date();
    if (isSpecificMonth) {
        cutoffDate = monthStartDate;
    } else {
        let months = 3;
        if (timeframe === '1m') months = 1;
        else if (timeframe === '6m') months = 6;
        else if (timeframe === '1y') months = 12;
        else if (timeframe === 'all') months = 999;
        cutoffDate.setMonth(cutoffDate.getMonth() - months);
    }

    const fidStartDateStr = (isFid && (fidFund?.investmentDate || meta?.investmentDate)) || '2022-05-09';
    const assetInceptionDateStr = isFid ? fidStartDateStr : (assetKey === 'challenge_pro' ? '2024-11-25' : PORTFOLIO_INCEPTION_DATE);
    const inceptionDate = new Date(assetInceptionDateStr + 'T00:00:00.000Z');
    if (cutoffDate < inceptionDate) {
        cutoffDate.setTime(inceptionDate.getTime());
    }

    const cutoffStr = cutoffDate.toISOString().split('T')[0];

    let startPrice = endPrice;
    let startDateStr = cutoffStr;
    if (etfHist?.dates && etfHist.dates.length > 0 && etfHist?.prices) {
        let foundIdx = -1;
        for (let i = 0; i < etfHist.dates.length; i++) {
            if (etfHist.dates[i] >= cutoffStr) {
                foundIdx = i;
                break;
            }
        }
        if (foundIdx >= 0) {
            startDateStr = etfHist.dates[foundIdx];
            startPrice = etfHist.prices[foundIdx];
        } else {
            startDateStr = etfHist.dates[0];
            startPrice = etfHist.prices[0];
        }
    }

    const startPos = getAssetPositionAtDate(assetKey, startDateStr, portData);
    let startValue = startPos.lots * startPrice;
    if (timeframe === 'all' || startDateStr <= assetInceptionDateStr) {
        startValue = startPos.capitalInvested;
    }

    const historyList = portData?.history || [];
    let periodDeposits = 0;
    let periodLotsAdded = 0;
    let weightedCashFlows = 0;
    const totalDays = Math.max(1, Math.round((refEndDate - new Date(startDateStr)) / (1000 * 60 * 60 * 24)));

    historyList.forEach(tx => {
        const txDate = new Date(tx.date);
        if (txDate >= new Date(startDateStr) && txDate <= refEndDate && tx.split && tx.split[assetKey]) {
            const amt = parseFloat(tx.split[assetKey].amount || 0);
            const l = parseFloat(tx.split[assetKey].lots || 0);
            periodDeposits += amt;
            periodLotsAdded += l;
            const daysRemaining = Math.max(0, Math.round((refEndDate - txDate) / (1000 * 60 * 60 * 24)));
            weightedCashFlows += amt * (daysRemaining / totalDays);
        }
    });

    const periodAvgPacPrice = periodLotsAdded > 0 ? periodDeposits / periodLotsAdded : 0;
    const pmcDelta = startPos.pmc > 0 ? (endPos.pmc - startPos.pmc) : 0;

    const periodGainEuro = currentValue - startValue - periodDeposits;
    let denominator = startValue + weightedCashFlows;
    if (startPos.lots <= 0 || startValue <= 0) {
        denominator = periodDeposits > 0 ? periodDeposits : (currentCost > 0 ? currentCost : 1);
    } else if (denominator <= 0) {
        denominator = startValue + periodDeposits;
    }
    const periodReturnPct = denominator > 0 ? (periodGainEuro / denominator) * 100 : (endPos.pmc > 0 ? totalPnlPct : 0);
    const marketReturn = startPrice > 0 ? ((endPrice - startPrice) / startPrice) * 100 : 0;

    // CAGR (Compound Annual Growth Rate) per orizzonti pluriennali (es. SICAV dal 09/05/2022 o Challenge Pro dal 25/11/2024)
    let cagr = null;
    if (isFid && currentCost > 0 && currentValue > 0) {
        const inceptionMs = new Date('2022-05-09T00:00:00.000Z').getTime();
        const years = Math.max(0.1, (refEndDate.getTime() - inceptionMs) / (1000 * 60 * 60 * 24 * 365.25));
        cagr = (Math.pow(currentValue / currentCost, 1 / years) - 1) * 100;
    } else if (assetKey === 'challenge_pro' && currentCost > 0 && currentValue > 0) {
        const inceptionMs = new Date('2024-11-25T00:00:00.000Z').getTime();
        const years = Math.max(0.1, (refEndDate.getTime() - inceptionMs) / (1000 * 60 * 60 * 24 * 365.25));
        cagr = (Math.pow(currentValue / currentCost, 1 / years) - 1) * 100;
    }

    return {
        hasPosition: true,
        currentLots: endPos.lots,
        currentValue,
        currentCost,
        pmc: endPos.pmc,
        startLots: startPos.lots,
        startPmc: startPos.pmc,
        startCost: startPos.capitalInvested,
        periodLotsAdded,
        periodAvgPacPrice,
        pmcDelta,
        totalPnl,
        totalPnlPct,
        periodGainEuro,
        periodReturnPct,
        periodDeposits,
        startValue,
        marketReturn,
        startPrice,
        currentPrice: endPrice,
        cagr
    };
}

// ═══ SWITCHER TAB ANDAMENTO (Consolidato vs Singolo ETF) ═══
function switchTrendSubtab(subtab) {
    currentTrendSubtab = subtab;
    const btns = document.querySelectorAll('.trend-subtab-btn');
    btns.forEach(b => {
        const isActive = b.dataset.subtab === subtab;
        b.classList.toggle('active', isActive);
        if (isActive) {
            b.style.background = 'rgba(99,102,241,0.2)';
            b.style.color = '#818cf8';
            b.style.borderColor = 'rgba(99,102,241,0.4)';
        } else {
            b.style.background = 'rgba(255,255,255,0.04)';
            b.style.color = 'var(--text-dim)';
            b.style.borderColor = 'rgba(255,255,255,0.08)';
        }
    });

    const consolidatedView = document.getElementById('trend-view-consolidated');
    const singleView = document.getElementById('trend-view-single-etf');

    if (subtab === 'consolidated') {
        if (consolidatedView) consolidatedView.style.display = 'block';
        if (singleView) singleView.style.display = 'none';
        renderTrendView(currentTrendTimeframe || '3m');
        renderHeldEtfsTrendView(currentHeldEtfsTimeframe || '3m');
    } else {
        if (consolidatedView) consolidatedView.style.display = 'none';
        if (singleView) singleView.style.display = 'block';
        renderSingleEtfTrendView(subtab, currentSingleEtfTimeframe || '3m');
    }
}

// ═══ VISTA SPECIALISTICA SINGOLO ETF (CFO LEVEL) ═══
async function renderSingleEtfTrendView(assetKey, timeframe = '3m') {
    currentSingleEtfTimeframe = timeframe;
    const meta = USER_PORTFOLIO_ETFS_META[assetKey];
    if (!meta) return;

    // Aggiorna tutti i pulsanti timeframe per il singolo ETF (sia in testata che sopra al grafico)
    document.querySelectorAll('.timeframe-btn[data-etf-tf]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.etfTf === timeframe);
    });

    const safePort = portfolioData || {};
    const bpmPort = safePort.bpm || {};
    const trPort = safePort.traderepublic || {};
    const bpmObj = bpmPort[assetKey] || {};
    const trObj = trPort[assetKey] || {};

    let totalLots = 0;
    let pmc = 0;
    let isin = meta?.isin;
    let brokerLabel = '';
    let totalValue = 0;
    let totalCost = 0;
    let pnlLatent = 0;
    let pnlPct = 0;
    const safeMarket = currentMarketData || {};
    const isinPrices = safeMarket.isinPrices || {};
    const marketPrices = safeMarket.prices || {};
    let mktPrice = meta.basePrice;
    let fidStartIso = meta?.investmentDate || '2022-05-09';

    if (assetKey === 'challenge_pro') {
        const chp = safePort.allianz?.challenge_pro || {};
        totalLots = 1;
        totalValue = parseFloat(chp.totalValue || 36824.09);
        totalCost = parseFloat(chp.totalInvested || 29893.08);
        pmc = totalCost;
        mktPrice = totalValue;
        pnlLatent = totalValue - totalCost;
        pnlPct = totalCost > 0 ? (pnlLatent / totalCost * 100) : (chp.gainPercent || 23.19);
        isin = 'DARTA-CHP';
        brokerLabel = 'Allianz Darta (Polizza Multiramo CHP)';
    } else if (assetKey.startsWith('fid_')) {
        const fidFund = findFidelityFund(safePort, assetKey, isin) || {};
        fidStartIso = fidFund.investmentDate || meta?.investmentDate || '2022-05-09';
        totalLots = parseFloat(fidFund.units || fidFund.lots || 0);
        pmc = parseFloat(fidFund.costNav || fidFund.pmc || 0);
        isin = fidFund.isin || meta.isin;
        mktPrice = parseFloat(isinPrices[isin] || fidFund.currentNav || fidFund.price || meta.basePrice);
        totalValue = parseFloat(fidFund.marketValue || fidFund.value || (totalLots * mktPrice));
        totalCost = parseFloat(fidFund.bookCost || fidFund.invested || (totalLots * pmc));
        pnlLatent = totalValue - totalCost;
        pnlPct = totalCost > 0 ? (pnlLatent / totalCost * 100) : (fidFund.performancePercent || fidFund.plusMinusPct || 0);
        brokerLabel = 'Allianz Wealth (Dossier 561827)';
    } else {
        const bpmLots = parseFloat(bpmObj.lots || 0);
        const trLots = parseFloat(trObj.lots || 0);
        totalLots = bpmLots + trLots;
        const bpmPmc = parseFloat(bpmObj.pmc || 0);
        const trPmc = parseFloat(trObj.pmc || 0);
        pmc = totalLots > 0 ? ((bpmLots * bpmPmc) + (trLots * trPmc)) / totalLots : (bpmPmc || trPmc || 0);
        isin = meta?.isin || (bpmObj.isin && bpmObj.isin !== 'N/A' ? bpmObj.isin : trObj.isin) || meta.isin;
        mktPrice = parseFloat(isinPrices[isin] || marketPrices[assetKey] || meta.basePrice) || meta.basePrice;
        totalValue = totalLots * mktPrice;
        totalCost = totalLots * pmc;
        pnlLatent = totalValue - totalCost;
        pnlPct = pmc > 0 ? ((mktPrice - pmc) / pmc) * 100 : 0;
        brokerLabel = 'In watchlist PAC (0 quote)';
        if (bpmLots > 0 && trLots > 0) brokerLabel = `BPM (${bpmLots}) + Trade Republic (${trLots.toFixed(2)})`;
        else if (trLots > 0) brokerLabel = `Trade Republic (${trLots.toFixed(2)} quote)`;
        else if (bpmLots > 0) brokerLabel = `BPM (${bpmLots} quote)`;
    }

    const globalDecomposed = getDecomposedGlobalAssets(safePort, safeMarket);
    const totalInvestedGlobal = globalDecomposed.totalInvested || 1;
    const assetWeight = (totalValue / totalInvestedGlobal) * 100;

    // Header updates
    const titleEl = document.getElementById('single-etf-title');
    if (titleEl) titleEl.innerText = meta.name;

    const fidStartIt = fidStartIso.split('-').reverse().join('/');

    // Aggiorna label del pulsante "all" per Fidelity vs ETF vs Challenge Pro
    document.querySelectorAll('.timeframe-btn[data-etf-tf="all"]').forEach(btn => {
        if (assetKey === 'challenge_pro') {
            btn.innerText = 'Da Inizio (25/11/2024)';
        } else if (assetKey.startsWith('fid_')) {
            btn.innerText = `Da Inizio (${fidStartIt})`;
        } else {
            btn.innerText = 'Da Inizio (da Aprile)';
        }
    });

    const catBadge = document.getElementById('single-etf-badge-category');
    if (catBadge) {
        catBadge.innerText = meta.categoryLabel;
        catBadge.style.color = '#c7d2fe';
        catBadge.style.background = 'rgba(99,102,241,0.25)';
        catBadge.style.border = '1px solid rgba(99,102,241,0.45)';
        catBadge.style.fontWeight = '700';
    }

    const brokerBadge = document.getElementById('single-etf-badge-broker');
    if (brokerBadge) {
        brokerBadge.innerText = brokerLabel;
        brokerBadge.style.color = '#6ee7b7';
        brokerBadge.style.background = 'rgba(16,185,129,0.22)';
        brokerBadge.style.border = '1px solid rgba(16,185,129,0.45)';
        brokerBadge.style.fontWeight = '700';
        brokerBadge.style.display = 'inline-block';
    }

    const marketUrl = getMarketUrl(isin, assetKey);
    const isChp = assetKey === 'challenge_pro';
    const isFid = assetKey.startsWith('fid_');

    const subtitleEl = document.getElementById('single-etf-subtitle');
    if (subtitleEl) {
        if (isChp) {
            subtitleEl.innerHTML = `
                <span>Polizza: <strong>Darta Challenge Pro (Multiramo)</strong></span>
                <span> · Data Inizio: <strong>25/11/2024</strong> · Capitale Iniziale: <strong>€ 29.893,08</strong> (Nom. € 30.000) · Valutazioni Manuali Aggiornabili</span>
            `;
        } else {
            const fidExtra = isFid
                ? (fidStartIso !== '2022-05-09'
                    ? ` · Switch: ${fidStartIt} · Giroconto: ${formatEuro(totalCost)}`
                    : ' · Data Inizio: 09/05/2022 · Iniziale: ~4.000 € nom.')
                : '';
            subtitleEl.innerHTML = `
                <span>ISIN: </span>
                <a href="${marketUrl}" target="_blank" rel="noopener noreferrer" class="isin-market-link" title="Vedi andamento e quotazione in tempo reale (${isin})">
                    🌐 ${isin} ↗
                </a>
                <span> · Ticker Borsa: <strong>${meta.ticker}</strong> · Valuta: EUR${fidExtra}</span>
            `;
        }
        subtitleEl.style.color = '#cbd5e1';
        subtitleEl.style.fontSize = '0.85rem';
    }

    const justetfLink = document.getElementById('single-etf-justetf-link');
    if (justetfLink) {
        if (isChp) {
            justetfLink.href = '#';
            justetfLink.removeAttribute('target');
            justetfLink.removeAttribute('rel');
            justetfLink.onclick = (e) => { e.preventDefault(); openAllianzQuickUpdateModal('challenge_pro'); };
            justetfLink.innerHTML = '✏️ Aggiorna Valore Polizza ↗';
            justetfLink.title = 'Aggiorna il controvalore della polizza Challenge Pro';
        } else if (isFid) {
            justetfLink.onclick = null;
            justetfLink.target = '_blank';
            justetfLink.rel = 'noopener noreferrer';
            justetfLink.href = marketUrl;
            justetfLink.innerHTML = '🌐 Scheda Mercato / FT Tearsheet ↗';
            justetfLink.title = 'Vedi andamento live del fondo su Financial Times / Morningstar';
        } else if (isin.startsWith('IT000')) {
            justetfLink.onclick = null;
            justetfLink.target = '_blank';
            justetfLink.rel = 'noopener noreferrer';
            justetfLink.href = marketUrl;
            justetfLink.innerHTML = '🏛️ Borsa Italiana MOT ↗';
            justetfLink.title = 'Vedi scheda e quotazione reale su Borsa Italiana MOT';
        } else {
            justetfLink.onclick = null;
            justetfLink.target = '_blank';
            justetfLink.rel = 'noopener noreferrer';
            justetfLink.href = marketUrl;
            justetfLink.innerHTML = '🔍 Scheda Completa JustETF ↗';
            justetfLink.title = 'Vedi scheda completa e benchmark su JustETF';
        }
    }

    const tableNameEl = document.getElementById('single-etf-table-name');
    if (tableNameEl) tableNameEl.innerText = meta.name;

    // Popola e gestisce il selettore del mese specifico per la vista 1 Mese
    const monthSelectEl = document.getElementById('single-etf-month-select');
    const monthTableSelectEl = document.getElementById('single-etf-table-month-select');
    const availableMonths = buildAvailableMonths();

    const monthOptions = availableMonths.map(m => 
        `<option value="${m.value}" ${m.value === selectedSingleEtfMonth ? 'selected' : ''} style="background:#1e293b; color:#fff;">${m.label}</option>`
    ).join('');

    if (monthSelectEl) monthSelectEl.innerHTML = monthOptions;
    if (monthTableSelectEl) monthTableSelectEl.innerHTML = monthOptions;

    const monthLabelsMap = buildMonthLabelsMap();
    const currentMonthLabel = monthLabelsMap[selectedSingleEtfMonth] || '1 Mese';

    const tfLabels = { 
        '1m': currentMonthLabel, 
        '3m': '3 Mesi', 
        '6m': '6 Mesi', 
        '1y': '12 Mesi',
        'all': assetKey.startsWith('fid_') ? `Da Inizio (${fidStartIt})` : 'Da Inizio (da Aprile)' 
    };
    const chartBadge = document.getElementById('single-etf-chart-badge');
    if (chartBadge) chartBadge.innerText = `Periodo: ${tfLabels[timeframe] || timeframe}`;

    // Fetch historical data (scarica lo storico completo per garantire che tutte le card abbiano dati coerenti)
    const isSpecificMonth = (timeframe === '1m' && selectedSingleEtfMonth && selectedSingleEtfMonth !== 'current');
    const fetchTf = isSpecificMonth ? 'all' : timeframe;
    const histData = await fetchHistoricalPrices(fetchTf);
    const allData = await fetchHistoricalPrices('all');
    const etfHist = histData?.data?.[isin];
    const personalPerf = getAssetPersonalPerformance(assetKey, timeframe, isSpecificMonth ? histData : (allData || histData));
    const brokerPmcInfo = formatBrokerPmcBreakdown(assetKey, safePort);

    // Calcola metriche di rischio reali (Max Drawdown & Volatilità Annua) sulla serie giornaliera completa nel periodo
    const validIndicesForRisk = [];
    if (etfHist?.dates && etfHist?.prices && etfHist.dates.length > 0) {
        let rStartStr = assetKey.startsWith('fid_') ? fidStartIso : PORTFOLIO_INCEPTION_DATE;
        let rEndStr = '9999-12-31';
        if (isSpecificMonth) {
            const parts = selectedSingleEtfMonth.split('-');
            const y = parseInt(parts[0], 10);
            const m = parseInt(parts[1], 10);
            const lastDay = new Date(y, m, 0).getDate();
            rStartStr = `${selectedSingleEtfMonth}-01`;
            rEndStr = `${selectedSingleEtfMonth}-${String(lastDay).padStart(2, '0')}T23:59:59`;
        }
        etfHist.dates.forEach((d, idx) => {
            if (d >= rStartStr && d <= rEndStr) validIndicesForRisk.push(idx);
        });
    }
    const dailyPeriodPrices = validIndicesForRisk.map(i => etfHist.prices[i]);
    const etfRisk = calculateRiskMetrics(dailyPeriodPrices);

    // ═══ Update Chart Mode Selector Buttons ═══
    document.querySelectorAll('#single-etf-chart-mode-selector .timeframe-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.chartMode === currentSingleChartMode);
    });

    // ═══ KPI GRID DEL SINGOLO ETF (CENTRATO SU AVANZAMENTO PERSONALE) ═══
    const kpiGrid = document.getElementById('single-etf-kpi-grid');
    if (kpiGrid) {
        const plSign = personalPerf.totalPnl >= 0 ? '+' : '';
        const plClass = personalPerf.totalPnl >= 0 ? '#34d399' : '#f87171';
        const gainSign = personalPerf.periodGainEuro >= 0 ? '+' : '';
        const gainClass = personalPerf.periodGainEuro >= 0 ? '#34d399' : '#f87171';
        const mktSign = personalPerf.marketReturn >= 0 ? '+' : '';
        const mktClass = personalPerf.marketReturn >= 0 ? '#34d399' : '#f87171';
        const etfDdStr = etfRisk.maxDrawdownPct !== null ? `${etfRisk.maxDrawdownPct.toFixed(2)}%` : 'N/D';
        const etfVolStr = etfRisk.annualizedVolPct !== null ? `${etfRisk.annualizedVolPct.toFixed(1)}%` : 'N/D';

        kpiGrid.innerHTML = `
            <div class="stat-card">
                <div>
                    <span class="stat-label">TUO CONTROVALORE ATTUALE</span>
                    <div class="stat-value" style="color:#a5b4fc;">
                        ${formatEuro(personalPerf.currentValue)}
                    </div>
                </div>
                <div style="margin-top:auto; padding-top:6px; font-size:0.82rem; color:#cbd5e1; line-height:1.4;">
                    <strong style="color:#ffffff;">${personalPerf.currentLots.toLocaleString('it-IT', { maximumFractionDigits: 3 })}</strong> quote possedute 
                    <span style="display:inline-block; margin-left:4px; padding:2px 8px; background:rgba(99,102,241,0.22); color:#c7d2fe; border:1px solid rgba(99,102,241,0.4); border-radius:6px; font-size:0.75rem; font-weight:700;">${assetWeight.toFixed(1)}% ptf</span>
                </div>
            </div>

            <div class="stat-card">
                <div>
                    <span class="stat-label">${brokerPmcInfo.isMultiBroker ? 'TUO CAPITALE (PMC GLOBALE)' : 'TUO CAPITALE VERSATO (PMC)'}</span>
                    <div class="stat-value" style="color:#ffffff;">
                        ${formatEuro(personalPerf.currentCost)}
                    </div>
                </div>
                <div style="margin-top:auto; padding-top:6px; font-size:0.82rem; color:#cbd5e1; line-height:1.4;">
                    PMC globale: <strong style="color:#ffffff;">${personalPerf.pmc > 0 ? '€' + personalPerf.pmc.toFixed(2) : 'N/A'}</strong>
                    ${brokerPmcInfo.isMultiBroker ? `<span style="display:block; margin-top:4px; padding:4px 7px; background:rgba(99,102,241,0.12); border:1px solid rgba(99,102,241,0.28); border-radius:6px; font-size:0.7rem; line-height:1.35;">${brokerPmcInfo.htmlCompact}</span>` : ''}
                    <span style="display:block; color:#94a3b8; font-size:0.75rem; margin-top:3px;">(Prezzo borsa: €${personalPerf.currentPrice.toFixed(2)})</span>
                </div>
            </div>

            <div class="stat-card">
                <div>
                    <span class="stat-label">TUO GUADAGNO TOTALE (VS PMC)</span>
                    <div class="stat-value" style="color:${plClass};">
                        ${personalPerf.hasPosition ? `${plSign}${formatEuro(personalPerf.totalPnl)}` : '€0,00'}
                    </div>
                </div>
                <div style="margin-top:auto; padding-top:6px; font-size:0.84rem; font-weight:700; color:${plClass}; font-family:var(--mono); line-height:1.4;">
                    ${personalPerf.hasPosition ? `${plSign}${personalPerf.totalPnlPct.toFixed(2)}% vs costo medio${personalPerf.cagr ? ` · <span style="color:#38bdf8;">CAGR: ${personalPerf.cagr >= 0 ? '+' : ''}${personalPerf.cagr.toFixed(1)}%/anno</span>` : ''}` : 'Pronto per PAC'}
                </div>
            </div>

            <div class="stat-card">
                <div>
                    <span class="stat-label">TUO AVANZAMENTO (${tfLabels[timeframe] || timeframe})</span>
                    <div class="stat-value" style="color:${gainClass};">
                        ${personalPerf.hasPosition ? `${gainSign}${formatEuro(personalPerf.periodGainEuro)}` : '€0,00'}
                    </div>
                    <div style="font-size:0.84rem; font-weight:700; color:${gainClass}; font-family:var(--mono); line-height:1.4;">
                        ${personalPerf.hasPosition ? `${gainSign}${personalPerf.periodReturnPct.toFixed(2)}% sul cap. impiegato` : 'Nessuna quota posseduta'}
                    </div>
                </div>
                <div style="margin-top:auto; padding-top:6px; font-size:0.72rem; color:#94a3b8; line-height:1.3; background:rgba(255,255,255,0.04); padding:5px 8px; border-radius:6px; border-left:3px solid #818cf8; width:100%;">
                    💡 <em>Valore Attuale - Inizio - PAC</em>. Performance netta (Dietz).
                </div>
            </div>

            <div class="stat-card">
                <div>
                    <span class="stat-label">DINAMICA PAC &amp; PMC (${tfLabels[timeframe] || timeframe})</span>
                    <div class="stat-value" style="color:#60a5fa;">
                        ${personalPerf.periodDeposits > 0 ? `+${formatEuro(personalPerf.periodDeposits)}` : 'Nessun PAC'}
                    </div>
                </div>
                <div style="margin-top:auto; padding-top:6px; font-size:0.78rem; color:#cbd5e1; line-height:1.4;">
                    ${personalPerf.periodDeposits > 0 
                        ? `<strong style="color:#ffffff;">+${personalPerf.periodLotsAdded.toFixed(3)}</strong> q. @ €${personalPerf.periodAvgPacPrice.toFixed(2)} <span style="display:block; color:#94a3b8; font-size:0.75rem; margin-top:2px;">PMC ${personalPerf.pmcDelta >= 0 ? '▲ +' : '▼ -'}€${Math.abs(personalPerf.pmcDelta).toFixed(3)}</span>` 
                        : `PMC stabile a €${personalPerf.pmc.toFixed(2)} <span style="display:block; color:#94a3b8; font-size:0.75rem; margin-top:2px;">(Borsa: €${personalPerf.currentPrice.toFixed(2)})</span>`}
                </div>
            </div>

            <div class="stat-card">
                <div>
                    <span class="stat-label">PREZZO VS PMC &amp; RISCHIO (${tfLabels[timeframe] || timeframe})</span>
                    <div class="stat-value" style="color:${personalPerf.currentPrice >= personalPerf.pmc ? '#34d399' : '#f87171'};">
                        ${personalPerf.pmc > 0 ? `${personalPerf.currentPrice >= personalPerf.pmc ? '+' : ''}${(((personalPerf.currentPrice - personalPerf.pmc) / personalPerf.pmc) * 100).toFixed(2)}%` : 'N/A'}
                    </div>
                </div>
                <div style="margin-top:auto; padding-top:6px; display:flex; flex-direction:column; gap:6px;">
                    <div style="display:flex; justify-content:space-between; gap:6px; font-size:0.72rem; font-family:var(--mono); background:rgba(0,0,0,0.28); padding:5px 8px; border-radius:6px; border:1px solid rgba(255,255,255,0.06);">
                        <span style="color:#94a3b8;">Max DD: <strong style="color:${etfRisk.maxDrawdownPct !== null && etfRisk.maxDrawdownPct < -8 ? '#f87171' : '#f59e0b'};">${etfDdStr}</strong></span>
                        <span style="color:#94a3b8;">Vol. Ann: <strong style="color:#38bdf8;">${etfVolStr}</strong></span>
                    </div>
                    <span style="display:inline-block; padding:4px 10px; border-radius:20px; font-size:0.74rem; font-weight:700; background:rgba(16,185,129,0.22); color:#34d399; border:1px solid rgba(16,185,129,0.45); letter-spacing:0.2px; text-align:center;">
                        ${meta.advisorSignal.split('(')[0].trim()}
                    </span>
                </div>
            </div>
        `;
    }

    // ═══ BOX RENDIMENTI MULTI-PERIODI (TUO RENDIMENTO VS BORSA) ═══
    const returnsStrip = document.getElementById('single-etf-returns-strip');
    if (returnsStrip) {
        const periods = ['1m', '3m', '6m', '1y', 'all'];
        const pLabels = { 
            '1m': currentMonthLabel, 
            '3m': '3 Mesi', 
            '6m': '6 Mesi', 
            '1y': '12 Mesi',
            'all': assetKey.startsWith('fid_') ? `Da Inizio (${fidStartIt})` : 'Da Inizio (da Aprile)' 
        };
        
        returnsStrip.innerHTML = periods.map(p => {
            const pPerf = getAssetPersonalPerformance(assetKey, p, allData || histData);
            const isCurrent = p === timeframe;
            const borderStyle = isCurrent 
                ? 'border: 2px solid #818cf8; background: rgba(99,102,241,0.24); box-shadow: 0 4px 18px rgba(99,102,241,0.3); transform: translateY(-1px);' 
                : 'border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.04); cursor: pointer;';
            const gainSign = pPerf.periodGainEuro >= 0 ? '+' : '';
            const gainColor = pPerf.periodGainEuro >= 0 ? '#34d399' : '#f87171';
            const mktSign = pPerf.marketReturn >= 0 ? '+' : '';

            return `
                <div data-clickable-etf-tf="${p}" style="padding:16px 14px; border-radius:12px; ${borderStyle} transition:all 0.2s;" title="Clicca per visualizzare a ${pLabels[p]}">
                    <span style="font-size:0.78rem; color:#cbd5e1; font-weight:700; display:block;">${pLabels[p]}</span>
                    <div style="font-size:1.35rem; font-weight:800; color:${gainColor}; font-family:var(--mono); margin-top:6px;">
                        ${pPerf.hasPosition ? `${gainSign}${formatEuro(pPerf.periodGainEuro)}` : '€0,00'}
                    </div>
                    <span style="font-size:0.84rem; font-weight:700; color:${gainColor}; font-family:var(--mono); display:block; margin-top:3px;">
                        ${pPerf.hasPosition ? `Tuo: ${gainSign}${pPerf.periodReturnPct.toFixed(2)}%` : '0 quote'}
                    </span>
                    ${p === 'all' && pPerf.cagr ? `<span style="font-size:0.75rem; color:#38bdf8; font-weight:700; display:block; margin-top:2px;">CAGR: ${pPerf.cagr >= 0 ? '+' : ''}${pPerf.cagr.toFixed(1)}%/a</span>` : ''}
                    <span style="font-size:0.75rem; color:#94a3b8; display:block; margin-top:4px;">
                        Borsa: <strong style="color:#ffffff;">${mktSign}${pPerf.marketReturn.toFixed(2)}%</strong>
                    </span>
                    ${isCurrent ? '<span style="font-size:0.7rem; color:#c7d2fe; font-weight:800; display:inline-block; margin-top:6px; background:rgba(99,102,241,0.35); padding:2px 8px; border-radius:4px;">● VISUALIZZATO</span>' : '<span style="font-size:0.68rem; color:#94a3b8; display:block; margin-top:6px;">👆 Clicca per grafico</span>'}
                </div>
            `;
        }).join('');
    }

    // ═══ GRAFICO EVOLUZIONE PERSONALE & BORSA ═══
    const chartCanvas = document.getElementById('singleEtfPriceChart');
    if (chartCanvas && typeof Chart !== 'undefined') {
        destroyChart('singleEtfPriceChart');

        const titleEl = document.getElementById('single-etf-chart-title');
        const subtitleEl = document.getElementById('single-etf-chart-subtitle');

        let labels = [];
        let sampledDatesRaw = [];
        let sampledPrices = [];

        if (etfHist?.dates && etfHist?.prices && etfHist.dates.length > 0) {
            const validIndices = [];
            let mStartStr = assetKey.startsWith('fid_') ? fidStartIso : PORTFOLIO_INCEPTION_DATE;
            let mEndStr = '9999-12-31';

            if (isSpecificMonth) {
                const parts = selectedSingleEtfMonth.split('-');
                const y = parseInt(parts[0], 10);
                const m = parseInt(parts[1], 10);
                const lastDay = new Date(y, m, 0).getDate();
                mStartStr = `${selectedSingleEtfMonth}-01`;
                mEndStr = `${selectedSingleEtfMonth}-${String(lastDay).padStart(2, '0')}T23:59:59`;
            }

            etfHist.dates.forEach((d, idx) => {
                if (d >= mStartStr && d <= mEndStr) {
                    validIndices.push(idx);
                }
            });

            const maxPoints = 70;
            const step = Math.max(1, Math.floor(validIndices.length / maxPoints));
            
            validIndices.forEach((origIdx, stepIdx) => {
                if (stepIdx % step === 0 || stepIdx === validIndices.length - 1) {
                    const d = etfHist.dates[origIdx];
                    const dt = new Date(d);
                    labels.push(dt.toLocaleDateString('it-IT', { day: '2-digit', month: 'short' }));
                    sampledDatesRaw.push(d);
                    sampledPrices.push(etfHist.prices[origIdx]);
                }
            });
        }

        if (labels.length === 0) {
            labels = ['Inizio', 'Attuale'];
            sampledDatesRaw = [new Date().toISOString(), new Date().toISOString()];
            sampledPrices = [mktPrice, mktPrice];
        }

        const chartFont = { family: 'Inter', size: 11 };
        const darkGrid = { color: 'rgba(255, 255, 255, 0.06)' };
        const textDim = '#94a3b8';

        let datasets = [];
        let yAxisCallback = v => '€' + v.toLocaleString('it-IT');
        let tooltipCallback = null;

        if (currentSingleChartMode === 'wealth') {
            if (titleEl) titleEl.innerText = `Evoluzione del Tuo Controvalore (€) vs Capitale Versato (${meta.name.split('(')[0]})`;
            if (subtitleEl) subtitleEl.innerText = `Mostra la crescita effettiva del tuo capitale in euro nel tempo e l'incremento generato dai PAC eseguiti`;

            const positionValues = [];
            const capitalInvestedLine = [];

            sampledDatesRaw.forEach((dStr, idx) => {
                const pos = getAssetPositionAtDate(assetKey, dStr);
                const p = sampledPrices[idx];
                positionValues.push(Math.round(pos.lots * p * 100) / 100);
                capitalInvestedLine.push(Math.round(pos.capitalInvested * 100) / 100);
            });

            datasets = [
                {
                    label: 'Tuo Controvalore di Mercato (€)',
                    data: positionValues,
                    borderColor: '#6366f1',
                    backgroundColor: 'rgba(99, 102, 241, 0.15)',
                    fill: true,
                    tension: 0.25,
                    pointRadius: labels.length > 35 ? 0 : 3,
                    pointHoverRadius: 6,
                    borderWidth: 2.5
                },
                {
                    label: 'Tuo Capitale Effettivamente Versato (€)',
                    data: capitalInvestedLine,
                    borderColor: '#f59e0b',
                    backgroundColor: 'transparent',
                    borderDash: [5, 4],
                    stepped: true,
                    fill: false,
                    tension: 0,
                    pointRadius: 0,
                    pointHoverRadius: 0,
                    borderWidth: 2
                }
            ];

            yAxisCallback = v => '€ ' + v.toLocaleString('it-IT');
            tooltipCallback = ctx => {
                const dIdx = ctx.dataIndex;
                const dStr = sampledDatesRaw[dIdx];
                const pos = getAssetPositionAtDate(assetKey, dStr);
                const p = sampledPrices[dIdx];
                const val = pos.lots * p;
                const cost = pos.capitalInvested;
                const pnl = val - cost;
                const pnlPct = cost > 0 ? (pnl / cost) * 100 : 0;
                const s = pnl >= 0 ? '+' : '';
                if (ctx.datasetIndex === 0) {
                    return ` Tuo Controvalore: ${formatEuro(val)} (${s}${formatEuro(pnl)} / ${s}${pnlPct.toFixed(2)}% vs PMC)`;
                } else {
                    return ` Capitale Versato: ${formatEuro(cost)} (${pos.lots.toLocaleString('it-IT', {maximumFractionDigits:3})} quote @ PMC €${pos.pmc.toFixed(2)})`;
                }
            };
        } else if (currentSingleChartMode === 'performance') {
            if (titleEl) titleEl.innerText = `Rendimento % del Tuo Capitale vs Indice di Borsa`;
            if (subtitleEl) subtitleEl.innerText = `Confronto diretto fra la redditività percentuale dei tuoi versamenti e la performance pura del mercato`;

            const firstP = sampledPrices[0] || 1;
            const personalPctLine = [];
            const marketPctLine = [];

            sampledDatesRaw.forEach((dStr, idx) => {
                const p = sampledPrices[idx];
                const mktPct = ((p - firstP) / firstP) * 100;
                marketPctLine.push(Math.round(mktPct * 100) / 100);

                const pos = getAssetPositionAtDate(assetKey, dStr);
                const curVal = pos.lots * p;
                const curCost = pos.capitalInvested;
                const pnl = curVal - curCost;
                const pnlPct = curCost > 0 ? (pnl / curCost) * 100 : 0;
                personalPctLine.push(Math.round(pnlPct * 100) / 100);
            });

            datasets = [
                {
                    label: 'Tuo Rendimento vs PMC (%)',
                    data: personalPctLine,
                    borderColor: '#10b981',
                    backgroundColor: 'rgba(16, 185, 129, 0.12)',
                    fill: true,
                    tension: 0.25,
                    pointRadius: labels.length > 35 ? 0 : 3,
                    borderWidth: 2.5
                },
                {
                    label: 'Performance Indice Borsa nel Periodo (%)',
                    data: marketPctLine,
                    borderColor: '#06b6d4',
                    backgroundColor: 'transparent',
                    borderDash: [5, 4],
                    fill: false,
                    tension: 0.25,
                    pointRadius: 0,
                    borderWidth: 2
                }
            ];

            yAxisCallback = v => (v >= 0 ? '+' : '') + v.toFixed(1) + '%';
            tooltipCallback = ctx => {
                const dIdx = ctx.dataIndex;
                const dStr = sampledDatesRaw[dIdx];
                const pos = getAssetPositionAtDate(assetKey, dStr);
                const p = sampledPrices[dIdx];
                if (ctx.datasetIndex === 0) {
                    const s = ctx.raw >= 0 ? '+' : '';
                    return ` Tuo Rendimento vs PMC: ${s}${ctx.raw.toFixed(2)}% (Prezzo €${p.toFixed(2)} vs PMC €${pos.pmc.toFixed(2)})`;
                } else {
                    const s = ctx.raw >= 0 ? '+' : '';
                    return ` Performance Borsa: ${s}${ctx.raw.toFixed(2)}%`;
                }
            };
        } else {
            // mode === 'price'
            if (titleEl) titleEl.innerText = `Prezzo di Borsa vs Tuo PMC Ponderato Storico (€/quota)`;
            if (subtitleEl) subtitleEl.innerText = `La linea arancione si aggiorna dinamicamente con ogni acquisto PAC riflettendo il nuovo PMC ponderato`;

            const pmcLine = sampledDatesRaw.map(dStr => {
                const pos = getAssetPositionAtDate(assetKey, dStr);
                return pos.pmc > 0 ? Math.round(pos.pmc * 100) / 100 : null;
            });

            datasets = [
                {
                    label: `Prezzo di Borsa (${meta.ticker})`,
                    data: sampledPrices.map(p => Math.round(p * 100) / 100),
                    borderColor: '#6366f1',
                    backgroundColor: 'rgba(99, 102, 241, 0.12)',
                    fill: true,
                    tension: 0.25,
                    pointRadius: labels.length > 35 ? 0 : 3,
                    borderWidth: 2.5
                },
                {
                    label: `Tuo PMC Ponderato Storico (€/quota)`,
                    data: pmcLine,
                    borderColor: '#f59e0b',
                    backgroundColor: 'transparent',
                    borderDash: [6, 4],
                    fill: false,
                    tension: 0,
                    pointRadius: 0,
                    borderWidth: 2.5
                }
            ];

            yAxisCallback = v => '€' + v.toFixed(2);
            tooltipCallback = ctx => {
                const dIdx = ctx.dataIndex;
                const dStr = sampledDatesRaw[dIdx];
                const pos = getAssetPositionAtDate(assetKey, dStr);
                const val = ctx.raw;
                if (ctx.datasetIndex === 0 && pos.pmc > 0) {
                    const diffPct = (((val - pos.pmc) / pos.pmc) * 100).toFixed(2);
                    const s = parseFloat(diffPct) >= 0 ? '+' : '';
                    return ` Prezzo Borsa: €${val.toFixed(2)} (${s}${diffPct}% vs Tuo PMC di allora €${pos.pmc.toFixed(2)})`;
                } else if (ctx.datasetIndex === 1) {
                    return ` Tuo PMC Ponderato: €${val.toFixed(2)} (${pos.lots.toLocaleString('it-IT', {maximumFractionDigits:3})} quote)`;
                }
                return ` ${ctx.dataset.label}: €${val.toFixed(2)}`;
            };
        }

        chartInstances['singleEtfPriceChart'] = new Chart(chartCanvas, {
            type: 'line',
            data: { labels, datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { intersect: false, mode: 'index' },
                scales: {
                    x: { grid: darkGrid, ticks: { color: textDim, font: chartFont, maxTicksLimit: 12 } },
                    y: {
                        grid: darkGrid,
                        ticks: { color: textDim, font: chartFont, callback: yAxisCallback }
                    }
                },
                plugins: {
                    legend: { position: 'bottom', labels: { color: '#e2e8f0', font: chartFont, usePointStyle: true } },
                    tooltip: { callbacks: { label: tooltipCallback } }
                }
            }
        });
    }

    // ═══ TABELLA STORICO MENSILE DELL'ETF / VALUTAZIONI (CONTABILITÀ PERSONALE CORRELATA AL PMC) ═══
    const tbody = document.getElementById('single-etf-monthly-tbody');
    if (tbody) {
        tbody.innerHTML = '';
        if (assetKey === 'challenge_pro') {
            const thead = document.querySelector('#single-etf-monthly-table thead');
            if (thead) {
                thead.innerHTML = `
                    <tr>
                        <th>Data Rilevazione</th>
                        <th>Valore Inserito (€)</th>
                        <th>Capitale Versato (€)</th>
                        <th>Guadagno Assoluto (€)</th>
                        <th>Rendimento Cumulato (%)</th>
                        <th>Variazione vs Rilev. Prec.</th>
                        <th>Note / Causale Inserimento</th>
                        <th>Azioni</th>
                    </tr>
                `;
            }
            const chpHistory = safePort.allianz?.challenge_pro?.history || [
                { date: "2024-11-25", value: 30000.00, invested: 29893.08, notes: "Sottoscrizione Iniziale Polizza" },
                { date: "2025-06-30", value: 32450.00, invested: 29893.08, notes: "Rivalutazione Semestrale 2025" },
                { date: "2025-12-31", value: 34680.00, invested: 29893.08, notes: "Rendiconto Annuale 2025" },
                { date: "2026-06-30", value: 35900.00, invested: 29893.08, notes: "Rivalutazione Giugno 2026" },
                { date: "2026-10-25", value: Number(safePort.allianz?.challenge_pro?.totalValue) || 36824.09, invested: 29893.08, notes: "Estratto Conto Aggiornato" }
            ];
            const sortedChp = [...chpHistory].sort((a, b) => new Date(b.date) - new Date(a.date));
            sortedChp.forEach((entry, idx) => {
                const prevEntry = sortedChp[idx + 1];
                const dt = new Date(entry.date);
                const dtStr = dt.toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric' });
                const inv = entry.invested || 29893.08;
                const gain = entry.value - inv;
                const gainPct = inv > 0 ? (gain / inv) * 100 : 0;
                let stepPct = 0;
                if (prevEntry && prevEntry.value > 0) {
                    stepPct = ((entry.value - prevEntry.value) / prevEntry.value) * 100;
                }
                const sign = gain >= 0 ? '+' : '';
                const color = gain >= 0 ? '#10b981' : '#ef4444';
                const stepSign = stepPct >= 0 ? '+' : '';
                const stepColor = stepPct >= 0 ? '#10b981' : '#ef4444';

                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td style="font-weight:700; color:#fff;">📅 ${dtStr}</td>
                    <td style="font-family:var(--mono); color:#a5b4fc; font-weight:800; font-size:1rem;">${formatEuro(entry.value)}</td>
                    <td style="font-family:var(--mono); color:var(--text-muted);">${formatEuro(inv)}</td>
                    <td style="font-family:var(--mono); color:${color}; font-weight:700;">${sign}${formatEuro(gain)}</td>
                    <td style="font-family:var(--mono); color:${color}; font-weight:800;">${sign}${gainPct.toFixed(2)}%</td>
                    <td style="font-family:var(--mono); color:${stepColor}; font-weight:700;">
                        ${prevEntry ? `${stepSign}${stepPct.toFixed(2)}%` : '<span style="color:var(--text-dim);">Baseline Iniziale</span>'}
                    </td>
                    <td style="font-size:0.85rem; color:#cbd5e1;">${entry.notes || 'Aggiornamento periodico'}</td>
                    <td>
                        <button onclick="openAllianzQuickUpdateModal('challenge_pro')" style="padding:4px 10px; font-size:0.75rem; font-weight:700; background:rgba(14,165,233,0.15); color:#38bdf8; border:1px solid rgba(14,165,233,0.3); border-radius:6px; cursor:pointer;">
                            ✏️ Modifica
                        </button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
            return;
        }

        // Restore standard ETF table headers
        const thead = document.querySelector('#single-etf-monthly-table thead');
        if (thead) {
            thead.innerHTML = `
                <tr>
                    <th>Mese</th>
                    <th>Quote &amp; PMC Iniziale</th>
                    <th>Acquisto PAC Mese</th>
                    <th>Quote &amp; Nuovo PMC</th>
                    <th style="color:#818cf8;">Prezzo Borsa Inizio</th>
                    <th style="color:#6366f1;">Prezzo Borsa Fine</th>
                    <th>Valore Inizio Mese</th>
                    <th>Valore Fine Mese</th>
                    <th>Guadagno Mese (€)</th>
                    <th>Rendimento Mese (%)</th>
                    <th>P&amp;L vs PMC Fine Mese</th>
                </tr>
            `;
        }

        const fullHistData = (timeframe === 'all') ? histData : await fetchHistoricalPrices('all');
        const fullEtfHist = fullHistData?.data?.[isin] || etfHist;
        
        // Costruisci mappa prezzi mensili dallo storico reale
        const monthsMap = {};
        if (fullEtfHist?.dates && fullEtfHist?.prices && fullEtfHist.dates.length > 0) {
            fullEtfHist.dates.forEach((dStr, i) => {
                const mKey = dStr.substring(0, 7);
                if (mKey < '2026-04') return; // Inizio contabilità portafoglio ad Aprile 2026
                const p = fullEtfHist.prices[i];
                if (!monthsMap[mKey]) {
                    monthsMap[mKey] = { prices: [], dates: [] };
                }
                monthsMap[mKey].prices.push(p);
                monthsMap[mKey].dates.push(dStr);
            });
        }

        // Mesi da visualizzare da Aprile 2026 al mese corrente
        const activeMonths = buildActiveMonthKeys();
        
        activeMonths.forEach(mKey => {
            const mData = monthsMap[mKey];
            const [y, m] = mKey.split('-');
            const dObj = new Date(parseInt(y), parseInt(m) - 1, 1);
            const monthName = dObj.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
            
            const hasMarketQuotes = mData && mData.prices && mData.prices.length > 0;
            const dStart = hasMarketQuotes ? mData.dates[0] : `${mKey}-01`;
            const dEnd = hasMarketQuotes ? mData.dates[mData.dates.length - 1] : `${mKey}-28`;
            const openP = hasMarketQuotes ? mData.prices[0] : null;
            const closeP = hasMarketQuotes ? mData.prices[mData.prices.length - 1] : null;

            const posStart = getAssetPositionAtDate(assetKey, dStart);
            const valStart = (openP !== null) ? posStart.lots * openP : 0;

            // PAC eseguiti su questo asset in questo mese
            let pacThisMonth = 0;
            let pacLotsThisMonth = 0;
            let pacPrices = [];
            const historyList = portfolioData?.history || [];
            historyList.forEach(tx => {
                if (tx.date && tx.date.startsWith(mKey) && tx.split && tx.split[assetKey]) {
                    const amt = parseFloat(tx.split[assetKey].amount || 0);
                    const l = parseFloat(tx.split[assetKey].lots || 0);
                    const pr = parseFloat(tx.split[assetKey].price || 0) || (l > 0 ? amt / l : 0);
                    pacThisMonth += amt;
                    pacLotsThisMonth += l;
                    if (pr > 0) pacPrices.push(pr);
                }
            });

            const posEnd = getAssetPositionAtDate(assetKey, dEnd);
            const valEnd = (closeP !== null) ? posEnd.lots * closeP : 0;

            const gainEuro = (openP !== null && closeP !== null) ? (valEnd - valStart - pacThisMonth) : 0;
            const dietzDenom = valStart + (pacThisMonth * 0.5);
            const retPct = (dietzDenom > 0 && openP !== null && closeP !== null) ? (gainEuro / dietzDenom) * 100 : 0;
            const mktRetPct = (openP && closeP) ? ((closeP / openP) - 1) * 100 : 0;

            const pnlEnd = (posEnd.lots > 0 && closeP !== null) ? (valEnd - posEnd.capitalInvested) : 0;
            const pnlEndPct = (posEnd.capitalInvested > 0 && closeP !== null) ? (pnlEnd / posEnd.capitalInvested) * 100 : 0;
            const pmcDiff = posEnd.pmc - posStart.pmc;

            const color = gainEuro >= 0 ? '#10b981' : '#ef4444';
            const sign = gainEuro >= 0 ? '+' : '';
            const pnlColor = pnlEnd >= 0 ? '#10b981' : '#ef4444';
            const pnlSign = pnlEnd >= 0 ? '+' : '';

            const priceColor = mktRetPct >= 0 ? '#10b981' : '#ef4444';
            const priceSign = mktRetPct >= 0 ? '+' : '';
            const tr = document.createElement('tr');
            
            if (hasMarketQuotes) {
                tr.innerHTML = `
                    <td style="font-weight:700; color:#fff; text-transform:capitalize;">${monthName}</td>
                    <td style="font-family:var(--mono);">
                        ${posStart.lots > 0 ? `${posStart.lots.toLocaleString('it-IT', {maximumFractionDigits:2})} q.<br><span style="font-size:0.75rem; color:var(--text-dim);">@ PMC €${posStart.pmc.toFixed(2)}</span>` : '<span style="color:var(--text-dim); font-size:0.8rem;">0 quote</span>'}
                    </td>
                    <td style="font-family:var(--mono); color:#6366f1;">
                        ${pacThisMonth > 0 ? `<strong>+${formatEuro(pacThisMonth)}</strong><br><span style="font-size:0.75rem; color:#818cf8;">+${pacLotsThisMonth.toLocaleString('it-IT', {maximumFractionDigits:3})} q. @ €${(pacPrices[0] || (pacThisMonth / (pacLotsThisMonth || 1))).toFixed(2)}</span>` : '<span style="color:var(--text-dim); font-size:0.8rem;">—</span>'}
                    </td>
                    <td style="font-family:var(--mono);">
                        ${posEnd.lots > 0 ? `<strong style="color:#fff;">${posEnd.lots.toLocaleString('it-IT', {maximumFractionDigits:3})} q.</strong><br><span style="font-size:0.75rem; color:${pacThisMonth > 0 ? '#f59e0b' : 'var(--text-dim)'}; font-weight:700;">PMC €${posEnd.pmc.toFixed(2)}</span> ${pacThisMonth > 0 && Math.abs(pmcDiff) >= 0.001 ? `<span style="font-size:0.68rem; color:${pmcDiff > 0 ? '#ef4444' : '#10b981'}; font-weight:700;">(${pmcDiff > 0 ? '▲ +' : '▼ -'}€${Math.abs(pmcDiff).toFixed(2)})</span>` : ''}` : '<span style="color:var(--text-dim); font-size:0.8rem;">0 quote</span>'}
                    </td>
                    <td style="font-family:var(--mono); color:#818cf8; font-weight:600;">€${openP.toFixed(2)}</td>
                    <td style="font-family:var(--mono); color:#6366f1; font-weight:700;">
                        €${closeP.toFixed(2)}
                        <br><span style="font-size:0.72rem; color:${priceColor}; font-weight:700;">${priceSign}${mktRetPct.toFixed(2)}%</span>
                    </td>
                    <td style="font-family:var(--mono); color:var(--text-muted); font-weight:600;">
                        ${posStart.lots > 0 ? formatEuro(valStart) : '<span style="color:var(--text-dim);">—</span>'}
                    </td>
                    <td style="font-family:var(--mono); color:#fff; font-weight:700;">
                        ${posEnd.lots > 0 ? formatEuro(valEnd) : '—'}
                    </td>
                    <td style="font-weight:700; font-family:var(--mono); color:${color};">
                        ${posEnd.lots > 0 ? `${sign}${formatEuro(gainEuro)}` : '—'}
                    </td>
                    <td>
                        ${posEnd.lots > 0 ? `
                        <span style="background:${retPct >= 0 ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)'}; border:1px solid ${color}; color:${color}; padding:2px 8px; border-radius:6px; font-weight:700; font-family:var(--mono); font-size:0.82rem;">
                            ${sign}${retPct.toFixed(2)}%
                        </span>` : '<span style="color:var(--text-dim); font-size:0.8rem;">—</span>'}
                    </td>
                    <td style="font-family:var(--mono); color:${pnlColor}; font-weight:700; font-size:0.82rem;">
                        ${posEnd.lots > 0 ? `${pnlSign}${formatEuro(pnlEnd)} (${pnlSign}${pnlEndPct.toFixed(2)}%)` : '—'}
                    </td>
                `;
            } else {
                tr.innerHTML = `
                    <td style="font-weight:700; color:#fff; text-transform:capitalize;">${monthName}</td>
                    <td style="font-family:var(--mono); color:var(--text-dim); font-size:0.8rem;">0 quote</td>
                    <td style="font-family:var(--mono); color:var(--text-dim); font-size:0.8rem;">—</td>
                    <td style="font-family:var(--mono); color:var(--text-dim); font-size:0.8rem;">0 quote</td>
                    <td style="font-family:var(--mono); color:var(--text-dim); font-size:0.75rem;">— <span style="font-size:0.7rem; opacity:0.7;">${isin === 'IE000VAHT5T0' && mKey < '2026-08' ? '(Pre-Lancio)' : '(Dati non disp.)'}</span></td>
                    <td style="font-family:var(--mono); color:var(--text-dim); font-size:0.75rem;">— <span style="font-size:0.7rem; opacity:0.7;">${isin === 'IE000VAHT5T0' && mKey < '2026-08' ? '(Lancio Ago 2026)' : '(Dati non disp.)'}</span></td>
                    <td style="font-family:var(--mono); color:var(--text-dim); font-size:0.8rem;">—</td>
                    <td style="font-family:var(--mono); color:var(--text-dim); font-size:0.8rem;">—</td>
                    <td style="font-family:var(--mono); color:var(--text-dim); font-size:0.8rem;">—</td>
                    <td style="font-family:var(--mono); color:var(--text-dim); font-size:0.8rem;">—</td>
                    <td style="font-family:var(--mono); color:var(--text-dim); font-size:0.8rem;">—</td>
                `;
            }
            tbody.appendChild(tr);
        });
    }
}

// Fetch and cache historical data for all held ETF timeframes
async function fetchAllHeldEtfsReturns() {
    const periods = ['1m', '3m', '6m', '1y'];
    let anyUpdated = false;
    for (const period of periods) {
        if (cachedHeldEtfsData[period]) continue;
        try {
            const res = await fetch(`/api/v2/historical-prices?period=${period}`);
            if (res.ok) {
                cachedHeldEtfsData[period] = await res.json();
                
                // Update USER_PORTFOLIO_ETFS_META with real returns
                Object.entries(USER_PORTFOLIO_ETFS_META).forEach(([key, meta]) => {
                    const isinData = cachedHeldEtfsData[period]?.data?.[meta.isin];
                    if (isinData?.summary?.periodReturn !== undefined) {
                        meta.returns[period] = Math.round(isinData.summary.periodReturn * 100) / 100;
                        anyUpdated = true;
                    }
                });
            }
        } catch (e) {
            console.warn(`[fetchAllHeldEtfsReturns] Error fetching ${period}:`, e);
        }
    }
    if (anyUpdated) {
        renderMarketEtfsView(currentMarketCategoryFilter);
    }
}

async function renderHeldEtfsTrendView(timeframe = '3m') {
    currentHeldEtfsTimeframe = timeframe;

    // Popola e gestisce il selettore del mese per l'overview consolidata ETF
    const monthSelectEl = document.getElementById('held-etfs-month-select');
    if (monthSelectEl) {
        const availableMonths = buildAvailableMonths();

        monthSelectEl.innerHTML = availableMonths.map(m => 
            `<option value="${m.value}" ${m.value === selectedSingleEtfMonth ? 'selected' : ''} style="background:#1e293b; color:#fff;">${m.label}</option>`
        ).join('');
    }

    const monthLabelsMap = buildMonthLabelsMap();
    const currentMonthLabel = monthLabelsMap[selectedSingleEtfMonth] || '1 Mese';

    // Update active buttons for all held ETF timeframe selectors (both in section header and inside chart header)
    document.querySelectorAll('.timeframe-btn[data-held-tf]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.heldTf === timeframe);
    });

    const tfBadge = document.getElementById('held-etfs-tf-badge');
    const tfLabels = { '1m': currentMonthLabel, '3m': '3 Mesi', '6m': '6 Mesi', '1y': '12 Mesi', 'all': 'Da Inizio (da Aprile)' };
    if (tfBadge) tfBadge.innerText = `Periodo: ${tfLabels[timeframe] || timeframe}`;

    // Fetch historical data for this timeframe (fetch 'all' if a specific reference month is selected)
    const isSpecificMonthHeld = (timeframe === '1m' && selectedSingleEtfMonth && selectedSingleEtfMonth !== 'current');
    const fetchTf = isSpecificMonthHeld ? 'all' : timeframe;

    if (!cachedHeldEtfsData[fetchTf]) {
        try {
            const res = await fetch(`/api/v2/historical-prices?period=${fetchTf}`);
            if (res.ok) {
                cachedHeldEtfsData[fetchTf] = await res.json();
                
                // Update returns in meta
                Object.entries(USER_PORTFOLIO_ETFS_META).forEach(([key, meta]) => {
                    const isinData = cachedHeldEtfsData[fetchTf]?.data?.[meta.isin];
                    if (isinData?.summary?.periodReturn !== undefined) {
                        meta.returns[fetchTf] = Math.round(isinData.summary.periodReturn * 100) / 100;
                    }
                });
            }
        } catch (e) {
            console.warn('[renderHeldEtfsTrendView] fetch error:', e);
        }
    }

    const allData = await fetchHistoricalPrices('all');
    const histData = cachedHeldEtfsData[fetchTf] || allData;
    const safePort = portfolioData || {};
    const bpmPort = safePort.bpm || {};
    const trPort = safePort.traderepublic || {};
    const safeMarket = currentMarketData || {};
    const isinPrices = safeMarket.isinPrices || {};
    const marketPrices = safeMarket.prices || {};

    // Build ETF data for cards
    const etfList = Object.keys(USER_PORTFOLIO_ETFS_META).map(key => {
        const meta = USER_PORTFOLIO_ETFS_META[key];
        const bpmObj = bpmPort[key] || {};
        const trObj = trPort[key] || {};
        const isin = meta?.isin || bpmObj.isin || trObj.isin;
        const bpmLots = parseFloat(bpmObj.lots || 0);
        const trLots = parseFloat(trObj.lots || 0);
        const totalLots = bpmLots + trLots;
        const bpmPmc = parseFloat(bpmObj.pmc || 0);
        const trPmc = parseFloat(trObj.pmc || 0);
        let pmc = totalLots > 0 ? ((bpmLots * bpmPmc) + (trLots * trPmc)) / totalLots : (bpmPmc || trPmc || 0);
        const rawPrice = isinPrices[isin] || (isin === 'IE000VAHT5T0' || isin === 'IE00VAHT5T0' ? (isinPrices['IE000VAHT5T0'] || isinPrices['IE00VAHT5T0'] || 4.285) : (marketPrices[key] || meta?.basePrice));
        const mktPrice = parseFloat(rawPrice) || meta?.basePrice || 4.285;

        // Get real return from historical data
        const etfHistData = histData?.data?.[isin];
        let periodReturn = meta.returns[timeframe];
        let startPrice = null;
        let endPrice = mktPrice;

        if (etfHistData?.summary) {
            periodReturn = etfHistData.summary.periodReturn;
            startPrice = etfHistData.summary.firstPrice;
            endPrice = etfHistData.summary.lastPrice;
        }

        let plPct = 0;
        if (pmc > 0 && mktPrice > 0) {
            plPct = parseFloat((((mktPrice - pmc) / pmc) * 100).toFixed(2));
        }

        let brokerLabel = totalLots > 0 ? 'In Portafoglio' : 'Non posseduto';
        if (bpmLots > 0 && trLots > 0) brokerLabel = 'BPM + Trade Republic';
        else if (trLots > 0) brokerLabel = 'Trade Republic';
        else if (bpmLots > 0) brokerLabel = 'BPM';

        return {
            key, isin, name: meta.name, ticker: meta.ticker,
            category: meta.category, categoryLabel: meta.categoryLabel,
            assetClass: meta.assetClass, mktPrice, pmc, totalLots,
            plPct, brokerLabel, periodReturn, startPrice, endPrice,
            base100: etfHistData?.base100 || [],
            dates: etfHistData?.dates || [],
            advisorSignal: meta.advisorSignal, advisorColor: meta.advisorColor
        };
    });

    // ═══ Render Tabella Comparativa Rapida (7 ETF) + Cards ETF ═══
    // Mostra i 7 ETF primari di portafoglio: VWCE, VALL, VHYA, ZPRV, ZPRX, AGGH, SGLD
    const primaryKeys = ['equity', 'smallcap', 'dividend', 'scv_us', 'scv_eu', 'bond', 'gold'];
    const etfsToShow = primaryKeys.map(k => etfList.find(e => e.key === k)).filter(Boolean);
    const globalDecomposedHeld = getDecomposedGlobalAssets(safePort, safeMarket);
    const totalInvestedForWeight = globalDecomposedHeld.totalInvested || 1;

    // Intervallo date per calcolo Risk Metrics (Max DD & Volatilità Annua) nel periodo selezionato
    let riskStartHeld = PORTFOLIO_INCEPTION_DATE;
    let riskEndHeld = '9999-12-31';
    if (isSpecificMonthHeld) {
        const parts = selectedSingleEtfMonth.split('-');
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10);
        const lastDay = new Date(y, m, 0).getDate();
        riskStartHeld = `${selectedSingleEtfMonth}-01`;
        riskEndHeld = `${selectedSingleEtfMonth}-${String(lastDay).padStart(2, '0')}T23:59:59`;
    }

    const computeEtfPeriodRisk = (isinCode) => {
        const h = histData?.data?.[isinCode];
        if (!h?.dates || !h?.prices) return { maxDrawdownPct: null, annualizedVolPct: null };
        const pricesInPeriod = [];
        h.dates.forEach((d, idx) => {
            if (d >= riskStartHeld && d <= riskEndHeld) {
                pricesInPeriod.push(h.prices[idx]);
            }
        });
        return calculateRiskMetrics(pricesInPeriod);
    };

    // 1. Popola Tabella Comparativa Compatta 7 ETF
    const compareTbody = document.getElementById('held-etfs-comparison-tbody');
    const ddTh = document.getElementById('held-etfs-compare-dd-th');
    const volTh = document.getElementById('held-etfs-compare-vol-th');
    const tfShortLabel = timeframe === 'all' ? 'Inizio' : (timeframe === '1y' ? '12M' : timeframe.toUpperCase());
    if (ddTh) ddTh.innerText = `Max DD (${tfShortLabel})`;
    if (volTh) volTh.innerText = `Vol. Ann. (${tfShortLabel})`;

    if (compareTbody) {
        const fmtPctCell = (val) => {
            if (val === null || val === undefined || isNaN(val)) return '<span style="color:var(--text-dim);">—</span>';
            const n = parseFloat(val);
            const c = n >= 0 ? '#10b981' : '#ef4444';
            const s = n >= 0 ? '+' : '';
            return `<span style="color:${c}; font-weight:700; font-family:var(--mono);">${s}${n.toFixed(1)}%</span>`;
        };

        compareTbody.innerHTML = etfsToShow.map(etf => {
            const p1m = getAssetPersonalPerformance(etf.key, '1m', cachedHeldEtfsData['1m'] || allData || histData);
            const p3m = getAssetPersonalPerformance(etf.key, '3m', cachedHeldEtfsData['3m'] || allData || histData);
            const p6m = getAssetPersonalPerformance(etf.key, '6m', cachedHeldEtfsData['6m'] || allData || histData);
            const p1y = getAssetPersonalPerformance(etf.key, '1y', cachedHeldEtfsData['1y'] || allData || histData);
            const risk = computeEtfPeriodRisk(etf.isin);
            const brokerPmc = formatBrokerPmcBreakdown(etf.key, safePort);
            const posVal = etf.totalLots * etf.mktPrice;
            const weightPct = (posVal / totalInvestedForWeight) * 100;
            const dotColor = assetThemeColors[etf.key] || '#6366f1';
            const shortTicker = etf.name.split('(')[1]?.replace(')', '') || etf.ticker;
            const ddCell = risk.maxDrawdownPct !== null
                ? `<span style="color:${risk.maxDrawdownPct < -8 ? '#ef4444' : '#f59e0b'}; font-weight:700; font-family:var(--mono);">${risk.maxDrawdownPct.toFixed(1)}%</span>`
                : '<span style="color:var(--text-dim);">—</span>';
            const volCell = risk.annualizedVolPct !== null
                ? `<span style="color:#38bdf8; font-weight:700; font-family:var(--mono);">${risk.annualizedVolPct.toFixed(1)}%</span>`
                : '<span style="color:var(--text-dim);">—</span>';

            return `
                <tr class="etf-compare-row" data-subtab="${etf.key}" style="cursor:pointer; transition:background 0.15s;" title="Clicca per aprire la scheda completa di ${shortTicker}">
                    <td>
                        <div style="display:flex; align-items:center; gap:8px;">
                            <span style="width:9px; height:9px; border-radius:50%; background:${dotColor}; flex-shrink:0;"></span>
                            <div>
                                <div style="font-weight:700; color:#fff; font-size:0.86rem;">${shortTicker} <span style="font-weight:500; font-size:0.72rem; color:var(--text-dim);">· ${etf.brokerLabel}</span></div>
                                ${brokerPmc.isMultiBroker ? `<div style="font-size:0.68rem; color:#94a3b8; margin-top:2px;">${brokerPmc.textCompact}</div>` : ''}
                            </div>
                        </div>
                    </td>
                    <td style="font-family:var(--mono); font-weight:700; color:#fff;">€${parseFloat(etf.mktPrice).toFixed(2)}</td>
                    <td style="font-family:var(--mono); color:#cbd5e1;">${etf.totalLots > 0 && etf.pmc > 0 ? '€' + etf.pmc.toFixed(2) : '<span style="color:var(--text-dim);">—</span>'}</td>
                    <td>${etf.totalLots > 0 && etf.pmc > 0 ? fmtPctCell(etf.plPct) : '<span style="color:var(--text-dim);">—</span>'}</td>
                    <td>${fmtPctCell(p1m.marketReturn)}</td>
                    <td>${fmtPctCell(p3m.marketReturn)}</td>
                    <td>${fmtPctCell(p6m.marketReturn)}</td>
                    <td>${fmtPctCell(p1y.marketReturn)}</td>
                    <td>${ddCell}</td>
                    <td>${volCell}</td>
                    <td style="font-family:var(--mono); font-weight:700; color:${weightPct > 0 ? '#a5b4fc' : 'var(--text-dim)'};">${weightPct > 0 ? weightPct.toFixed(1) + '%' : '0,0%'}</td>
                </tr>
            `;
        }).join('');
    }

    const cardsGrid = document.getElementById('held-etfs-cards-grid');
    if (cardsGrid) {
        cardsGrid.innerHTML = '';

        etfsToShow.forEach(etf => {
            const pPerf = getAssetPersonalPerformance(etf.key, timeframe, histData);
            const brokerPmc = formatBrokerPmcBreakdown(etf.key, safePort);
            const etfRisk = computeEtfPeriodRisk(etf.isin);
            const plSign = pPerf.totalPnl >= 0 ? '+' : '';
            const plColor = pPerf.totalPnl >= 0 ? '#10b981' : '#ef4444';
            const gainSign = pPerf.periodGainEuro >= 0 ? '+' : '';
            const gainColor = pPerf.periodGainEuro >= 0 ? '#10b981' : '#ef4444';
            const mktRetVal = pPerf.marketReturn || 0;
            const mktSign = mktRetVal >= 0 ? '+' : '';
            const mktColor = mktRetVal >= 0 ? '#10b981' : '#ef4444';
            const ddChip = etfRisk.maxDrawdownPct !== null ? `${etfRisk.maxDrawdownPct.toFixed(1)}%` : 'N/D';
            const volChip = etfRisk.annualizedVolPct !== null ? `${etfRisk.annualizedVolPct.toFixed(1)}%` : 'N/D';

            const card = document.createElement('div');
            card.className = 'glass-panel asset-card';
            card.style.padding = '18px';

            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
                    <div>
                        <span class="section-badge" style="background:rgba(99,102,241,0.15); color:#818cf8; border-color:rgba(99,102,241,0.3);">${etf.categoryLabel}</span>
                        <h4 style="font-size:1.05rem; color:#fff; font-weight:700; margin-top:6px;">${etf.name}</h4>
                    </div>
                    ${pPerf.hasPosition ? `<span class="section-badge" style="background:rgba(16,185,129,0.1); color:#10b981; border-color:rgba(16,185,129,0.3); font-size:0.7rem;">${etf.brokerLabel}</span>` : '<span class="section-badge" style="background:rgba(255,255,255,0.06); color:var(--text-dim); font-size:0.7rem;">Target PAC</span>'}
                </div>

                <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:baseline;">
                    <div>
                        <span style="font-size:0.75rem; color:var(--text-dim);">PREZZO BORSA</span>
                        <div style="font-size:1.4rem; font-weight:800; color:#fff; font-family:var(--mono);">€${parseFloat(etf.mktPrice).toFixed(2)}</div>
                    </div>
                    <div style="text-align:right;">
                        <span style="font-size:0.75rem; color:var(--text-dim);">${pPerf.hasPosition ? (brokerPmc.isMultiBroker ? 'PMC GLOBALE' : 'TUO PMC') : 'NON DETENUTO'}</span>
                        <div style="font-size:1.1rem; font-weight:700; color:#fff; font-family:var(--mono);">${pPerf.pmc > 0 ? '€' + pPerf.pmc.toFixed(2) : 'N/A'}</div>
                    </div>
                </div>
                ${brokerPmc.isMultiBroker ? `
                <div style="margin-top:6px; padding:4px 8px; background:rgba(99,102,241,0.1); border:1px solid rgba(99,102,241,0.25); border-radius:6px; font-size:0.69rem; text-align:center;">
                    ${brokerPmc.htmlCompact}
                </div>` : ''}

                ${pPerf.hasPosition ? `
                <div style="margin-top:10px; display:flex; justify-content:space-between; align-items:center; padding:8px 10px; background:rgba(0,0,0,0.2); border-radius:8px; font-size:0.82rem;">
                    <span style="color:var(--text-dim);">Tuo Controvalore Attuale:</span>
                    <strong style="color:#6366f1; font-family:var(--mono);">${formatEuro(pPerf.currentValue)}</strong>
                </div>
                <div style="margin-top:4px; display:flex; justify-content:space-between; align-items:center; padding:6px 10px; font-size:0.78rem;">
                    <span style="color:var(--text-dim);">Guadagno Totale (vs PMC):</span>
                    <strong style="color:${plColor}; font-family:var(--mono);">${plSign}${formatEuro(pPerf.totalPnl)} (${plSign}${pPerf.totalPnlPct.toFixed(2)}%)</strong>
                </div>` : `
                <div style="margin-top:10px; padding:8px 10px; background:rgba(0,0,0,0.2); border-radius:8px; font-size:0.82rem; color:var(--text-dim); text-align:center;">
                    0 quote possedute · Nessun acquisto PAC
                </div>`}

                <!-- Box Tuo Avanzamento Personale nel Periodo (HERO ELEMENT) -->
                <div style="margin-top:10px; padding:12px; background:rgba(99,102,241,0.12); border:1px solid rgba(99,102,241,0.3); border-radius:10px; text-align:center;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                        <span style="font-size:0.68rem; color:#818cf8; font-weight:800; letter-spacing:0.04em;">🏆 TUO AVANZAMENTO (${tfLabels[timeframe] || timeframe})</span>
                        <span style="font-size:0.68rem; color:var(--text-dim); font-weight:600;">Capitale Tuo vs PMC</span>
                    </div>
                    ${pPerf.hasPosition ? `
                    <div style="display:flex; justify-content:center; align-items:baseline; gap:8px; margin-top:2px;">
                        <span style="font-size:1.35rem; font-weight:800; color:${gainColor}; font-family:var(--mono);">
                            ${gainSign}${formatEuro(pPerf.periodGainEuro)}
                        </span>
                        <span style="background:${pPerf.periodReturnPct >= 0 ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)'}; color:${pPerf.periodReturnPct >= 0 ? '#10b981' : '#ef4444'}; border:1px solid ${pPerf.periodReturnPct >= 0 ? '#10b981' : '#ef4444'}; padding:1px 6px; border-radius:6px; font-weight:700; font-size:0.8rem; font-family:var(--mono);">
                            ${gainSign}${pPerf.periodReturnPct.toFixed(2)}%
                        </span>
                    </div>
                    <div style="margin-top:6px; font-size:0.72rem; color:var(--text-dim); display:flex; justify-content:space-between; align-items:center;">
                        <span>Tuo Valore: <strong style="color:#fff;">${formatEuro(pPerf.startValue + pPerf.periodDeposits)}</strong> ➔ <strong style="color:#6366f1;">${formatEuro(pPerf.currentValue)}</strong></span>
                        <span>Borsa: <strong style="color:${mktColor};">${mktSign}${mktRetVal.toFixed(2)}%</strong></span>
                    </div>
                    <div style="margin-top:5px; font-size:0.68rem; color:#94a3b8; background:rgba(0,0,0,0.25); padding:3px 6px; border-radius:4px; display:flex; justify-content:space-between;">
                        <span>PMC ponderato: <strong style="color:#fff;">€${pPerf.pmc.toFixed(2)}</strong></span>
                        <span>${pPerf.periodDeposits > 0 ? `PAC: <strong>+${formatEuro(pPerf.periodDeposits)}</strong> (${pPerf.periodLotsAdded.toFixed(3)} q.)` : 'PAC periodo: €0'}</span>
                    </div>
                    <div style="margin-top:5px; font-size:0.68rem; color:#94a3b8; background:rgba(0,0,0,0.22); padding:3px 6px; border-radius:4px; display:flex; justify-content:space-between; font-family:var(--mono);">
                        <span>Max DD: <strong style="color:${etfRisk.maxDrawdownPct !== null && etfRisk.maxDrawdownPct < -8 ? '#ef4444' : '#f59e0b'};">${ddChip}</strong></span>
                        <span>Vol. Annua: <strong style="color:#38bdf8;">${volChip}</strong></span>
                    </div>
                    <div style="margin-top:6px; font-size:0.67rem; color:#94a3b8; background:rgba(15,23,42,0.6); padding:4px 8px; border-radius:4px; text-align:left; border-left:2px solid #818cf8; line-height:1.35;">
                        💡 <strong>Nota Calcolo (${tfLabels[timeframe] || timeframe}):</strong> <em>Valore Finale - Valore Inizio Periodo - PAC Versati</em>.<br/>
                        <span style="color:#cbd5e1;">Riflette solo l'oscillazione del prezzo nel periodo corrente. Può essere in rosso se il prezzo recente è sceso rispetto a inizio periodo, anche con Guadagno Totale vs PMC ampiamente positivo.</span>
                    </div>
                    ` : `
                    <div style="padding:4px 0;">
                        <div style="font-size:1.05rem; font-weight:700; color:var(--text-dim); font-family:var(--mono);">0 quote possedute</div>
                        <span style="font-size:0.74rem; color:#cbd5e1; margin-top:2px; display:block;">Rendimento Borsa nel periodo: <strong style="color:${mktColor};">${mktSign}${mktRetVal.toFixed(2)}%</strong></span>
                        <div style="margin-top:5px; font-size:0.68rem; color:#94a3b8; display:flex; justify-content:center; gap:12px; font-family:var(--mono);">
                            <span>Max DD: <strong style="color:#f59e0b;">${ddChip}</strong></span>
                            <span>Vol. Annua: <strong style="color:#38bdf8;">${volChip}</strong></span>
                        </div>
                    </div>
                    `}
                </div>

                <!-- Strip 5 Periodi (1M, 3M, 6M, 12M, INCEPTION) -->
                <div style="margin-top:8px; padding:8px; background:rgba(0,0,0,0.2); border-radius:8px; display:grid; grid-template-columns:repeat(5, 1fr); gap:4px; text-align:center; font-family:var(--mono);">
                    ${['1m', '3m', '6m', '1y', 'all'].map(p => {
                        const stripPerf = getAssetPersonalPerformance(etf.key, p, cachedHeldEtfsData[p] || allData || histData);
                        const isCur = p === timeframe;
                        const sColor = stripPerf.periodGainEuro >= 0 ? '#10b981' : '#ef4444';
                        const sSign = stripPerf.periodGainEuro >= 0 ? '+' : '';
                        const pTag = p === 'all' ? 'INIZ.' : (p === '1y' ? '12M' : p.toUpperCase());
                        return `
                            <div data-held-tf="${p}" data-etf-key="${etf.key}" class="etf-period-tile ${isCur ? 'active' : ''}" style="${isCur ? 'background:rgba(99,102,241,0.28); border:1px solid rgba(99,102,241,0.6);' : 'background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.06);'} border-radius:6px; padding:5px 2px; cursor:pointer; transition:all 0.15s ease;" title="Clicca per visualizzare l'andamento a ${pTag}">
                                <span style="font-size:0.65rem; color:${isCur ? '#818cf8' : 'var(--text-dim)'}; font-weight:700; display:block;">${pTag}</span>
                                <strong style="color:${stripPerf.hasPosition ? sColor : 'var(--text-dim)'}; font-size:0.78rem; display:block; margin-top:1px;">
                                    ${stripPerf.hasPosition ? `${sSign}${stripPerf.periodReturnPct.toFixed(1)}%` : '--'}
                                </strong>
                                <span style="font-size:0.62rem; color:var(--text-dim); display:block; margin-top:1px;">
                                    ${stripPerf.marketReturn >= 0 ? '+' : ''}${stripPerf.marketReturn.toFixed(1)}%
                                </span>
                            </div>
                        `;
                    }).join('')}
                </div>

                <div style="margin-top:10px; font-size:0.82rem; color:${etf.advisorColor}; font-weight:700;">
                    ${etf.advisorSignal}
                </div>

                <div style="margin-top:12px; display:flex; flex-direction:column; gap:8px;">
                    <button type="button" class="trend-card-analyze-btn" data-subtab="${etf.key}" style="width:100%; padding:8px 12px; font-size:0.82rem; font-weight:700; background:rgba(99,102,241,0.15); color:#818cf8; border:1px solid rgba(99,102,241,0.35); border-radius:8px; cursor:pointer; display:flex; justify-content:center; align-items:center; gap:6px; transition:all 0.2s;">
                        <span>📊</span> Scheda Dettaglio &amp; Tuo Avanzamento ➔
                    </button>
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                        <a href="${getMarketUrl(etf.isin, etf.key)}" target="_blank" rel="noopener noreferrer" class="isin-market-link" title="Vedi andamento e quotazione reale (${etf.isin})">
                            🌐 ${etf.ticker} · ${etf.isin} ↗
                        </a>
                        <a href="${getMarketUrl(etf.isin, etf.key)}" target="_blank" rel="noopener noreferrer" class="justetf-link-btn" title="Vedi scheda di mercato">
                            ${etf.key && etf.key.startsWith('fid_') ? '🌐 FT Tearsheet ↗' : '🔍 JustETF ↗'}
                        </a>
                    </div>
                </div>
            `;
            cardsGrid.appendChild(card);
        });
    }

    // ═══ Grafico Avanzamento del Tuo Portafoglio nei 4 ETF ═══
    const perfCanvas = document.getElementById('heldEtfsPerfChart');
    if (perfCanvas && typeof Chart !== 'undefined') {
        destroyChart('heldEtfsPerfChart');

        // Aggiorna stato attivo dei pulsanti modalità
        document.querySelectorAll('#held-chart-mode-selector .timeframe-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.heldMode === currentHeldChartMode);
        });

        const titleEl = document.getElementById('held-etfs-chart-title');
        const subtitleEl = document.getElementById('held-etfs-chart-subtitle');

        const datasets = [];
        const colors = ['#6366f1', '#10b981', '#14b8a6', '#f43f5e', '#a855f7', '#06b6d4', '#f59e0b'];
        const getEtfColor = (etfKey, fallbackIdx) => assetThemeColors[etfKey] || colors[fallbackIdx % colors.length];
        let commonLabels = [];
        let commonDatesRaw = [];

        // Trova ETF di riferimento con il maggior numero di date (filtrate in base al mese selezionato o alla data di avvio)
        const isSpecificMonthHeld = (timeframe === '1m' && selectedSingleEtfMonth && selectedSingleEtfMonth !== 'current');
        let mStartStrHeld = PORTFOLIO_INCEPTION_DATE;
        let mEndStrHeld = '9999-12-31';

        if (isSpecificMonthHeld) {
            const parts = selectedSingleEtfMonth.split('-');
            const y = parseInt(parts[0], 10);
            const m = parseInt(parts[1], 10);
            const lastDay = new Date(y, m, 0).getDate();
            mStartStrHeld = `${selectedSingleEtfMonth}-01`;
            mEndStrHeld = `${selectedSingleEtfMonth}-${String(lastDay).padStart(2, '0')}T23:59:59`;
        }

        etfList.filter(e => primaryKeys.includes(e.key)).forEach(e => {
            const validDates = (e.dates || []).filter(d => d >= mStartStrHeld && d <= mEndStrHeld);
            if (validDates.length > commonDatesRaw.length) {
                commonDatesRaw = validDates;
            }
        });

        const maxLabels = 60;
        const step = Math.max(1, Math.floor(commonDatesRaw.length / maxLabels));
        const sampledDates = commonDatesRaw.filter((_, i) => i % step === 0);
        if (commonDatesRaw.length > 0 && sampledDates[sampledDates.length - 1] !== commonDatesRaw[commonDatesRaw.length - 1]) {
            sampledDates.push(commonDatesRaw[commonDatesRaw.length - 1]);
        }
        commonLabels = sampledDates.map(d => {
            const dt = new Date(d);
            return dt.toLocaleDateString('it-IT', { day: '2-digit', month: 'short' });
        });

        let yAxisCallback = v => '€' + v.toLocaleString('it-IT');
        let tooltipCallback = null;

        if (currentHeldChartMode === 'values') {
            if (titleEl) titleEl.innerText = 'Valore delle Tue Posizioni negli ETF (€)';
            if (subtitleEl) subtitleEl.innerText = 'Traccia in Euro il controvalore reale di ciascun ETF posseduto nel tempo (quote × prezzo di borsa)';

            const etfsWithLots = etfList.filter(e => primaryKeys.includes(e.key) && e.totalLots > 0);
            etfsWithLots.forEach((etf, idx) => {
                const hist = histData?.data?.[etf.isin];
                const seriesValues = [];

                sampledDates.forEach(dStr => {
                    const pos = getAssetPositionAtDate(etf.key, dStr);
                    const p = getPriceAtOrBeforeDate(hist, dStr) ?? etf.mktPrice;
                    seriesValues.push(Math.round(pos.lots * p * 100) / 100);
                });

                const shortName = etf.name.split('(')[1]?.replace(')', '') || etf.ticker;
                datasets.push({
                    label: `${shortName} (€)`,
                    data: seriesValues,
                    borderColor: getEtfColor(etf.key, idx),
                    backgroundColor: 'transparent',
                    fill: false,
                    tension: 0.25,
                    pointRadius: 0,
                    pointHoverRadius: 5,
                    borderWidth: 2.5
                });
            });

            yAxisCallback = v => '€ ' + v.toLocaleString('it-IT');
            tooltipCallback = ctx => ` ${ctx.dataset.label}: ${formatEuro(ctx.raw)}`;

        } else if (currentHeldChartMode === 'performance') {
            if (titleEl) titleEl.innerText = 'Rendimento Percentuale del Tuo Capitale per ETF (%)';
            if (subtitleEl) subtitleEl.innerText = 'Mostra la performance del tuo capitale investito calcolata rispetto al tuo PMC storico';

            const etfsWithLots = etfList.filter(e => primaryKeys.includes(e.key) && e.totalLots > 0);
            etfsWithLots.forEach((etf, idx) => {
                const hist = histData?.data?.[etf.isin];
                const seriesPct = [];

                sampledDates.forEach(dStr => {
                    const pos = getAssetPositionAtDate(etf.key, dStr);
                    const p = getPriceAtOrBeforeDate(hist, dStr) ?? etf.mktPrice;
                    const val = pos.lots * p;
                    const cost = pos.capitalInvested;
                    const pnlPct = cost > 0 ? ((val - cost) / cost) * 100 : 0;
                    seriesPct.push(Math.round(pnlPct * 100) / 100);
                });

                const shortName = etf.name.split('(')[1]?.replace(')', '') || etf.ticker;
                datasets.push({
                    label: `${shortName} (% vs PMC)`,
                    data: seriesPct,
                    borderColor: getEtfColor(etf.key, idx),
                    backgroundColor: 'transparent',
                    fill: false,
                    tension: 0.25,
                    pointRadius: 0,
                    pointHoverRadius: 5,
                    borderWidth: 2.5
                });
            });

            yAxisCallback = v => (v >= 0 ? '+' : '') + v.toFixed(1) + '%';
            tooltipCallback = ctx => ` ${ctx.dataset.label}: ${(ctx.raw >= 0 ? '+' : '') + ctx.raw.toFixed(2)}%`;

        } else {
            // mode === 'base100' — allineamento esatto per data su sampledDates e rinormalizzazione a 100 all'inizio del range
            if (titleEl) titleEl.innerText = 'Confronto Comparativo in Borsa % (Base 100)';
            if (subtitleEl) subtitleEl.innerText = 'Performance pura dei 7 ETF (VWCE, VALL, VHYA, ZPRV, ZPRX, AGGH, SGLD) allineata per data e normalizzata a 100 a inizio periodo';

            const etfsWithData = primaryKeys.map(k => etfList.find(e => e.key === k)).filter(e => e && histData?.data?.[e.isin]?.prices?.length > 0);
            etfsWithData.forEach((etf, idx) => {
                const hist = histData?.data?.[etf.isin];
                const alignedPrices = sampledDates.map(dStr => getPriceAtOrBeforeDate(hist, dStr));
                const firstValidPrice = alignedPrices.find(p => typeof p === 'number' && p > 0);
                if (!firstValidPrice) return;

                const normalizedSeries = alignedPrices.map(p => (typeof p === 'number' && p > 0) ? Math.round((p / firstValidPrice) * 10000) / 100 : null);
                const shortName = etf.name.split('(')[1]?.replace(')', '') || etf.ticker;

                datasets.push({
                    label: `${shortName} (Base 100)`,
                    data: normalizedSeries,
                    borderColor: getEtfColor(etf.key, idx),
                    backgroundColor: 'transparent',
                    fill: false,
                    spanGaps: false,
                    tension: 0.3,
                    pointRadius: 0,
                    pointHoverRadius: 5,
                    borderWidth: 2.5
                });
            });

            yAxisCallback = v => v.toFixed(0);
            tooltipCallback = ctx => ctx.raw !== null ? ` ${ctx.dataset.label}: ${ctx.raw} (${ctx.raw >= 100 ? '+' : ''}${(ctx.raw - 100).toFixed(2)}%)` : '';
        }

        const chartFont = { family: 'Inter', size: 11 };
        const darkGrid = { color: 'rgba(255, 255, 255, 0.06)' };
        const textDim = '#94a3b8';

        chartInstances['heldEtfsPerfChart'] = new Chart(perfCanvas, {
            type: 'line',
            data: { labels: commonLabels, datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { intersect: false, mode: 'index' },
                scales: {
                    x: { grid: darkGrid, ticks: { color: textDim, font: chartFont, maxTicksLimit: 10 } },
                    y: {
                        grid: darkGrid,
                        ticks: { color: textDim, font: chartFont, callback: yAxisCallback }
                    }
                },
                plugins: {
                    legend: { position: 'bottom', labels: { color: '#e2e8f0', font: chartFont, usePointStyle: true } },
                    tooltip: { callbacks: { label: tooltipCallback } }
                }
            }
        });
    }

    // Pre-fetch other timeframes in background for faster switching
    fetchAllHeldEtfsReturns();
}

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

            let brokerLabel = totalLots > 0 ? 'In Portafoglio' : 'Non posseduto';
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

        const formatRetBadge = (val) => {
            if (val === null || val === undefined || isNaN(val)) {
                return '<span style="color:var(--text-dim); font-size:0.85rem;">--</span>';
            }
            const num = parseFloat(val);
            const sign = num >= 0 ? '+' : '';
            const color = num >= 0 ? '#10b981' : '#ef4444';
            return `<strong style="color:${color}; font-size:0.85rem;">${sign}${num.toFixed(2)}%</strong>`;
        };

        const formatRetTd = (val) => {
            if (val === null || val === undefined || isNaN(val)) {
                return '<span style="color:var(--text-dim); font-family:var(--mono);">--</span>';
            }
            const num = parseFloat(val);
            const sign = num >= 0 ? '+' : '';
            const color = num >= 0 ? '#10b981' : '#ef4444';
            return `<span style="color:${color}; font-weight:700; font-family:var(--mono);">${sign}${num.toFixed(2)}%</span>`;
        };

        // Cards Grid
        const cardsGrid = document.getElementById('market-etfs-cards-grid');
        if (cardsGrid) {
            cardsGrid.innerHTML = '';
            filtered.forEach(etf => {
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
                        ${['1m', '3m', '6m', '1y'].map(p => `
                            <div data-etf-tf="${p}" data-subtab="${etf.key}" class="etf-period-tile" style="padding:4px 2px; border-radius:6px; border:1px solid rgba(255,255,255,0.06); background:rgba(255,255,255,0.03); cursor:pointer; transition:all 0.15s ease;" title="Clicca per visualizzare la scheda a ${p.toUpperCase()}">
                                <span style="font-size:0.68rem; color:var(--text-dim); display:block; font-weight:700;">${p.toUpperCase()}</span>
                                ${formatRetBadge(etf.returns?.[p])}
                            </div>
                        `).join('')}
                    </div>

                    <div style="margin-top:12px; font-size:0.82rem; color:${etf.advisorColor}; font-weight:700;">
                        ${etf.advisorSignal}
                    </div>

                    <div style="margin-top:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                        <a href="${getMarketUrl(etf.isin, etf.key)}" target="_blank" rel="noopener noreferrer" class="isin-market-link" title="Vedi andamento live (${etf.isin})">
                            🌐 ${etf.ticker} · ${etf.isin} ↗
                        </a>
                        <a href="${getMarketUrl(etf.isin, etf.key)}" target="_blank" rel="noopener noreferrer" class="justetf-link-btn">
                            ${etf.key && etf.key.startsWith('fid_') ? '🌐 FT Tearsheet ↗' : '🔍 JustETF ↗'}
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
                    <td style="font-family:var(--mono); font-size:0.82rem;">
                        <a href="${getMarketUrl(etf.isin, etf.key)}" target="_blank" rel="noopener noreferrer" class="isin-market-link" title="Vedi andamento e quotazione di mercato (${etf.isin})">
                            🌐 ${etf.isin} ↗
                        </a>
                    </td>
                    <td><span class="section-badge" style="background:rgba(255,255,255,0.06); color:#cbd5e1;">${etf.brokerLabel}</span></td>
                    <td style="font-weight:700; font-family:var(--mono); color:#fff;">€${parseFloat(etf.mktPrice).toFixed(2)}</td>
                    <td style="font-weight:700; font-family:var(--mono); color:#fff;">€${etf.pmc > 0 ? etf.pmc.toFixed(2) : 'N/A'}</td>
                    <td style="color:${plClass}; font-weight:700; font-family:var(--mono);">${plSign}${etf.plPct}%</td>
                    <td>${formatRetTd(etf.returns?.['1m'])}</td>
                    <td>${formatRetTd(etf.returns?.['1y'])}</td>
                    <td><span style="color:${etf.advisorColor}; font-weight:700;">${etf.advisorSignal}</span></td>
                    <td>
                        <a href="${getMarketUrl(etf.isin, etf.key)}" target="_blank" rel="noopener noreferrer" class="justetf-link-btn">
                            ${etf.key && etf.key.startsWith('fid_') ? '🌐 FT Tearsheet ↗' : 'JustETF ↗'}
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

        const curYear = new Date().getFullYear();
        let pensionDeduction = { currentYearContributed: 0, limit: 5300, remaining: 5300 };
        try {
            if (typeof BankEngine !== 'undefined' && BankEngine.calculatePensionTaxDeduction) {
                const txs = BankEngine.getTransactions();
                pensionDeduction = BankEngine.calculatePensionTaxDeduction(txs, curYear);
            }
        } catch (e) {
            console.warn('BankEngine deduction fetch error in advisor:', e);
        }
        const penRem = pensionDeduction.remaining !== undefined ? pensionDeduction.remaining : 5300;
        const penRefund = penRem * 0.43;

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
                    <span style="font-size: 0.78rem; color: #10b981; margin-top: 4px; display: block;">Catch-Up 100% Az.: VALL / VHYA / ZPRV / ZPRX</span>
                </div>
                <div class="stat-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 18px;">
                    <span class="stat-label">SEMAFORO OPERATIVO PIC</span>
                    <div class="stat-value" style="font-size: 1.4rem; color: #f59e0b; margin-top: 4px;">
                        SEMAFORO GIALLO 🟡
                    </div>
                    <span style="font-size: 0.78rem; color: var(--text-dim); margin-top: 4px; display: block;">Privilegiare PIC frazionato (3-6 tranche)</span>
                </div>
                <div class="stat-card" style="background: rgba(245,158,11,0.06); border: 1px solid rgba(245,158,11,0.3); border-radius: var(--radius); padding: 18px;">
                    <span class="stat-label" style="color: #f59e0b;">🛡️ PLAFOND PREVIDENZA (${curYear})</span>
                    <div class="stat-value" style="font-size: 1.4rem; color: #f59e0b; font-family: var(--mono); margin-top: 4px;">
                        ${formatEuro(penRem)}
                    </div>
                    <span style="font-size: 0.78rem; color: #10b981; margin-top: 4px; display: block; font-weight: 600;">Rimborso IRPEF 43%: +${formatEuro(penRefund)}</span>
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
                    <strong style="color: #fff; display:block; margin-bottom:4px;">🎯 Indicazione Strategica PAC (60/35/5):</strong>
                    L'obbligazionario (BTP 100k + AGGH + Allianz CHP) supera il target del 35%. Il Piano di Accumulo mensile su Trade Republic concentra il 100% dei flussi sui 4 pilastri azionari (VALL 65% · VHYA 15% · ZPRV 10% · ZPRX 10%).
                </div>
                <ul style="list-style: none; padding-left: 0; display: flex; flex-direction: column; gap: 8px;">
                    <li style="display:flex; align-items:flex-start; gap:8px;">
                        <span style="color:#10b981;">✔️</span>
                        <span><strong>Continua il versamento programmato:</strong> Mantieni l'importo mensile costante fino alla scadenza del primo BTP Valore (20.000€ il 10 Ottobre 2028).</span>
                    </li>
                    <li style="display:flex; align-items:flex-start; gap:8px;">
                        <span style="color:#6366f1;">📌</span>
                        <span><strong>Asset Prioritari del mese:</strong> Distribuisci il PAC TR tra <strong>VALL (65% · 0.07%)</strong>, <strong>VHYA High Dividend (15% · 0.29%)</strong>, <strong>ZPRV USA SCV (10% · 0.30%)</strong> e <strong>ZPRX EU SCV (10% · 0.30%)</strong> per colmare il gap azionario verso il 60%.</span>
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
                    <li style="display:flex; align-items:flex-start; gap:8px;">
                        <span style="color:#14b8a6;">💰</span>
                        <span><strong>Nuovo Assetto Azionario 4 ETF su TR (TER medio 0.149%):</strong> Costruisci la gamba azionaria 100% su Trade Republic con <strong>VALL (65% · IE000VAHT5T0)</strong> + <strong>VHYA (15% · IE00BK5BR626)</strong> + <strong>ZPRV USA SCV (10% · IE00BSPLC413)</strong> + <strong>ZPRX EU SCV (10% · IE00BSPLC298)</strong>.</span>
                    </li>
                </ul>
            `;
        }

        if (checklist) {
            checklist.innerHTML = `
                <div style="display:flex; flex-direction:column; gap:10px;">
                    <label style="display:flex; align-items:center; gap:12px; padding:10px; background:rgba(255,255,255,0.03); border-radius:8px; cursor:pointer;">
                        <input type="checkbox" checked style="accent-color:#6366f1; width:18px; height:18px;">
                        <span><strong>1. Controlla il bilanciamento delle tue posizioni:</strong> Verifica il gap tra peso attuale e target (60% Azioni [39% Core + 9% VHYA + 6% ZPRV + 6% ZPRX] / 35% Bond / 5% Oro).</span>
                    </label>
                    <label style="display:flex; align-items:center; gap:12px; padding:10px; background:rgba(255,255,255,0.03); border-radius:8px; cursor:pointer;">
                        <input type="checkbox" style="accent-color:#6366f1; width:18px; height:18px;">
                        <span><strong>2. Esegui il prossimo ordine PAC selettivo:</strong> Usa la funzione <i>+ Nuovo Ordine PAC</i> su Trade Republic per ripartire il 100% della rata tra VALL (65%), VHYA (15%), ZPRV (10%) e ZPRX (10%).</span>
                    </label>
                    <label style="display:flex; align-items:center; gap:12px; padding:10px; background:rgba(255,255,255,0.03); border-radius:8px; cursor:pointer;">
                        <input type="checkbox" style="accent-color:#6366f1; width:18px; height:18px;">
                        <span><strong>3. Monitora le quotazioni in borsa su JustETF:</strong> Clicca sui link diretti della sezione <i>Borsa ETF</i> per controllare i rendimenti 1M, 3M, 6M e 12M.</span>
                    </label>
                    <label style="display:flex; align-items:center; gap:12px; padding:10px; background:rgba(20,184,166,0.06); border:1px solid rgba(20,184,166,0.25); border-radius:8px; cursor:pointer;">
                        <input type="checkbox" style="accent-color:#14b8a6; width:18px; height:18px;">
                        <span><strong>4. Fase 2 (10 Ottobre 2028 — Scadenza BTP 20.000€):</strong> Alla scadenza del primo BTP Valore valutare l'eventuale aggiunta di Momentum (IWMO) e il ribilanciamento Oro verso il 5%.</span>
                    </label>
                    <label style="display:flex; align-items:center; gap:12px; padding:10px; background:rgba(245,158,11,0.05); border:1px solid rgba(245,158,11,0.2); border-radius:8px; cursor:pointer;">
                        <input type="checkbox" style="accent-color:#f59e0b; width:18px; height:18px;">
                        <span><strong>5. Ottimizzazione Fiscale Fondo Pensione Allianz:</strong> Ti rimangono <strong>${formatEuro(penRem)}</strong> deducibili nel ${curYear}. Versando questa quota generi <strong>+${formatEuro(penRefund)}</strong> di rimborso IRPEF netto nel 730 dell'anno successivo.</span>
                    </label>
                </div>
            `;
        }
    } catch (errAdv) {
        console.error("[renderSmartAdvisorEngine Error]", errAdv);
    }
}

// Attach event listeners for category filters & refresh advisor (timeframe clicks are delegated globally)
function setupAdvisorListeners() {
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

// Esponi i modali richiamati da inline onclick anche in contesto ES module
if (typeof window !== 'undefined' && typeof openAllianzQuickUpdateModal === 'function') {
    window.openAllianzQuickUpdateModal = openAllianzQuickUpdateModal;
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mainInit);
} else {
    mainInit();
}
