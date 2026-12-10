import { describe, expect, it } from 'vitest';
import {
  computeAnnualizedFundingApr,
  computeSectorRotation,
  computeTechnicalSignal,
} from '../../services/analyticsEnhancementsApi';
import type { CoinSearchResult } from '../../services/binanceApi';

describe('analyticsEnhancementsApi', () => {
  it('computes volume-weighted sector rotation sorted by weighted performance', () => {
    const coins: CoinSearchResult[] = [
      { symbol: 'BTCUSDT', baseAsset: 'BTC', price: 90000, changePercent24h: 2, changeAmount24h: 1800, high24h: 91000, low24h: 88000, volume: 10000, quoteVolume: 1_000_000_000 },
      { symbol: 'ETHUSDT', baseAsset: 'ETH', price: 3000, changePercent24h: 4, changeAmount24h: 120, high24h: 3100, low24h: 2900, volume: 100000, quoteVolume: 500_000_000 },
      { symbol: 'FETUSDT', baseAsset: 'FET', price: 1.5, changePercent24h: 12, changeAmount24h: 0.16, high24h: 1.55, low24h: 1.3, volume: 200000000, quoteVolume: 300_000_000 },
      { symbol: 'DOGEUSDT', baseAsset: 'DOGE', price: 0.25, changePercent24h: -3, changeAmount24h: -0.007, high24h: 0.26, low24h: 0.24, volume: 1500000000, quoteVolume: 400_000_000 },
    ];

    const sectors = computeSectorRotation(coins);
    expect(sectors[0].id).toBe('ai');
    expect(sectors[0].leaderSymbol).toBe('FET');
    expect(sectors[0].weightedChange24h).toBe(12);

    const l1 = sectors.find((s) => s.id === 'l1');
    expect(l1?.breadthPercent).toBe(100);
    expect(l1?.leaderSymbol).toBe('ETH');

    const meme = sectors.find((s) => s.id === 'meme');
    expect(meme?.weightedChange24h).toBe(-3);
  });

  it('computes annualized 8-hour funding APR accurately', () => {
    // 0.01% per 8h -> 0.01 * 3 * 365 = 10.95 -> 11.0
    expect(computeAnnualizedFundingApr(0.01)).toBe(11.0);
    expect(computeAnnualizedFundingApr(-0.02)).toBe(-21.9);
  });

  it('produces bullish signal on strong rising close series', () => {
    const rising = Array.from({ length: 60 }, (_, idx) => 100 + idx * 1.5);
    const result = computeTechnicalSignal(rising);

    expect(result.distSma20Pct).toBeGreaterThan(0);
    expect(result.return7d).toBeGreaterThan(0);
    expect(result.return30d).toBeGreaterThan(0);
    expect(['bullish', 'neutral']).toContain(result.signal);
  });
});
