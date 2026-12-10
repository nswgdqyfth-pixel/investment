import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BankEngine, TransactionTypes, WalletTypes, DEFAULT_ACCOUNTS, calculateInterestProjection, calculateRecordedInterest, getDueBtpCoupons, getScheduledBtpCoupons, getNextBtpCoupon, getActiveBtpSummary, calculateConsolidatedPassiveIncome, calculateLiquidityAndCashflowTrend, RECURRING_FEES, getDueRecurringFees, calculateCreditCardStatements, getDueCreditCardStatements } from '../public/bankEngine.js';

// Mock localStorage
const localStorageMock = (() => {
    let store = {};
    return {
        getItem: (key) => store[key] || null,
        setItem: (key, value) => { store[key] = value.toString(); },
        removeItem: (key) => { delete store[key]; },
        clear: () => { store = {}; }
    };
})();

Object.defineProperty(global, 'localStorage', { value: localStorageMock });

describe('Investment Agent - BankEngine Unit Tests', () => {

    beforeEach(async () => {
        localStorage.clear();
        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ accounts: null, transactions: null })
        });
        await BankEngine.init();
    });

    it('should initialize default bank accounts correctly', () => {
        const accounts = BankEngine.getAccounts();
        expect(accounts.length).toBe(5);
        expect(accounts.map(a => a.id)).toEqual([
            'acc_bpm',
            'acc_bbva',
            'acc_traderepublic',
            'acc_revolut',
            'acc_allianz_bank'
        ]);
        expect(accounts.find(a => a.id === 'acc_bpm')).toBeDefined();
        expect(accounts.find(a => a.id === 'acc_revolut')).toBeDefined();
        const trAcc = accounts.find(a => a.id === 'acc_traderepublic');
        expect(trAcc).toBeDefined();
        expect(trAcc.wallets[0].interestRate).toBe(2.5);
        expect(trAcc.wallets[0].name).toBe('Conto Remunerato (2.5%)');
        const bbvaAcc = accounts.find(a => a.id === 'acc_bbva');
        expect(bbvaAcc).toBeDefined();
        expect(bbvaAcc.wallets[0].id).toBe('w_bbva_main');
        expect(bbvaAcc.wallets[0].interestRate).toBe(4.0);
        expect(bbvaAcc.wallets[0].promoMonths).toBe(6);
        expect(bbvaAcc.wallets[0].name).toBe('Conto Corrente Remunerato (4.0%)');
        expect(accounts.find(a => a.id === 'acc_allianz_bank')).toBeDefined();
    });

    it('should add income transaction and update wallet balance', () => {
        const initialWallets = BankEngine.getWallets();
        const bpmWallet = initialWallets.find(w => w.id === 'w_bpm_main');
        const initialBalance = bpmWallet.balance;

        BankEngine.addTransaction({
            walletId: 'w_bpm_main',
            amount: 500,
            type: TransactionTypes.INCOME,
            note: 'Stipendio'
        });

        const updatedWallets = BankEngine.getWallets();
        const updatedBpm = updatedWallets.find(w => w.id === 'w_bpm_main');
        expect(updatedBpm.balance).toBe(initialBalance + 500);
    });

    it('should execute atomic transfer between wallets', () => {
        const initialWallets = BankEngine.getWallets();
        const bpmBal = initialWallets.find(w => w.id === 'w_bpm_main').balance;
        const trBal = initialWallets.find(w => w.id === 'w_tr_main').balance;

        BankEngine.addTransaction({
            walletId: 'w_bpm_main',
            destinationWalletId: 'w_tr_main',
            amount: 300,
            type: TransactionTypes.TRANSFER,
            note: 'Giroconto per investimento'
        });

        const updatedWallets = BankEngine.getWallets();
        expect(updatedWallets.find(w => w.id === 'w_bpm_main').balance).toBe(bpmBal - 300);
        expect(updatedWallets.find(w => w.id === 'w_tr_main').balance).toBe(trBal + 300);
    });

    it('should calculate pension fund tax deduction progress correctly', () => {
        BankEngine.addTransaction({
            walletId: 'w_pension_main',
            amount: 2000,
            type: TransactionTypes.INCOME,
            note: 'Versamento Fondo Pensione 2026'
        });

        const deduction = BankEngine.calculatePensionTaxDeduction(BankEngine.getTransactions(), 2026);
        expect(deduction.currentYearContributed).toBe(2000);
        expect(deduction.remaining).toBeCloseTo(3300.00, 1);
        expect(deduction.percentage).toBe(38);
    });

    it('should delete a transaction and revert wallet balance atomically', () => {
        const txs = BankEngine.addTransaction({
            walletId: 'w_revolut_main',
            amount: 150,
            type: TransactionTypes.EXPENSE,
            note: 'Spesa supermercato'
        });

        const createdTxId = txs[0].id;
        const walletsBeforeDelete = BankEngine.getWallets();
        const revolutBal = walletsBeforeDelete.find(w => w.id === 'w_revolut_main').balance;

        BankEngine.deleteTransaction(createdTxId);

        const walletsAfterDelete = BankEngine.getWallets();
        expect(walletsAfterDelete.find(w => w.id === 'w_revolut_main').balance).toBe(revolutBal + 150);
    });

    it('should project dynamically updated account interest plus the three quarterly BTP coupons', () => {
        const date = new Date(2026, 0, 1);
        const firstProjection = calculateInterestProjection([
            { id: 'w_tr_main', balance: 10000, interestRate: 2.5 }
        ], date);
        const updatedProjection = calculateInterestProjection([
            { id: 'w_tr_main', balance: 20000, interestRate: 2.5 }
        ], date);

        expect(firstProjection.accountAnnualGross).toBe(250);
        expect(firstProjection.accountAnnual).toBe(185);
        expect(firstProjection.btpQuarterly).toBe(706);
        expect(firstProjection.btpAnnual).toBe(2824);
        expect(firstProjection.annual).toBe(3009);
        expect(updatedProjection.accountAnnualGross).toBe(500);
        expect(updatedProjection.accountAnnual).toBe(370);
        expect(updatedProjection.annual).toBe(3194);
        expect(updatedProjection.toDate).toBeCloseTo(3194 / 365, 8);
    });

    it('should accrue account interest only from the date funds arrive in the wallet', () => {
        const projection = calculateInterestProjection(
            [{ id: 'w_tr_main', balance: 10000, interestRate: 2.5 }],
            [{ walletId: 'w_tr_main', amount: 10000, date: '2026-08-01T12:00:00', type: TransactionTypes.INCOME }],
            new Date(2026, 7, 28)
        );

        // 10.000 € are present only from 1 to 28 August (28 days), not since 1 January.
        expect(projection.accountToDateGross).toBeCloseTo(10000 * 0.025 * 28 / 365, 8);
        expect(projection.accountToDate).toBeCloseTo(10000 * 0.025 * 28 / 365 * 0.74, 8);
    });

    it('should record a direct balance update as a dated adjustment for future interest projections', () => {
        const before = BankEngine.getWallets().find(w => w.id === 'w_tr_main').balance;
        BankEngine.updateWalletBalanceDirect('w_tr_main', before + 500);

        const adjustment = BankEngine.getTransactions().find(t => t.type === TransactionTypes.BALANCE_ADJUSTMENT);
        expect(adjustment).toMatchObject({ walletId: 'w_tr_main', amount: 500, note: 'Rettifica saldo contabile' });
        expect(new Date(adjustment.date).getTime()).not.toBeNaN();
    });

    it('should count only valid positive interest credits as recorded interest', () => {
        expect(calculateRecordedInterest([
            { type: TransactionTypes.INTEREST, amount: 10, date: '2026-01-01' },
            { type: TransactionTypes.INTEREST, amount: -5, date: '2026-01-02' },
            { type: TransactionTypes.INTEREST, amount: 20, date: 'not-a-date' },
            { type: TransactionTypes.INCOME, amount: 30, date: '2026-01-03' }
        ])).toBe(10);
    });

    it('should restore custom accounts and transactions on init when server disk data exists', async () => {
        const savedAccounts = [{ id: 'acc_revolut', wallets: [{ id: 'w_revolut_main', balance: 13500 }] }];
        const savedTransactions = [{ id: 'tx_123', amount: 10800, walletId: 'w_revolut_main' }];

        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ accounts: savedAccounts, transactions: savedTransactions })
        });

        await BankEngine.init();

        const wallets = BankEngine.getWallets();
        const revWallet = wallets.find(w => w.id === 'w_revolut_main');
        expect(revWallet.balance).toBe(13500);

        const txs = BankEngine.getTransactions();
        expect(txs.some(t => t.id === 'tx_123')).toBe(true);
    });

    it('should correctly support adding transactions for a previous month with custom date', () => {
        const augustDate = '2026-08-15T12:00:00.000Z';
        const created = BankEngine.addTransaction({
            walletId: 'w_bpm_main',
            amount: 250,
            type: TransactionTypes.EXPENSE,
            note: 'Spesa di Agosto',
            date: augustDate
        });

        expect(created[0].date).toBe(augustDate);

        const txs = BankEngine.getTransactions();
        const found = txs.find(t => t.note === 'Spesa di Agosto');
        expect(found).toBeDefined();

        const d = new Date(found.date);
        expect(d.getFullYear()).toBe(2026);
        expect(d.getMonth() + 1).toBe(8); // August
    });

    it('should correctly identify due BTP coupons up to a specific date with minDate', () => {
        // As of 17 October 2026 with minDate 2026-01-01:
        // BTP 1 (2028): 4 coupons (10 Jan, 10 Apr, 10 Jul, 10 Oct 2026) = 179.38 each
        // BTP 2 (2032): 3 coupons (28 Jan, 28 Apr, 28 Jul 2026) = 284.38 each (28 Oct is in the future)
        // BTP 3 (2031): 0 coupons (emitted 27 Oct 2026, 1st coupon 27 Jan 2027)
        const refDate = new Date('2026-10-17T12:00:00.000Z');
        const dueCoupons = getDueBtpCoupons(refDate, new Date('2026-01-01'));

        expect(dueCoupons.length).toBe(7);
        const btp1Coupons = dueCoupons.filter(c => c.btpId === 'btp1');
        const btp2Coupons = dueCoupons.filter(c => c.btpId === 'btp2');
        const btp3Coupons = dueCoupons.filter(c => c.btpId === 'btp3');

        expect(btp1Coupons.length).toBe(4);
        expect(btp1Coupons[0].amount).toBe(179.38);
        expect(btp2Coupons.length).toBe(3);
        expect(btp2Coupons[0].amount).toBe(284.38);
        expect(btp3Coupons.length).toBe(0);
    });

    it('should exclude coupons before BTP_COUPONS_START_DATE by default since they were already in the account', () => {
        const refDate = new Date('2026-10-18T12:00:00.000Z');
        const dueCoupons = getDueBtpCoupons(refDate);
        expect(dueCoupons.length).toBe(0); // Old coupons are already in the account
    });

    it('should retrieve scheduled coupons from today onwards with getScheduledBtpCoupons', () => {
        const fromToday = getScheduledBtpCoupons({ minDate: new Date('2026-10-18') });
        expect(fromToday.length).toBeGreaterThan(0);
        // Next coupon from 18/10/2026 is BTP Valore 2032 on 28/10/2026
        expect(fromToday[0].dateStr).toBe('2026-10-28');
        expect(fromToday[0].btpId).toBe('btp2');
        expect(fromToday[0].amount).toBe(284.38);
    });

    it('should correctly remove auto BTP coupons and revert wallet balance with removeAutoBtpCoupons', () => {
        const initialWallets = BankEngine.getWallets();
        const initialBpmBalance = initialWallets.find(w => w.id === 'w_bpm_main').balance;

        // Manually simulate an auto-coupon transaction
        BankEngine.addTransaction({
            walletId: 'w_bpm_main',
            amount: 179.38,
            type: TransactionTypes.INTEREST,
            note: 'Cedola BTP Valore 2028 (IT0005565400) - Stacco 10/01/2026',
            date: '2026-01-10T09:00:00.000Z'
        });

        // Tag it as auto coupon
        const txs = BankEngine.getTransactions();
        const tx = txs.find(t => t.note.includes('Cedola BTP Valore 2028'));
        tx.isBtpCoupon = true;
        tx.id = 'tx_btp_coupon_btp1_2026-01-10';
        BankEngine.saveState(BankEngine.getAllAccountsRaw(), txs);

        const withCouponBpm = BankEngine.getWallets().find(w => w.id === 'w_bpm_main').balance;
        expect(withCouponBpm).toBeCloseTo(initialBpmBalance + 179.38, 2);

        // Run cleanup
        const removedCount = BankEngine.removeAutoBtpCoupons('w_bpm_main');
        expect(removedCount).toBe(1);

        const revertedBpm = BankEngine.getWallets().find(w => w.id === 'w_bpm_main').balance;
        expect(revertedBpm).toBeCloseTo(initialBpmBalance, 2);

        const finalTxs = BankEngine.getTransactions();
        expect(finalTxs.some(t => t.id === 'tx_btp_coupon_btp1_2026-01-10')).toBe(false);
    });

    it('should handle INVESTMENT transactions properly in wallet balance, cashflow, and monthly history', () => {
        const initialWallets = BankEngine.getWallets();
        const initialBpm = initialWallets.find(w => w.id === 'w_bpm_main').balance;

        // 1. Add an INVESTMENT transaction (e.g. 30,000 € BTP purchase)
        BankEngine.addTransaction({
            walletId: 'w_bpm_main',
            amount: 30000,
            type: TransactionTypes.INVESTMENT,
            note: 'Acquisto BTP Valore Ottobre 2026',
            date: '2026-10-17T10:00:00.000Z'
        });

        // 2. Check wallet balance decreased
        const updatedWallets = BankEngine.getWallets();
        expect(updatedWallets.find(w => w.id === 'w_bpm_main').balance).toBe(initialBpm - 30000);

        const txs = BankEngine.getTransactions();
        const btpTx = txs.find(t => t.note.includes('Acquisto BTP Valore'));
        expect(btpTx).toBeDefined();
        expect(btpTx.type).toBe(TransactionTypes.INVESTMENT);
        expect(btpTx.amount).toBe(-30000);

        // 3. Check calculateCashFlow separates INVESTMENT from totalExpense
        const cf = BankEngine.calculateCashFlow(txs);
        expect(cf.totalInvestments).toBe(30000);
        expect(cf.totalExpense - cf.totalAccountFees).toBe(0); // Expense must NOT include the 30k investment!

        // 4. Check getMonthlyHistory counts totalInvested without inflating totalExpense
        const history = BankEngine.getMonthlyHistory(txs);
        const octMonth = history.find(m => m.monthKey === '2026-10');
        expect(octMonth).toBeDefined();
        expect(octMonth.totalInvested).toBe(30000);
        expect(octMonth.totalInvestments).toBe(30000);
        expect(octMonth.totalPac).toBe(0);
        expect(octMonth.totalExpense).toBe(0);
    });

    it('should correctly calculate consolidated passive income from both BTP coupons and remunerated accounts', () => {
        const wallets = [
            { id: 'w_tr_main', name: 'Trade Republic Remunerato', balance: 50000, interestRate: 2.5 },
            { id: 'w_revolut_savings', name: 'Revolut Deposito', balance: 10000, interestRate: 2.5 }
        ];

        const res = calculateConsolidatedPassiveIncome(wallets, 2026);

        // BTP validation (100k total nominal across 3 BTPs)
        expect(res.totalBtpNominal).toBe(100000);
        expect(res.btpDetails.length).toBe(3);
        // BTP1: 20k @ 4.10% -> 179.38 * 4 = 717.50
        // BTP2: 50k @ 2.60% -> 284.38 * 4 = 1137.50
        // BTP3: 30k @ 3.75% -> 246.09 * 4 = 984.36
        expect(res.totalBtpAnnualNet).toBeCloseTo(2839.36, 1);
        expect(res.totalBtpQuarterlyNet).toBeCloseTo(709.85, 1);

        // Accounts validation
        // TR: 50000 * 2.5% * 0.74 = 925.00
        // Rev: 10000 * 2.5% * 0.74 = 185.00
        // Total accounts: 1110.00
        expect(res.totalAccountBalance).toBe(60000);
        expect(res.totalAccountAnnualNet).toBeCloseTo(1110.00, 1);

        // Consolidated total
        expect(res.totalCapital).toBe(160000);
        expect(res.totalAnnualNet).toBeCloseTo(2839.36 + 1110.00, 1);
        expect(res.totalMonthlyNet).toBeCloseTo((2839.36 + 1110.00) / 12, 1);
        expect(res.weightedNetYield).toBeGreaterThan(2.0);
    });

    it('should calculate comprehensive CFO metrics correctly (runway, savings rate, tax shield)', () => {
        const wallets = [
            { id: 'w_bpm_main', balance: 5000, interestRate: 0 },
            { id: 'w_tr_main', balance: 50000, interestRate: 2.5 },
            { id: 'w_pension_main', type: WalletTypes.PENSION_FUND, balance: 2000, interestRate: 0 }
        ];
        const transactions = [
            { id: 'tx1', amount: 4000, type: TransactionTypes.INCOME, date: '2026-10-01' },
            { id: 'tx2', amount: -2000, type: TransactionTypes.EXPENSE, date: '2026-10-05' },
            { id: 'tx3', amount: 1000, walletId: 'w_pension_main', type: TransactionTypes.INCOME, date: '2026-10-10' }
        ];

        const cfo = BankEngine.calculateCfoMetrics(wallets, transactions);
        expect(cfo.availableLiquidity).toBe(55000);
        expect(cfo.avgMonthlyExpense).toBe(2000);
        expect(cfo.runwayMonths).toBe(27.5); // 55000 / 2000
        expect(cfo.savingsRate).toBe(50); // (4000 income - 2000 expense) / 4000 = 50% (pension is tracked outside)
        expect(cfo.pensionContributed).toBe(1000);
        expect(cfo.pensionRemaining).toBeCloseTo(4300.00, 1);
        expect(cfo.irpefShieldRecovered).toBe(430); // 1000 * 0.43 (aliquota massima 43%)
        expect(cfo.marginalTaxRate).toBe(0.43);
        expect(cfo.maxPotentialTaxRefund).toBe(2279); // 5300 * 0.43
    });

    it('should respect user pension rules: exclude from expenses, exclude from net worth, calculate 43% next year refund', () => {
        const wallets = [
            { id: 'w_bpm_main', balance: 10000, interestRate: 0 },
            { id: 'w_pension_main', type: WalletTypes.PENSION_FUND, balance: 15000, interestRate: 0 }
        ];

        // Transfer or payment to pension fund
        const transactions = [
            { id: 'tx_salary', amount: 3000, type: TransactionTypes.INCOME, date: '2026-10-01' },
            { id: 'tx_rent', amount: -800, type: TransactionTypes.EXPENSE, date: '2026-10-02' },
            { id: 'tx_pension_out', amount: -1500, walletId: 'w_bpm_main', destinationWalletId: 'w_pension_main', type: TransactionTypes.TRANSFER, note: 'Versamento Fondo Pensione', date: '2026-10-05' },
            { id: 'tx_pension_in', amount: 1500, walletId: 'w_pension_main', type: TransactionTypes.TRANSFER, note: 'Versamento Fondo Pensione', date: '2026-10-05' }
        ];

        // 1. Cashflow: pension must not count as totalExpense
        const cf = BankEngine.calculateCashFlow(transactions);
        expect(cf.totalExpense).toBe(800); // only rent, pension is NOT in totalExpense
        expect(cf.totalPension).toBe(1500);

        // 2. Net worth: pension fund is excluded from liquid net worth
        const nw = BankEngine.calculateNetWorth(wallets, transactions);
        expect(nw.availableLiquidity).toBe(10000); // only BPM, pension 15000 is excluded
        expect(nw.totalNetWorth).toBe(10000);

        // 3. Tax deduction: 43% marginal tax rate, refund goes to next year
        const ded = BankEngine.calculatePensionTaxDeduction(transactions, 2026);
        expect(ded.currentYearContributed).toBe(1500);
        expect(ded.limit).toBe(5300);
        expect(ded.remaining).toBe(3800);
        expect(ded.marginalTaxRate).toBe(0.43);
        expect(ded.nextYearTaxRefund).toBe(645); // 1500 * 0.43
        expect(ded.maxPotentialTaxRefund).toBe(2279); // 5300 * 0.43
    });

    it('should correctly calculate totalPac in calculateCashFlow for PAC orders in the period', () => {
        const transactions = [
            { id: 'tx_pac_out', amount: -1000, walletId: 'w_tr_main', destinationWalletId: 'w_pac_main', type: TransactionTypes.TRANSFER, note: 'Ordine PAC (TRADEREPUBLIC)', date: '2026-09-16' },
            { id: 'tx_pac_in', amount: 1000, walletId: 'w_pac_main', sourceWalletId: 'w_tr_main', type: TransactionTypes.TRANSFER, note: 'Ordine PAC (TRADEREPUBLIC)', date: '2026-09-16' },
            { id: 'tx_other_transfer', amount: -500, walletId: 'w_bpm_main', destinationWalletId: 'w_revolut_main', type: TransactionTypes.TRANSFER, note: 'Giroconto', date: '2026-09-18' }
        ];

        const cf = BankEngine.calculateCashFlow(transactions);
        expect(cf.totalPac).toBe(1000);
    });

    it('should correctly calculate liquidity trend, savings rate and organic cash flow over months', () => {
        const mockWallets = [
            { id: 'w_bpm_main', accountId: 'acc_bpm', name: 'Conto Principale', balance: 5000, type: WalletTypes.STANDARD },
            { id: 'w_revolut_main', accountId: 'acc_revolut', name: 'Conto Revolut', balance: 1500, type: WalletTypes.STANDARD },
            { id: 'w_pension_main', accountId: 'acc_pension', name: 'Fondo Pensione', balance: 44000, type: WalletTypes.PENSION_FUND }
        ];

        // Transactions spanning August and September
        const mockTxs = [
            // August 2026: Income 3000, Expense 1000 => Net Savings 2000 (Savings rate 66.7%)
            { id: 'tx_1', walletId: 'w_bpm_main', amount: 3000, type: TransactionTypes.INCOME, date: '2026-08-05T10:00:00.000Z' },
            { id: 'tx_2', walletId: 'w_bpm_main', amount: -1000, type: TransactionTypes.EXPENSE, date: '2026-08-15T10:00:00.000Z' },
            
            // September 2026: Income 4000, Expense 1500, Transfer to PAC 1000
            { id: 'tx_3', walletId: 'w_bpm_main', amount: 4000, type: TransactionTypes.INCOME, date: '2026-09-05T10:00:00.000Z' },
            { id: 'tx_4', walletId: 'w_bpm_main', amount: -1500, type: TransactionTypes.EXPENSE, date: '2026-09-10T10:00:00.000Z' },
            { id: 'tx_5', walletId: 'w_bpm_main', destinationWalletId: 'w_pac_main', amount: -1000, type: TransactionTypes.TRANSFER, note: 'Ordine PAC', date: '2026-09-16T10:00:00.000Z' }
        ];

        const trend = calculateLiquidityAndCashflowTrend(mockWallets, mockTxs);

        // Pension fund is excluded from liquid cash: 5000 + 1500 = 6500
        expect(trend.currentLiquidity).toBe(6500);
        expect(trend.months.length).toBe(2);

        const aug = trend.months[0];
        expect(aug.monthKey).toBe('2026-08');
        expect(aug.totalIncome).toBe(3000);
        expect(aug.totalExpense).toBe(1000);
        expect(aug.netSavings).toBe(2000);
        expect(aug.savingsRate).toBe(66.7);

        const sep = trend.months[1];
        expect(sep.monthKey).toBe('2026-09');
        expect(sep.totalIncome).toBe(4000);
        expect(sep.totalExpense).toBe(1500);
        expect(sep.netSavings).toBe(2500);
        expect(sep.savingsRate).toBe(62.5);
        expect(sep.investedInSecurities).toBe(1000);

        // Aggregate metrics
        expect(trend.totalOrganicSavings).toBe(4500); // 2000 + 2500
        expect(trend.runwayMonths).toBeGreaterThan(0);
    });

    it('should identify due recurring BPM fee (-8€) on or after the 10th of the month and avoid duplicates', () => {
        // If August, September, October already have -8€ fee
        const existingTxs = [
            { id: 'tx_aug', walletId: 'w_bpm_main', amount: -8, type: TransactionTypes.ACCOUNT_FEE, date: '2026-08-10T10:00:00.000Z', note: 'Canone Mensile Conto BPM' },
            { id: 'tx_sep', walletId: 'w_bpm_main', amount: -8, type: TransactionTypes.ACCOUNT_FEE, date: '2026-09-10T10:00:00.000Z', note: 'Canone Mensile Conto BPM' },
            { id: 'tx_oct', walletId: 'w_bpm_main', amount: -8, type: TransactionTypes.ACCOUNT_FEE, date: '2026-10-10T10:00:00.000Z', note: 'Canone Mensile Conto BPM' }
        ];

        // 1. As of 26 October 2026: October is already covered, November is in the future
        const dueOct26 = getDueRecurringFees(new Date('2026-10-26T12:00:00.000Z'), existingTxs);
        expect(dueOct26.length).toBe(0);

        // 2. As of 9 November 2026: 10th is not reached yet
        const dueNov09 = getDueRecurringFees(new Date('2026-11-09T12:00:00.000Z'), existingTxs);
        expect(dueNov09.length).toBe(0);

        // 3. As of 10 November 2026: 10th is reached -> 1 fee due for November!
        const dueNov10 = getDueRecurringFees(new Date('2026-11-10T12:00:00.000Z'), existingTxs);
        expect(dueNov10.length).toBe(1);
        expect(dueNov10[0].walletId).toBe('w_bpm_main');
        expect(dueNov10[0].amount).toBe(8.00);
        expect(dueNov10[0].type).toBe(TransactionTypes.ACCOUNT_FEE);
        expect(dueNov10[0].note).toBe('Canone Mensile Conto BPM');
    });

    it('should automatically apply due recurring BPM fee and debit wallet idempotently via applyDueRecurringFees', () => {
        // Prepare initial account with BPM wallet having 5000€
        const initialAccounts = [
            {
                id: 'acc_bpm',
                name: 'BPM',
                wallets: [
                    { id: 'w_bpm_main', name: 'Conto Principale', balance: 5000, type: WalletTypes.STANDARD }
                ]
            }
        ];
        localStorage.setItem('oeco_accounts', JSON.stringify(initialAccounts));
        localStorage.setItem('oeco_bank_transactions', JSON.stringify([]));

        // When applying on 2026-11-10 (active from 2026-11-01, 1 month due: Nov 10)
        const applied = BankEngine.applyDueRecurringFees(new Date('2026-11-10T12:00:00.000Z'));
        expect(applied.length).toBe(1);

        const wallets = BankEngine.getWallets();
        const bpmWallet = wallets.find(w => w.id === 'w_bpm_main');
        // 5000 - 8 = 4992
        expect(bpmWallet.balance).toBe(4992);

        // Calling again immediately on the same date should not apply any duplicate
        const secondRun = BankEngine.applyDueRecurringFees(new Date('2026-11-10T12:00:00.000Z'));
        expect(secondRun.length).toBe(0);
        expect(BankEngine.getWallets().find(w => w.id === 'w_bpm_main').balance).toBe(4992);
    });

    it('should automatically migrate Trade Republic wallet from 3.0% to 2.5% in getAccounts and getWallets', () => {
        const legacyAccounts = [
            {
                id: 'acc_traderepublic',
                name: 'Trade Republic',
                wallets: [
                    { id: 'w_tr_main', accountId: 'acc_traderepublic', name: 'Conto Remunerato (3.0%)', balance: 48724.66, interestRate: 3.0 }
                ]
            }
        ];
        localStorage.setItem('oeco_accounts', JSON.stringify(legacyAccounts));

        const wallets = BankEngine.getWallets();
        const trWallet = wallets.find(w => w.id === 'w_tr_main');
        expect(trWallet.interestRate).toBe(2.5);
        expect(trWallet.name).toBe('Conto Remunerato (2.5%)');

        const accounts = BankEngine.getAccounts();
        expect(accounts[0].wallets[0].interestRate).toBe(2.5);
        expect(accounts[0].wallets[0].name).toBe('Conto Remunerato (2.5%)');
    });

    it('should separate credit card statements by billing month and debit date (Nov -> 15 Dec, Dec -> 15 Jan)', () => {
        const cardWallet = { id: 'w_bpm_card', name: 'Carta di Credito BPM', type: WalletTypes.CREDIT_CARD, balance: -4100, billingDay: 15 };
        const txs = [
            // Storico ottobre già saldato
            { id: 't1', walletId: 'w_bpm_card', amount: -2537, type: TransactionTypes.EXPENSE, date: '2026-10-10T10:00:00.000Z' },
            { id: 't2', walletId: 'w_bpm_card', amount: 2537, type: TransactionTypes.TRANSFER, date: '2026-10-15T10:00:00.000Z' },
            // Novembre: 3000€ -> addebito 15 Dicembre 2026
            { id: 't3', walletId: 'w_bpm_card', amount: -2000, type: TransactionTypes.TRANSFER, date: '2026-11-01T11:00:00.000Z' },
            { id: 't4', walletId: 'w_bpm_card', amount: -1000, type: TransactionTypes.EXPENSE, date: '2026-11-02T11:00:00.000Z' },
            // Dicembre: 1100€ -> addebito 15 Gennaio 2027
            { id: 't5', walletId: 'w_bpm_card', amount: -600, type: TransactionTypes.TRANSFER, date: '2026-12-01T11:00:00.000Z' },
            { id: 't6', walletId: 'w_bpm_card', amount: -500, type: TransactionTypes.TRANSFER, date: '2026-12-01T11:00:00.000Z' }
        ];

        const summary = calculateCreditCardStatements(cardWallet, txs, new Date('2026-12-01T09:00:00.000Z'));
        expect(summary.totalUnpaidDebt).toBe(4100);
        expect(summary.closedPendingTotal).toBe(3000);
        expect(summary.openCurrentTotal).toBe(1100);
        expect(summary.unpaidStatements.length).toBe(2);

        const novStmt = summary.unpaidStatements[0];
        expect(novStmt.monthKey).toBe('2026-11');
        expect(novStmt.remainingDebt).toBe(3000);
        expect(novStmt.debitDateShort).toBe('15/12/2026');
        expect(novStmt.status).toBe('CLOSED_PENDING');

        const decStmt = summary.unpaidStatements[1];
        expect(decStmt.monthKey).toBe('2026-12');
        expect(decStmt.remainingDebt).toBe(1100);
        expect(decStmt.debitDateShort).toBe('15/01/2027');
        expect(decStmt.status).toBe('OPEN');

        // Al 1° dicembre nessuno dei due estratti è ancora scaduto
        expect(getDueCreditCardStatements([cardWallet], txs, new Date('2026-12-01T09:00:00.000Z')).length).toBe(0);
    });

    it('should automatically debit ONLY the due credit card statement on the 15th idempotently without touching the next cycle', () => {
        const initialAccounts = [
            {
                id: 'acc_bpm',
                name: 'BPM',
                wallets: [
                    { id: 'w_bpm_main', accountId: 'acc_bpm', name: 'Conto Principale', balance: 11253, type: WalletTypes.STANDARD },
                    { id: 'w_bpm_card', accountId: 'acc_bpm', name: 'Carta di Credito BPM', balance: -4100, type: WalletTypes.CREDIT_CARD, billingDay: 15 }
                ]
            }
        ];
        const initialTxs = [
            { id: 't_nov_1', walletId: 'w_bpm_card', amount: -2000, type: TransactionTypes.TRANSFER, date: '2026-11-01T11:00:00.000Z' },
            { id: 't_nov_2', walletId: 'w_bpm_card', amount: -1000, type: TransactionTypes.EXPENSE, date: '2026-11-02T11:00:00.000Z' },
            { id: 't_dec_1', walletId: 'w_bpm_card', amount: -600, type: TransactionTypes.TRANSFER, date: '2026-12-01T11:00:00.000Z' },
            { id: 't_dec_2', walletId: 'w_bpm_card', amount: -500, type: TransactionTypes.TRANSFER, date: '2026-12-01T11:00:00.000Z' }
        ];
        localStorage.setItem('oeco_accounts', JSON.stringify(initialAccounts));
        localStorage.setItem('oeco_bank_transactions', JSON.stringify(initialTxs));

        // 14 Dicembre: ancora non scaduto -> nessun addebito
        const beforeDue = BankEngine.applyDueCreditCardSettlements(new Date('2026-12-14T22:00:00.000Z'));
        expect(beforeDue.length).toBe(0);
        expect(BankEngine.getWallets().find(w => w.id === 'w_bpm_main').balance).toBe(11253);
        expect(BankEngine.getWallets().find(w => w.id === 'w_bpm_card').balance).toBe(-4100);

        // 15 Dicembre: addebita SOLO i 3000€ di Novembre su BPM, lasciando i 1100€ di Dicembre per il 15 Gennaio
        const dec15Applied = BankEngine.applyDueCreditCardSettlements(new Date('2026-12-15T10:00:00.000Z'));
        expect(dec15Applied.length).toBe(1);
        expect(dec15Applied[0].monthKey).toBe('2026-11');
        expect(dec15Applied[0].amount).toBe(3000);

        expect(BankEngine.getWallets().find(w => w.id === 'w_bpm_main').balance).toBe(8253);
        expect(BankEngine.getWallets().find(w => w.id === 'w_bpm_card').balance).toBe(-1100);

        // Seconda chiamata il 15 Dicembre: idempotente, nessun doppio addebito
        const secondRun = BankEngine.applyDueCreditCardSettlements(new Date('2026-12-15T18:00:00.000Z'));
        expect(secondRun.length).toBe(0);
        expect(BankEngine.getWallets().find(w => w.id === 'w_bpm_main').balance).toBe(8253);

        // 15 Gennaio 2027: addebita i 1100€ di Dicembre -> saldo carta azzerato
        const jan15Applied = BankEngine.applyDueCreditCardSettlements(new Date('2027-01-15T10:00:00.000Z'));
        expect(jan15Applied.length).toBe(1);
        expect(jan15Applied[0].monthKey).toBe('2026-12');
        expect(jan15Applied[0].amount).toBe(1100);
        expect(BankEngine.getWallets().find(w => w.id === 'w_bpm_main').balance).toBe(7153);
        expect(BankEngine.getWallets().find(w => w.id === 'w_bpm_card').balance).toBe(0);
    });

    it('should handle targeted statement settlement without affecting earlier unpaid statements', () => {
        const cardWallet = { id: 'w_bpm_card', name: 'Carta di Credito BPM', type: WalletTypes.CREDIT_CARD, balance: -3000, billingDay: 15 };
        const txs = [
            { id: 't_nov', walletId: 'w_bpm_card', amount: -3000, type: TransactionTypes.EXPENSE, date: '2026-11-05T10:00:00.000Z' },
            { id: 't_dec', walletId: 'w_bpm_card', amount: -1100, type: TransactionTypes.EXPENSE, date: '2026-12-01T10:00:00.000Z' },
            { id: 't_settle_dec', walletId: 'w_bpm_card', amount: 1100, type: TransactionTypes.TRANSFER, date: '2026-12-02T10:00:00.000Z', creditCardStatementMonth: '2026-12' }
        ];

        const summary = calculateCreditCardStatements(cardWallet, txs, new Date('2026-12-05T10:00:00.000Z'));
        expect(summary.unpaidStatements.length).toBe(1);
        expect(summary.unpaidStatements[0].monthKey).toBe('2026-11');
        expect(summary.unpaidStatements[0].remainingDebt).toBe(3000);
    });

    it('should return the actual next upcoming BTP coupon dynamically (skipping past and already-credited coupons)', () => {
        // Il 10/12/2026 lo stacco del 28/10/2026 è passato -> prossimo stacco è 10/01/2027 (BTP Valore 2028 @ 4.50% = 196.88€)
        const dec2026 = new Date('2026-12-10T15:00:00');
        const nextDec = getNextBtpCoupon(dec2026, []);
        expect(nextDec).not.toBeNull();
        expect(nextDec.btpId).toBe('btp1');
        expect(nextDec.formattedDate).toBe('10/01/2027');
        expect(nextDec.amount).toBe(196.88);

        // Se la cedola del 10/01/2027 è già stata accreditata -> passa al 27/01/2027 (BTP Valore 2031 = 246.09€)
        const nextAfterCredit = getNextBtpCoupon(dec2026, [
            { btpCouponKey: 'btp1_2027-01-10', note: 'Cedola BTP Valore 2028 (IT0005565400) - Stacco 10/01/2027' }
        ]);
        expect(nextAfterCredit.btpId).toBe('btp3');
        expect(nextAfterCredit.formattedDate).toBe('27/01/2027');
        expect(nextAfterCredit.amount).toBe(246.09);

        // Se btp1 è stato liquidato (nominal = 0) -> salta btp1 e passa a btp3 (27/01/2027)
        const nextRedeemed = getNextBtpCoupon(dec2026, [], {
            btp1: { nominal: 0 },
            btp2: { nominal: 50000 },
            btp3: { nominal: 30000 }
        });
        expect(nextRedeemed.btpId).toBe('btp3');
        expect(nextRedeemed.formattedDate).toBe('27/01/2027');
    });

    it('should compute active BTP summary using the next accruing step-up coupon rate', () => {
        const summary = getActiveBtpSummary(new Date('2026-12-10T15:00:00'));
        expect(summary.items.length).toBe(3);
        // BTP1 entra al 4.50% per lo stacco del 10/01/2027 -> 196.88/trim
        expect(summary.items[0].grossRate).toBe(4.50);
        expect(summary.items[0].netQuarterly).toBe(196.88);
        // BTP2 al 2.60% -> 284.38/trim
        expect(summary.items[1].grossRate).toBe(2.60);
        expect(summary.items[1].netQuarterly).toBe(284.38);
        // BTP3 al 3.75% -> 246.09/trim
        expect(summary.items[2].grossRate).toBe(3.75);
        expect(summary.items[2].netQuarterly).toBe(246.09);
        expect(summary.totalAnnualNet).toBe(2909.40);
    });

    it('should align calculateConsolidatedPassiveIncome with active step-up rates when given a Date', () => {
        const res = calculateConsolidatedPassiveIncome([], new Date('2026-12-10T15:00:00'));
        expect(res.totalBtpNominal).toBe(100000);
        expect(res.totalBtpQuarterlyNet).toBe(727.35);
        expect(res.totalBtpAnnualNet).toBe(2909.40);
        expect(res.totalBtpMonthlyNet).toBe(242.45);
        expect(res.btpWeightedNetYield).toBe(2.91);
    });
});



