import { describe, it, expect, beforeEach } from 'vitest';
import AllocationEngine from '../engine';

describe('AllocationEngine', () => {
  let engine;

  beforeEach(() => {
    engine = new AllocationEngine({ equity: 0.60, bond: 0.35, gold: 0.05 });
  });

  it('should initialize with correct base weights (60/35/5)', () => {
    expect(engine.baseWeights.equity).toBe(0.60);
    expect(engine.baseWeights.bond).toBe(0.35);
    expect(engine.baseWeights.gold).toBe(0.05);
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
    expect(result.split.equity.amount).toBeCloseTo(333.33, 1);
    expect(result.split.bond.amount).toBeCloseTo(333.33, 1);
    expect(result.split.gold.amount).toBeCloseTo(333.33, 1);
  });

  it('should rebalance unbalanced portfolio correctly', () => {
    const signals = {
      equity: { trend: 0, vol: 'med', dd: 'shallow' },
      bond: { trend: 0, vol: 'med', dd: 'shallow' },
      gold: { trend: 0, vol: 'med', dd: 'shallow' }
    };
    const prices = { equity: 100, bond: 50, gold: 30 };
    
    // Portfolio very high on Equity (8000€ vs 1000€ bonds)
    // Target for 11000€ total would be 6050 Eq, 3850 Bond, 1100 Gold
    const currentPortfolio = {
        equity: { lots: 80, isin: 'ABC', pmc: 100 },
        bond: { lots: 20, isin: 'DEF', pmc: 50 },
        gold: { lots: 0, isin: 'GHI', pmc: 30 },
        cash: 0
    };
    const amount = 2000;

    const result = engine.calculateAllocation(amount, signals, prices, currentPortfolio);

    // Since equity is already overweight (8000 > 6160), purchaseWeights.equity should be 0
    expect(result.purchaseWeights.equity).toBe(0); 
    // New money (2000) should go to Bond (Target 3850, current 1000 -> gap 2850) 
    // and Gold (Target 990, current 0 -> gap 990)
    // Under Engine v4.0, relative gapPct determines the split:
    // gapPct Bond: 2850/3850 = 74%, gapPct Gold: 990/990 = 100%
    // Purchase Weights: Bond = 0.74/1.74 = ~42.5%, Gold = 1.00/1.74 = ~57.5%
    expect(result.purchaseWeights.bond).toBeCloseTo(0.425, 2);
    expect(result.purchaseWeights.gold).toBeCloseTo(0.575, 2);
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
    expect(result.finalWeights.equity).toBeGreaterThan(0.60);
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

    const totalInvested = (result.split.equity.lots * prices.equity) + 
                          (result.split.bond.lots * prices.bond) + 
                          (result.split.gold.lots * prices.gold);
    
    expect(result.split.cashBuffer).toBeCloseTo(amount - totalInvested, 2);
    expect(result.split.equity.lots).toBe(Math.floor(result.split.equity.amount / prices.equity));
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
});
