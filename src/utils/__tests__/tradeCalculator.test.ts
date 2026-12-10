import { describe, expect, it } from 'vitest';
import {
  calculateDcaScenario,
  calculatePositionSizing,
} from '../tradeCalculator';

describe('tradeCalculator', () => {
  it('computes long position size, notional value, margin, and R:R cleanly', () => {
    const res = calculatePositionSizing({
      accountBalanceUsd: 10000,
      riskPercent: 2, // $200 risk
      entryPrice: 100,
      stopLossPrice: 95, // $5 risk per unit
      takeProfitPrice: 115, // $15 reward per unit (3R)
      leverage: 5,
    });

    expect(res.isValid).toBe(true);
    expect(res.side).toBe('long');
    expect(res.riskAmountUsd).toBe(200);
    expect(res.stopDistancePercent).toBe(5);
    expect(res.positionSizeUnits).toBeCloseTo(40, 4);
    expect(res.positionNotionalUsd).toBeCloseTo(4000, 2);
    expect(res.requiredMarginUsd).toBeCloseTo(800, 2);
    expect(res.rewardAmountUsd).toBe(600);
    expect(res.riskRewardRatio).toBe(3);
    expect(res.liquidationWarning).toBe(false);
  });

  it('detects short positions and flags leverage liquidation risk when stop is too wide', () => {
    const res = calculatePositionSizing({
      accountBalanceUsd: 1000,
      riskPercent: 5,
      entryPrice: 100,
      stopLossPrice: 112, // 12% stop on 10x leverage -> liq threshold 10%
      takeProfitPrice: 80,
      leverage: 10,
    });

    expect(res.isValid).toBe(true);
    expect(res.side).toBe('short');
    expect(res.liquidationWarning).toBe(true);
  });

  it('rejects equal entry and stop-loss prices', () => {
    const res = calculatePositionSizing({
      accountBalanceUsd: 5000,
      riskPercent: 1,
      entryPrice: 50,
      stopLossPrice: 50,
    });

    expect(res.isValid).toBe(false);
    expect(res.error).toBeTruthy();
  });

  it('calculates DCA weighted average price and target return projection', () => {
    const res = calculateDcaScenario({
      currentAmount: 1,
      currentAvgPrice: 100,
      addBudgetUsd: 100,
      addPrice: 50, // buys 2 more units -> 3 units total for $200 -> $66.67 avg
      targetPrice: 100,
    });

    expect(res.isValid).toBe(true);
    expect(res.addedUnits).toBeCloseTo(2, 4);
    expect(res.newTotalAmount).toBeCloseTo(3, 4);
    expect(res.newAvgPrice).toBeCloseTo(66.6667, 3);
    expect(res.avgImprovementPercent).toBeCloseTo(33.33, 1);
    expect(res.projectedValueAtTargetUsd).toBeCloseTo(300, 2);
    expect(res.projectedPnlUsd).toBeCloseTo(100, 2);
    expect(res.projectedPnlPercent).toBeCloseTo(50, 1);
  });
});
