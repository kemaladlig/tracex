import { describe, expect, it } from 'vitest';
import {
  buildTransactionsCsv,
  computePortfolioRiskMetrics,
  computeRebalancePlan,
} from '../portfolioAnalytics';
import { buildPortfolioValuation } from '../portfolioValuation';
import type { PortfolioAsset, PortfolioTransaction } from '../../types/crypto';

describe('portfolioAnalytics', () => {
  const sampleAssets: PortfolioAsset[] = [
    { id: '1', symbol: 'BTCUSDT', amount: 0.1, buyPrice: 80000, timestamp: 1 },
    { id: '2', symbol: 'ETHUSDT', amount: 2, buyPrice: 2500, timestamp: 2 },
    { id: '3', symbol: 'USDTUSDT', amount: 2000, buyPrice: 1, timestamp: 3 },
  ];

  const prices = {
    BTCUSDT: 100000, // $10,000 (50%)
    ETHUSDT: 4000, // $8,000 (40%)
    USDTUSDT: 1, // $2,000 (10%)
  };

  it('computes HHI, diversification score, and keeps stablecoins insulated during stress shocks', () => {
    const valuation = buildPortfolioValuation(sampleAssets, prices);
    const risk = computePortfolioRiskMetrics(valuation);

    // Weights: 0.5^2 + 0.4^2 + 0.1^2 = 0.25 + 0.16 + 0.01 = 0.42 -> HHI 4200
    expect(risk.hhi).toBe(4200);
    expect(risk.topAssetSymbol).toBe('BTC');
    expect(risk.topAssetWeightPercent).toBe(50);
    expect(risk.stablecoinRatioPercent).toBe(10);
    expect(risk.concentrationLevel).toBe('moderate');

    // -25% shock applies only to risky assets ($18,000 * -0.25 = -$4,500), $2,000 USDT stays intact -> $15,500
    const shock25 = risk.stressScenarios.find((s) => s.shockPercent === -25);
    expect(shock25).toBeDefined();
    expect(shock25?.deltaUsd).toBeCloseTo(-4500, 2);
    expect(shock25?.projectedValueUsd).toBeCloseTo(15500, 2);
  });

  it('calculates rebalance buy/sell deltas accurately from target weights', () => {
    const valuation = buildPortfolioValuation(sampleAssets, prices); // Total = $20,000
    const plan = computeRebalancePlan(valuation, {
      BTCUSDT: 40, // target $8,000 (currently $10,000 -> sell $2,000)
      ETHUSDT: 50, // target $10,000 (currently $8,000 -> buy $2,000)
      USDTUSDT: 10, // target $2,000 (currently $2,000 -> hold)
    });

    expect(plan.isTargetSumValid).toBe(true);
    expect(plan.totalTargetWeightPercent).toBe(100);
    expect(plan.totalBuyUsd).toBeCloseTo(2000, 1);
    expect(plan.totalSellUsd).toBeCloseTo(2000, 1);

    const btc = plan.items.find((i) => i.symbol === 'BTCUSDT');
    const eth = plan.items.find((i) => i.symbol === 'ETHUSDT');
    const usdt = plan.items.find((i) => i.symbol === 'USDTUSDT');

    expect(btc?.action).toBe('sell');
    expect(btc?.suggestedQuantity).toBeCloseTo(0.02, 4);
    expect(eth?.action).toBe('buy');
    expect(eth?.suggestedQuantity).toBeCloseTo(0.5, 4);
    expect(usdt?.action).toBe('hold');
  });

  it('escapes quotes and commas in CSV ledger export', () => {
    const txs: PortfolioTransaction[] = [
      {
        id: 'tx-1',
        type: 'sell',
        symbol: 'BTCUSDT',
        amount: 0.05,
        priceUsd: 95000,
        totalUsd: 4750,
        realizedPnLUsd: 500,
        note: 'Kısmi, "kârlı" çıkış',
        timestamp: Date.UTC(2026, 0, 15, 12, 0, 0),
      },
    ];

    const csv = buildTransactionsCsv(txs);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe('Tarih,Islem,Sembol,Miktar,BirimFiyatUSD,ToplamUSD,RealizeKZ_USD,Not');
    expect(lines[1]).toContain('BTCUSDT');
    expect(lines[1]).toContain('"Kısmi, ""kârlı"" çıkış"');
  });
});
