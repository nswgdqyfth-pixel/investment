/**
 * INVESTMENT AGENT | Bank & Accounts Engine (Oeconomia Core Integration)
 */

export const WalletTypes = {
    STANDARD: 'STANDARD',           // Liquido Principale (BPM, Revolut Principale)
    SAVINGS: 'SAVINGS',             // Conto Deposito (Revolut Deposito 2.25%)
    STANDARD_SAVINGS: 'STANDARD_SAVINGS', // Conto Unico Remunerato (Trade Republic)
    CREDIT_CARD: 'CREDIT_CARD',     // Carta di Credito (Addebito differito il 15 del mese)
    INVESTMENT_PAC: 'INVESTMENT_PAC', // PAC Azionario / Portafoglio Investimento
    PENSION_FUND: 'PENSION_FUND'    // Fondo Pensione Deducibile Fiscale
};

export const AccountTypes = {
    BANK: 'BANK',
    BROKER: 'BROKER',
    INVESTMENT: 'INVESTMENT',
    PENSION: 'PENSION'
};

export const TransactionTypes = {
    INCOME: 'INCOME',
    EXPENSE: 'EXPENSE',
    INTEREST: 'INTEREST',
    TRANSFER: 'TRANSFER',
    ACCOUNT_FEE: 'ACCOUNT_FEE',  // Costi fissi conto: bollo, giacienza, canone, PAC fee
    BALANCE_ADJUSTMENT: 'BALANCE_ADJUSTMENT'
};

export const StorageKeys = {
    ACCOUNTS: 'oeco_accounts',
    TRANSACTIONS: 'oeco_bank_transactions',
    PENSION_LIMIT: 5300.00
};

// ── CATEGORIZZAZIONE AUTOMATICA SPESE ──
export const EXPENSE_CATEGORIES = Object.freeze([
    {
        id: 'RESTAURANTS',
        name: '🍕 Ristoranti & Bar',
        color: '#f59e0b',
        keywords: ['ristorante', 'pizzeria', 'trattoria', 'bar', 'caffe', 'coffee', 'pub', 'deliveroo', 'just eat', 'justeat', 'uber eats', 'mcdonald', 'burger', 'kebab', 'sushi', 'osteria', 'pasticceria', 'gelateria', 'eats', 'poke', 'aperitivo']
    },
    {
        id: 'SUPERMARKET',
        name: '🛒 Supermercato & Cortilia',
        color: '#10b981',
        keywords: ['cortilia', 'esselunga', 'conad', 'coop', 'carrefour', 'lidl', 'eurospin', 'eataly', 'pam', 'tigros', 'iper', 'spesa', 'supermercato', 'market', 'panificio', 'macelleria', 'ortofrutta', 'basko', 'penny', 'md']
    },
    {
        id: 'SHOPPING',
        name: '📦 Amazon & Shopping',
        color: '#6366f1',
        keywords: ['amazon', 'amzn', 'zalando', 'zara', 'nike', 'adidas', 'apple', 'store', 'h&m', 'uniqlo', 'ovs', 'decathlon', 'mediaworld', 'euronics', 'unieuro', 'ebay', 'aliexpress', 'vinted', 'shein', 'yoox', 'bricoman', 'leroy']
    },
    {
        id: 'UTILITIES',
        name: '💡 Bollette & Utenze',
        color: '#06b6d4',
        keywords: ['enel', 'eni', 'fastweb', 'tim', 'vodafone', 'iliad', 'windtre', 'a2a', 'hera', 'iren', 'servizio elettrico', 'luce', 'gas', 'acqua', 'tari', 'utenza', 'telecom', 'tiscali']
    },
    {
        id: 'TRANSPORT',
        name: '🚗 Trasporti & Carburante',
        color: '#ec4899',
        keywords: ['enistation', 'q8', 'esso', 'tamoil', 'ip', 'telepass', 'trenitalia', 'italo', 'atm', 'uber', 'taxi', 'bollo', 'autostrada', 'parcheggio', 'carburante', 'garage', 'pedaggio', 'parking', 'frecciarossa']
    },
    {
        id: 'ENTERTAINMENT',
        name: '🎬 Svago & Intrattenimento',
        color: '#8b5cf6',
        keywords: ['netflix', 'spotify', 'cinema', 'uci', 'the space', 'teatro', 'concerto', 'ticketone', 'eventbrite', 'disco', 'palestra', 'virgin', 'fitactive', 'mcfit', 'bowling', 'steam', 'playstation', 'xbox', 'nintendo']
    },
    {
        id: 'HEALTH',
        name: '💊 Salute & Farmacia',
        color: '#ef4444',
        keywords: ['farmacia', 'parafarmacia', 'dottor', 'medico', 'clinica', 'dentista', 'ospedale', 'analisi', 'laboratorio', 'ottica', 'synlab', 'auxologico']
    },
    {
        id: 'SUBSCRIPTIONS',
        name: '🔄 Abbonamenti & Servizi',
        color: '#14b8a6',
        keywords: ['icloud', 'google', 'microsoft', 'chatgpt', 'openai', 'anthropic', 'github', 'adobe', 'dropbox', 'subscription', 'canone', 'hosting', 'domain', 'aws']
    },
    {
        id: 'OTHER',
        name: '🏷️ Altro / Generico',
        color: '#64748b',
        keywords: []
    }
]);

export function categorizeExpense(description = '') {
    if (!description) return EXPENSE_CATEGORIES.find(c => c.id === 'OTHER');
    const descLower = description.toLowerCase();

    for (const cat of EXPENSE_CATEGORIES) {
        if (cat.keywords && cat.keywords.length > 0) {
            for (const kw of cat.keywords) {
                if (descLower.includes(kw)) {
                    return cat;
                }
            }
        }
    }
    return EXPENSE_CATEGORIES.find(c => c.id === 'OTHER');
}

// Cedole BTP attese nette per ciascuna scadenza trimestrale.
// Sono una previsione nel confronto Reale/Teorico; gli incassi reali
// continuano a provenire esclusivamente dalle transazioni INTEREST.
export const BTP_QUARTERLY_COUPONS = Object.freeze([180, 280]);
export const ACCOUNT_INTEREST_TAX_RATE = 0.26;

export function calculateInterestProjection(wallets = [], transactions = [], date = new Date()) {
    // Compatibilità con il precedente uso della funzione: (wallets, date).
    if (transactions instanceof Date) {
        date = transactions;
        transactions = [];
    }

    const dayOfYear = Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 86400000);
    const yearStart = new Date(date.getFullYear(), 0, 1);
    const cutoffDate = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
    const remuneratedWallets = wallets.filter(w => w.interestRate > 0 && w.id !== 'w_pension_main');
    const transactionByWalletAndDay = new Map();

    transactions.forEach(transaction => {
        const transactionDate = new Date(transaction.date);
        if (Number.isNaN(transactionDate.getTime()) || transactionDate < yearStart || transactionDate > cutoffDate) return;
        const dayKey = `${transactionDate.getFullYear()}-${transactionDate.getMonth()}-${transactionDate.getDate()}`;
        const walletTransactions = transactionByWalletAndDay.get(transaction.walletId) || new Map();
        walletTransactions.set(dayKey, (walletTransactions.get(dayKey) || 0) + Number(transaction.amount || 0));
        transactionByWalletAndDay.set(transaction.walletId, walletTransactions);
    });

    const accountAnnualGross = remuneratedWallets
        .reduce((total, wallet) => total + (Math.max(0, wallet.balance) * (wallet.interestRate / 100)), 0);
    const accountAnnual = accountAnnualGross * (1 - ACCOUNT_INTEREST_TAX_RATE);
    const accountToDateGross = remuneratedWallets.reduce((total, wallet) => {
        const walletTransactions = transactionByWalletAndDay.get(wallet.id) || new Map();
        let dailyBalance = Number(wallet.balance || 0) - [...walletTransactions.values()].reduce((sum, amount) => sum + amount, 0);
        let walletInterest = 0;

        for (let dayIndex = 0; dayIndex < dayOfYear; dayIndex += 1) {
            const day = new Date(date.getFullYear(), 0, 1 + dayIndex);
            const dayKey = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
            dailyBalance += walletTransactions.get(dayKey) || 0;
            walletInterest += Math.max(0, dailyBalance) * (wallet.interestRate / 100) / 365;
        }
        return total + walletInterest;
    }, 0);
    const accountToDate = accountToDateGross * (1 - ACCOUNT_INTEREST_TAX_RATE);
    const btpQuarterly = BTP_QUARTERLY_COUPONS.reduce((total, coupon) => total + coupon, 0);
    const btpAnnual = btpQuarterly * 4;
    const annual = accountAnnual + btpAnnual;
    const btpToDate = btpAnnual * (dayOfYear / 365);

    return { dayOfYear, accountAnnualGross, accountAnnual, accountToDateGross, accountToDate, btpQuarterly, btpAnnual, annual, btpToDate, toDate: accountToDate + btpToDate };
}

export function calculateRecordedInterest(transactions = []) {
    return transactions.reduce((total, transaction) => {
        const transactionDate = new Date(transaction.date);
        const isRecordedInterest = transaction.type === TransactionTypes.INTEREST
            && transaction.amount > 0
            && !Number.isNaN(transactionDate.getTime());
        return isRecordedInterest ? total + transaction.amount : total;
    }, 0);
}

export const DEFAULT_ACCOUNTS = [
    {
        id: 'acc_bpm',
        name: 'BPM',
        institutionType: AccountTypes.BANK,
        icon: '🏛️',
        color: '#10b981',
        wallets: [
            {
                id: 'w_bpm_main',
                accountId: 'acc_bpm',
                name: 'Conto Principale',
                type: WalletTypes.STANDARD,
                balance: 2500.00,
                interestRate: 0,
                isTaxDeductible: false
            },
            {
                id: 'w_bpm_card',
                accountId: 'acc_bpm',
                name: 'Carta di Credito BPM',
                type: WalletTypes.CREDIT_CARD,
                balance: 0.00,
                billingDay: 15,
                interestRate: 0,
                isTaxDeductible: false
            }
        ]
    },
    {
        id: 'acc_revolut',
        name: 'Revolut',
        institutionType: AccountTypes.BANK,
        icon: '💳',
        color: '#3b82f6',
        wallets: [
            {
                id: 'w_revolut_main',
                accountId: 'acc_revolut',
                name: 'Conto Principale',
                type: WalletTypes.STANDARD,
                balance: 1200.00,
                interestRate: 0,
                isTaxDeductible: false
            },
            {
                id: 'w_revolut_savings',
                accountId: 'acc_revolut',
                name: 'Conto Deposito (2.25%)',
                type: WalletTypes.SAVINGS,
                balance: 5000.00,
                interestRate: 2.25,
                isTaxDeductible: false
            }
        ]
    },
    {
        id: 'acc_traderepublic',
        name: 'Trade Republic',
        institutionType: AccountTypes.BROKER,
        icon: '📈',
        color: '#8b5cf6',
        wallets: [
            {
                id: 'w_tr_main',
                accountId: 'acc_traderepublic',
                name: 'Conto Remunerato (3.0%)',
                type: WalletTypes.STANDARD_SAVINGS,
                balance: 3500.00,
                interestRate: 3.00,
                isTaxDeductible: false
            }
        ]
    },
    {
        id: 'acc_pension',
        name: 'Fondo Pensione',
        institutionType: AccountTypes.PENSION,
        icon: '🛡️',
        color: '#f59e0b',
        wallets: [
            {
                id: 'w_pension_main',
                accountId: 'acc_pension',
                name: 'Fondo Pensione Complementare',
                type: WalletTypes.PENSION_FUND,
                balance: 0.00,
                interestRate: 0,
                isTaxDeductible: true,
                annualTaxDeductionLimit: 5300.00
            }
        ]
    }
];

function getApiUrl(endpoint) {
    if (typeof window !== 'undefined' && window.location && window.location.origin && !window.location.origin.includes('null')) {
        return `${window.location.origin}${endpoint}`;
    }
    return `http://localhost:3000${endpoint}`;
}

export const BankEngine = {
    async init() {
        try {
            const res = await fetch(getApiUrl('/api/bank-data'));
            if (res.ok) {
                const diskData = await res.json();
                const localAccStr = localStorage.getItem(StorageKeys.ACCOUNTS);
                const localTxStr = localStorage.getItem(StorageKeys.TRANSACTIONS);
                
                let localAccounts = localAccStr ? JSON.parse(localAccStr) : null;
                let localTxs = localTxStr ? JSON.parse(localTxStr) : null;

                let finalAccounts = diskData.accounts && diskData.accounts.length > 0 ? diskData.accounts : (localAccounts || DEFAULT_ACCOUNTS);
                let finalTxs = [];

                const diskTxs = Array.isArray(diskData.transactions) ? diskData.transactions : [];
                const locTxs = Array.isArray(localTxs) ? localTxs : [];

                const txMap = new Map();
                diskTxs.forEach(t => { if (t && t.id) txMap.set(t.id, t); });
                locTxs.forEach(t => { if (t && t.id) txMap.set(t.id, t); }); // Local data overrides/adds if present

                finalTxs = Array.from(txMap.values());

                localStorage.setItem(StorageKeys.ACCOUNTS, JSON.stringify(finalAccounts));
                localStorage.setItem(StorageKeys.TRANSACTIONS, JSON.stringify(finalTxs));

                // Push merged state back to server disk asynchronously to ensure server is in sync
                fetch(getApiUrl('/api/bank-data'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ accounts: finalAccounts, transactions: finalTxs })
                }).catch(err => console.warn('[BankEngine] Sync push error:', err));
            }
        } catch (err) {
            console.warn('[BankEngine] Could not sync with server bank_data.json:', err);
        }

        if (!localStorage.getItem(StorageKeys.ACCOUNTS)) {
            localStorage.setItem(StorageKeys.ACCOUNTS, JSON.stringify(DEFAULT_ACCOUNTS));
        }
        if (!localStorage.getItem(StorageKeys.TRANSACTIONS)) {
            localStorage.setItem(StorageKeys.TRANSACTIONS, JSON.stringify([]));
        }
    },

    getAccounts() {
        const data = localStorage.getItem(StorageKeys.ACCOUNTS);
        let accounts = data ? JSON.parse(data) : DEFAULT_ACCOUNTS;
        accounts = accounts.filter(acc => acc.id !== 'acc_pac' && acc.id !== 'acc_pension');

        // Migration: Ensure acc_bpm has w_bpm_card (Carta di Credito BPM)
        const bpmAcc = accounts.find(a => a.id === 'acc_bpm');
        if (bpmAcc && bpmAcc.wallets && !bpmAcc.wallets.some(w => w.id === 'w_bpm_card')) {
            bpmAcc.wallets.push({
                id: 'w_bpm_card',
                accountId: 'acc_bpm',
                name: 'Carta di Credito BPM',
                type: WalletTypes.CREDIT_CARD,
                balance: 0.00,
                billingDay: 15,
                interestRate: 0,
                isTaxDeductible: false
            });
            this.saveAccounts(accounts);
        }

        // Migration: Ensure Trade Republic interestRate is 3.00%
        let modified = false;
        accounts.forEach(acc => {
            if (acc.wallets) {
                acc.wallets.forEach(w => {
                    if (w.id === 'w_tr_main' && w.interestRate !== 3.00) {
                        w.interestRate = 3.00;
                        w.name = 'Conto Remunerato (3.0%)';
                        modified = true;
                    }
                });
            }
        });
        if (modified) {
            this.saveAccounts(accounts);
        }

        return accounts;
    },

    resetToDefaultAccounts() {
        localStorage.setItem(StorageKeys.ACCOUNTS, JSON.stringify(DEFAULT_ACCOUNTS));
        localStorage.setItem(StorageKeys.TRANSACTIONS, JSON.stringify([]));
        return DEFAULT_ACCOUNTS;
    },

    getWallets(includePension = true) {
        const data = localStorage.getItem(StorageKeys.ACCOUNTS);
        let accounts = data ? JSON.parse(data) : DEFAULT_ACCOUNTS;
        
        // Ripristina acc_pension se assente dai dati salvati
        if (!accounts.some(a => a.id === 'acc_pension')) {
            const pensionDef = DEFAULT_ACCOUNTS.find(a => a.id === 'acc_pension');
            if (pensionDef) accounts.push(pensionDef);
        }

        accounts = accounts.filter(acc => acc.id !== 'acc_pac');
        if (!includePension) {
            accounts = accounts.filter(acc => acc.id !== 'acc_pension');
        }
        const wallets = [];
        accounts.forEach(acc => {
            if (acc.wallets && Array.isArray(acc.wallets)) {
                acc.wallets.forEach(w => wallets.push({ ...w, accountName: acc.name, accountIcon: acc.icon, accountColor: acc.color }));
            }
        });
        return wallets;
    },

    saveState(accounts = null, transactions = null) {
        if (accounts) {
            const data = localStorage.getItem(StorageKeys.ACCOUNTS);
            let rawAccounts = data ? JSON.parse(data) : DEFAULT_ACCOUNTS;

            const pensionAcc = rawAccounts.find(a => a.id === 'acc_pension');
            if (pensionAcc && !accounts.some(a => a.id === 'acc_pension')) {
                accounts = [...accounts, pensionAcc];
            }

            localStorage.setItem(StorageKeys.ACCOUNTS, JSON.stringify(accounts));
        }

        if (transactions) {
            localStorage.setItem(StorageKeys.TRANSACTIONS, JSON.stringify(transactions));
        }

        const currentAccounts = accounts || this.getAllAccountsRaw();
        const currentTransactions = transactions || this.getTransactions();

        fetch(getApiUrl('/api/bank-data'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ accounts: currentAccounts, transactions: currentTransactions })
        }).catch(err => console.warn('[BankEngine] Server sync error (saveState):', err));
    },

    saveAccounts(accounts) {
        this.saveState(accounts, null);
    },

    getTransactions() {
        const data = localStorage.getItem(StorageKeys.TRANSACTIONS);
        let transactions = data ? JSON.parse(data) : [];

        let modified = false;
        const seenPacKeys = new Set();
        const cleanedTransactions = [];

        transactions.forEach(t => {
            if (t.note && t.note.includes('Ordine PAC')) {
                const key = `${t.note}_${Math.abs(t.amount)}`;
                if (t.type === TransactionTypes.EXPENSE) {
                    t.type = TransactionTypes.TRANSFER;
                    modified = true;
                }
                if (!t.linkedTransactionId && seenPacKeys.has(key)) {
                    modified = true;
                    return;
                }
                seenPacKeys.add(key);
            }
            cleanedTransactions.push(t);
        });

        if (modified) {
            transactions = cleanedTransactions;
            this.saveTransactions(transactions);
        }

        return transactions;
    },

    saveTransactions(transactions) {
        this.saveState(null, transactions);
    },

    addTransaction({ walletId, amount, type, date, note, destinationWalletId }) {
        const transactions = this.getTransactions();
        const data = localStorage.getItem(StorageKeys.ACCOUNTS);
        const accounts = data ? JSON.parse(data) : DEFAULT_ACCOUNTS;
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            throw new Error('L\'importo deve essere un numero positivo.');
        }

        const txDate = date ? new Date(date).toISOString() : new Date().toISOString();
        const createdTxs = [];

        // ACCOUNT_FEE viene trattato come EXPENSE (uscita dal saldo)
        const effectiveType = type === TransactionTypes.ACCOUNT_FEE ? TransactionTypes.EXPENSE : type;

        if (type === TransactionTypes.TRANSFER) {
            if (!destinationWalletId) {
                throw new Error('Selezionare un wallet di destinazione per il trasferimento.');
            }
            if (walletId === destinationWalletId) {
                throw new Error('Il wallet di origine e destinazione non possono coincidere.');
            }

            const sourceId = `tx_${Date.now()}_out`;
            const destId = `tx_${Date.now()}_in`;

            const sourceTx = {
                id: sourceId,
                walletId,
                destinationWalletId,
                amount: -Math.abs(numAmount),
                type: TransactionTypes.TRANSFER,
                date: txDate,
                note: note || 'Trasferimento in uscita',
                linkedTransactionId: destId
            };

            const destTx = {
                id: destId,
                walletId: destinationWalletId,
                sourceWalletId: walletId,
                amount: Math.abs(numAmount),
                type: TransactionTypes.TRANSFER,
                date: txDate,
                note: note || 'Trasferimento in entrata',
                linkedTransactionId: sourceId
            };

            transactions.push(sourceTx, destTx);
            createdTxs.push(sourceTx, destTx);

            this._updateWalletBalance(accounts, walletId, -Math.abs(numAmount));
            this._updateWalletBalance(accounts, destinationWalletId, Math.abs(numAmount));

        } else {
            // ACCOUNT_FEE e EXPENSE sono entrambe uscite (negativo)
            const isExpenseType = effectiveType === TransactionTypes.EXPENSE;
            const finalAmount = isExpenseType ? -Math.abs(numAmount) : Math.abs(numAmount);
            const newTx = {
                id: `tx_${Date.now()}`,
                walletId,
                amount: finalAmount,
                type,          // manteniamo il tipo originale (ACCOUNT_FEE) per il filtraggio
                date: txDate,
                note: note || ''
            };
            transactions.push(newTx);
            createdTxs.push(newTx);

            this._updateWalletBalance(accounts, walletId, finalAmount);
        }

        this.saveState(accounts, transactions);
        return createdTxs;
    },

    importBatchExpenses(walletId, expensesList = []) {
        if (!walletId || !Array.isArray(expensesList) || expensesList.length === 0) {
            return [];
        }
        const transactions = this.getTransactions();
        const data = localStorage.getItem(StorageKeys.ACCOUNTS);
        const accounts = data ? JSON.parse(data) : DEFAULT_ACCOUNTS;
        const createdTxs = [];
        let totalNegativeAmount = 0;

        expensesList.forEach((exp, i) => {
            const numAmount = Math.abs(parseFloat(exp.amount) || 0);
            if (numAmount <= 0) return;

            const cat = exp.categoryObj || categorizeExpense(exp.description);
            const catName = cat.name || cat;

            const newTx = {
                id: `tx_imp_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 5)}`,
                walletId,
                amount: -numAmount,
                type: TransactionTypes.EXPENSE,
                category: cat.id || 'OTHER',
                categoryName: catName,
                date: exp.date ? new Date(exp.date).toISOString() : new Date().toISOString(),
                note: exp.description ? `[${catName}] ${exp.description}` : `Spesa [${catName}]`
            };

            transactions.push(newTx);
            createdTxs.push(newTx);
            totalNegativeAmount -= numAmount;
        });

        if (createdTxs.length > 0) {
            this._updateWalletBalance(accounts, walletId, totalNegativeAmount);
            this.saveState(accounts, transactions);
        }
        return createdTxs;
    },

    deleteTransaction(transactionId) {
        let transactions = this.getTransactions();
        const data = localStorage.getItem(StorageKeys.ACCOUNTS);
        let accounts = data ? JSON.parse(data) : DEFAULT_ACCOUNTS;

        const txToDelete = transactions.find(t => t.id === transactionId);
        if (!txToDelete) {
            throw new Error('Transazione non trovata.');
        }

        if (txToDelete.type === TransactionTypes.TRANSFER && txToDelete.linkedTransactionId) {
            const linkedId = txToDelete.linkedTransactionId;
            const linkedTx = transactions.find(t => t.id === linkedId);

            this._updateWalletBalance(accounts, txToDelete.walletId, -txToDelete.amount);
            if (linkedTx) {
                this._updateWalletBalance(accounts, linkedTx.walletId, -linkedTx.amount);
            }

            transactions = transactions.filter(t => t.id !== transactionId && t.id !== linkedId);
        } else {
            this._updateWalletBalance(accounts, txToDelete.walletId, -txToDelete.amount);
            transactions = transactions.filter(t => t.id !== transactionId);
        }

        this.saveState(accounts, transactions);
    },

    getAllAccountsRaw() {
        const data = localStorage.getItem(StorageKeys.ACCOUNTS);
        let accounts = data ? JSON.parse(data) : DEFAULT_ACCOUNTS;
        return accounts;
    },

    updateWalletBalanceDirect(walletId, newBalance) {
        const accounts = this.getAllAccountsRaw();
        const transactions = this.getTransactions();
        const numBalance = parseFloat(newBalance);
        if (isNaN(numBalance)) {
            throw new Error('Inserire un saldo valido.');
        }

        for (const acc of accounts) {
            for (const w of acc.wallets) {
                if (w.id === walletId) {
                    const balance = Math.round(numBalance * 100) / 100;
                    const adjustment = Math.round((balance - w.balance) * 100) / 100;
                    w.balance = balance;
                    if (adjustment !== 0) {
                        transactions.push({
                            id: `tx_balance_adjustment_${Date.now()}`,
                            walletId,
                            amount: adjustment,
                            type: TransactionTypes.BALANCE_ADJUSTMENT,
                            date: new Date().toISOString(),
                            note: 'Rettifica saldo contabile'
                        });
                    }
                    this.saveState(accounts, transactions);
                    return w;
                }
            }
        }
        throw new Error('Wallet non trovato.');
    },

    _updateWalletBalance(accounts, walletId, delta) {
        for (const acc of accounts) {
            for (const w of acc.wallets) {
                if (w.id === walletId) {
                    w.balance = Math.round((w.balance + delta) * 100) / 100;
                    return;
                }
            }
        }
    },

    calculateCashFlow(transactions = []) {
        let totalIncome = 0;
        let totalExpense = 0;
        let totalInterest = 0;
        let totalAccountFees = 0;

        transactions.forEach(tx => {
            if (tx.type === TransactionTypes.INCOME) {
                totalIncome += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.ACCOUNT_FEE) {
                // Costi fissi conto: contano sia come spesa che separatamente
                totalAccountFees += Math.abs(tx.amount);
                totalExpense += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.EXPENSE) {
                totalExpense += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.INTEREST) {
                totalInterest += Math.abs(tx.amount);
            }
        });

        const netDelta = totalIncome - totalExpense + totalInterest;

        return {
            totalIncome: Math.round(totalIncome * 100) / 100,
            totalExpense: Math.round(totalExpense * 100) / 100,
            totalInterest: Math.round(totalInterest * 100) / 100,
            totalAccountFees: Math.round(totalAccountFees * 100) / 100,
            netDelta: Math.round(netDelta * 100) / 100
        };
    },

    calculateNetWorth(wallets = [], transactions = []) {
        let availableLiquidity = 0;
        let investedCapital = 0;

        wallets.forEach(w => {
            const bal = w.balance || 0;
            if (w.type === WalletTypes.INVESTMENT_PAC) {
                investedCapital += bal;
            } else if (w.type === WalletTypes.PENSION_FUND) {
                // Escluso dal calcolo del Patrimonio Netto Totale su richiesta utente
            } else {
                availableLiquidity += bal;
            }
        });

        transactions.forEach(tx => {
            if (tx.type === TransactionTypes.TRANSFER && tx.note && tx.note.includes('Ordine PAC') && tx.amount > 0) {
                investedCapital += Math.abs(tx.amount);
            }
        });

        const totalNetWorth = availableLiquidity + investedCapital;

        return {
            availableLiquidity: Math.round(availableLiquidity * 100) / 100,
            investedCapital: Math.round(investedCapital * 100) / 100,
            totalNetWorth: Math.round(totalNetWorth * 100) / 100
        };
    },

    calculatePensionTaxDeduction(transactions = [], year = new Date().getFullYear()) {
        const wallets = this.getWallets(true);
        const pensionWalletIds = new Set(wallets.filter(w => w.type === WalletTypes.PENSION_FUND).map(w => w.id));

        let currentYearContributed = 0;

        transactions.forEach(tx => {
            const txYear = new Date(tx.date).getFullYear();
            if (txYear === year && (pensionWalletIds.has(tx.walletId) || pensionWalletIds.has(tx.destinationWalletId)) && tx.amount > 0) {
                currentYearContributed += Math.abs(tx.amount);
            }
        });

        const limit = StorageKeys.PENSION_LIMIT;
        const remaining = Math.max(0, limit - currentYearContributed);
        const percentage = Math.min(100, Math.round((currentYearContributed / limit) * 100));

        return {
            currentYearContributed: Math.round(currentYearContributed * 100) / 100,
            limit,
            remaining: Math.round(remaining * 100) / 100,
            percentage
        };
    },

    getMonthlyHistory(transactions = []) {
        const months = {};

        transactions.forEach(tx => {
            const date = new Date(tx.date);
            const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

            if (!months[monthKey]) {
                months[monthKey] = {
                    monthKey,
                    year: date.getFullYear(),
                    monthName: date.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }),
                    totalIncome: 0,
                    totalExpense: 0,
                    totalInterest: 0,
                    totalInvested: 0,
                    totalPension: 0,
                    totalAccountFees: 0,
                    transfers: []
                };
            }

            const m = months[monthKey];
            const isPensionTx = (tx.walletId === 'w_pension_main' || tx.destinationWalletId === 'w_pension_main') || (tx.note && tx.note.includes('Fondo Pensione'));

            if (tx.type === TransactionTypes.INCOME) {
                m.totalIncome += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.ACCOUNT_FEE) {
                // Costi fissi conto: contano sia come spesa totale che separatamente
                m.totalAccountFees += Math.abs(tx.amount);
                m.totalExpense += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.EXPENSE) {
                m.totalExpense += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.INTEREST) {
                m.totalInterest += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.TRANSFER) {
                if (isPensionTx) {
                    if (tx.amount > 0 || tx.walletId === 'w_pension_main') {
                        m.totalPension += Math.abs(tx.amount);
                    }
                } else {
                    if (tx.amount < 0) {
                        m.transfers.push(tx);
                    }
                    if (tx.note && tx.note.includes('Ordine PAC') && tx.amount > 0) {
                        m.totalInvested += Math.abs(tx.amount);
                    }
                }
            }
        });

        return Object.values(months).map(m => {
            const netDelta = m.totalIncome - m.totalExpense + m.totalInterest;
            return {
                ...m,
                totalIncome: Math.round(m.totalIncome * 100) / 100,
                totalExpense: Math.round(m.totalExpense * 100) / 100,
                totalInterest: Math.round(m.totalInterest * 100) / 100,
                totalInvested: Math.round(m.totalInvested * 100) / 100,
                totalPension: Math.round(m.totalPension * 100) / 100,
                totalAccountFees: Math.round(m.totalAccountFees * 100) / 100,
                netDelta: Math.round(netDelta * 100) / 100
            };
        }).sort((a, b) => b.monthKey.localeCompare(a.monthKey));
    }
};
