/**
 * INVESTMENT AGENT | Bank & Accounts Engine (Oeconomia Core Integration)
 */

export const WalletTypes = {
    STANDARD: 'STANDARD',           // Liquido Principale (BPM, Revolut Principale)
    SAVINGS: 'SAVINGS',             // Conto Deposito (Revolut Deposito 2.5%)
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
    INVESTMENT: 'INVESTMENT',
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

// Cedole BTP attese nette per ciascuna scadenza trimestrale (BTP1 ~180€, BTP2 ~280€, BTP3 ~246€).
// Sono una previsione nel confronto Reale/Teorico; gli incassi reali
// continuano a provenire esclusivamente dalle transazioni INTEREST.
export const BTP_QUARTERLY_COUPONS = Object.freeze([180, 280, 246]);
export const ACCOUNT_INTEREST_TAX_RATE = 0.26;

// ── PIANO CEDOLE BTP UFFICIALE (ACCREDITO AUTOMATICO SU CONTO BPM) ──
export const BTP_COUPON_SCHEDULES = Object.freeze([
    {
        id: 'btp1',
        name: 'BTP Valore 2028',
        isin: 'IT0005565400',
        nominal: 20000,
        emissionDate: '2023-10-10',
        maturityDate: '2028-10-10',
        months: [1, 4, 7, 10], // Gennaio, Aprile, Luglio, Ottobre
        day: 10,
        getNetCoupon: (year) => {
            const grossRate = year <= 2026 ? 0.0410 : 0.0450;
            return Math.round((20000 * grossRate * 0.875 / 4) * 100) / 100;
        }
    },
    {
        id: 'btp2',
        name: 'BTP Valore 2032',
        isin: 'IT0005672024',
        nominal: 50000,
        emissionDate: '2025-10-28',
        maturityDate: '2032-10-28',
        months: [1, 4, 7, 10],
        day: 28,
        getNetCoupon: (year) => {
            let grossRate = 0.0260;
            if (year >= 2029 && year <= 2030) grossRate = 0.0310;
            else if (year >= 2031) grossRate = 0.0400;
            return Math.round((50000 * grossRate * 0.875 / 4) * 100) / 100;
        }
    },
    {
        id: 'btp3',
        name: 'BTP Valore 2031',
        isin: 'IT0005735201',
        nominal: 30000,
        emissionDate: '2026-10-27',
        maturityDate: '2031-10-27',
        months: [1, 4, 7, 10],
        day: 27,
        getNetCoupon: (year) => {
            let grossRate = 0.0375;
            if (year >= 2029 && year <= 2030) grossRate = 0.0420;
            else if (year >= 2031) grossRate = 0.0475;
            return Math.round((30000 * grossRate * 0.875 / 4) * 100) / 100;
        }
    }
]);

export const BTP_COUPONS_START_DATE = '2026-10-18';

export function getScheduledBtpCoupons(options = {}) {
    const { minDate = new Date(BTP_COUPONS_START_DATE), maxDate = null } = options;
    const scheduledCoupons = [];

    for (const btp of BTP_COUPON_SCHEDULES) {
        const startEmission = new Date(btp.emissionDate);
        const endMaturity = new Date(btp.maturityDate);

        const startYear = startEmission.getFullYear();
        const endYear = endMaturity.getFullYear();

        for (let y = startYear; y <= endYear; y++) {
            for (const month of btp.months) {
                const couponDate = new Date(Date.UTC(y, month - 1, btp.day, 9, 0, 0));
                
                // Il primo stacco cedolare avviene dopo un trimestre dall'emissione (almeno 60 giorni); non si stacca oltre la scadenza
                if (couponDate.getTime() - startEmission.getTime() < 60 * 24 * 60 * 60 * 1000 || couponDate > endMaturity) continue;

                // Filtro per data contabile minima (default 2026-10-18: le cedole antecedenti sono già incluse nel saldo del conto)
                if (minDate && couponDate < minDate) continue;

                // Filtro per data contabile massima
                if (maxDate && couponDate > maxDate) continue;

                const amount = btp.getNetCoupon(y);
                const dateStr = couponDate.toISOString().slice(0, 10);
                const formattedDate = `${String(btp.day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${y}`;
                
                scheduledCoupons.push({
                    btpId: btp.id,
                    btpName: btp.name,
                    isin: btp.isin,
                    amount,
                    date: couponDate.toISOString(),
                    dateStr,
                    formattedDate,
                    txId: `tx_btp_coupon_${btp.id}_${dateStr}`,
                    couponKey: `${btp.id}_${dateStr}`,
                    note: `Cedola ${btp.name} (${btp.isin}) - Stacco ${formattedDate}`
                });
            }
        }
    }

    scheduledCoupons.sort((a, b) => new Date(a.date) - new Date(b.date));
    return scheduledCoupons;
}

export function getDueBtpCoupons(currentDate = new Date(), minDate = new Date(BTP_COUPONS_START_DATE)) {
    return getScheduledBtpCoupons({ minDate, maxDate: new Date(currentDate) });
}

export function getBtpGrossRateForYear(btpId, year) {
    if (btpId === 'btp1') return year <= 2026 ? 4.10 : 4.50;
    if (btpId === 'btp2') return year >= 2031 ? 4.00 : (year >= 2029 ? 3.10 : 2.60);
    if (btpId === 'btp3') return year >= 2031 ? 4.75 : (year >= 2029 ? 4.20 : 3.75);
    return 0;
}

function toLocalIsoDate(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isBtpCouponCredited(coupon, transactions = []) {
    return Array.isArray(transactions) && transactions.some(t =>
        t.btpCouponKey === coupon.couponKey ||
        (t.note && t.note.includes(coupon.isin) && t.note.includes(coupon.formattedDate))
    );
}

/**
 * Restituisce il prossimo stacco cedolare BTP in calendario a partire dalla data corrente,
 * escludendo gli stacchi già passati, già accreditati nelle transazioni o relativi a BTP liquidati (nominal <= 0).
 */
export function getNextBtpCoupon(currentDate = new Date(), transactions = [], btpPortfolio = null) {
    const todayStr = toLocalIsoDate(currentDate);
    const allScheduled = getScheduledBtpCoupons({ minDate: null });

    const upcoming = allScheduled.filter(c => {
        if (c.dateStr < todayStr) return false;
        if (btpPortfolio && btpPortfolio[c.btpId] && Number(btpPortfolio[c.btpId].nominal) <= 0) return false;
        if (isBtpCouponCredited(c, transactions)) return false;
        return true;
    });

    if (upcoming.length === 0) return null;

    const next = upcoming[0];
    const btpSpec = BTP_COUPON_SCHEDULES.find(b => b.id === next.btpId);
    const customNominal = btpPortfolio && btpPortfolio[next.btpId] && btpPortfolio[next.btpId].nominal !== undefined
        ? Number(btpPortfolio[next.btpId].nominal)
        : (btpSpec ? btpSpec.nominal : null);

    if (btpSpec && customNominal !== null && customNominal !== btpSpec.nominal) {
        const couponYear = Number(next.dateStr.slice(0, 4));
        const grossRate = getBtpGrossRateForYear(next.btpId, couponYear);
        const scaledAmount = Math.round((customNominal * (grossRate / 100) * 0.875 / 4) * 100) / 100;
        return { ...next, amount: scaledAmount };
    }

    return next;
}

/**
 * Restituisce il riepilogo dinamico dei BTP attivi alla data corrente usando il tasso
 * della prossima cedola in maturazione per ciascun titolo.
 */
export function getActiveBtpSummary(currentDate = new Date(), btpPortfolio = null) {
    const todayStr = toLocalIsoDate(currentDate);
    const allScheduled = getScheduledBtpCoupons({ minDate: null });

    const items = BTP_COUPON_SCHEDULES.map(btp => {
        const nominal = btpPortfolio && btpPortfolio[btp.id] && btpPortfolio[btp.id].nominal !== undefined
            ? Number(btpPortfolio[btp.id].nominal)
            : btp.nominal;
        const nextForBtp = allScheduled.find(c => c.btpId === btp.id && c.dateStr >= todayStr) || null;
        const activeYear = nextForBtp ? Number(nextForBtp.dateStr.slice(0, 4)) : (currentDate instanceof Date ? currentDate.getFullYear() : new Date(currentDate).getFullYear());
        const grossRate = getBtpGrossRateForYear(btp.id, activeYear);
        const isActive = nominal > 0 && nextForBtp !== null;
        const netQuarterly = isActive ? Math.round((nominal * (grossRate / 100) * 0.875 / 4) * 100) / 100 : 0;
        const netAnnual = Math.round(netQuarterly * 4 * 100) / 100;

        return {
            id: btp.id,
            name: btp.name,
            isin: btp.isin,
            nominal,
            grossRate,
            netQuarterly,
            netAnnual,
            nextCouponDate: nextForBtp ? nextForBtp.formattedDate : null,
            isActive
        };
    });

    const totalAnnualNet = Math.round(items.reduce((sum, item) => sum + item.netAnnual, 0) * 100) / 100;
    return { items, totalAnnualNet };
}

// ── COSTI FISSI RICORRENTI (CANONE CONTO AUTOMATICO) ──
export const RECURRING_FEES = Object.freeze([
    {
        id: 'rec_bpm_monthly_fee',
        walletId: 'w_bpm_main',
        amount: 8.00,
        dayOfMonth: 10,
        type: TransactionTypes.ACCOUNT_FEE,
        note: 'Canone Mensile Conto BPM',
        startDate: '2026-11-01'
    }
]);

export function getDueRecurringFees(currentDate = new Date(), transactions = []) {
    const dueFees = [];
    const targetDate = new Date(currentDate);
    if (isNaN(targetDate.getTime())) return dueFees;

    const curYear = targetDate.getFullYear();
    const curMonth = targetDate.getMonth() + 1; // 1-12
    const curDay = targetDate.getDate();

    for (const rule of RECURRING_FEES) {
        const start = new Date(rule.startDate);
        const startYear = start.getFullYear();
        const startMonth = start.getMonth() + 1;

        let y = startYear;
        let m = startMonth;

        while (y < curYear || (y === curYear && m <= curMonth)) {
            // Se siamo nel mese corrente, è scaduto solo se il giorno corrente >= dayOfMonth
            const isDue = (y < curYear || m < curMonth) || (curDay >= rule.dayOfMonth);

            if (isDue) {
                const alreadyExists = transactions.some(t => {
                    if (t.walletId !== rule.walletId) return false;
                    const d = new Date(t.date);
                    if (isNaN(d.getTime())) return false;
                    const sameYear = d.getFullYear() === y;
                    const sameMonth = (d.getMonth() + 1) === m;
                    if (!sameYear || !sameMonth) return false;

                    // Corrispondenza per ACCOUNT_FEE da 8€ o identificativo regola o causale canone
                    const isSameAmount = Math.abs(Math.abs(Number(t.amount)) - rule.amount) < 0.01;
                    const isFeeType = t.type === TransactionTypes.ACCOUNT_FEE || (t.type === TransactionTypes.EXPENSE && isSameAmount);
                    const isSameRule = t.recurringFeeId === rule.id;
                    const hasCanoneNote = t.note && (t.note.toLowerCase().includes('canone') || t.note.toLowerCase().includes('spese tenuta'));

                    return isSameRule || (isFeeType && (isSameAmount || hasCanoneNote));
                });

                if (!alreadyExists) {
                    const pad = n => String(n).padStart(2, '0');
                    const feeDate = new Date(Date.UTC(y, m - 1, rule.dayOfMonth, 9, 0, 0)).toISOString();
                    dueFees.push({
                        id: `tx_fee_${rule.walletId}_${y}_${pad(m)}`,
                        recurringFeeId: rule.id,
                        walletId: rule.walletId,
                        amount: rule.amount,
                        type: rule.type,
                        note: rule.note,
                        date: feeDate,
                        isAutoFee: true
                    });
                }
            }

            m++;
            if (m > 12) {
                m = 1;
                y++;
            }
        }
    }

    return dueFees;
}

const ITALIAN_MONTH_NAMES = [
    'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
    'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
];

const ITALIAN_MONTH_SHORT = [
    'Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu',
    'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'
];

/**
 * Calcola gli estratti conto mensili distinti per una Carta di Credito con addebito differito
 * (es. spese di Novembre -> addebito il 15 Dicembre; spese di Dicembre -> addebito il 15 Gennaio).
 * Supporta:
 * - Saldi mirati (taggati con `creditCardStatementMonth: 'YYYY-MM'`)
 * - Saldi manuali/storici senza tag, allocati cronologicamente in modalità FIFO dal mese più vecchio.
 */
export function calculateCreditCardStatements(wallet, transactions = [], currentDate = new Date()) {
    const round2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
    const pad = (n) => String(n).padStart(2, '0');
    const walletId = typeof wallet === 'string' ? wallet : wallet?.id;
    const billingDay = (typeof wallet === 'object' && wallet?.billingDay) ? Number(wallet.billingDay) : 15;
    const fundingWalletId = (typeof wallet === 'object' && wallet?.fundingWalletId) ? wallet.fundingWalletId : 'w_bpm_main';

    const refDate = new Date(currentDate);
    const curYear = isNaN(refDate.getTime()) ? new Date().getFullYear() : refDate.getFullYear();
    const curMonth = isNaN(refDate.getTime()) ? (new Date().getMonth() + 1) : (refDate.getMonth() + 1);
    const curDay = isNaN(refDate.getTime()) ? new Date().getDate() : refDate.getDate();

    const emptyResult = {
        walletId: walletId || null,
        billingDay,
        fundingWalletId,
        totalUnpaidDebt: 0,
        closedPendingTotal: 0,
        openCurrentTotal: 0,
        nextDebitStatement: null,
        unpaidStatements: [],
        allStatements: []
    };

    if (!walletId || !Array.isArray(transactions)) return emptyResult;

    const cardTxs = transactions
        .filter(t => t && t.walletId === walletId && Number(t.amount) !== 0)
        .map(t => ({ ...t, _dateObj: new Date(t.date) }))
        .filter(t => !isNaN(t._dateObj.getTime()))
        .sort((a, b) => a._dateObj.getTime() - b._dateObj.getTime());

    const statementsMap = new Map();
    const taggedCredits = new Map();
    let untaggedCreditsTotal = 0;

    for (const tx of cardTxs) {
        const amt = Number(tx.amount) || 0;
        if (amt < 0) {
            const y = tx._dateObj.getFullYear();
            const m = tx._dateObj.getMonth() + 1;
            const monthKey = `${y}-${pad(m)}`;
            if (!statementsMap.has(monthKey)) {
                const debitMonth = m === 12 ? 1 : m + 1;
                const debitYear = m === 12 ? y + 1 : y;
                const debitDateISO = new Date(Date.UTC(debitYear, debitMonth - 1, billingDay, 9, 0, 0)).toISOString();
                const debitDateInput = `${debitYear}-${pad(debitMonth)}-${pad(billingDay)}`;
                statementsMap.set(monthKey, {
                    monthKey,
                    year: y,
                    month: m,
                    monthLabel: `${ITALIAN_MONTH_NAMES[m - 1]} ${y}`,
                    monthShortLabel: `${ITALIAN_MONTH_SHORT[m - 1]} ${y}`,
                    debitYear,
                    debitMonth,
                    debitDay: billingDay,
                    debitDate: debitDateISO,
                    debitDateInput,
                    debitDateLabel: `${billingDay} ${ITALIAN_MONTH_NAMES[debitMonth - 1]} ${debitYear}`,
                    debitDateShort: `${pad(billingDay)}/${pad(debitMonth)}/${debitYear}`,
                    debitDateCompact: `${pad(billingDay)}/${pad(debitMonth)}`,
                    totalCharged: 0,
                    settledAmount: 0,
                    remainingDebt: 0,
                    txCount: 0,
                    transactions: [],
                    status: 'OPEN'
                });
            }
            const st = statementsMap.get(monthKey);
            st.totalCharged = round2(st.totalCharged + Math.abs(amt));
            st.txCount += 1;
            st.transactions.push(tx);
        } else if (amt > 0) {
            if (tx.creditCardStatementMonth && typeof tx.creditCardStatementMonth === 'string') {
                const prev = taggedCredits.get(tx.creditCardStatementMonth) || 0;
                taggedCredits.set(tx.creditCardStatementMonth, round2(prev + amt));
            } else {
                untaggedCreditsTotal = round2(untaggedCreditsTotal + amt);
            }
        }
    }

    const allStatements = Array.from(statementsMap.values()).sort((a, b) => a.monthKey.localeCompare(b.monthKey));

    // Pass 1: applica i saldi esplicitamente associati a un mese di estratto conto
    for (const st of allStatements) {
        const tagged = taggedCredits.get(st.monthKey) || 0;
        if (tagged > 0) {
            const applied = Math.min(st.totalCharged, tagged);
            st.settledAmount = round2(st.settledAmount + applied);
            const excess = round2(tagged - applied);
            if (excess > 0) {
                untaggedCreditsTotal = round2(untaggedCreditsTotal + excess);
            }
        }
    }

    // Pass 2: applica eventuali saldi storici/manuali senza tag in ordine cronologico (FIFO)
    let remainingPool = untaggedCreditsTotal;
    for (const st of allStatements) {
        if (remainingPool <= 0.005) break;
        const stillOwed = round2(st.totalCharged - st.settledAmount);
        if (stillOwed > 0.005) {
            const applied = Math.min(stillOwed, remainingPool);
            st.settledAmount = round2(st.settledAmount + applied);
            remainingPool = round2(remainingPool - applied);
        }
    }

    // Classificazione stato di ciascun estratto conto
    for (const st of allStatements) {
        st.remainingDebt = Math.max(0, round2(st.totalCharged - st.settledAmount));
        if (st.remainingDebt <= 0.01) {
            st.remainingDebt = 0;
            st.status = 'PAID';
        } else {
            const isDebitDue =
                curYear > st.debitYear ||
                (curYear === st.debitYear && curMonth > st.debitMonth) ||
                (curYear === st.debitYear && curMonth === st.debitMonth && curDay >= st.debitDay);

            const isMonthClosed =
                curYear > st.year ||
                (curYear === st.year && curMonth > st.month);

            if (isDebitDue) {
                st.status = 'DUE';
            } else if (isMonthClosed) {
                st.status = 'CLOSED_PENDING';
            } else {
                st.status = 'OPEN';
            }
        }
    }

    const unpaidStatements = allStatements.filter(st => st.remainingDebt > 0.01);
    const totalUnpaidDebt = round2(unpaidStatements.reduce((s, st) => s + st.remainingDebt, 0));
    const closedPendingTotal = round2(
        unpaidStatements
            .filter(st => st.status === 'CLOSED_PENDING' || st.status === 'DUE')
            .reduce((s, st) => s + st.remainingDebt, 0)
    );
    const openCurrentTotal = round2(
        unpaidStatements
            .filter(st => st.status === 'OPEN')
            .reduce((s, st) => s + st.remainingDebt, 0)
    );

    return {
        walletId,
        billingDay,
        fundingWalletId,
        totalUnpaidDebt,
        closedPendingTotal,
        openCurrentTotal,
        nextDebitStatement: unpaidStatements[0] || null,
        unpaidStatements,
        allStatements
    };
}

/**
 * Restituisce gli estratti conto di carte di credito la cui data di addebito (es. il 15 del mese successivo)
 * è già stata raggiunta o superata alla `currentDate` e che hanno ancora un debito residuo > 0.
 */
export function getDueCreditCardStatements(wallets = [], transactions = [], currentDate = new Date()) {
    const dueList = [];
    if (!Array.isArray(wallets)) return dueList;

    const cardWallets = wallets.filter(w => w && w.type === WalletTypes.CREDIT_CARD);
    for (const card of cardWallets) {
        const summary = calculateCreditCardStatements(card, transactions, currentDate);
        for (const st of summary.unpaidStatements) {
            if (st.status !== 'DUE' || st.remainingDebt <= 0.01) continue;

            // Doppia verifica di idempotenza: se esiste già un addebito automatico per questo mese, non replicare
            const alreadyAutoSettled = transactions.some(t =>
                t.walletId === card.id &&
                Number(t.amount) > 0 &&
                t.creditCardStatementMonth === st.monthKey &&
                t.isAutoCreditCardSettlement === true
            );
            if (alreadyAutoSettled) continue;

            dueList.push({
                walletId: card.id,
                walletName: card.name || 'Carta di Credito BPM',
                fundingWalletId: summary.fundingWalletId,
                monthKey: st.monthKey,
                monthLabel: st.monthLabel,
                amount: st.remainingDebt,
                debitDate: st.debitDate,
                debitDateShort: st.debitDateShort,
                note: `Addebito Automatico Estratto Conto ${card.name || 'Carta di Credito BPM'} (${st.monthLabel})`
            });
        }
    }

    return dueList;
}

export function calculateInterestProjection(wallets = [], transactions = [], date = new Date(), options = {}) {
    // Compatibilità con il precedente uso della funzione: (wallets, date) o (wallets, transactions, date).
    if (transactions instanceof Date) {
        options = (date && typeof date === 'object' && !(date instanceof Date)) ? date : {};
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

    let btpToDate = 0;
    if (options && options.btpStartDate) {
        const start = new Date(options.btpStartDate);
        const startDay = Math.round((Date.UTC(start.getFullYear(), start.getMonth(), start.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 86400000);
        if (dayOfYear > startDay) {
            btpToDate = btpAnnual * ((dayOfYear - startDay) / 365);
        } else {
            btpToDate = 0;
        }
    } else {
        btpToDate = btpAnnual * (dayOfYear / 365);
    }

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

export function calculateConsolidatedPassiveIncome(wallets = [], yearOrDate = new Date(), btpPortfolio = null) {
    // 1. Dettaglio Cedole BTP Valore (tassazione agevolata 12.5%)
    // Se viene passato un Date (default: oggi), usa il tasso Step-Up della prossima cedola in maturazione
    // così Cockpit, Analytics e CFO Metrics mostrano sempre lo stesso dato coerente.
    // Se viene passato un anno intero esplicito (es. 2026), calcola per quell'anno di calendario.
    const useDateMode = yearOrDate instanceof Date;
    const year = useDateMode ? yearOrDate.getFullYear() : Number(yearOrDate);
    const btpDetails = useDateMode
        ? getActiveBtpSummary(yearOrDate, btpPortfolio).items.map(item => {
            const grossAnnual = item.isActive ? Math.round(item.nominal * (item.grossRate / 100) * 100) / 100 : 0;
            const netYield = item.nominal > 0 ? Math.round(((item.netAnnual / item.nominal) * 100) * 100) / 100 : 0;
            return {
                id: item.id,
                name: item.name,
                isin: item.isin,
                nominal: item.isActive ? item.nominal : 0,
                grossRate: item.grossRate,
                netQuarterly: item.netQuarterly,
                netAnnual: item.netAnnual,
                grossAnnual,
                netYield
            };
        })
        : BTP_COUPON_SCHEDULES.map(btp => {
            const netQuarterly = btp.getNetCoupon(year);
            const netAnnual = Math.round(netQuarterly * 4 * 100) / 100;
            const grossRate = getBtpGrossRateForYear(btp.id, year);
            const grossAnnual = Math.round(btp.nominal * (grossRate / 100) * 100) / 100;
            const netYield = Math.round(((netAnnual / btp.nominal) * 100) * 100) / 100;
            return {
                id: btp.id,
                name: btp.name,
                isin: btp.isin,
                nominal: btp.nominal,
                grossRate,
                netQuarterly,
                netAnnual,
                grossAnnual,
                netYield
            };
        });

    const totalBtpNominal = btpDetails.reduce((sum, b) => sum + b.nominal, 0);
    const totalBtpAnnualNet = Math.round(btpDetails.reduce((sum, b) => sum + b.netAnnual, 0) * 100) / 100;
    const totalBtpAnnualGross = Math.round(btpDetails.reduce((sum, b) => sum + b.grossAnnual, 0) * 100) / 100;
    const totalBtpQuarterlyNet = Math.round(btpDetails.reduce((sum, b) => sum + b.netQuarterly, 0) * 100) / 100;
    const totalBtpMonthlyNet = Math.round((totalBtpAnnualNet / 12) * 100) / 100;
    const btpWeightedNetYield = totalBtpNominal > 0 ? Math.round(((totalBtpAnnualNet / totalBtpNominal) * 100) * 100) / 100 : 0;

    // 2. Dettaglio Interessi Conti Remunerati (tassazione 26%)
    const remuneratedWallets = wallets.filter(w => (w.interestRate || 0) > 0 && w.id !== 'w_pension_main');
    const accountDetails = remuneratedWallets.map(w => {
        const bal = Math.max(0, w.balance || 0);
        const rate = w.interestRate || 0;
        const grossAnnual = Math.round(bal * (rate / 100) * 100) / 100;
        const netAnnual = Math.round(grossAnnual * (1 - ACCOUNT_INTEREST_TAX_RATE) * 100) / 100;
        const netMonthly = Math.round((netAnnual / 12) * 100) / 100;
        const netRate = Math.round(rate * (1 - ACCOUNT_INTEREST_TAX_RATE) * 100) / 100;
        return {
            id: w.id,
            accountName: w.accountName || w.name,
            name: w.name,
            balance: bal,
            rate,
            netRate,
            grossAnnual,
            netAnnual,
            netMonthly
        };
    });

    const totalAccountBalance = Math.round(accountDetails.reduce((sum, a) => sum + a.balance, 0) * 100) / 100;
    const totalAccountAnnualGross = Math.round(accountDetails.reduce((sum, a) => sum + a.grossAnnual, 0) * 100) / 100;
    const totalAccountAnnualNet = Math.round(accountDetails.reduce((sum, a) => sum + a.netAnnual, 0) * 100) / 100;
    const totalAccountMonthlyNet = Math.round((totalAccountAnnualNet / 12) * 100) / 100;
    const accountWeightedNetYield = totalAccountBalance > 0 ? Math.round(((totalAccountAnnualNet / totalAccountBalance) * 100) * 100) / 100 : 0;

    // 3. Totale Consolidato (Unico Posto: BTP + Conti)
    const totalCapital = Math.round((totalBtpNominal + totalAccountBalance) * 100) / 100;
    const totalAnnualGross = Math.round((totalBtpAnnualGross + totalAccountAnnualGross) * 100) / 100;
    const totalAnnualNet = Math.round((totalBtpAnnualNet + totalAccountAnnualNet) * 100) / 100;
    const totalMonthlyNet = Math.round((totalAnnualNet / 12) * 100) / 100;
    const totalQuarterlyNet = Math.round((totalAnnualNet / 4) * 100) / 100;
    const weightedNetYield = totalCapital > 0 ? Math.round(((totalAnnualNet / totalCapital) * 100) * 100) / 100 : 0;
    const weightedGrossYield = totalCapital > 0 ? Math.round(((totalAnnualGross / totalCapital) * 100) * 100) / 100 : 0;

    return {
        year,
        btpDetails,
        totalBtpNominal,
        totalBtpAnnualGross,
        totalBtpAnnualNet,
        totalBtpQuarterlyNet,
        totalBtpMonthlyNet,
        btpWeightedNetYield,
        accountDetails,
        totalAccountBalance,
        totalAccountAnnualGross,
        totalAccountAnnualNet,
        totalAccountMonthlyNet,
        accountWeightedNetYield,
        totalCapital,
        totalAnnualGross,
        totalAnnualNet,
        totalMonthlyNet,
        totalQuarterlyNet,
        weightedNetYield,
        weightedGrossYield
    };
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
                balance: 8922.00,
                interestRate: 0,
                isTaxDeductible: false
            },
            {
                id: 'w_bpm_card',
                accountId: 'acc_bpm',
                name: 'Carta di Credito BPM',
                type: WalletTypes.CREDIT_CARD,
                balance: -2000.00,
                billingDay: 15,
                interestRate: 0,
                isTaxDeductible: false
            }
        ]
    },
    {
        id: 'acc_bbva',
        name: 'BBVA',
        institutionType: AccountTypes.BANK,
        icon: '💎',
        color: '#0284c7',
        wallets: [
            {
                id: 'w_bbva_main',
                accountId: 'acc_bbva',
                name: 'Conto Corrente Remunerato (4.0%)',
                type: WalletTypes.STANDARD_SAVINGS,
                balance: 0.00,
                interestRate: 4.00,
                promoMonths: 6,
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
                name: 'Conto Remunerato (2.5%)',
                type: WalletTypes.STANDARD_SAVINGS,
                balance: 49253.29,
                interestRate: 2.50,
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
                balance: 838.00,
                interestRate: 0,
                isTaxDeductible: false
            },
            {
                id: 'w_revolut_savings',
                accountId: 'acc_revolut',
                name: 'Conto Deposito (2.5%)',
                type: WalletTypes.SAVINGS,
                balance: 31023.62,
                interestRate: 2.5,
                isTaxDeductible: false
            }
        ]
    },
    {
        id: 'acc_allianz_bank',
        name: 'Allianz Bank',
        institutionType: AccountTypes.BANK,
        icon: '🏦',
        color: '#003781',
        wallets: [
            {
                id: 'w_allianz_main',
                accountId: 'acc_allianz_bank',
                name: 'Conto Corrente',
                type: WalletTypes.STANDARD,
                balance: 1100.00,
                interestRate: 0,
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

export function isPensionTransaction(tx, pensionWalletIds = new Set(['w_pension_main'])) {
    if (!tx) return false;
    if (pensionWalletIds.has(tx.walletId) || pensionWalletIds.has(tx.destinationWalletId)) return true;
    if (tx.category === 'pension' || tx.category === 'previdenza') return true;
    const note = (tx.note || '').toLowerCase();
    return note.includes('fondo pensione') || note.includes('pensione complementare') || note.includes('previdenza');
}

export const BankEngine = {
    async init() {
        // ── CRITICAL: Clear stale localStorage BEFORE loading from server ──
        // The server file (bank_data.json) is the SINGLE SOURCE OF TRUTH.
        // Without this clear, stale localStorage data would be sent back
        // to the server on the next saveState() call, corrupting the file.
        localStorage.removeItem(StorageKeys.ACCOUNTS);
        localStorage.removeItem(StorageKeys.TRANSACTIONS);

        try {
            const res = await fetch(getApiUrl('/api/bank-data'));
            if (res.ok) {
                const diskData = await res.json();

                if (diskData && diskData.accounts && Array.isArray(diskData.accounts) && diskData.accounts.length > 0) {
                    localStorage.setItem(StorageKeys.ACCOUNTS, JSON.stringify(diskData.accounts));
                }
                if (diskData && diskData.transactions && Array.isArray(diskData.transactions)) {
                    localStorage.setItem(StorageKeys.TRANSACTIONS, JSON.stringify(diskData.transactions));
                }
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

        // Auto-applica eventuali costi fissi ricorrenti maturati (es. Canone BPM 8€ il 10 del mese)
        this.applyDueRecurringFees();
        // Auto-addebita eventuali estratti conto Carta di Credito scaduti (il 15 del mese successivo su BPM)
        this.applyDueCreditCardSettlements();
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
            localStorage.setItem(StorageKeys.ACCOUNTS, JSON.stringify(accounts));
        }

        // Migration: Ensure Trade Republic interestRate is 2.50% & BBVA exists in standard accounts list
        let modified = false;
        accounts.forEach(acc => {
            if (acc.wallets) {
                acc.wallets.forEach(w => {
                    if (w.id === 'w_tr_main' && (w.interestRate !== 2.50 || w.name !== 'Conto Remunerato (2.5%)')) {
                        w.interestRate = 2.50;
                        w.name = 'Conto Remunerato (2.5%)';
                        modified = true;
                    }
                });
            }
        });
        if (accounts.some(a => a.id === 'acc_bpm') && accounts.some(a => a.id === 'acc_revolut') && !accounts.some(a => a.id === 'acc_bbva')) {
            const bbvaDef = DEFAULT_ACCOUNTS.find(a => a.id === 'acc_bbva');
            if (bbvaDef) {
                const bpmIdx = accounts.findIndex(a => a.id === 'acc_bpm');
                if (bpmIdx >= 0) {
                    accounts.splice(bpmIdx + 1, 0, JSON.parse(JSON.stringify(bbvaDef)));
                } else {
                    accounts.push(JSON.parse(JSON.stringify(bbvaDef)));
                }
                modified = true;
            }
        }
        if (modified) {
            localStorage.setItem(StorageKeys.ACCOUNTS, JSON.stringify(accounts));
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
        
        // Migration: Ensure Trade Republic interestRate is 2.50% & BBVA exists in standard accounts list
        let modified = false;
        accounts.forEach(acc => {
            if (acc.wallets) {
                acc.wallets.forEach(w => {
                    if (w.id === 'w_tr_main' && (w.interestRate !== 2.50 || w.name !== 'Conto Remunerato (2.5%)')) {
                        w.interestRate = 2.50;
                        w.name = 'Conto Remunerato (2.5%)';
                        modified = true;
                    }
                });
            }
        });
        if (accounts.some(a => a.id === 'acc_bpm') && accounts.some(a => a.id === 'acc_revolut') && !accounts.some(a => a.id === 'acc_bbva')) {
            const bbvaDef = DEFAULT_ACCOUNTS.find(a => a.id === 'acc_bbva');
            if (bbvaDef) {
                const bpmIdx = accounts.findIndex(a => a.id === 'acc_bpm');
                if (bpmIdx >= 0) {
                    accounts.splice(bpmIdx + 1, 0, JSON.parse(JSON.stringify(bbvaDef)));
                } else {
                    accounts.push(JSON.parse(JSON.stringify(bbvaDef)));
                }
                modified = true;
            }
        }
        if (modified) {
            localStorage.setItem(StorageKeys.ACCOUNTS, JSON.stringify(accounts));
        }
        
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

    addTransaction({ walletId, amount, type, date, note, destinationWalletId, creditCardStatementMonth = null, isAutoCreditCardSettlement = false }) {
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

            const txUid = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            const sourceId = `tx_${txUid}_out`;
            const destId = `tx_${txUid}_in`;
            const extraMeta = {};
            if (creditCardStatementMonth) extraMeta.creditCardStatementMonth = creditCardStatementMonth;
            if (isAutoCreditCardSettlement) extraMeta.isAutoCreditCardSettlement = true;

            const sourceTx = {
                id: sourceId,
                walletId,
                destinationWalletId,
                amount: -Math.abs(numAmount),
                type: TransactionTypes.TRANSFER,
                date: txDate,
                note: note || 'Trasferimento in uscita',
                linkedTransactionId: destId,
                ...extraMeta
            };

            const destTx = {
                id: destId,
                walletId: destinationWalletId,
                sourceWalletId: walletId,
                amount: Math.abs(numAmount),
                type: TransactionTypes.TRANSFER,
                date: txDate,
                note: note || 'Trasferimento in entrata',
                linkedTransactionId: sourceId,
                ...extraMeta
            };

            transactions.push(sourceTx, destTx);
            createdTxs.push(sourceTx, destTx);

            this._updateWalletBalance(accounts, walletId, -Math.abs(numAmount));
            this._updateWalletBalance(accounts, destinationWalletId, Math.abs(numAmount));

        } else {
            // EXPENSE, ACCOUNT_FEE e INVESTMENT sono uscite dal conto (negativo)
            const isOutflow = effectiveType === TransactionTypes.EXPENSE || effectiveType === TransactionTypes.INVESTMENT;
            const finalAmount = isOutflow ? -Math.abs(numAmount) : Math.abs(numAmount);
            const newTx = {
                id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                walletId,
                amount: finalAmount,
                type,          // manteniamo il tipo originale (ACCOUNT_FEE, INVESTMENT) per il filtraggio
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

    removeAutoBtpCoupons(targetWalletId = 'w_bpm_main') {
        const transactions = this.getTransactions();
        const accounts = this.getAllAccountsRaw();

        const toRemove = transactions.filter(t => 
            t.isBtpCoupon || 
            (t.id && String(t.id).startsWith('tx_btp_coupon_')) || 
            t.btpCouponKey
        );

        if (toRemove.length === 0) return 0;

        let totalReverted = 0;
        toRemove.forEach(t => {
            totalReverted += (t.amount || 0);
        });

        const filteredTxs = transactions.filter(t => 
            !t.isBtpCoupon && 
            !(t.id && String(t.id).startsWith('tx_btp_coupon_')) && 
            !t.btpCouponKey
        );

        this._updateWalletBalance(accounts, targetWalletId, -totalReverted);
        this.saveState(accounts, filteredTxs);
        console.log(`[BankEngine] 🧹 Rimosse ${toRemove.length} cedole BTP automatiche da ${targetWalletId}, stornati € ${totalReverted.toFixed(2)}.`);
        return toRemove.length;
    },

    checkAndCreditDueBtpCoupons() {
        // Disabilitato: l'utente inserisce le cedole BTP manualmente sul conto BPM
        return [];
    },

    isPensionTransaction(tx, pensionWalletIds) {
        return isPensionTransaction(tx, pensionWalletIds);
    },

    calculateCashFlow(transactions = []) {
        let totalIncome = 0;
        let totalExpense = 0;
        let totalInterest = 0;
        let totalAccountFees = 0;
        let totalInvestments = 0;
        let totalPension = 0;
        let totalPac = 0;

        transactions.forEach(tx => {
            if (isPensionTransaction(tx)) {
                // Versamento Fondo Pensione: tracciato fuori, non calcolare come uscita/spesa corrente
                if (tx.amount > 0) {
                    totalPension += tx.amount;
                } else if (!tx.linkedTransactionId && tx.destinationWalletId !== 'w_pension_main') {
                    totalPension += Math.abs(tx.amount);
                }
                return;
            }
            if (tx.type === TransactionTypes.INCOME) {
                totalIncome += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.ACCOUNT_FEE) {
                // Costi fissi conto: contano sia come spesa che separatamente
                totalAccountFees += Math.abs(tx.amount);
                totalExpense += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.EXPENSE) {
                totalExpense += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.INVESTMENT) {
                // Acquisto titoli / BTP: non è un'uscita di spesa corrente ma un investimento di capitale
                totalInvestments += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.INTEREST) {
                totalInterest += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.TRANSFER) {
                // Conteggio versamenti Ordini PAC nel periodo
                if (tx.amount > 0 && ((tx.note && tx.note.includes('Ordine PAC')) || tx.walletId === 'w_pac_main')) {
                    totalPac += Math.abs(tx.amount);
                } else if (tx.amount < 0 && (tx.destinationWalletId === 'w_pac_main' || (tx.note && tx.note.includes('Ordine PAC')))) {
                    const hasInLeg = transactions.some(t => t.id === tx.linkedTransactionId || (t.walletId === 'w_pac_main' && Math.abs(t.amount) === Math.abs(tx.amount)));
                    if (!hasInLeg) {
                        totalPac += Math.abs(tx.amount);
                    }
                }
            }
        });

        const netDelta = totalIncome - totalExpense + totalInterest;

        return {
            totalIncome: Math.round(totalIncome * 100) / 100,
            totalExpense: Math.round(totalExpense * 100) / 100,
            totalInterest: Math.round(totalInterest * 100) / 100,
            totalAccountFees: Math.round(totalAccountFees * 100) / 100,
            totalInvestments: Math.round(totalInvestments * 100) / 100,
            totalPension: Math.round(totalPension * 100) / 100,
            totalPac: Math.round(totalPac * 100) / 100,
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
            } else if (w.type === WalletTypes.PENSION_FUND || w.id === 'w_pension_main') {
                // Escluso dal calcolo del Patrimonio Netto Totale su richiesta esplicita utente:
                // non calcolare il fondo pensione nel patrimonio (capitale vincolato)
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
        pensionWalletIds.add('w_pension_main');

        let currentYearContributed = 0;

        transactions.forEach(tx => {
            const txYear = new Date(tx.date).getFullYear();
            if (txYear === year && isPensionTransaction(tx, pensionWalletIds)) {
                if (tx.amount > 0) {
                    currentYearContributed += tx.amount;
                } else if (!tx.linkedTransactionId && tx.destinationWalletId !== 'w_pension_main') {
                    currentYearContributed += Math.abs(tx.amount);
                }
            }
        });

        const limit = StorageKeys.PENSION_LIMIT;
        const remaining = Math.max(0, limit - currentYearContributed);
        const percentage = Math.min(100, Math.round((currentYearContributed / limit) * 100));
        const marginalTaxRate = 0.43; // Aliquota massima IRPEF dell'utente (43%)
        const nextYearTaxRefund = Math.round(currentYearContributed * marginalTaxRate * 100) / 100; // Interesse/credito fiscale che va all'anno successivo
        const maxPotentialTaxRefund = Math.round(limit * marginalTaxRate * 100) / 100; // 5300 * 0.43 = 2279.00

        return {
            currentYearContributed: Math.round(currentYearContributed * 100) / 100,
            limit,
            remaining: Math.round(remaining * 100) / 100,
            percentage,
            marginalTaxRate,
            nextYearTaxRefund,
            maxPotentialTaxRefund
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
                    totalPac: 0,
                    totalInvestments: 0,
                    totalPension: 0,
                    totalAccountFees: 0,
                    transfers: []
                };
            }

            const m = months[monthKey];
            const isPensionTx = isPensionTransaction(tx);

            if (isPensionTx) {
                // Conteggia i versamenti al fondo pensione
                if (tx.amount > 0) {
                    m.totalPension += tx.amount;
                } else if (!tx.linkedTransactionId && tx.destinationWalletId !== 'w_pension_main') {
                    m.totalPension += Math.abs(tx.amount);
                }
                // REGOLA MANDATORIA UTENTE: i soldi messi nel fondo pensione non vanno MAI calcolati nelle uscite/spese
                return;
            }

            if (tx.type === TransactionTypes.INCOME) {
                m.totalIncome += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.ACCOUNT_FEE) {
                // Costi fissi conto: contano sia come spesa totale che separatamente
                m.totalAccountFees += Math.abs(tx.amount);
                m.totalExpense += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.EXPENSE) {
                m.totalExpense += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.INVESTMENT) {
                m.totalInvestments += Math.abs(tx.amount);
                m.totalInvested += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.INTEREST) {
                m.totalInterest += Math.abs(tx.amount);
            } else if (tx.type === TransactionTypes.TRANSFER) {
                if (tx.amount < 0) {
                    m.transfers.push(tx);
                }
                if (tx.amount > 0 && ((tx.note && tx.note.includes('Ordine PAC')) || tx.walletId === 'w_pac_main')) {
                    m.totalPac += Math.abs(tx.amount);
                    m.totalInvested += Math.abs(tx.amount);
                } else if (tx.amount < 0 && (tx.destinationWalletId === 'w_pac_main' || (tx.note && tx.note.includes('Ordine PAC')))) {
                    const hasInLeg = transactions.some(t => t.id === tx.linkedTransactionId || (t.walletId === 'w_pac_main' && Math.abs(t.amount) === Math.abs(tx.amount)));
                    if (!hasInLeg) {
                        m.totalPac += Math.abs(tx.amount);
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
                totalPac: Math.round(m.totalPac * 100) / 100,
                totalInvestments: Math.round(m.totalInvestments * 100) / 100,
                totalPension: Math.round(m.totalPension * 100) / 100,
                totalAccountFees: Math.round(m.totalAccountFees * 100) / 100,
                netDelta: Math.round(netDelta * 100) / 100
            };
        }).sort((a, b) => b.monthKey.localeCompare(a.monthKey));
    },

    calculateCfoMetrics(wallets = [], transactions = []) {
        return calculateCfoMetrics(wallets, transactions);
    },

    getLiquidityAndCashflowTrend(wallets = [], transactions = []) {
        return calculateLiquidityAndCashflowTrend(wallets, transactions);
    },

    getDueBtpCoupons(currentDate, minDate) {
        return getDueBtpCoupons(currentDate, minDate);
    },

    getScheduledBtpCoupons(options) {
        return getScheduledBtpCoupons(options);
    },

    getNextBtpCoupon(currentDate, transactions, btpPortfolio) {
        return getNextBtpCoupon(currentDate, transactions ?? this.getTransactions(), btpPortfolio);
    },

    getActiveBtpSummary(currentDate, btpPortfolio) {
        return getActiveBtpSummary(currentDate, btpPortfolio);
    },

    getDueRecurringFees(currentDate) {
        return getDueRecurringFees(currentDate, this.getTransactions());
    },

    applyDueRecurringFees(currentDate = new Date()) {
        const txs = this.getTransactions();
        const dueFees = getDueRecurringFees(currentDate, txs);
        if (dueFees.length === 0) return [];

        const applied = [];
        for (const fee of dueFees) {
            try {
                this.addTransaction({
                    walletId: fee.walletId,
                    amount: fee.amount,
                    type: fee.type,
                    note: fee.note,
                    date: fee.date
                });
                applied.push(fee);
            } catch (e) {
                console.warn('[BankEngine] Error applying recurring fee:', e);
            }
        }
        return applied;
    },

    getCreditCardStatements(walletOrId, currentDate = new Date()) {
        const wallets = this.getWallets(false);
        const wallet = typeof walletOrId === 'string'
            ? wallets.find(w => w.id === walletOrId)
            : walletOrId;
        if (!wallet) return calculateCreditCardStatements(null, [], currentDate);
        return calculateCreditCardStatements(wallet, this.getTransactions(), currentDate);
    },

    applyDueCreditCardSettlements(currentDate = new Date()) {
        const wallets = this.getWallets(false);
        const txs = this.getTransactions();
        const dueStatements = getDueCreditCardStatements(wallets, txs, currentDate);
        if (dueStatements.length === 0) return [];

        const applied = [];
        for (const stmt of dueStatements) {
            try {
                this.addTransaction({
                    walletId: stmt.fundingWalletId,
                    destinationWalletId: stmt.walletId,
                    amount: stmt.amount,
                    type: TransactionTypes.TRANSFER,
                    date: stmt.debitDate,
                    note: stmt.note,
                    creditCardStatementMonth: stmt.monthKey,
                    isAutoCreditCardSettlement: true
                });
                applied.push(stmt);
            } catch (e) {
                console.warn('[BankEngine] Error applying credit card auto-settlement:', e);
            }
        }
        return applied;
    }
};

export function calculateCfoMetrics(wallets = [], transactions = []) {
    const netWorth = BankEngine.calculateNetWorth(wallets, transactions);
    const monthlyHistory = BankEngine.getMonthlyHistory(transactions);
    const pension = BankEngine.calculatePensionTaxDeduction(transactions, new Date().getFullYear());

    // Spesa media mensile (ultimi 3 mesi registrati o baseline prudenziale): le spese per pensione sono escluse
    const monthsWithExpense = monthlyHistory.filter(m => m.totalExpense > 0);
    const recentExpenses = monthsWithExpense.slice(0, 3);
    const avgMonthlyExpense = recentExpenses.length > 0
        ? recentExpenses.reduce((sum, m) => sum + m.totalExpense, 0) / recentExpenses.length
        : 2500;

    const runwayMonths = avgMonthlyExpense > 0 
        ? Math.round((netWorth.availableLiquidity / avgMonthlyExpense) * 10) / 10 
        : 0;

    // Savings Rate (mese corrente o ultimo mese con entrate)
    const latestActiveMonth = monthlyHistory.find(m => m.totalIncome > 0) || monthlyHistory[0];
    const savingsRate = latestActiveMonth && latestActiveMonth.totalIncome > 0
        ? Math.round(((latestActiveMonth.totalIncome - latestActiveMonth.totalExpense) / latestActiveMonth.totalIncome) * 1000) / 10
        : 0;

    const passiveIncome = calculateConsolidatedPassiveIncome(wallets, new Date());

    // Tax Shield IRPEF (aliquota massima 43% dell'utente): l'interesse fiscale differito che va all'anno successivo
    const irpefShieldRecovered = pension.nextYearTaxRefund;
    const irpefShieldPotential = pension.maxPotentialTaxRefund;

    return {
        availableLiquidity: netWorth.availableLiquidity,
        avgMonthlyExpense: Math.round(avgMonthlyExpense * 100) / 100,
        runwayMonths,
        savingsRate,
        pensionContributed: pension.currentYearContributed,
        pensionLimit: pension.limit,
        pensionRemaining: pension.remaining,
        pensionPct: pension.percentage,
        marginalTaxRate: pension.marginalTaxRate,
        nextYearTaxRefund: irpefShieldRecovered,
        maxPotentialTaxRefund: irpefShieldPotential,
        irpefShieldRecovered,
        irpefShieldPotential,
        passiveAnnualNet: passiveIncome.totalAnnualNet,
        passiveMonthlyNet: passiveIncome.totalMonthlyNet,
        weightedNetYield: passiveIncome.weightedNetYield
    };
}

export function calculateLiquidityAndCashflowTrend(wallets = [], transactions = []) {
    const monthlyHistory = BankEngine.getMonthlyHistory(transactions);
    const chronoMonths = [...monthlyHistory].sort((a, b) => a.monthKey.localeCompare(b.monthKey));

    const liquidWallets = wallets.filter(w => 
        w.type !== WalletTypes.PENSION_FUND && 
        w.id !== 'w_pension_main' && 
        w.id !== 'w_pac_main'
    );

    const currentTotalLiquidity = liquidWallets.reduce((sum, w) => sum + (w.balance || 0), 0);

    const accountsMap = {};
    liquidWallets.forEach(w => {
        const accName = w.accountName || (w.accountId ? w.accountId.replace('acc_', '').toUpperCase() : 'Altro');
        if (!accountsMap[accName]) accountsMap[accName] = 0;
        accountsMap[accName] += (w.balance || 0);
    });

    const monthsData = chronoMonths.map(m => {
        const [year, month] = m.monthKey.split('-').map(Number);
        const endOfMonth = new Date(year, month, 0, 23, 59, 59, 999);

        let monthEndTotalLiquidity = 0;
        const walletBalancesAtMonthEnd = {};
        const accountBalancesAtMonthEnd = {};

        liquidWallets.forEach(w => {
            const subsequentTxs = transactions.filter(tx => {
                if (tx.walletId !== w.id) return false;
                const txDate = new Date(tx.date);
                return txDate > endOfMonth;
            });
            const deltaSubsequent = subsequentTxs.reduce((sum, tx) => sum + (tx.amount || 0), 0);
            const balAtEnd = (w.balance || 0) - deltaSubsequent;
            
            walletBalancesAtMonthEnd[w.id] = Math.round(balAtEnd * 100) / 100;
            monthEndTotalLiquidity += balAtEnd;

            const accName = w.accountName || (w.accountId ? w.accountId.replace('acc_', '').toUpperCase() : 'Altro');
            if (!accountBalancesAtMonthEnd[accName]) accountBalancesAtMonthEnd[accName] = 0;
            accountBalancesAtMonthEnd[accName] += balAtEnd;
        });

        const netSavings = m.totalIncome - m.totalExpense;
        const savingsRate = m.totalIncome > 0 
            ? Math.round(((m.totalIncome - m.totalExpense) / m.totalIncome) * 1000) / 10 
            : 0;
        const investedInSecurities = (m.totalPac || 0) + (m.totalInvestments || 0);
        const investedInPension = m.totalPension || 0;
        const totalInvestedFlow = investedInSecurities + investedInPension;

        return {
            monthKey: m.monthKey,
            monthName: m.monthName,
            year: m.year,
            totalIncome: m.totalIncome,
            totalExpense: m.totalExpense,
            totalAccountFees: m.totalAccountFees || 0,
            totalInterest: m.totalInterest,
            netSavings: Math.round(netSavings * 100) / 100,
            savingsRate,
            investedInSecurities: Math.round(investedInSecurities * 100) / 100,
            investedInPension: Math.round(investedInPension * 100) / 100,
            totalInvestedFlow: Math.round(totalInvestedFlow * 100) / 100,
            endOfMonthLiquidity: Math.round(monthEndTotalLiquidity * 100) / 100,
            accountBalances: Object.fromEntries(
                Object.entries(accountBalancesAtMonthEnd).map(([k, v]) => [k, Math.round(v * 100) / 100])
            )
        };
    });

    const monthsWithExpense = monthsData.filter(m => m.totalExpense > 0);
    const avgMonthlyExpense = monthsWithExpense.length > 0
        ? monthsWithExpense.reduce((sum, m) => sum + m.totalExpense, 0) / monthsWithExpense.length
        : 2500;

    const monthsWithIncome = monthsData.filter(m => m.totalIncome > 0);
    const avgMonthlyIncome = monthsWithIncome.length > 0
        ? monthsWithIncome.reduce((sum, m) => sum + m.totalIncome, 0) / monthsWithIncome.length
        : 0;

    const totalOrganicSavings = monthsData.reduce((sum, m) => sum + m.netSavings, 0);
    const totalInvestedInPeriod = monthsData.reduce((sum, m) => sum + m.totalInvestedFlow, 0);

    const validSavingsRates = monthsWithIncome.map(m => m.savingsRate);
    const avgSavingsRate = validSavingsRates.length > 0
        ? Math.round((validSavingsRates.reduce((a, b) => a + b, 0) / validSavingsRates.length) * 10) / 10
        : 0;

    const runwayMonths = avgMonthlyExpense > 0 
        ? Math.round((currentTotalLiquidity / avgMonthlyExpense) * 10) / 10 
        : 0;

    return {
        currentLiquidity: Math.round(currentTotalLiquidity * 100) / 100,
        currentAccounts: Object.fromEntries(
            Object.entries(accountsMap).map(([k, v]) => [k, Math.round(v * 100) / 100])
        ),
        avgMonthlyExpense: Math.round(avgMonthlyExpense * 100) / 100,
        avgMonthlyIncome: Math.round(avgMonthlyIncome * 100) / 100,
        avgSavingsRate,
        totalOrganicSavings: Math.round(totalOrganicSavings * 100) / 100,
        totalInvestedInPeriod: Math.round(totalInvestedInPeriod * 100) / 100,
        runwayMonths,
        months: monthsData
    };
}


