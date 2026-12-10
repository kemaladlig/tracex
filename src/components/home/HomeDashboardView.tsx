import React, { useState, useEffect, useMemo, useCallback, Suspense, lazy } from 'react';
import {
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  LineChart,
  Activity,
  Plus,
  PieChart,
  TrendingUp,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ShieldCheck,
} from 'lucide-react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { usePortfolioValuation } from '../../hooks/usePortfolioPrices';
import { useWalletDisplay } from '../../hooks/useWalletDisplay';
import { useColorScheme } from '../../hooks/useColorScheme';
import {
  classifyFundingQuick,
  fetchFearGreed,
  fetchFundingRateQuick,
  type FundingQuickSnapshot,
} from '../../services/onChainApi';
import { formatCurrency, formatPercentage, cleanSymbol } from '../../utils/formatters';
import { triggerHaptic } from '../../utils/haptics';

// Add-asset dialog is heavy — load its chunk only when the user actually opens it
const AddAssetModal = lazy(() =>
  import('../portfolio/AddAssetModal').then((m) => ({ default: m.AddAssetModal }))
);

interface FngState {
  value: number;
  classification: string;
}

interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export type ChartMode = 'candle' | 'heikin' | 'volume';

export type HomeInterval = '15m' | '1h' | '4h' | '1d';

const handleKeyboardActivation = (event: React.KeyboardEvent, action: () => void) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  action();
};

const HOME_INTERVALS: { label: string; value: HomeInterval }[] = [
  { label: '15dk', value: '15m' },
  { label: '1sa', value: '1h' },
  { label: '4sa', value: '4h' },
  { label: '1g', value: '1d' },
];

const formatAxisPrice = (val: number): string => {
  if (!Number.isFinite(val) || val <= 0) return '$0';
  if (val >= 1000) return `$${Math.round(val).toLocaleString()}`;
  if (val >= 1) return `$${val.toFixed(2)}`;
  if (val >= 0.01) return `$${val.toFixed(4)}`;
  return `$${val.toPrecision(3)}`;
};

const DEFAULT_4H_CANDLES: Candle[] = [
  { time: 1, open: 91400, high: 92100, low: 91100, close: 91800, volume: 3100 },
  { time: 2, open: 91800, high: 92400, low: 91500, close: 92200, volume: 2800 },
  { time: 3, open: 92200, high: 92800, low: 92000, close: 92500, volume: 3400 },
  { time: 4, open: 92500, high: 93200, low: 92300, close: 93000, volume: 4200 },
  { time: 5, open: 93000, high: 93600, low: 92700, close: 93300, volume: 2900 },
  { time: 6, open: 93300, high: 93900, low: 93100, close: 93700, volume: 3600 },
  { time: 7, open: 93700, high: 94200, low: 93400, close: 93600, volume: 2200 },
  { time: 8, open: 93600, high: 94100, low: 93200, close: 93950, volume: 3100 },
  { time: 9, open: 93950, high: 94600, low: 93800, close: 94400, volume: 4800 },
  { time: 10, open: 94400, high: 94900, low: 94100, close: 94300, volume: 2600 },
  { time: 11, open: 94300, high: 95200, low: 94200, close: 95050, volume: 5100 },
  { time: 12, open: 95050, high: 95600, low: 94800, close: 95400, volume: 3900 },
  { time: 13, open: 95400, high: 95800, low: 94900, close: 95100, volume: 2700 },
  { time: 14, open: 95100, high: 95700, low: 94850, close: 95550, volume: 3300 },
  { time: 15, open: 95550, high: 96100, low: 95300, close: 95900, volume: 4100 },
  { time: 16, open: 95900, high: 96400, low: 95600, close: 96250, volume: 3700 },
  { time: 17, open: 96250, high: 96800, low: 96000, close: 96500, volume: 3500 },
  { time: 18, open: 96500, high: 96950, low: 96200, close: 96400, volume: 2400 },
  { time: 19, open: 96400, high: 97100, low: 96300, close: 96950, volume: 4600 },
  { time: 20, open: 96950, high: 97500, low: 96700, close: 97200, volume: 5200 },
  { time: 21, open: 97200, high: 97600, low: 96900, close: 97100, volume: 2900 },
  { time: 22, open: 97100, high: 97400, low: 96600, close: 96800, volume: 3100 },
  { time: 23, open: 96800, high: 97300, low: 96500, close: 97150, volume: 3600 },
  { time: 24, open: 97150, high: 97700, low: 96900, close: 97450, volume: 4300 },
  { time: 25, open: 97450, high: 97900, low: 97200, close: 97600, volume: 3800 },
  { time: 26, open: 97600, high: 98100, low: 97400, close: 97850, volume: 4100 },
  { time: 27, open: 97850, high: 98400, low: 97600, close: 98100, volume: 4900 },
  { time: 28, open: 98100, high: 98600, low: 97800, close: 98000, volume: 3300 },
  { time: 29, open: 98000, high: 98300, low: 97400, close: 97650, volume: 2800 },
  { time: 30, open: 97650, high: 97950, low: 97100, close: 97300, volume: 3200 },
  { time: 31, open: 97300, high: 97800, low: 96900, close: 97550, volume: 3700 },
  { time: 32, open: 97550, high: 98200, low: 97400, close: 98000, volume: 4500 },
  { time: 33, open: 98000, high: 98500, low: 97700, close: 98350, volume: 4200 },
  { time: 34, open: 98350, high: 98800, low: 98100, close: 98500, volume: 4700 },
  { time: 35, open: 98500, high: 99100, low: 98300, close: 98850, volume: 5400 },
  { time: 36, open: 98850, high: 99400, low: 98600, close: 99100, volume: 6200 },
  { time: 37, open: 99100, high: 99600, low: 98800, close: 99300, volume: 5800 },
  { time: 38, open: 99300, high: 99800, low: 99000, close: 99200, volume: 4100 },
  { time: 39, open: 99200, high: 99500, low: 98600, close: 98900, volume: 4900 },
  { time: 40, open: 98900, high: 99200, low: 98300, close: 98600, volume: 4400 },
  { time: 41, open: 98600, high: 98900, low: 98100, close: 98400, volume: 3600 },
  { time: 42, open: 98400, high: 98800, low: 97900, close: 98200, volume: 3900 },
  { time: 43, open: 98200, high: 98600, low: 97800, close: 98100, volume: 3200 },
  { time: 44, open: 98100, high: 98500, low: 97700, close: 98300, volume: 3500 },
  { time: 45, open: 98300, high: 98900, low: 98000, close: 98700, volume: 4800 },
  { time: 46, open: 98700, high: 99300, low: 98500, close: 99000, volume: 5300 },
  { time: 47, open: 99000, high: 99500, low: 98800, close: 99250, volume: 5100 },
  { time: 48, open: 99250, high: 99800, low: 99000, close: 99600, volume: 6800 },
];

const HOME_CANDLE_CACHE_KEY = (symbol: string, interval: HomeInterval) =>
  `tracex_home_${symbol}_${interval}_candles`;

const readCachedHomeCandles = (symbol: string, interval: HomeInterval): Candle[] | null => {
  try {
    const raw =
      localStorage.getItem(HOME_CANDLE_CACHE_KEY(symbol, interval)) ??
      (symbol === 'BTCUSDT' ? localStorage.getItem(`tracex_btc_${interval}_candles`) : null);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 5) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return null;
};

interface HomeDashboardViewProps {
  refreshNonce?: number;
}

export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({ refreshNonce = 0 }) => {
  const portfolio = useCryptoStore((state) => state.portfolio);
  const watchlist = useCryptoStore((state) => state.watchlist);
  const analyticsData = useCryptoStore((state) => state.analyticsData);
  const tryRate = useCryptoStore((state) => state.tryRate);
  const portfolioValuation = usePortfolioValuation();
  const { formatBalance, formatSecondary, formatUsd } = useWalletDisplay();
  const hideBalances = useCryptoStore((state) => state.hideBalances);
  const toggleHideBalances = useCryptoStore((state) => state.toggleHideBalances);
  const setActiveTab = useCryptoStore((state) => state.setActiveTab);
  const setSelectedCoinForChart = useCryptoStore((state) => state.setSelectedCoinForChart);
  const { isDark } = useColorScheme();

  const heroSymbols = useMemo(() => {
    const extra = watchlist
      .map((s) => s.trim().toUpperCase())
      .filter((s) => s && s !== 'BTCUSDT' && s.endsWith('USDT') && !s.startsWith('USDT'));
    return ['BTCUSDT', ...Array.from(new Set(extra)).slice(0, 3)];
  }, [watchlist]);

  const [selectedHeroSymbol, setSelectedHeroSymbol] = useState<string>('BTCUSDT');
  const activeHeroSymbol = heroSymbols.includes(selectedHeroSymbol) ? selectedHeroSymbol : 'BTCUSDT';
  const heroTicker = useCryptoStore((state) => state.tickers[activeHeroSymbol]);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const handleAddClose = useCallback(() => setIsAddModalOpen(false), []);
  // Default wallet collapsible state: collapsed by default for public privacy
  const [isWalletExpanded, setIsWalletExpanded] = useState<boolean>(false);

  // 3-Mode Chart Style Preference: 'candle' (Klasik) | 'heikin' (Trend) | 'volume' (Hacim)
  const [chartMode, setChartMode] = useState<ChartMode>(() => {
    const saved = localStorage.getItem('tracex_home_chart_mode');
    if (saved === 'candle' || saved === 'heikin' || saved === 'volume') {
      return saved;
    }
    return 'candle';
  });

  // Home cockpit timeframe: 15m | 1h | 4h | 1d (persisted, default 4h)
  const [homeInterval, setHomeInterval] = useState<HomeInterval>(() => {
    const saved = localStorage.getItem('tracex_home_chart_interval');
    if (saved === '15m' || saved === '1h' || saved === '4h' || saved === '1d') {
      return saved;
    }
    return '4h';
  });

  const activeChartKey = `${activeHeroSymbol}_${homeInterval}`;

  // Candlestick cache keyed by `${symbol}_${interval}` so switching hero coins never flashes BTC candles
  const [candlesByKey, setCandlesByKey] = useState<Record<string, Candle[]>>(() => {
    const savedInterval = localStorage.getItem('tracex_home_chart_interval');
    const tf: HomeInterval =
      savedInterval === '15m' || savedInterval === '1h' || savedInterval === '4h' || savedInterval === '1d'
        ? savedInterval
        : '4h';
    const cached = readCachedHomeCandles('BTCUSDT', tf);
    return {
      [`BTCUSDT_${tf}`]: cached ?? DEFAULT_4H_CANDLES,
    };
  });

  const activeCandles = useMemo(() => {
    const existing = candlesByKey[activeChartKey];
    if (existing && existing.length > 0) return existing;
    return activeHeroSymbol === 'BTCUSDT' ? DEFAULT_4H_CANDLES : [];
  }, [activeChartKey, activeHeroSymbol, candlesByKey]);

  // Macro Sentiment from LocalStorage
  const [fngData, setFngData] = useState<FngState | null>(() => {
    try {
      const raw = localStorage.getItem('tracex_macro_fng');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.data?.currentFng) {
          return {
            value: parsed.data.currentFng,
            classification: parsed.data.fngClass || 'Nötr',
          };
        }
      }
    } catch {}
    return null;
  });

  const [btcDomi, setBtcDomi] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem('tracex_macro_dominance');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.data?.btcD) return parsed.data.btcD;
      }
    } catch {}
    return null;
  });

  const [fundingData, setFundingData] = useState<FundingQuickSnapshot | null>(() => {
    try {
      const raw = localStorage.getItem('tracex_funding_quick');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.snapshot && typeof parsed.snapshot.ratePercent === 'number') {
          return parsed.snapshot as FundingQuickSnapshot;
        }
      }
    } catch {}
    return null;
  });

  // Fetch 48 candles for active hero symbol & interval from Binance Public API.
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    fetch(
      `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(activeHeroSymbol)}&interval=${homeInterval}&limit=48`,
      { signal: controller.signal }
    )
      .then((res) => {
        if (!res.ok) throw new Error(`Binance klines error: ${res.status}`);
        return res.json();
      })
      .then((data: [number, string, string, string, string, string][]) => {
        if (cancelled) return;
        if (Array.isArray(data) && data.length > 0) {
          const parsed: Candle[] = data.map((d) => ({
            time: d[0],
            open: parseFloat(d[1]),
            high: parseFloat(d[2]),
            low: parseFloat(d[3]),
            close: parseFloat(d[4]),
            volume: parseFloat(d[5]) || 3000,
          }));
          setCandlesByKey((prev) => ({
            ...prev,
            [`${activeHeroSymbol}_${homeInterval}`]: parsed,
          }));
          try {
            localStorage.setItem(HOME_CANDLE_CACHE_KEY(activeHeroSymbol, homeInterval), JSON.stringify(parsed));
          } catch {}
        }
      })
      .catch(() => {
        // Cached candles remain visible when the network is unavailable.
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeHeroSymbol, homeInterval, refreshNonce]);

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();

    fetchFearGreed().then((snapshot) => {
      if (alive && snapshot) setFngData(snapshot);
    });

    fetchFundingRateQuick(refreshNonce > 0).then((snapshot) => {
      if (alive && snapshot) setFundingData(snapshot);
    });

    // Background dominance refresh
    fetch('https://api.coinlore.net/api/global/', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Coinlore error: ${res.status}`);
        return res.json();
      })
      .then((res) => {
        if (alive && res && res[0]?.btc_d) {
          setBtcDomi(parseFloat(res[0].btc_d));
        }
      })
      .catch(() => {});

    return () => {
      alive = false;
      controller.abort();
    };
  }, [refreshNonce]);

  // Resolved barometer values (shared analyticsData takes priority when loaded)
  const resolvedFng: FngState = analyticsData
    ? {
        value: analyticsData.fearAndGreed.current,
        classification: analyticsData.fearAndGreed.classification,
      }
    : fngData ?? { value: 50, classification: 'Nötr' };

  const resolvedBtcDomi = analyticsData?.marketDominance.btcD ?? btcDomi;

  const resolvedFunding: FundingQuickSnapshot | null = analyticsData
    ? {
        ratePercent: analyticsData.fundingRate.ratePercent,
        ...classifyFundingQuick(analyticsData.fundingRate.ratePercent),
      }
    : fundingData;

  // Hero Live Focus Data
  const { base: heroBase } = cleanSymbol(activeHeroSymbol);
  const heroPriceUSD =
    heroTicker?.price ??
    (activeCandles.length > 0 ? activeCandles[activeCandles.length - 1].close : activeHeroSymbol === 'BTCUSDT' ? 96500 : 0);
  const heroChange = heroTicker?.changePercent24h ?? 0;
  const heroIsPositive = heroChange >= 0;
  // Solukluk SADECE açılışta cache'ten gelen veri içindir; fiyat akışı soldurmaz.
  const heroIsStale = !heroTicker || heroTicker.source === 'cache';

  // Real-time candle updates: sync last candle's close, high, and low with WebSocket price
  const liveCandles = useMemo(() => {
    if (!activeCandles.length) return [];
    const copy = [...activeCandles];
    const lastIdx = copy.length - 1;
    const currentPrice = heroTicker?.price;
    if (currentPrice && copy[lastIdx]) {
      const last = { ...copy[lastIdx] };
      last.close = currentPrice;
      if (currentPrice > last.high) last.high = currentPrice;
      if (currentPrice < last.low) last.low = currentPrice;
      copy[lastIdx] = last;
    }
    return copy;
  }, [activeCandles, heroTicker?.price]);

  // 1. Heikin-Ashi Trend-Smoothed Candlestick Pipeline
  const heikinCandles = useMemo(() => {
    if (!liveCandles.length) return [];
    const ha: Candle[] = [];
    for (let i = 0; i < liveCandles.length; i++) {
      const curr = liveCandles[i];
      const haClose = (curr.open + curr.high + curr.low + curr.close) / 4;
      let haOpen: number;
      if (i === 0) {
        haOpen = (curr.open + curr.close) / 2;
      } else {
        haOpen = (ha[i - 1].open + ha[i - 1].close) / 2;
      }
      const haHigh = Math.max(curr.high, haOpen, haClose);
      const haLow = Math.min(curr.low, haOpen, haClose);
      ha.push({
        time: curr.time,
        open: haOpen,
        high: haHigh,
        low: haLow,
        close: haClose,
      });
    }
    return ha;
  }, [liveCandles]);

  // Geometric Calculations for All 3 Chart Modes (360x190 Viewport)
  const {
    candleElements,
    minPrice,
    maxPrice,
    currentPriceY,
  } = useMemo(() => {
    const width = 360;
    const height = 190;
    const padTop = 14;
    const padBottom = 16;
    const padLeft = 8;
    const padRight = 64; // Dedicated clear rail for price labels, eliminating any overlap

    if (liveCandles.length === 0) {
      return {
        candleElements: [],
        minPrice: 0,
        maxPrice: 0,
        currentPriceY: height / 2,
      };
    }

    const activeDataset = chartMode === 'heikin' ? heikinCandles : liveCandles;

    let min = Math.min(...activeDataset.map((c) => c.low));
    let max = Math.max(...activeDataset.map((c) => c.high));
    if (min === max) {
      min -= 100;
      max += 100;
    }
    const buffer = (max - min) * 0.04;
    const effMin = min - buffer;
    const effMax = max + buffer;
    const effRange = effMax - effMin;

    const chartWidth = width - padLeft - padRight;
    const chartHeight = height - padTop - padBottom;
    const step = chartWidth / liveCandles.length;

    // Volume calculations for volume-weighted candles
    const volumes = liveCandles.map((c) => c.volume || 3000);
    const minVol = Math.min(...volumes);
    const maxVol = Math.max(...volumes);
    const volRange = maxVol - minVol || 1;

    const isVolMode = chartMode === 'volume';
    const getY = (val: number) => padTop + ((effMax - val) / effRange) * chartHeight;

    // Candlestick Elements (In volume mode: body width scales dynamically with volume)
    const elements = activeDataset.map((c, i) => {
      const cx = padLeft + (i + 0.5) * step;
      const yHigh = getY(c.high);
      const yLow = getY(c.low);
      const yOpen = getY(c.open);
      const yClose = getY(c.close);
      const isBull = c.close >= c.open;
      const top = Math.min(yOpen, yClose);
      const h = Math.max(Math.abs(yClose - yOpen), 2.5);

      const rawVol = c.volume || 3000;
      const normVol = volRange > 0 ? (rawVol - minVol) / volRange : 0.5;
      // In volume mode: thin sticks for low volume (1.6px), thick chunky blocks for high volume (5.5px)
      // Normal / Trend mode: uniform 3.8px width
      const cWidth = isVolMode
        ? Math.max(1.6 + normVol * 3.8, 1.6)
        : Math.max(step * 0.65, 3.8);

      return {
        key: c.time || i,
        cx,
        yHigh,
        yLow,
        xRect: cx - cWidth / 2,
        yRect: top,
        width: cWidth,
        height: h,
        isBull,
        volume: rawVol,
      };
    });

    const lastClose = liveCandles[liveCandles.length - 1].close;
    const curY = getY(lastClose);

    return {
      candleElements: elements,
      minPrice: min,
      maxPrice: max,
      currentPriceY: curY,
    };
  }, [liveCandles, heikinCandles, chartMode]);

  // Calculate Net Portfolio Value in USD — single memo so totals never mutate during render
  const { enrichedHoldings, totalUSD } = useMemo(() => {
    const enriched = portfolioValuation.positions.map((position) => ({
      ...position.asset,
      livePriceUSD: position.currentUnitPriceUsd,
      valUSD: position.currentValueUsd,
      costUSD: position.costValueUsd,
      pnlUSD: position.pnlUsd,
      pnlPct: position.pnlPercent,
    }));
    return { enrichedHoldings: enriched, totalUSD: portfolioValuation.totalValueUsd };
  }, [portfolioValuation]);

  // Sort holdings by valuation descending
  const sortedHoldings = useMemo(() => {
    return [...enrichedHoldings].sort((a, b) => b.valUSD - a.valUSD);
  }, [enrichedHoldings]);

  return (
    <div className="flex-1 w-full px-4 md:px-6 py-4 space-y-3.5 pb-36 lg:pb-10 lg:grid lg:grid-cols-3 lg:gap-4 lg:items-start lg:space-y-0">
      {/* 1. HERO COCKPIT: LIVE COIN PRICE, CANDLESTICK CHART & MARKET MODE */}
      <div
        role="button"
        tabIndex={0}
        aria-label={`${heroBase} grafiğini aç`}
        onClick={() => {
          triggerHaptic('medium');
          setSelectedCoinForChart(activeHeroSymbol);
        }}
        onKeyDown={(event) =>
          handleKeyboardActivation(event, () => {
            triggerHaptic('medium');
            setSelectedCoinForChart(activeHeroSymbol);
          })
        }
        className="forced-border-fallback lg:col-span-2 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer relative bg-white dark:bg-slate-900 animate-sheetUp flex flex-col justify-between"
      >
        <div>
          {/* Header Row: Symbol Switcher on Left, Chart Navigation on Right */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <div className="w-7 h-7 rounded-lg bg-slate-900 dark:bg-blue-600 text-white flex items-center justify-center font-semibold text-xs shrink-0">
                {heroBase === 'BTC' ? '₿' : heroBase.substring(0, 2)}
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                {heroSymbols.map((sym) => {
                  const symBase = cleanSymbol(sym).base;
                  const isActiveHero = sym === activeHeroSymbol;
                  return (
                    <button
                      key={sym}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerHaptic('light');
                        setSelectedHeroSymbol(sym);
                      }}
                      className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        isActiveHero
                          ? 'bg-slate-900 dark:bg-blue-600 text-white font-semibold'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {symBase}
                    </button>
                  );
                })}
              </div>
            </div>

            <span className="text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-800/70 px-2.5 py-1 rounded-lg flex items-center gap-1 shrink-0">
              <LineChart className="w-3.5 h-3.5 stroke-[1.75]" />
              <span>Grafik</span>
              <ChevronRight className="w-3.5 h-3.5 stroke-[1.75]" />
            </span>
          </div>

          {/* Price & Range Overview: Price + Percentage inline, TRY underneath */}
          <div className="flex items-start justify-between gap-3 mb-2">
            <div>
              {/* Row 1: USD Price + Percentage Badge right next to it */}
              <div className={`flex items-center gap-2.5 transition-opacity duration-500 ${heroIsStale ? 'opacity-65 saturate-[.7]' : 'opacity-100'}`}>
                {heroIsStale && (
                  <span aria-hidden="true" className="w-1 self-stretch rounded-full bg-amber-400 animate-pulse" />
                )}
                <span className="text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight tabular-nums">
                  {heroPriceUSD > 0 ? formatUsd(heroPriceUSD, heroPriceUSD >= 1000 ? 0 : undefined) : '...'}
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 font-semibold px-2 py-0.5 rounded-md border text-xs tabular-nums ${
                    heroIsPositive
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
                      : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {heroIsPositive ? (
                    <ArrowUpRight className="w-3.5 h-3.5 stroke-[2]" />
                  ) : (
                    <ArrowDownRight className="w-3.5 h-3.5 stroke-[2]" />
                  )}
                  {formatPercentage(heroChange)}
                </span>
              </div>

              {/* Row 2: Approximate secondary quote directly underneath */}
              <div className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {heroPriceUSD > 0 ? `≈ ${formatCurrency(heroPriceUSD, 'TRY', tryRate, heroPriceUSD >= 100 ? 0 : 2)}` : 'Fiyat bekleniyor'}
              </div>
            </div>

            {/* Right: 24h High & Low */}
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 text-right leading-relaxed mt-1 tabular-nums">
              <div>Yüksek: <span className="text-slate-700 dark:text-slate-200 font-semibold">{formatUsd(maxPrice || heroTicker?.high24h || heroPriceUSD, heroPriceUSD >= 1000 ? 0 : undefined)}</span></div>
              <div>Düşük: <span className="text-slate-700 dark:text-slate-200 font-semibold">{formatUsd(minPrice || heroTicker?.low24h || heroPriceUSD, heroPriceUSD >= 1000 ? 0 : undefined)}</span></div>
            </div>
          </div>

          {/* Japanese Candlestick Chart (Clean corporate slate backdrop) */}
          <div className="w-full h-51.25 lg:h-75 relative pointer-events-none my-3 bg-slate-50/70 dark:bg-slate-950/70 rounded-xl border border-slate-200/80 dark:border-slate-800 p-1 overflow-hidden">
            {candleElements.length === 0 ? (
              <div className="w-full h-full flex items-center justify-center text-xs font-medium text-slate-500 dark:text-slate-400">
                {heroBase} mum verileri yükleniyor...
              </div>
            ) : (
              <svg
                viewBox="0 0 360 190"
                className="w-full h-full"
                preserveAspectRatio="none"
              >
                {/* Subtle Horizontal Price Guidelines */}
                <line x1="8" y1="14" x2="294" y2="14" stroke={isDark ? '#334155' : '#cbd5e1'} strokeWidth="0.75" strokeDasharray="3 3" strokeOpacity="0.65" />
                <line x1="8" y1="54" x2="294" y2="54" stroke={isDark ? '#334155' : '#cbd5e1'} strokeWidth="0.75" strokeDasharray="3 3" strokeOpacity="0.45" />
                <line x1="8" y1="95" x2="294" y2="95" stroke={isDark ? '#334155' : '#cbd5e1'} strokeWidth="0.75" strokeDasharray="3 3" strokeOpacity="0.65" />
                <line x1="8" y1="135" x2="294" y2="135" stroke={isDark ? '#334155' : '#cbd5e1'} strokeWidth="0.75" strokeDasharray="3 3" strokeOpacity="0.45" />
                <line x1="8" y1="174" x2="294" y2="174" stroke={isDark ? '#334155' : '#cbd5e1'} strokeWidth="0.75" strokeDasharray="3 3" strokeOpacity="0.65" />

                {/* Price Scale Text on Dedicated Right Rail (hide ticks near live badge to prevent overlap) */}
                {currentPriceY >= 26 && (
                  <text x="300" y="17" fill={isDark ? '#94a3b8' : '#64748b'} fontSize="8" fontWeight="600" fontFamily="Inter, system-ui, sans-serif">
                    {formatAxisPrice(maxPrice)}
                  </text>
                )}
                {Math.abs(currentPriceY - 95) >= 16 && (
                  <text x="300" y="98" fill={isDark ? '#94a3b8' : '#64748b'} fontSize="7.5" fontWeight="500" fontFamily="Inter, system-ui, sans-serif">
                    {formatAxisPrice((maxPrice + minPrice) / 2)}
                  </text>
                )}
                {currentPriceY <= 158 && (
                  <text x="300" y="177" fill={isDark ? '#94a3b8' : '#64748b'} fontSize="8" fontWeight="600" fontFamily="Inter, system-ui, sans-serif">
                    {formatAxisPrice(minPrice)}
                  </text>
                )}

                {/* Live Price Horizontal Guideline Across Candles */}
                <line
                  x1="8"
                  y1={currentPriceY}
                  x2="294"
                  y2={currentPriceY}
                  stroke={isDark ? '#60a5fa' : '#2563eb'}
                  strokeWidth="1"
                  strokeDasharray="2 2"
                  strokeOpacity="0.55"
                />

                {/* Live Price Pill on Right Axis Rail */}
                <rect
                  x="301"
                  y={Math.max(2, Math.min(174, currentPriceY - 7))}
                  width="54"
                  height="14"
                  rx="3"
                  fill={isDark ? '#2563eb' : '#0f172a'}
                />
                <text
                  x="328"
                  y={Math.max(2, Math.min(174, currentPriceY - 7)) + 10}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="7.5"
                  fontWeight="600"
                  fontFamily="Inter, system-ui, sans-serif"
                >
                  {formatAxisPrice(heroPriceUSD)}
                </text>

                {/* CANDLESTICKS (Classic, Heikin-Ashi, or Volume-Modulated) */}
                {candleElements.map((el) => (
                  <g key={el.key}>
                    <line
                      x1={el.cx}
                      y1={el.yHigh}
                      x2={el.cx}
                      y2={el.yLow}
                      stroke={el.isBull ? '#10b981' : '#ef4444'}
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />
                    <rect
                      x={el.xRect}
                      y={el.yRect}
                      width={el.width}
                      height={el.height}
                      fill={el.isBull ? '#10b981' : '#ef4444'}
                      rx="1"
                    />
                  </g>
                ))}
              </svg>
            )}
          </div>
        </div>

        {/* Footer: Timeframe & Style Toggle Groups */}
        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg shrink-0">
            {HOME_INTERVALS.map((tf) => (
              <button
                key={tf.value}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHaptic('light');
                  const cached = readCachedHomeCandles(activeHeroSymbol, tf.value);
                  if (cached) {
                    setCandlesByKey((prev) => ({
                      ...prev,
                      [`${activeHeroSymbol}_${tf.value}`]: cached,
                    }));
                  }
                  setHomeInterval(tf.value);
                  localStorage.setItem('tracex_home_chart_interval', tf.value);
                }}
                className={`px-2.5 py-1 text-[11px] rounded-md transition-all cursor-pointer ${
                  homeInterval === tf.value
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold shadow-2xs'
                    : 'font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerHaptic('light');
                setChartMode('candle');
                localStorage.setItem('tracex_home_chart_mode', 'candle');
              }}
              className={`px-2.5 py-1 text-[11px] rounded-md transition-all cursor-pointer ${
                chartMode === 'candle'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold shadow-2xs'
                  : 'font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Mum
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerHaptic('light');
                setChartMode('heikin');
                localStorage.setItem('tracex_home_chart_mode', 'heikin');
              }}
              className={`px-2.5 py-1 text-[11px] rounded-md transition-all cursor-pointer ${
                chartMode === 'heikin'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold shadow-2xs'
                  : 'font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Trend
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerHaptic('light');
                setChartMode('volume');
                localStorage.setItem('tracex_home_chart_mode', 'volume');
              }}
              className={`px-2.5 py-1 text-[11px] rounded-md transition-all cursor-pointer ${
                chartMode === 'volume'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold shadow-2xs'
                  : 'font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Hacim
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. PİYASA BAROMETRESİ: 3 KARTLIK ÖZET                                      */}
      {/* ========================================================================= */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Piyasa analizlerini aç"
        onClick={() => {
          triggerHaptic('light');
          setActiveTab('analytics');
        }}
        onKeyDown={(event) =>
          handleKeyboardActivation(event, () => {
            triggerHaptic('light');
            setActiveTab('analytics');
          })
        }
        className="grid grid-cols-3 gap-2 text-slate-900 dark:text-slate-100 cursor-pointer animate-sheetUp [animation-delay:60ms] lg:grid-cols-1 lg:gap-2.5 lg:self-start"
        title="Tüm Analizleri Aç"
      >
        <div className="forced-border-fallback bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-3.5 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors min-w-0">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              <span className="sm:hidden">Duygu</span>
              <span className="hidden sm:inline">Piyasa Duygusu</span>
            </span>
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                resolvedFng.value >= 60 ? 'bg-emerald-500' : resolvedFng.value <= 40 ? 'bg-rose-500' : 'bg-amber-500'
              }`}
            />
          </div>
          <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate tabular-nums">
            {resolvedFng.value} · {resolvedFng.classification}
          </div>
        </div>

        <div className="forced-border-fallback bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-3.5 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors min-w-0">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              <span className="sm:hidden">Dominans</span>
              <span className="hidden sm:inline">BTC Dominansı</span>
            </span>
            <PieChart className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 stroke-[1.75] shrink-0" />
          </div>
          <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {resolvedBtcDomi !== null ? `%${resolvedBtcDomi.toFixed(1)}` : '—'}
          </div>
        </div>

        <div className="forced-border-fallback bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-3.5 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors min-w-0">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              <span className="sm:hidden">Fonlama</span>
              <span className="hidden sm:inline">Fonlama Oranı</span>
            </span>
            <Activity className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 stroke-[1.75] shrink-0" />
          </div>
          <div
            className={`text-xs sm:text-sm font-semibold tabular-nums ${
              !resolvedFunding
                ? 'text-slate-500 dark:text-slate-400'
                : resolvedFunding.status === 'bullish'
                ? 'text-emerald-700 dark:text-emerald-400'
                : resolvedFunding.status === 'overheated' || resolvedFunding.status === 'bearish'
                ? 'text-rose-700 dark:text-rose-400'
                : 'text-slate-700 dark:text-slate-200'
            }`}
          >
            {resolvedFunding ? (
              <>
                <span>
                  %{resolvedFunding.ratePercent >= 0 ? '+' : ''}{resolvedFunding.ratePercent.toFixed(3)}
                </span>
                <span className="hidden sm:inline"> · {resolvedFunding.label}</span>
              </>
            ) : (
              '—'
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. KİŞİSEL CÜZDAN & VARLIKLAR (AKORDİYON KASA)                             */}
      {/* ========================================================================= */}
      <div className="space-y-3 animate-sheetUp [animation-delay:120ms] lg:col-span-2">
        {/* Accordion Privacy Trigger Bar */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('medium');
            setIsWalletExpanded((prev) => !prev);
          }}
          className="forced-border-fallback w-full min-h-13 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isWalletExpanded ? 'bg-blue-600 text-white' : 'bg-slate-900 dark:bg-slate-800 text-white'}`}>
              <Wallet className="w-4 h-4 stroke-[1.75]" />
            </div>
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Cüzdan & Varlıklar
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
              {portfolio.length} Varlık
            </span>
            <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${isWalletExpanded ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
              {isWalletExpanded ? 'Gizle' : 'Göster'}
            </span>
            {isWalletExpanded ? (
              <ChevronUp className="w-4 h-4 text-slate-500 dark:text-slate-400 stroke-[1.75]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500 dark:text-slate-400 stroke-[1.75]" />
            )}
          </div>
        </button>

        {/* Collapsible Content: Cüzdanım Kartı + Varlıklarım Listesi */}
        {isWalletExpanded && (
          <div className="space-y-3 animate-sheetUp">
            {/* CÜZDANIM KARTI */}
            <div
              role="button"
              tabIndex={0}
              aria-label="Cüzdan detaylarını aç"
              onClick={() => {
                triggerHaptic('medium');
                setActiveTab('portfolio');
              }}
              onKeyDown={(event) =>
                handleKeyboardActivation(event, () => {
                  triggerHaptic('medium');
                  setActiveTab('portfolio');
                })
              }
              className="forced-border-fallback bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer relative transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 stroke-[1.75]" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Net Portföy Değeri
                    </span>
                  </div>

                  {/* Actions: Privacy Toggle */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onKeyDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerHaptic('light');
                        toggleHideBalances();
                      }}
                      title={hideBalances ? 'Bakiyeleri Göster' : 'Bakiyeleri Gizle'}
                      aria-label={hideBalances ? 'Bakiyeleri Göster' : 'Bakiyeleri Gizle'}
                      className={`flex min-h-9 min-w-9 items-center justify-center p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        hideBalances
                          ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800/70 text-blue-700 dark:text-blue-300'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {hideBalances ? (
                        <EyeOff className="w-3.5 h-3.5 stroke-[1.75]" />
                      ) : (
                        <Eye className="w-3.5 h-3.5 stroke-[1.75]" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Primary & Secondary Clean Balances + Unrealized PnL % */}
                <div className="py-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight tabular-nums">
                      {hideBalances
                        ? '••••••••'
                        : formatBalance(totalUSD, 0)}
                    </span>
                    {!hideBalances && portfolioValuation.totalCostUsd > 0 && (
                      <span
                        className={`inline-flex items-center gap-0.5 text-xs font-semibold px-2 py-0.5 rounded-md border tabular-nums ${
                          portfolioValuation.pnlUsd >= 0
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
                            : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {portfolioValuation.pnlUsd >= 0 ? (
                          <ArrowUpRight className="w-3.5 h-3.5 stroke-[2]" />
                        ) : (
                          <ArrowDownRight className="w-3.5 h-3.5 stroke-[2]" />
                        )}
                        {formatPercentage(portfolioValuation.pnlPercent)}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                    {hideBalances
                      ? '••••••'
                      : `≈ ${formatSecondary(totalUSD, 0)}`}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
                <span>{portfolio.length} Varlık Kayıtlı</span>
                <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold">
                  <span>Cüzdan Detayı</span>
                  <ChevronRight className="w-3.5 h-3.5 stroke-[1.75]" />
                </span>
              </div>
            </div>

            {/* VARLIKLARIM (TOP 5 LİSTE) */}
            <div className="forced-border-fallback bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-slate-600 dark:text-slate-400 stroke-[1.75]" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Varlıklarım ({sortedHoldings.length})
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('medium');
                      setIsAddModalOpen(true);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1 cursor-pointer active:scale-[0.98]"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2]" />
                    <span>Ekle</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setActiveTab('portfolio');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>Tümü</span>
                    <ChevronRight className="w-3.5 h-3.5 stroke-[1.75]" />
                  </button>
                </div>
              </div>

              {/* Assets List Content */}
              {sortedHoldings.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
                    Henüz portföyünüze varlık eklemediniz.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(true)}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                  >
                    + İlk Varlığını Ekle
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sortedHoldings.slice(0, 5).map((item) => {
                    const { base } = cleanSymbol(item.symbol);
                    const assetAllocationPercent =
                      totalUSD > 0 ? (item.valUSD / totalUSD) * 100 : 0;

                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          triggerHaptic('light');
                          setSelectedCoinForChart(item.symbol);
                        }}
                        className="px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer flex items-center justify-between transition-colors group"
                      >
                        {/* Left: Avatar, Name & Coin USD Unit Price */}
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center font-semibold text-xs shrink-0">
                            {base.substring(0, 3)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-baseline gap-2">
                              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {base}
                              </span>
                              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                                {formatUsd(item.livePriceUSD)}
                              </span>
                            </div>
                            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate tabular-nums">
                              {hideBalances ? '••••' : item.amount} {base}
                            </div>
                          </div>
                        </div>

                        {/* Right: Holding Total Value in TRY with USD conversion */}
                        <div className="text-right shrink-0 tabular-nums">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {hideBalances
                              ? '••••••'
                              : formatBalance(item.valUSD)}
                          </div>
                          <div className="flex items-center justify-end gap-2 mt-0.5">
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              {hideBalances
                                ? '••'
                                : `≈ ${formatSecondary(item.valUSD)}`}
                            </span>
                            <div className="w-10 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-blue-600 rounded-full"
                                style={{ width: `${Math.min(100, Math.max(4, assetAllocationPercent))}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 min-w-7 text-right">
                              %{assetAllocationPercent.toFixed(0)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Add Asset Modal — mounted (and chunk fetched) only while open */}
      {isAddModalOpen && (
        <Suspense fallback={null}>
          <AddAssetModal isOpen onClose={handleAddClose} />
        </Suspense>
      )}
    </div>
  );
};
