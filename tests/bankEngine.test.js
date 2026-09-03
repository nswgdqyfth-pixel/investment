import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BankEngine, TransactionTypes, WalletTypes, DEFAULT_ACCOUNTS, calculateInterestProjection, calculateRecordedInterest } from '../public/bankEngine.js';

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

    beforeEach(() => {
        localStorage.clear();
        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ accounts: null, transactions: null })
        });
        BankEngine.init();
    });

    it('should initialize default bank accounts correctly', () => {
        const accounts = BankEngine.getAccounts();
        expect(accounts.length).toBe(3);
        expect(accounts.find(a => a.id === 'acc_bpm')).toBeDefined();
        expect(accounts.find(a => a.id === 'acc_revolut')).toBeDefined();
        expect(accounts.find(a => a.id === 'acc_traderepublic')).toBeDefined();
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

    it('should project dynamically updated account interest plus the two quarterly BTP coupons', () => {
        const date = new Date(2026, 0, 1);
        const firstProjection = calculateInterestProjection([
            { id: 'w_tr_main', balance: 10000, interestRate: 3 }
        ], date);
        const updatedProjection = calculateInterestProjection([
            { id: 'w_tr_main', balance: 20000, interestRate: 3 }
        ], date);

        expect(firstProjection.accountAnnualGross).toBe(300);
        expect(firstProjection.accountAnnual).toBe(222);
        expect(firstProjection.btpQuarterly).toBe(460);
        expect(firstProjection.btpAnnual).toBe(1840);
        expect(firstProjection.annual).toBe(2062);
        expect(updatedProjection.accountAnnualGross).toBe(600);
        expect(updatedProjection.accountAnnual).toBe(444);
        expect(updatedProjection.annual).toBe(2284);
        expect(updatedProjection.toDate).toBeCloseTo(2284 / 365, 8);
    });

    it('should accrue account interest only from the date funds arrive in the wallet', () => {
        const projection = calculateInterestProjection(
            [{ id: 'w_tr_main', balance: 10000, interestRate: 3 }],
            [{ walletId: 'w_tr_main', amount: 10000, date: '2026-08-01T12:00:00', type: TransactionTypes.INCOME }],
            new Date(2026, 7, 28)
        );

        // 10.000 € are present only from 1 to 28 August (28 days), not since 1 January.
        expect(projection.accountToDateGross).toBeCloseTo(10000 * 0.03 * 28 / 365, 8);
        expect(projection.accountToDate).toBeCloseTo(10000 * 0.03 * 28 / 365 * 0.74, 8);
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
        const savedAccounts = [{ id: 'acc_bpm', wallets: [{ id: 'w_bpm_main', balance: 13500 }] }];
        const savedTransactions = [{ id: 'tx_123', amount: 10800, walletId: 'w_bpm_main' }];

        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ accounts: savedAccounts, transactions: savedTransactions })
        });

        await BankEngine.init();

        const wallets = BankEngine.getWallets();
        const bpmWallet = wallets.find(w => w.id === 'w_bpm_main');
        expect(bpmWallet.balance).toBe(13500);

        const txs = BankEngine.getTransactions();
        expect(txs.length).toBe(1);
        expect(txs[0].id).toBe('tx_123');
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
});
