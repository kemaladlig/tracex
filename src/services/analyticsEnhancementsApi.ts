import type {
  FuturesBasisRow,
  SectorRotationItem,
  TechnicalScreenerRow,
} from '../types/crypto';
import {
  CATEGORY_TAGS,
  fetchUsdtMarketSnapshot,
  type CoinSearchResult,
} from './binanceApi';
import { getStorageCacheWithTs, setStorageCache } from './storageCache';
import {
  movingAverageConvergenceDivergence,
  periodReturn,
  relativeStrengthIndex,
  simpleMovingAverage,
} from '../utils/technicalIndicators';

const SECTOR_CACHE_TTL_MS = 3 * 60 * 1000;
const FUTURES_MATRIX_TTL_MS = 3 * 60 * 1000;
const SCREENER_CACHE_TTL_MS = 15 * 60 * 1000;

const SECTOR_META: { id: SectorRotationItem['id']; label: string }[] = [
  { id: 'l1', label: 'Layer 1' },
  { id: 'l2', label: 'Layer 2' },
  { id: 'ai', label: 'Yapay Zeka' },
  { id: 'defi', label: 'DeFi' },
  { id: 'meme', label: 'Meme' },
];

const FUTURES_UNIVERSE = [
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'BNBUSDT',
  'XRPUSDT',
  'DOGEUSDT',
  'AVAXUSDT',
  'LINKUSDT',
];

const SCREENER_UNIVERSE = [
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'BNBUSDT',
  'XRPUSDT',
  'AVAXUSDT',
  'LINKUSDT',
  'SUIUSDT',
];

interface BinancePremiumIndexRaw {
  symbol: string;
  markPrice: string;
  indexPrice: string;
  lastFundingRate: string;
  nextFundingTime: number;
}

export const computeAnnualizedFundingApr = (ratePercent: number): number => {
  const val = Math.round(ratePercent * 3 * 365 * 10) / 10;
  return Object.is(val, -0) ? 0 : val;
};

export const computeSectorRotation = (coins: CoinSearchResult[]): SectorRotationItem[] => {
  const coinByBase = new Map<string, CoinSearchResult>();
  for (const coin of coins) {
    const base = coin.baseAsset.toUpperCase();
    const existing = coinByBase.get(base);
    if (!existing || coin.quoteVolume > existing.quoteVolume) {
      coinByBase.set(base, coin);
    }
  }

  return SECTOR_META.map((sector) => {
    const tags = CATEGORY_TAGS[sector.id];
    const matched = tags
      .map((base) => coinByBase.get(base))
      .filter((coin): coin is CoinSearchResult => Boolean(coin && coin.price > 0));

    if (matched.length === 0) {
      return {
        id: sector.id,
        label: sector.label,
        avgChange24h: 0,
        weightedChange24h: 0,
        totalVolumeUsd: 0,
        advancingCount: 0,
        totalCount: 0,
        breadthPercent: 0,
        leaderSymbol: '-',
        leaderChange24h: 0,
      };
    }

    const totalVolumeUsd = matched.reduce((sum, c) => sum + Math.max(0, c.quoteVolume), 0);
    const avgChange24h =
      matched.reduce((sum, c) => sum + c.changePercent24h, 0) / matched.length;
    const weightedChange24h =
      totalVolumeUsd > 0
        ? matched.reduce((sum, c) => sum + c.changePercent24h * Math.max(0, c.quoteVolume), 0) /
          totalVolumeUsd
        : avgChange24h;
    const advancingCount = matched.filter((c) => c.changePercent24h > 0).length;
    const leader = [...matched].sort((a, b) => b.changePercent24h - a.changePercent24h)[0];

    return {
      id: sector.id,
      label: sector.label,
      avgChange24h: Number(avgChange24h.toFixed(2)),
      weightedChange24h: Number(weightedChange24h.toFixed(2)),
      totalVolumeUsd,
      advancingCount,
      totalCount: matched.length,
      breadthPercent: Math.round((advancingCount / matched.length) * 100),
      leaderSymbol: leader.baseAsset,
      leaderChange24h: Number(leader.changePercent24h.toFixed(2)),
    };
  }).sort((a, b) => b.weightedChange24h - a.weightedChange24h);
};

export const computeTechnicalSignal = (
  closes: readonly number[]
): {
  rsi14: number;
  sma20: number;
  distSma20Pct: number;
  macdHistogram: number | null;
  return7d: number | null;
  return30d: number | null;
  signal: 'bullish' | 'neutral' | 'bearish';
  signalLabel: string;
} => {
  const current = closes[closes.length - 1] ?? 0;
  const rsi14 = Number((relativeStrengthIndex(closes, 14) ?? 50).toFixed(1));
  const sma20 = Number((simpleMovingAverage(closes, 20) ?? current).toFixed(4));
  const distSma20Pct =
    sma20 > 0 ? Number((((current - sma20) / sma20) * 100).toFixed(2)) : 0;
  const macd = movingAverageConvergenceDivergence(closes);
  const macdHistogram =
    macd.histogram !== null ? Number(macd.histogram.toFixed(4)) : null;
  const return7d = periodReturn(closes, 7);
  const return30d = periodReturn(closes, 30);

  let score = 0;
  if (distSma20Pct > 0.5) score += 1;
  else if (distSma20Pct < -0.5) score -= 1;

  if (macdHistogram !== null) {
    if (macdHistogram > 0) score += 1;
    else if (macdHistogram < 0) score -= 1;
  }

  if (rsi14 >= 52 && rsi14 <= 72) score += 1;
  else if (rsi14 <= 42 || rsi14 > 78) score -= 1;

  if (score >= 2) {
    return {
      rsi14,
      sma20,
      distSma20Pct,
      macdHistogram,
      return7d,
      return30d,
      signal: 'bullish',
      signalLabel: 'Güçlü Eğilim',
    };
  }
  if (score <= -2) {
    return {
      rsi14,
      sma20,
      distSma20Pct,
      macdHistogram,
      return7d,
      return30d,
      signal: 'bearish',
      signalLabel: 'Zayıf Yapı',
    };
  }
  return {
    rsi14,
    sma20,
    distSma20Pct,
    macdHistogram,
    return7d,
    return30d,
    signal: 'neutral',
    signalLabel: 'Yatay / Karma',
  };
};

export const fetchSectorRotation = async (
  forceFresh = false
): Promise<{ sectors: SectorRotationItem[]; updatedAt: number; isStale: boolean }> => {
  if (!forceFresh) {
    const cached = getStorageCacheWithTs<SectorRotationItem[]>(
      'sector_rotation_v1',
      SECTOR_CACHE_TTL_MS
    );
    if (cached) {
      return { sectors: cached.data, updatedAt: cached.timestamp, isStale: false };
    }
  }

  const snapshot = await fetchUsdtMarketSnapshot(forceFresh);
  const sectors = computeSectorRotation(snapshot.coins);
  if (!snapshot.isFallback && sectors.some((s) => s.totalCount > 0)) {
    setStorageCache('sector_rotation_v1', sectors);
  }
  return {
    sectors,
    updatedAt: snapshot.updatedAt || Date.now(),
    isStale: snapshot.isFallback,
  };
};

export const fetchFuturesMatrix = async (
  forceFresh = false
): Promise<{ rows: FuturesBasisRow[]; updatedAt: number; isStale: boolean }> => {
  if (!forceFresh) {
    const cached = getStorageCacheWithTs<FuturesBasisRow[]>(
      'futures_matrix_v1',
      FUTURES_MATRIX_TTL_MS
    );
    if (cached) {
      return { rows: cached.data, updatedAt: cached.timestamp, isStale: false };
    }
  }

  try {
    const res = await fetch('https://fapi.binance.com/fapi/v1/premiumIndex');
    if (res.ok) {
      const payload = (await res.json()) as BinancePremiumIndexRaw[];
      const map = new Map<string, BinancePremiumIndexRaw>();
      if (Array.isArray(payload)) {
        for (const row of payload) {
          if (row?.symbol) map.set(row.symbol.toUpperCase(), row);
        }
      }

      const rows: FuturesBasisRow[] = [];
      for (const sym of FUTURES_UNIVERSE) {
        const raw = map.get(sym);
        if (!raw) continue;
        const markPrice = parseFloat(raw.markPrice);
        const indexPrice = parseFloat(raw.indexPrice);
        const lastFunding = parseFloat(raw.lastFundingRate);
        if (!Number.isFinite(markPrice) || !Number.isFinite(indexPrice) || indexPrice <= 0) {
          continue;
        }
        const fundingRatePercent = Number((lastFunding * 100).toFixed(4));
        const basisPercent = Number((((markPrice - indexPrice) / indexPrice) * 100).toFixed(3));
        rows.push({
          symbol: sym,
          baseAsset: sym.replace('USDT', ''),
          markPrice,
          indexPrice,
          basisPercent,
          fundingRatePercent,
          annualizedApr: computeAnnualizedFundingApr(fundingRatePercent),
          nextFundingTime: raw.nextFundingTime || 0,
        });
      }

      if (rows.length > 0) {
        setStorageCache('futures_matrix_v1', rows);
        return { rows, updatedAt: Date.now(), isStale: false };
      }
    }
  } catch (err) {
    console.warn('Futures matrix fetch failed:', err);
  }

  const staleCached = getStorageCacheWithTs<FuturesBasisRow[]>(
    'futures_matrix_v1',
    365 * 24 * 60 * 60 * 1000
  );
  if (staleCached) {
    return { rows: staleCached.data, updatedAt: staleCached.timestamp, isStale: true };
  }

  return { rows: [], updatedAt: Date.now(), isStale: true };
};

export const fetchTechnicalScreener = async (
  forceFresh = false
): Promise<{ rows: TechnicalScreenerRow[]; updatedAt: number; isStale: boolean }> => {
  if (!forceFresh) {
    const cached = getStorageCacheWithTs<TechnicalScreenerRow[]>(
      'technical_screener_v1',
      SCREENER_CACHE_TTL_MS
    );
    if (cached) {
      return { rows: cached.data, updatedAt: cached.timestamp, isStale: false };
    }
  }

  const results = await Promise.allSettled(
    SCREENER_UNIVERSE.map(async (symbol): Promise<TechnicalScreenerRow | null> => {
      const res = await fetch(
        `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=1d&limit=90`
      );
      if (!res.ok) return null;
      const klines = (await res.json()) as (string | number)[][];
      if (!Array.isArray(klines) || klines.length < 35) return null;
      const closes = klines.map((k) => parseFloat(String(k[4]))).filter(Number.isFinite);
      const price = closes[closes.length - 1] ?? 0;
      if (price <= 0) return null;
      const metrics = computeTechnicalSignal(closes);
      return {
        symbol,
        baseAsset: symbol.replace('USDT', ''),
        price,
        ...metrics,
      };
    })
  );

  const rows = results
    .filter(
      (r): r is PromiseFulfilledResult<TechnicalScreenerRow | null> =>
        r.status === 'fulfilled' && r.value !== null
    )
    .map((r) => r.value as TechnicalScreenerRow);

  if (rows.length > 0) {
    setStorageCache('technical_screener_v1', rows);
    return { rows, updatedAt: Date.now(), isStale: false };
  }

  const staleCached = getStorageCacheWithTs<TechnicalScreenerRow[]>(
    'technical_screener_v1',
    365 * 24 * 60 * 60 * 1000
  );
  if (staleCached) {
    return { rows: staleCached.data, updatedAt: staleCached.timestamp, isStale: true };
  }

  return { rows: [], updatedAt: Date.now(), isStale: true };
};
