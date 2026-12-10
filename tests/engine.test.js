import { describe, it, expect, beforeEach } from 'vitest';
import AllocationEngine from '../engine';

describe('AllocationEngine', () => {
  let engine;

  beforeEach(() => {
    engine = new AllocationEngine({ equity: 0.57, bond: 0.36, gold: 0.07 });
  });

  it('should initialize with correct base weights (57/36/7)', () => {
    expect(engine.baseWeights.equity).toBe(0.57);
    expect(engine.baseWeights.bond).toBe(0.36);
    expect(engine.baseWeights.gold).toBe(0.07);
  });

  it('should calculate allocation with neutral signals and empty portfolio', () => {
    const signals = {
      equity: { trend: 0, vol: 'med', dd: 'shallow' },
      bond: { trend: 0, vol: 'med', dd: 'shallow' },
      gold: { trend: 0, vol: 'med', dd: 'shallow' }
    };
    const prices = { equity: 100, bond: 50, gold: 30 };
    const amount = 1000;

    const result = engine.calculateAllocation(amount, signals, prices, null);

    // Weights should sum to 1
    const totalWeight = Object.values(result.finalWeights).reduce((a, b) => a + b, 0);
    expect(totalWeight).toBeCloseTo(1, 5);

    // Under Engine v4.0, relative gapPct is 100% for all empty assets, resulting in an equal split.
    expect(result.split.equity.amount).toBeGreaterThan(0);
    expect(result.split.bond.amount).toBeGreaterThan(0);
    expect(result.split.gold.amount).toBeGreaterThan(0);
  });

  it('should rebalance unbalanced portfolio correctly', () => {
    const signals = {
      equity: { trend: 0, vol: 'med', dd: 'shallow' },
      bond: { trend: 0, vol: 'med', dd: 'shallow' },
      gold: { trend: 0, vol: 'med', dd: 'shallow' }
    };
    const prices = { equity: 100, bond: 50, gold: 30 };
    
    // Portfolio very high on Equity (8000€ vs 1000€ bonds)
    const currentPortfolio = {
        equity: { lots: 80, isin: 'ABC', pmc: 100 },
        bond: { lots: 20, isin: 'DEF', pmc: 50 },
        gold: { lots: 0, isin: 'GHI', pmc: 30 },
        cash: 0
    };
    const amount = 2000;

    const result = engine.calculateAllocation(amount, signals, prices, currentPortfolio);

    // Since equity is already overweight (8000 > ideal), purchaseWeights.equity should be 0
    expect(result.purchaseWeights.equity).toBe(0); 
    expect(result.purchaseWeights.bond).toBeGreaterThan(0);
    expect(result.purchaseWeights.gold).toBeGreaterThan(0);
  });

  it('should apply bullish equity tilt correctly', () => {
    const signals = {
      equity: { trend: 1, vol: 'low', dd: 'shallow' },
      bond: { trend: 0, vol: 'med', dd: 'shallow' },
      gold: { trend: 0, vol: 'med', dd: 'shallow' }
    };
    const prices = { equity: 100, bond: 50, gold: 30 };
    const amount = 1000;

    const result = engine.calculateAllocation(amount, signals, prices, null);

    expect(result.tilts.equity).toBe(0.03);
    expect(result.finalWeights.equity).toBeGreaterThan(0.50);
  });

  it('should respect limits (max/min weights)', () => {
    const signals = {
      equity: { trend: 1, vol: 'low', dd: 'shallow' }, 
      bond: { trend: 0, vol: 'med', dd: 'shallow' },
      gold: { trend: 0, vol: 'med', dd: 'shallow' }
    };
    const prices = { equity: 100, bond: 50, gold: 30 };
    const amount = 1000;

    const result = engine.calculateAllocation(amount, signals, prices, null);
    
    expect(result.finalWeights.equity).toBeLessThanOrEqual(0.80); 
  });

  it('should calculate lots and cash buffer correctly', () => {
    const signals = {
      equity: { trend: 0, vol: 'med', dd: 'shallow' },
      bond: { trend: 0, vol: 'med', dd: 'shallow' },
      gold: { trend: 0, vol: 'med', dd: 'shallow' }
    };
    const prices = { equity: 150, bond: 40, gold: 70 };
    const amount = 1000;

    const result = engine.calculateAllocation(amount, signals, prices, null);

    const totalInvested = (result.split.equity.lots * (prices.equity || 0)) + 
                          (result.split.smallcap?.lots * (prices.smallcap || 0) || 0) + 
                          (result.split.bond.lots * (prices.bond || 0)) + 
                          (result.split.gold.lots * (prices.gold || 0));
    
    expect(result.split.cashBuffer).toBeCloseTo(amount - totalInvested, 2);
    expect(result.split.equity.lots).toBeGreaterThanOrEqual(Math.floor(result.split.equity.amount / prices.equity));
  });

  it('should respect allowedAssets filter and exclude gold', () => {
    const signals = {
      equity: { trend: 0, vol: 'med', dd: 'shallow' },
      bond: { trend: 0, vol: 'med', dd: 'shallow' },
      gold: { trend: 0, vol: 'med', dd: 'shallow' }
    };
    const prices = { equity: 100, bond: 50, gold: 30 };
    const amount = 1000;

    const result = engine.calculateAllocation(amount, signals, prices, null, ['equity', 'bond']);

    expect(result.purchaseWeights.gold).toBe(0);
    expect(result.split.gold.lots).toBe(0);
    expect(result.split.gold.amount).toBe(0);
    expect(result.purchaseWeights.equity + result.purchaseWeights.bond).toBeCloseTo(1.0, 5);
  });

  it('should calculate fractional lots when allowFractional is true', () => {
    const signals = {
      equity: { trend: 0, vol: 'med', dd: 'shallow' },
      bond: { trend: 0, vol: 'med', dd: 'shallow' }
    };
    const prices = { equity: 150, bond: 50 };
    const amount = 1000;

    const result = engine.calculateAllocation(amount, signals, prices, null, ['equity', 'bond'], true);

    expect(result.split.cashBuffer).toBe(0);
    expect(result.split.equity.lots).toBeCloseTo(result.split.equity.amount / prices.equity, 5);
    expect(result.split.bond.lots).toBeCloseTo(result.split.bond.amount / prices.bond, 5);
  });

  it('should include 100.000€ BTP in bond component and direct 100% of PAC to equity when bond is strongly overweight', () => {
    const signals = {
      equity: { trend: 0, vol: 'med', dd: 'shallow' },
      bond: { trend: 0, vol: 'med', dd: 'shallow' },
      gold: { trend: 0, vol: 'med', dd: 'shallow' }
    };
    const prices = { equity: 170, bond: 4.85, gold: 75 };
    const currentPortfolio = {
      equity: { lots: 93, pmc: 151 }, // ~15.810€
      bond: { lots: 2200, pmc: 4.85 }, // ~10.670€
      gold: { lots: 49, pmc: 75 }, // ~3.675€
      btp: 100000, // 100.000€ nominal capital
      cash: 0
    };
    const amount = 1000;

    const result = engine.calculateAllocation(amount, signals, prices, currentPortfolio);

    // Total bond value should include BTP (10.670€ + 100.000€ = 110.670€)
    expect(result.currentWeights.bond).toBeGreaterThan(0.80); // ~85%
    expect(result.currentWeights.equity).toBeLessThan(0.20);  // ~12% vs 57% target
    expect(result.deltas.equity).toBeGreaterThan(0.35);       // Equity gap > 35%
    expect(result.deltas.bond).toBeLessThan(0);               // Bond is strongly overweight

    // 100% of monthly PAC must be directed exclusively to equity
    expect(result.strongBondOverweightMode).toBe(true);
    expect(result.purchaseWeights.equity).toBe(1.0);
    expect(result.purchaseWeights.bond).toBe(0);
    expect(result.purchaseWeights.gold).toBe(0);
    expect(result.selectedAssets).toEqual(['equity']);
    expect(result.split.equity.amount).toBe(1000);
    expect(result.split.bond.amount).toBe(0);
    expect(result.split.gold.amount).toBe(0);
  });

  it('should initialize default 60/35/5 reweighted portfolio (39% equity, 9% dividend, 6% scv_us, 6% scv_eu, 35% bond, 5% gold) without japan/managedfutures', () => {
    const defaultEngine = new AllocationEngine();
    expect(defaultEngine.baseWeights).toEqual({
      equity: 0.39,
      dividend: 0.09,
      scv_us: 0.06,
      scv_eu: 0.06,
      bond: 0.35,
      gold: 0.05
    });
    expect(defaultEngine.assets).not.toContain('managedfutures');
    expect(defaultEngine.assets).not.toContain('japan');
    const sum = Object.values(defaultEngine.baseWeights).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1.0, 5);
  });

  it('should split 100% of Trade Republic PAC across VALL, VHYA, ZPRV and ZPRX when BTP causes bond overweight', () => {
    const trEngine = new AllocationEngine();
    const signals = {
      equity: { trend: 0, vol: 'medium', dd: 'shallow' },
      dividend: { trend: 0, vol: 'low', dd: 'shallow' },
      scv_us: { trend: 0, vol: 'medium', dd: 'shallow' },
      scv_eu: { trend: 0, vol: 'medium', dd: 'shallow' },
      bond: { trend: 0, vol: 'low', dd: 'shallow' },
      gold: { trend: 0, vol: 'medium', dd: 'shallow' }
    };
    const prices = { equity: 4.36, dividend: 97.61, scv_us: 85.10, scv_eu: 70.67, bond: 4.88, gold: 65.20 };
    const currentPortfolio = {
      equity: { lots: 4150, pmc: 4.36 }, // ~18.094€
      dividend: { lots: 0, pmc: 0 },
      scv_us: { lots: 0, pmc: 0 },
      scv_eu: { lots: 0, pmc: 0 },
      bond: { lots: 2200, pmc: 4.85 },
      gold: { lots: 49, pmc: 75.29 },
      btp: 100000,
      cash: 0
    };

    const result = trEngine.calculateAllocation(1500, signals, prices, currentPortfolio, ['equity', 'dividend', 'scv_us', 'scv_eu'], true);

    expect(result.strongBondOverweightMode).toBe(true);
    expect(result.purchaseWeights.bond).toBe(0);
    expect(result.purchaseWeights.gold).toBe(0);
    expect(result.purchaseWeights.equity + result.purchaseWeights.dividend + result.purchaseWeights.scv_us + result.purchaseWeights.scv_eu).toBeCloseTo(1.0, 5);
    expect(result.split.equity.amount).toBeGreaterThan(result.split.dividend.amount);
    expect(result.split.dividend.amount).toBeGreaterThan(result.split.scv_us.amount);
    expect(result.split.scv_us.amount).toBeGreaterThan(50);
    expect(result.split.scv_eu.amount).toBeGreaterThan(50);
  });
});
