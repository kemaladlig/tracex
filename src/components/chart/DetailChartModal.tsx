import React, { Suspense, lazy, useEffect, useRef, useState, useTransition, useCallback, useMemo } from 'react';
import {
  createChart,
  ColorType,
  CandlestickSeries,
  AreaSeries,
  HistogramSeries,
  LineSeries,
  LineStyle,
} from 'lightweight-charts';
import type {
  IChartApi,
  ISeriesApi,
  CandlestickData,
  AreaData,
  HistogramData,
  LineData,
  UTCTimestamp,
  Time,
  WhitespaceData,
  CustomSeriesOptions,
} from 'lightweight-charts';
import {
  ArrowLeft,
  X,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  BarChart2,
  LineChart,
  Layers,
  Activity,
  Tag,
  SlidersHorizontal,
  CandlestickChart,
  TrendingUp,
  Star,
  Search,
  Bell,
  Plus,
  Calculator,
} from 'lucide-react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { usePortfolioValuation } from '../../hooks/usePortfolioPrices';
import { useColorScheme } from '../../hooks/useColorScheme';
import { fetchHistoricalKlines } from '../../services/binanceApi';
import { cleanSymbol, formatCurrency, formatPercentage } from '../../utils/formatters';
import { triggerHaptic } from '../../utils/haptics';
import {
  exponentialMovingAverageSeries,
  simpleMovingAverage,
} from '../../utils/technicalIndicators';
import { Modal } from '../common/Modal';
import { PriceAlertsModal } from '../common/PriceAlertsModal';
import { VolumeCandleSeriesView, type VolumeCandleData } from './volumeCandleSeries';

const AddAssetModal = lazy(() =>
  import('../portfolio/AddAssetModal').then((m) => ({ default: m.AddAssetModal }))
);

export type ModalChartType = 'candlestick' | 'heikin' | 'volume' | 'area';

const INTERVALS = [
  { label: '1dk', value: '1m' },
  { label: '5dk', value: '5m' },
  { label: '15dk', value: '15m' },
  { label: '1s', value: '1h' },
  { label: '4s', value: '4h' },
  { label: '1g', value: '1d' },
  { label: '1h', value: '1w' },
];

const INTERVAL_SECONDS: Record<string, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1h': 3600,
  '4h': 14400,
  '1d': 86400,
  '1w': 604800,
};

const ZOOM_STORAGE_KEY = 'tracex_chart_zoom_bars';
const CHART_INTERVAL_KEY = 'tracex_chart_interval';
const CHART_COST_LINE_KEY = 'tracex_chart_show_cost_line';
const CHART_HIGH_LOW_KEY = 'tracex_chart_show_high_low';

const calculateEMA = (data: { time: UTCTimestamp; close: number }[], period: number) => {
  return exponentialMovingAverageSeries(data.map((item) => item.close), period).flatMap((value, index) => {
    const point = data[index];
    return value !== null && point
      ? [{ time: point.time, value: Number(value.toFixed(4)) }]
      : [];
  });
};

const calculateSMA = (data: { time: UTCTimestamp; close: number }[], period: number) => {
  return data.slice(period - 1).flatMap((point, index) => {
    const value = simpleMovingAverage(data.slice(0, index + period).map((item) => item.close), period);
    return value !== null ? [{ time: point.time, value: Number(value.toFixed(4)) }] : [];
  });
};

const calculateHeikinAshi = (
  data: CandlestickData<UTCTimestamp>[]
): CandlestickData<UTCTimestamp>[] => {
  if (data.length === 0) return [];
  const haData: CandlestickData<UTCTimestamp>[] = [];
  for (let i = 0; i < data.length; i++) {
    const curr = data[i];
    const haClose = (curr.open + curr.high + curr.low + curr.close) / 4;
    let haOpen: number;
    if (i === 0) {
      haOpen = (curr.open + curr.close) / 2;
    } else {
      haOpen = (haData[i - 1].open + haData[i - 1].close) / 2;
    }
    const haHigh = Math.max(curr.high, haOpen, haClose);
    const haLow = Math.min(curr.low, haOpen, haClose);
    haData.push({
      time: curr.time,
      open: parseFloat(haOpen.toFixed(4)),
      high: parseFloat(haHigh.toFixed(4)),
      low: parseFloat(haLow.toFixed(4)),
      close: parseFloat(haClose.toFixed(4)),
    });
  }
  return haData;
};

type PriceLineHandle = ReturnType<ISeriesApi<'Candlestick'>['createPriceLine']>;
type CustomVolumeSeriesApi = ISeriesApi<'Custom', Time, VolumeCandleData | WhitespaceData<Time>, CustomSeriesOptions>;

interface RailRowProps {
  symbol: string;
  isActive: boolean;
  onSwitch: (sym: string) => void;
  rowRef?: React.RefObject<HTMLButtonElement | null>;
}

/** One live row in the desktop rail — subscribes its own ticker so the rail never re-renders as a whole map. */
const RailRow: React.FC<RailRowProps> = React.memo(function RailRow({
  symbol,
  isActive,
  onSwitch,
  rowRef,
}) {
  const t = useCryptoStore((state) => state.tickers[symbol]);
  const pct = t?.changePercent24h ?? 0;
  const up = pct >= 0;
  return (
    <button
      ref={rowRef}
      type="button"
      onClick={() => onSwitch(symbol)}
      aria-pressed={isActive}
      title={`${symbol} grafiğine geç`}
      className={`w-full flex items-center justify-between gap-2 pl-3 pr-3.5 py-2.5 text-left border-b border-b-slate-100 dark:border-b-slate-800 border-l-3 cursor-pointer transition-colors ${
        isActive
          ? 'bg-blue-50/70 dark:bg-blue-950/40 border-l-blue-600 dark:border-l-blue-500'
          : 'bg-white dark:bg-slate-900 border-l-transparent hover:bg-slate-50 dark:hover:bg-slate-800/70'
      }`}
    >
      <div className="min-w-0">
        <div className={`text-xs font-semibold truncate ${isActive ? 'text-blue-950 dark:text-blue-300' : 'text-slate-900 dark:text-slate-100'}`}>
          {cleanSymbol(symbol).base}
        </div>
        <div className={`text-[11px] font-medium tabular-nums ${isActive ? 'text-blue-700/80 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`}>
          {t ? formatCurrency(t.price, 'USD', 1) : '--'}
        </div>
      </div>
      <span
        className={`text-xs font-semibold tabular-nums shrink-0 ${
          up ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
        }`}
      >
        {t ? formatPercentage(pct) : '--'}
      </span>
    </button>
  );
});

export const DetailChartModal: React.FC = () => {
  const selectedSymbol = useCryptoStore((state) => state.selectedCoinForChart);
  const setSelectedSymbol = useCryptoStore((state) => state.setSelectedCoinForChart);
  const ticker = useCryptoStore((state) => (selectedSymbol ? state.tickers[selectedSymbol] : undefined));
  const watchlist = useCryptoStore((state) => state.watchlist);
  const toggleWatchlist = useCryptoStore((state) => state.toggleWatchlist);
  const portfolio = useCryptoStore((state) => state.portfolio);
  const priceAlerts = useCryptoStore((state) => state.priceAlerts);
  const connectionStatus = useCryptoStore((state) => state.connectionStatus);
  const openTradeCalculator = useCryptoStore((state) => state.openTradeCalculator);
  const { isDark } = useColorScheme();
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const isWatchlisted = selectedSymbol ? watchlist.includes(selectedSymbol.toUpperCase()) : false;
  const activeSymbolAlerts = useMemo(
    () =>
      selectedSymbol
        ? priceAlerts.filter(
            (alert) => !alert.triggeredAt && alert.symbol.toUpperCase() === selectedSymbol.toUpperCase()
          )
        : [],
    [priceAlerts, selectedSymbol]
  );

  // Desktop rail: stable watchlist order — clicking a row never re-sorts the list
  const railFavorites = useMemo(
    () => Array.from(new Set(watchlist.map((s) => s.toUpperCase()))),
    [watchlist]
  );
  const activeRailSymbol = useMemo(() => {
    if (!selectedSymbol) return null;
    const u = selectedSymbol.toUpperCase();
    return railFavorites.includes(u) ? null : u;
  }, [selectedSymbol, railFavorites]);

  // Flexible symbol matching for portfolio holdings (e.g. BTC vs BTCUSDT)
  const userAsset = useMemo(() => {
    if (!selectedSymbol) return undefined;
    const cleanTarget = selectedSymbol.replace('USDT', '').toUpperCase();
    return portfolio.find(
      (a) =>
        a.symbol.toUpperCase() === selectedSymbol.toUpperCase() ||
        a.symbol.replace('USDT', '').toUpperCase() === cleanTarget
    );
  }, [portfolio, selectedSymbol]);
  const portfolioValuation = usePortfolioValuation();
  const userCostUsd = portfolioValuation.positions.find(
    (position) => position.asset.id === userAsset?.id
  )?.costBasisUsd ?? 0;

  const [interval, setInterval] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(CHART_INTERVAL_KEY);
      if (saved && ['1m', '5m', '15m', '1h', '4h', '1d', '1w'].includes(saved)) {
        return saved;
      }
    } catch {
      // ignore
    }
    return '1h';
  });

  const [chartType, setChartType] = useState<ModalChartType>(() => {
    try {
      const saved = localStorage.getItem('tracex_chart_type');
      if (saved === 'candlestick' || saved === 'heikin' || saved === 'volume' || saved === 'area') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'candlestick';
  });

  const chartTypeRef = useRef<ModalChartType>(chartType);
  chartTypeRef.current = chartType;

  const [showVolume, setShowVolume] = useState<boolean>(true);
  const [showEMA, setShowEMA] = useState<boolean>(false);
  const [showHighLow, setShowHighLow] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(CHART_HIGH_LOW_KEY);
      if (saved !== null) {
        return saved === 'true';
      }
    } catch {
      // ignore
    }
    return true;
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isAlertModalOpen, setIsAlertModalOpen] = useState<boolean>(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState<boolean>(false);
  const settingsOpenRef = useRef<boolean>(false);

  useEffect(() => {
    settingsOpenRef.current = isSettingsOpen || isAlertModalOpen || isQuickAddOpen;
  }, [isSettingsOpen, isAlertModalOpen, isQuickAddOpen]);
  const [showCostLine, setShowCostLine] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(CHART_COST_LINE_KEY);
      if (saved !== null) {
        return saved === 'true';
      }
    } catch {
      // ignore
    }
    return false;
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState<number>(0);

  const [hoveredData, setHoveredData] = useState<{
    open: number;
    high: number;
    low: number;
    close: number;
    time: string;
  } | null>(null);

  interface CandleItem extends CandlestickData<UTCTimestamp> {
    volume?: number;
  }

  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const areaSeriesRef = useRef<ISeriesApi<'Area'> | null>(null);
  const volumeCandleSeriesRef = useRef<CustomVolumeSeriesApi | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const emaSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const smaSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const costLineRef = useRef<PriceLineHandle | null>(null);
  const highLineRef = useRef<PriceLineHandle | null>(null);
  const lowLineRef = useRef<PriceLineHandle | null>(null);
  const alertLinesRef = useRef<PriceLineHandle[]>([]);

  const rawCandlesRef = useRef<CandleItem[]>([]);
  const lastCandleRef = useRef<CandlestickData<UTCTimestamp> | null>(null);
  const lastAreaPointRef = useRef<AreaData<UTCTimestamp> | null>(null);

  const [, startTransition] = useTransition();

  // Dynamic Visible High / Low Price Overlay update callback
  const updateHighLowLines = useCallback(() => {
    if (!chartRef.current || rawCandlesRef.current.length === 0) return;

    const activeSeries =
      chartTypeRef.current === 'volume'
        ? volumeCandleSeriesRef.current
        : chartTypeRef.current === 'area'
        ? areaSeriesRef.current
        : candleSeriesRef.current;

    if (!activeSeries) return;

    // Remove existing price lines cleanly
    if (highLineRef.current) {
      try {
        candleSeriesRef.current?.removePriceLine(highLineRef.current);
        areaSeriesRef.current?.removePriceLine(highLineRef.current);
        volumeCandleSeriesRef.current?.removePriceLine(highLineRef.current);
      } catch {
        // ignore
      }
      highLineRef.current = null;
    }
    if (lowLineRef.current) {
      try {
        candleSeriesRef.current?.removePriceLine(lowLineRef.current);
        areaSeriesRef.current?.removePriceLine(lowLineRef.current);
        volumeCandleSeriesRef.current?.removePriceLine(lowLineRef.current);
      } catch {
        // ignore
      }
      lowLineRef.current = null;
    }

    if (!showHighLow) {
      return;
    }

    const logicalRange = chartRef.current.timeScale().getVisibleLogicalRange();
    const candles = rawCandlesRef.current;
    if (!logicalRange || candles.length === 0) return;

    const fromIndex = Math.max(0, Math.floor(logicalRange.from));
    const toIndex = Math.min(candles.length - 1, Math.ceil(logicalRange.to));

    if (fromIndex > toIndex || fromIndex >= candles.length) return;

    const visibleSlice = candles.slice(fromIndex, toIndex + 1);
    if (visibleSlice.length === 0) return;

    let maxPrice = visibleSlice[0].high;
    let minPrice = visibleSlice[0].low;

    for (let i = 0; i < visibleSlice.length; i++) {
      const c = visibleSlice[i];
      if (c.high > maxPrice) maxPrice = c.high;
      if (c.low < minPrice) minPrice = c.low;
    }

    try {
      // Peak Price Line (Green dashed, numeric price on scale)
      highLineRef.current = activeSeries.createPriceLine({
        price: maxPrice,
        color: '#059669',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: '',
      });

      // Low Price Line (Red dashed, numeric price on scale)
      lowLineRef.current = activeSeries.createPriceLine({
        price: minPrice,
        color: '#e11d48',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: '',
      });
    } catch (err) {
      console.warn('Error creating high/low price lines:', err);
    }
  }, [showHighLow]);

  // 1. Core Chart Lifecycle: ONLY rebuilds when selectedSymbol or interval changes
  useEffect(() => {
    if (!selectedSymbol || !chartContainerRef.current) return;

    let isCancelled = false;
    setIsLoading(true);
    setError(null);
    setHoveredData(null);

    const container = chartContainerRef.current;
    container.innerHTML = '';

    // Clean institutional chart theme (reactive to system/manual dark mode)
    const darkPalette = isDarkRef.current;
    const chart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: darkPalette ? '#0f172a' : '#ffffff' },
        textColor: darkPalette ? '#94a3b8' : '#475569',
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
      },
      grid: {
        vertLines: { color: darkPalette ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.05)' },
        horzLines: { color: darkPalette ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.05)' },
      },
      crosshair: {
        mode: 1,
      },
      rightPriceScale: {
        borderColor: darkPalette ? '#1e293b' : '#e2e8f0',
        autoScale: true,
      },
      timeScale: {
        borderColor: darkPalette ? '#1e293b' : '#e2e8f0',
        timeVisible: true,
        secondsVisible: false,
      },
      handleScroll: true,
      handleScale: true,
      autoSize: true,
    });

    chartRef.current = chart;

    // Track user zoom adjustments and update high/low price lines on visible range changes
    chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (range) {
        const count = Math.round(range.to - range.from);
        if (count >= 10) {
          sessionStorage.setItem(ZOOM_STORAGE_KEY, String(count));
        }
        updateHighLowLines();
      }
    });

    let candleSeries: ISeriesApi<'Candlestick'> | null = null;
    let volumeCandleSeries: CustomVolumeSeriesApi | null = null;
    let areaSeries: ISeriesApi<'Area'> | null = null;
    let volumeSeries: ISeriesApi<'Histogram'> | null = null;
    let emaSeries: ISeriesApi<'Line'> | null = null;
    let smaSeries: ISeriesApi<'Line'> | null = null;

    // Candlestick Series (Serves both Klasik and Heikin-Ashi)
    try {
      candleSeries = chart.addSeries(CandlestickSeries, {
        upColor: '#10b981',
        downColor: '#ef4444',
        borderVisible: false,
        wickUpColor: '#10b981',
        wickDownColor: '#ef4444',
        visible: chartType === 'candlestick' || chartType === 'heikin',
      });
    } catch {
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-expect-error fallback
      candleSeries = chart.addCandlestickSeries({
        visible: chartType === 'candlestick' || chartType === 'heikin',
      });
    }
    candleSeriesRef.current = candleSeries;

    // Volume-Weighted Candlestick Series (Equivolume - candle thickness proportional to trading volume)
    try {
      volumeCandleSeries = chart.addCustomSeries(new VolumeCandleSeriesView(), {
        visible: chartType === 'volume',
        priceLineVisible: false,
        lastValueVisible: true,
      });
      volumeCandleSeriesRef.current = volumeCandleSeries;
    } catch (e) {
      console.warn('Volume candle series init fallback:', e);
    }

    // Area Series
    try {
      areaSeries = chart.addSeries(AreaSeries, {
        lineColor: '#2563eb',
        topColor: 'rgba(37, 99, 235, 0.18)',
        bottomColor: 'rgba(37, 99, 235, 0.0)',
        lineWidth: 2,
        visible: chartType === 'area',
      });
    } catch {
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-expect-error fallback
      areaSeries = chart.addAreaSeries({
        lineColor: '#2563eb',
        topColor: 'rgba(37, 99, 235, 0.18)',
        bottomColor: 'rgba(37, 99, 235, 0.0)',
        lineWidth: 2,
        visible: chartType === 'area',
      });
    }
    areaSeriesRef.current = areaSeries;

    // Volume Histogram Series
    try {
      volumeSeries = chart.addSeries(HistogramSeries, {
        priceFormat: { type: 'volume' },
        priceScaleId: '',
        visible: showVolume,
      });
      volumeSeries.priceScale().applyOptions({
        scaleMargins: { top: 0.8, bottom: 0 },
      });
    } catch {
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-expect-error fallback
      volumeSeries = chart.addHistogramSeries({
        priceFormat: { type: 'volume' },
        priceScaleId: '',
        visible: showVolume,
      });
      volumeSeries?.priceScale().applyOptions({
        scaleMargins: { top: 0.8, bottom: 0 },
      });
    }
    volumeSeriesRef.current = volumeSeries;

    // EMA & SMA Lines
    try {
      emaSeries = chart.addSeries(LineSeries, {
        color: '#2563eb',
        lineWidth: 2,
        title: 'EMA 20',
        visible: showEMA,
      });
      emaSeriesRef.current = emaSeries;

      smaSeries = chart.addSeries(LineSeries, {
        color: '#f59e0b',
        lineWidth: 2,
        title: 'SMA 50',
        visible: showEMA,
      });
      smaSeriesRef.current = smaSeries;
    } catch (e) {
      console.warn('EMA series fallback:', e);
    }

    // Crosshair inspection listener
    chart.subscribeCrosshairMove((param) => {
      if (!param.time || !param.seriesData) {
        setHoveredData(null);
        return;
      }
      const data =
        chartTypeRef.current === 'volume' && volumeCandleSeriesRef.current
          ? param.seriesData.get(volumeCandleSeriesRef.current)
          : chartTypeRef.current === 'area' && areaSeriesRef.current
          ? param.seriesData.get(areaSeriesRef.current)
          : candleSeriesRef.current
          ? param.seriesData.get(candleSeriesRef.current)
          : undefined;

      if (data && 'open' in data) {
        const candle = data as CandlestickData<UTCTimestamp>;
        const date = new Date(Number(candle.time) * 1000);
          setHoveredData({
            open: candle.open,
            high: candle.high,
            low: candle.low,
            close: candle.close,
            time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          });
        } else if (data && 'value' in data) {
          const area = data as AreaData<UTCTimestamp>;
          const date = new Date(Number(area.time) * 1000);
          setHoveredData({
            open: area.value,
            high: area.value,
            low: area.value,
            close: area.value,
            time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          });
        }
    });

    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries || entries.length === 0 || !chartRef.current) return;
      const { width, height } = entries[0].contentRect;
      chartRef.current.applyOptions({ width, height });
    });

    resizeObserver.observe(container);

    // Fetch historical klines (1000 candles for maximum historical panning)
    fetchHistoricalKlines(selectedSymbol, interval, 1000)
      .then((data) => {
        if (isCancelled) return;
        if (data.length === 0) {
          setError('Grafik verisi alınamadı.');
          setIsLoading(false);
          return;
        }

        const formattedData: CandleItem[] = data.map((d) => ({
          time: d.time as UTCTimestamp,
          open: d.open,
          high: d.high,
          low: d.low,
          close: d.close,
          volume: d.volume ?? 1,
        }));
        rawCandlesRef.current = formattedData;

        if (candleSeries) {
          if (chartType === 'heikin') {
            const ha = calculateHeikinAshi(formattedData);
            candleSeries.setData(ha);
            lastCandleRef.current = ha[ha.length - 1];
          } else {
            candleSeries.setData(formattedData);
            lastCandleRef.current = formattedData[formattedData.length - 1];
          }
        }

        if (volumeCandleSeries) {
          volumeCandleSeries.setData(formattedData as VolumeCandleData[]);
        }

        if (areaSeries) {
          const formattedArea: AreaData<UTCTimestamp>[] = data.map((d) => ({
            time: d.time as UTCTimestamp,
            value: d.close,
          }));
          areaSeries.setData(formattedArea);
          lastAreaPointRef.current = formattedArea[formattedArea.length - 1];
        }

        if (volumeSeries) {
          const volumeData: HistogramData<UTCTimestamp>[] = data.map((d) => ({
            time: d.time as UTCTimestamp,
            value: d.volume ?? 0,
            color: d.close >= d.open ? 'rgba(16, 185, 129, 0.28)' : 'rgba(239, 68, 68, 0.28)',
          }));
          volumeSeries.setData(volumeData);
        }

        const closes = data.map((d) => ({ time: d.time as UTCTimestamp, close: d.close }));
        const ema20 = calculateEMA(closes, 20);
        const sma50 = calculateSMA(closes, 50);
        if (emaSeries && ema20.length > 0) emaSeries.setData(ema20 as LineData<UTCTimestamp>[]);
        if (smaSeries && sma50.length > 0) smaSeries.setData(sma50 as LineData<UTCTimestamp>[]);

        // Restore user zoom preference or fit content gracefully
        const savedBarsStr = sessionStorage.getItem(ZOOM_STORAGE_KEY);
        const savedBars = savedBarsStr ? parseFloat(savedBarsStr) : null;
        if (savedBars && savedBars >= 10 && savedBars < data.length) {
          const lastIndex = data.length - 1;
          chart.timeScale().setVisibleLogicalRange({
            from: Math.max(0, lastIndex - savedBars),
            to: lastIndex + 2,
          });
        } else {
          chart.timeScale().fitContent();
        }

        // Calculate and display visible high / low price lines, portfolio cost line, and price alerts
        updateHighLowLines();
        updateCostLine();
        updateAlertLines();

        setIsLoading(false);
      })
      .catch((err) => {
        if (isCancelled) return;
        console.error('Error fetching candles:', err);
        setError('Grafik yüklenirken bir hata oluştu.');
        setIsLoading(false);
      });

    return () => {
      isCancelled = true;
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeCandleSeriesRef.current = null;
      areaSeriesRef.current = null;
      volumeSeriesRef.current = null;
      emaSeriesRef.current = null;
      smaSeriesRef.current = null;
      costLineRef.current = null;
      highLineRef.current = null;
      lowLineRef.current = null;
      alertLinesRef.current = [];
      lastCandleRef.current = null;
      lastAreaPointRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSymbol, interval, retryNonce]);

  // Dedicated Portfolio Cost Line update callback
  const updateCostLine = useCallback(() => {
    const activeSeries =
      chartTypeRef.current === 'volume'
        ? volumeCandleSeriesRef.current
        : chartTypeRef.current === 'area'
        ? areaSeriesRef.current
        : candleSeriesRef.current;
    if (!activeSeries) return;

    if (costLineRef.current) {
      try {
        candleSeriesRef.current?.removePriceLine(costLineRef.current);
        areaSeriesRef.current?.removePriceLine(costLineRef.current);
        volumeCandleSeriesRef.current?.removePriceLine(costLineRef.current);
      } catch {
        // Series might have changed
      }
      costLineRef.current = null;
    }

    if (showCostLine && userAsset && userCostUsd > 0) {
      try {
        costLineRef.current = activeSeries.createPriceLine({
          price: userCostUsd,
          color: '#d97706',
          lineWidth: 2,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: 'MALİYET',
        });
      } catch (e) {
        console.warn('Cost line update fallback:', e);
      }
    }
  }, [showCostLine, userAsset, userCostUsd]);

  // Active Price Alert Lines on Chart
  const updateAlertLines = useCallback(() => {
    const activeSeries =
      chartTypeRef.current === 'volume'
        ? volumeCandleSeriesRef.current
        : chartTypeRef.current === 'area'
        ? areaSeriesRef.current
        : candleSeriesRef.current;
    if (!activeSeries) return;

    for (const line of alertLinesRef.current) {
      try {
        candleSeriesRef.current?.removePriceLine(line);
        areaSeriesRef.current?.removePriceLine(line);
        volumeCandleSeriesRef.current?.removePriceLine(line);
      } catch {
        // Series might have changed
      }
    }
    alertLinesRef.current = [];

    for (const alert of activeSymbolAlerts) {
      try {
        const line = activeSeries.createPriceLine({
          price: alert.targetPrice,
          color: '#4f46e5',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: alert.condition === 'above' ? 'ALARM ↑' : 'ALARM ↓',
        });
        alertLinesRef.current.push(line);
      } catch (e) {
        console.warn('Alert line update fallback:', e);
      }
    }
  }, [activeSymbolAlerts]);

  // 2. Dynamic Series Visibility & Options: Toggles without tearing down the chart
  useEffect(() => {
    if (chartType === 'area') {
      candleSeriesRef.current?.applyOptions({ visible: false });
      volumeCandleSeriesRef.current?.applyOptions({ visible: false });
      areaSeriesRef.current?.applyOptions({ visible: true });
    } else if (chartType === 'volume') {
      candleSeriesRef.current?.applyOptions({ visible: false });
      areaSeriesRef.current?.applyOptions({ visible: false });
      volumeCandleSeriesRef.current?.applyOptions({ visible: true });
      if (rawCandlesRef.current.length > 0 && volumeCandleSeriesRef.current) {
        volumeCandleSeriesRef.current.setData(rawCandlesRef.current as VolumeCandleData[]);
      }
    } else {
      areaSeriesRef.current?.applyOptions({ visible: false });
      volumeCandleSeriesRef.current?.applyOptions({ visible: false });
      candleSeriesRef.current?.applyOptions({ visible: true });
      if (rawCandlesRef.current.length > 0 && candleSeriesRef.current) {
        if (chartType === 'heikin') {
          const ha = calculateHeikinAshi(rawCandlesRef.current);
          candleSeriesRef.current.setData(ha);
          lastCandleRef.current = ha[ha.length - 1];
        } else {
          candleSeriesRef.current.setData(rawCandlesRef.current);
          lastCandleRef.current = rawCandlesRef.current[rawCandlesRef.current.length - 1];
        }
      }
    }
    updateHighLowLines();
    updateCostLine();
    updateAlertLines();
  }, [chartType, updateHighLowLines, updateCostLine, updateAlertLines]);

  useEffect(() => {
    volumeSeriesRef.current?.applyOptions({ visible: showVolume });
  }, [showVolume]);

  useEffect(() => {
    emaSeriesRef.current?.applyOptions({ visible: showEMA });
    smaSeriesRef.current?.applyOptions({ visible: showEMA });
  }, [showEMA]);

  useEffect(() => {
    updateHighLowLines();
  }, [showHighLow, updateHighLowLines]);

  useEffect(() => {
    updateCostLine();
  }, [showCostLine, userAsset, updateCostLine]);

  useEffect(() => {
    updateAlertLines();
  }, [updateAlertLines]);

  const handleIntervalChange = (val: string) => {
    startTransition(() => {
      setInterval(val);
    });
    try {
      localStorage.setItem(CHART_INTERVAL_KEY, val);
    } catch {
      // ignore
    }
  };

  const handleToggleCostLine = () => {
    setShowCostLine((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(CHART_COST_LINE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleToggleHighLow = () => {
    setShowHighLow((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(CHART_HIGH_LOW_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // 4. Live WebSocket Price Streaming with Bar Rollover & Smooth Flow
  useEffect(() => {
    if (!ticker) return;
    const currentPrice = ticker.price;
    const nowSec = Math.floor(Date.now() / 1000);
    const barSec = INTERVAL_SECONDS[interval] || 3600;
    const currentBarTime = (Math.floor(nowSec / barSec) * barSec) as UTCTimestamp;

    // Update raw candle tracking
    if (rawCandlesRef.current.length > 0) {
      const lastRaw = rawCandlesRef.current[rawCandlesRef.current.length - 1];
      if (currentBarTime > lastRaw.time) {
        rawCandlesRef.current.push({
          time: currentBarTime,
          open: currentPrice,
          high: currentPrice,
          low: currentPrice,
          close: currentPrice,
        });
      } else {
        lastRaw.high = Math.max(lastRaw.high, currentPrice);
        lastRaw.low = Math.min(lastRaw.low, currentPrice);
        lastRaw.close = currentPrice;
      }
    }

    // Candlestick series live update
    if (candleSeriesRef.current && lastCandleRef.current) {
      if (chartType === 'heikin') {
        const len = rawCandlesRef.current.length;
        if (len >= 2) {
          const currRaw = rawCandlesRef.current[len - 1];
          const prevRaw = rawCandlesRef.current[len - 2];
          const haClose = (currRaw.open + currRaw.high + currRaw.low + currRaw.close) / 4;
          const haOpen = (prevRaw.open + prevRaw.close) / 2;
          const haHigh = Math.max(currRaw.high, haOpen, haClose);
          const haLow = Math.min(currRaw.low, haOpen, haClose);
          const updatedHa: CandlestickData<UTCTimestamp> = {
            time: currRaw.time,
            open: parseFloat(haOpen.toFixed(4)),
            high: parseFloat(haHigh.toFixed(4)),
            low: parseFloat(haLow.toFixed(4)),
            close: parseFloat(haClose.toFixed(4)),
          };
          lastCandleRef.current = updatedHa;
          candleSeriesRef.current.update(updatedHa);
        }
      } else if (chartType === 'candlestick') {
        const prev = lastCandleRef.current;
        if (currentBarTime > prev.time) {
          const newCandle: CandlestickData<UTCTimestamp> = {
            time: currentBarTime,
            open: currentPrice,
            high: currentPrice,
            low: currentPrice,
            close: currentPrice,
          };
          lastCandleRef.current = newCandle;
          candleSeriesRef.current.update(newCandle);
        } else {
          const updatedCandle: CandlestickData<UTCTimestamp> = {
            time: prev.time,
            open: prev.open,
            high: Math.max(prev.high, currentPrice),
            low: Math.min(prev.low, currentPrice),
            close: currentPrice,
          };
          lastCandleRef.current = updatedCandle;
          candleSeriesRef.current.update(updatedCandle);
        }
      }
    }

    // Area series live update
    if (areaSeriesRef.current && lastAreaPointRef.current) {
      const prev = lastAreaPointRef.current;
      if (currentBarTime > prev.time) {
        const newPoint: AreaData<UTCTimestamp> = {
          time: currentBarTime,
          value: currentPrice,
        };
        lastAreaPointRef.current = newPoint;
        areaSeriesRef.current.update(newPoint);
      } else {
        const updatedArea: AreaData<UTCTimestamp> = {
          time: prev.time,
          value: currentPrice,
        };
        lastAreaPointRef.current = updatedArea;
        areaSeriesRef.current.update(updatedArea);
      }
    }

    // Volume candle series live update
    if (volumeCandleSeriesRef.current && rawCandlesRef.current.length > 0) {
      const last = rawCandlesRef.current[rawCandlesRef.current.length - 1];
      volumeCandleSeriesRef.current.update({
        time: last.time,
        open: last.open,
        high: last.high,
        low: last.low,
        close: currentPrice,
        volume: last.volume ?? 1,
      });
    }
  }, [ticker, interval, chartType]);

  const handleClose = () => {
    if (window.history.state?.modal === 'chart') {
      window.history.back();
    } else {
      setSelectedSymbol(null);
    }
  };

  // Side rail: switch chart symbol in place (no modal close, no history spam)
  const handleSwitchSymbol = useCallback(
    (sym: string) => {
      if (sym === selectedSymbol) return;
      triggerHaptic('light');
      setHoveredData(null);
      setSelectedSymbol(sym);
    },
    [selectedSymbol, setSelectedSymbol]
  );

  // Active row scroll-once helper (used by RailRow via rowRef)
  const activeRowRef = useRef<HTMLButtonElement | null>(null);
  const didInitialRailScrollRef = useRef(false);

  // Open the rail at the active row ONCE; rail clicks never scroll-jump
  useEffect(() => {
    if (!selectedSymbol) {
      didInitialRailScrollRef.current = false;
      return;
    }
    if (didInitialRailScrollRef.current) return;
    didInitialRailScrollRef.current = true;
    const t = window.setTimeout(() => {
      activeRowRef.current?.scrollIntoView({ block: 'nearest' });
    }, 60);
    return () => window.clearTimeout(t);
  }, [selectedSymbol]);

  // Rail search + ArrowUp/Down navigation target order (stable: watchlist order preserved)
  const [railQuery, setRailQuery] = useState('');
  const railQueryClean = railQuery.trim().toUpperCase();
  const filteredFavorites = useMemo(() => {
    if (!railQueryClean) return railFavorites;
    return railFavorites.filter((s) => s.includes(railQueryClean));
  }, [railFavorites, railQueryClean]);
  const showActiveGroup = !!activeRailSymbol && (!railQueryClean || activeRailSymbol.includes(railQueryClean));
  const railNavList = useMemo(
    () => [...(showActiveGroup && activeRailSymbol ? [activeRailSymbol] : []), ...filteredFavorites],
    [showActiveGroup, activeRailSymbol, filteredFavorites]
  );

  // Support device/browser back button (popstate) and Escape key
  useEffect(() => {
    chartRef.current?.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: isDark ? '#0f172a' : '#ffffff' },
        textColor: isDark ? '#94a3b8' : '#475569',
      },
      grid: {
        vertLines: { color: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.05)' },
        horzLines: { color: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.05)' },
      },
      rightPriceScale: {
        borderColor: isDark ? '#1e293b' : '#e2e8f0',
      },
      timeScale: {
        borderColor: isDark ? '#1e293b' : '#e2e8f0',
      },
    });
  }, [isDark]);

  const historyPushedRef = useRef(false);

  useEffect(() => {
    if (!selectedSymbol) {
      historyPushedRef.current = false;
      return;
    }

    // ONE history entry per modal session: rail switches replace it, back still closes once
    if (!historyPushedRef.current) {
      historyPushedRef.current = true;
      window.history.pushState({ modal: 'chart', symbol: selectedSymbol }, '');
    } else {
      window.history.replaceState({ modal: 'chart', symbol: selectedSymbol }, '');
    }

    const handlePopState = () => {
      historyPushedRef.current = false;
      setSelectedSymbol(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Settings dialog handles its own Escape — don't close the chart underneath
      if (e.key === 'Escape' && !settingsOpenRef.current) {
        handleClose();
        return;
      }

      // Rail keyboard navigation: glob arrows hop between visible rows (skip text inputs)
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (settingsOpenRef.current) return;
        const tgt = e.target as HTMLElement | null;
        if (
          tgt &&
          (tgt.tagName === 'INPUT' ||
            tgt.tagName === 'TEXTAREA' ||
            tgt.tagName === 'SELECT' ||
            tgt.isContentEditable)
        ) {
          return;
        }
        if (railNavList.length === 0) return;
        e.preventDefault();
        const idx = railNavList.indexOf(selectedSymbol);
        const nextIdx =
          e.key === 'ArrowDown'
            ? (idx + 1) % railNavList.length
            : idx <= 0
            ? railNavList.length - 1
            : idx - 1;
        handleSwitchSymbol(railNavList[nextIdx]);
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSymbol, railNavList, handleSwitchSymbol]);

  if (!selectedSymbol) return null;

  const { base, quote } = cleanSymbol(selectedSymbol);
  const isPositive = (ticker?.changePercent24h ?? 0) >= 0;
  // Solukluk SADECE açılışta cache'ten gelen veri içindir; fiyat akışı soldurmaz.
  // (Bağlantı noktası alt bardaki CANLI rozetinden takip edilir.)
  const isPriceStale = !ticker || ticker.source === 'cache';

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-50 dark:bg-slate-950 animate-sheetUp">
      {/* Top Bar / Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pt-safe w-full max-w-400 mx-auto">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Back Button (Primary navigation) */}
          <button
            type="button"
            onClick={handleClose}
            title="Geri Dön"
            aria-label="Geri Dön"
            className="min-h-10 min-w-10 p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shrink-0 flex items-center justify-center"
          >
            <ArrowLeft className="w-4 h-4 stroke-[1.75]" />
          </button>

          <div className="w-9 h-9 rounded-lg bg-slate-900 dark:bg-blue-600 text-white flex items-center justify-center font-semibold text-xs shrink-0">
            {base.substring(0, 3)}
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5 truncate">
              <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 tracking-tight">{base}</h2>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                / {quote}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Quick Portfolio Add */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setIsQuickAddOpen(true);
            }}
            className="min-h-10 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-2xs transition-colors cursor-pointer flex items-center gap-1 text-xs font-semibold active:scale-[0.98]"
            title={`${base} portföye ekle`}
            aria-label={`${base} portföye ekle`}
          >
            <Plus className="w-3.5 h-3.5 stroke-[2]" />
            <span className="hidden min-[380px]:inline">Al</span>
          </button>

          {/* Position Risk / DCA Calculator Trigger */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              openTradeCalculator(selectedSymbol);
            }}
            className="min-h-10 min-w-10 sm:px-2.5 p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            title={`${base} Risk & DCA Hesapla`}
            aria-label={`${base} risk ve DCA hesaplayıcı`}
          >
            <Calculator className="w-4 h-4 stroke-[1.75]" />
            <span className="hidden sm:inline">Hesapla</span>
          </button>

          {/* Price Alert Trigger */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setIsAlertModalOpen(true);
            }}
            className="min-h-10 min-w-10 p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer relative flex items-center justify-center text-slate-700 dark:text-slate-200"
            title={`${base} için fiyat alarmı kur`}
            aria-label={`${base} fiyat alarmı`}
          >
            <Bell className="w-4 h-4 stroke-[1.75]" />
            {activeSymbolAlerts.length > 0 && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-indigo-600 ring-2 ring-white dark:ring-slate-900" />
            )}
          </button>

          {/* Watchlist Favorite Toggle */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              toggleWatchlist(selectedSymbol);
            }}
            className={`min-h-10 min-w-10 p-2 rounded-lg border transition-colors cursor-pointer flex items-center justify-center ${
              isWatchlisted
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/70 text-amber-500'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
            title={isWatchlisted ? 'Favorilerden Çıkar' : 'Favorilere Ekle'}
            aria-label={isWatchlisted ? `${base} favorilerden çıkar` : `${base} favorilere ekle`}
            aria-pressed={isWatchlisted}
          >
            <Star
              className={`w-4 h-4 ${
                isWatchlisted ? 'fill-amber-400 text-amber-400' : 'stroke-current stroke-[1.75]'
              }`}
            />
          </button>

          {/* Quick Settings Drawer Trigger */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setIsSettingsOpen(true);
            }}
            className="min-h-10 min-w-10 p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer relative flex items-center justify-center text-slate-700 dark:text-slate-200"
            title="Grafik ve Gösterge Ayarları"
            aria-label="Grafik ve Gösterge Ayarları"
          >
            <SlidersHorizontal className="w-4 h-4 stroke-[1.75]" />
            {(showEMA || !showVolume || showCostLine || chartType !== 'candlestick') && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-blue-600 ring-2 ring-white dark:ring-slate-900" />
            )}
          </button>

          {/* Desktop Close X */}
          <button
            type="button"
            onClick={handleClose}
            title="Kapat"
            aria-label="Kapat"
            className="hidden sm:flex min-h-10 min-w-10 p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer items-center justify-center"
          >
            <X className="w-4 h-4 stroke-[1.75]" />
          </button>
        </div>
      </div>

      {/* Workspace: chart column + desktop favorites rail (≥lg) */}
      <div className="flex-1 flex min-h-0 w-full max-w-400 mx-auto">
      {/* Chart column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
      {/* Ticker Price & Stats Overview */}
      <div className="px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-baseline justify-between mb-2.5">
          <div className={`flex items-baseline gap-2.5 transition-opacity duration-500 ${isPriceStale ? 'opacity-65 saturate-[.7]' : 'opacity-100'}`}>
            {isPriceStale && (
              <span aria-hidden="true" className="w-1 self-stretch rounded-full bg-amber-400 animate-pulse" />
            )}
            <span className="text-2xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight tabular-nums">
              {hoveredData
                ? formatCurrency(hoveredData.close, 'USD', 1)
                : ticker
                ? formatCurrency(ticker.price, 'USD', 1)
                : '...'}
            </span>
            {hoveredData ? (
              <span
                className={`inline-flex items-center gap-0.5 text-xs font-semibold px-2 py-0.5 rounded-md border tabular-nums ${
                  hoveredData.close >= hoveredData.open
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
                    : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400'
                }`}
              >
                {hoveredData.close >= hoveredData.open ? (
                  <ArrowUpRight className="w-3 h-3 stroke-[2]" />
                ) : (
                  <ArrowDownRight className="w-3 h-3 stroke-[2]" />
                )}
                {formatPercentage(
                  hoveredData.open > 0
                    ? ((hoveredData.close - hoveredData.open) / hoveredData.open) * 100
                    : 0
                )}
              </span>
            ) : ticker ? (
              <span
                className={`inline-flex items-center gap-0.5 text-xs font-semibold px-2 py-0.5 rounded-md border tabular-nums ${
                  isPositive
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
                    : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400'
                }`}
              >
                {isPositive ? (
                  <ArrowUpRight className="w-3 h-3 stroke-[2]" />
                ) : (
                  <ArrowDownRight className="w-3 h-3 stroke-[2]" />
                )}
                {formatPercentage(ticker.changePercent24h)}
              </span>
            ) : null}
          </div>

          {hoveredData ? (
            <span className="text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/70 px-2 py-0.5 rounded-md tabular-nums">
              Mum: {hoveredData.time}
            </span>
          ) : (
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              24S Piyasa
            </span>
          )}
        </div>

        {/* Stable 4-card Grid: Zero layout shifts whether inspecting candle or viewing 24h stats */}
        {hoveredData ? (
          <div className="grid grid-cols-4 gap-2 text-xs tabular-nums">
            <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/80 rounded-lg p-2 min-w-0">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium truncate">Açılış</span>
              <span className="text-slate-900 dark:text-slate-100 font-semibold text-xs truncate block">
                {formatCurrency(hoveredData.open, 'USD', 1)}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/80 rounded-lg p-2 min-w-0">
              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 block font-medium truncate">Yüksek</span>
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold text-xs truncate block">
                {formatCurrency(hoveredData.high, 'USD', 1)}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/80 rounded-lg p-2 min-w-0">
              <span className="text-[11px] text-rose-700 dark:text-rose-400 block font-medium truncate">Düşük</span>
              <span className="text-rose-700 dark:text-rose-400 font-semibold text-xs truncate block">
                {formatCurrency(hoveredData.low, 'USD', 1)}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/80 rounded-lg p-2 min-w-0">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium truncate">Kapanış</span>
              <span
                className={`font-semibold text-xs truncate block ${
                  hoveredData.close >= hoveredData.open ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {formatCurrency(hoveredData.close, 'USD', 1)}
              </span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2 text-xs tabular-nums">
            <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/80 rounded-lg p-2 min-w-0">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium truncate">24s Yüksek</span>
              <span className="text-slate-900 dark:text-slate-100 font-semibold text-xs truncate block">
                {ticker ? formatCurrency(ticker.high24h, 'USD', 1) : '--'}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/80 rounded-lg p-2 min-w-0">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium truncate">24s Düşük</span>
              <span className="text-slate-900 dark:text-slate-100 font-semibold text-xs truncate block">
                {ticker ? formatCurrency(ticker.low24h, 'USD', 1) : '--'}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/80 rounded-lg p-2 min-w-0">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium truncate">24s Hacim</span>
              <span className="text-slate-900 dark:text-slate-100 font-semibold text-xs truncate block">
                {ticker?.quoteVolume ? `${(ticker.quoteVolume / 1_000_000).toFixed(1)}M` : '--'}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/80 rounded-lg p-2 min-w-0">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium truncate">24s Değişim</span>
              <span
                className={`font-semibold text-xs truncate block ${
                  isPositive ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {ticker ? formatPercentage(ticker.changePercent24h) : '--'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Interval Selector Bar & Quick Interactive Indicator Chips */}
      <div className="flex items-center justify-between px-4 py-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
          <Clock className="w-3.5 h-3.5 text-slate-400 mr-1 shrink-0" />
          {INTERVALS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => handleIntervalChange(item.value)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors shrink-0 border cursor-pointer ${
                interval === item.value
                  ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600 font-semibold'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Quick Interactive Indicator Chips: 1-Tap Toggle Directly on Chart */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setShowVolume(!showVolume);
            }}
            title="İşlem Hacmini Aç / Kapat"
            className={`text-[11px] font-semibold px-2 py-1 rounded-md border transition-colors cursor-pointer ${
              showVolume
                ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70'
                : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            VOL
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setShowEMA(!showEMA);
            }}
            title="EMA/SMA Trend Çizgilerini Aç / Kapat"
            className={`text-[11px] font-semibold px-2 py-1 rounded-md border transition-colors cursor-pointer ${
              showEMA
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/70'
                : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            EMA
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              handleToggleHighLow();
            }}
            title="Görünen Mumların Tepe ve Dip Fiyat Seviyelerini Aç / Kapat"
            className={`text-[11px] font-semibold px-2 py-1 rounded-md border transition-colors cursor-pointer ${
              showHighLow
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70'
                : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Tepe/Dip
          </button>

          {userAsset && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                handleToggleCostLine();
              }}
              title="Cüzdan Maliyet Çizgisini Aç / Kapat"
              className={`text-[11px] font-semibold px-2 py-1 rounded-md border transition-colors cursor-pointer ${
                showCostLine
                  ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                  : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Maliyet
            </button>
          )}
        </div>
      </div>

      {/* Chart Canvas Area */}
      <div className="relative flex-1 w-full bg-white dark:bg-slate-900 overflow-hidden min-h-75">
        {isLoading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/85 dark:bg-slate-900/85 backdrop-blur-xs">
            <div className="w-7 h-7 border-2 border-slate-200 dark:border-slate-700 border-t-blue-600 rounded-full animate-spin mb-2" />
            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">Grafik verisi yükleniyor...</p>
          </div>
        )}

        {error && !isLoading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-4 text-center">
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium mb-3">{error}</p>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setRetryNonce((n) => n + 1);
              }}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              Tekrar Dene
            </button>
          </div>
        )}

        <div ref={chartContainerRef} className="w-full h-full" />
      </div>
      </div>

      {/* Desktop side rail: live favorites — click to switch chart without closing */}
      <aside className="hidden lg:flex flex-col w-72 shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 min-h-0">
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            İzleme Listesi
          </span>
          <span
            className={`w-2 h-2 rounded-full ${
              connectionStatus === 'connected'
                ? 'bg-emerald-500 ring-2 ring-emerald-500/20'
                : 'bg-rose-500 ring-2 ring-rose-500/20'
            }`}
            title={connectionStatus === 'connected' ? 'Canlı veri bağlı' : 'Veri bağlantısı yok'}
          />
        </div>

        {/* Rail search (desktop) */}
        <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={railQuery}
              onChange={(e) => setRailQuery(e.target.value)}
              placeholder="Sembol ara..."
              aria-label="İzleme listesinde sembol ara"
              className="w-full min-h-9 pl-8 pr-7 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
            {railQuery && (
              <button
                type="button"
                onClick={() => setRailQuery('')}
                aria-label="Aramayı temizle"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar">
          {/* Current symbol outside watchlist lives in its own stable group */}
          {showActiveGroup && activeRailSymbol && (
            <div className="border-b border-slate-200 dark:border-slate-800">
              <div className="px-3.5 pt-2 pb-1.5 bg-slate-50 dark:bg-slate-950 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                Aktif Sembol
              </div>
              <RailRow
                symbol={activeRailSymbol}
                isActive={activeRailSymbol === selectedSymbol}
                onSwitch={handleSwitchSymbol}
                rowRef={activeRailSymbol === selectedSymbol ? activeRowRef : undefined}
              />
            </div>
          )}

          {/* Favorites keep watchlist order forever — selection never re-sorts */}
          <div className="sticky top-0 z-10 px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span>
              Favoriler ({filteredFavorites.length}
              {railQueryClean ? `/${railFavorites.length}` : ''})
            </span>
            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
          </div>

          {railFavorites.length === 0 ? (
            <div className="p-5 text-center">
              <Star className="w-6 h-6 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Favori listeniz boş. Piyasa sekmesinden yıldızlayın; anında buraya düşer.
              </p>
            </div>
          ) : filteredFavorites.length === 0 ? (
            <div className="p-5 text-center">
              <Search className="w-5 h-5 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                &quot;{railQuery}&quot; için eşleşme bulunamadı.
              </p>
            </div>
          ) : (
            filteredFavorites.map((sym) => (
              <RailRow
                key={sym}
                symbol={sym}
                isActive={sym === selectedSymbol}
                onSwitch={handleSwitchSymbol}
                rowRef={sym === selectedSymbol ? activeRowRef : undefined}
              />
            ))
          )}
        </div>
      </aside>
      </div>

      <div className="pb-safe bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 w-full max-w-400 mx-auto" />

      {/* Quick Settings Bottom Sheet Drawer */}
      {isSettingsOpen && (
        <Modal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          title={
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 stroke-[1.75]" />
              <span>Grafik & Gösterge Ayarları</span>
            </span>
          }
        >
          <div className="p-5 flex flex-col gap-4 overflow-y-auto flex-1 no-scrollbar">

            {/* 1. Grafik Modeli (Chart Style) */}
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-2">
                Grafik Tipi
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setChartType('candlestick');
                    localStorage.setItem('tracex_chart_type', 'candlestick');
                  }}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    chartType === 'candlestick'
                      ? 'bg-blue-50/70 dark:bg-blue-950/50 border-blue-600 ring-1 ring-blue-600 text-slate-900 dark:text-slate-100'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <BarChart2 className={`w-4 h-4 mb-1.5 ${chartType === 'candlestick' ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`} />
                  <div className="text-xs font-semibold">Klasik Mum</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Standart OHLC</div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setChartType('heikin');
                    localStorage.setItem('tracex_chart_type', 'heikin');
                  }}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    chartType === 'heikin'
                      ? 'bg-blue-50/70 dark:bg-blue-950/50 border-blue-600 ring-1 ring-blue-600 text-slate-900 dark:text-slate-100'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Activity className={`w-4 h-4 mb-1.5 ${chartType === 'heikin' ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`} />
                  <div className="text-xs font-semibold">Heikin-Ashi</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Trend akışı</div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setChartType('volume');
                    localStorage.setItem('tracex_chart_type', 'volume');
                  }}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    chartType === 'volume'
                      ? 'bg-blue-50/70 dark:bg-blue-950/50 border-blue-600 ring-1 ring-blue-600 text-slate-900 dark:text-slate-100'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <CandlestickChart className={`w-4 h-4 mb-1.5 ${chartType === 'volume' ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`} />
                  <div className="text-xs font-semibold">Hacim Mumu</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Hacim kalınlığı</div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setChartType('area');
                    localStorage.setItem('tracex_chart_type', 'area');
                  }}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    chartType === 'area'
                      ? 'bg-blue-50/70 dark:bg-blue-950/50 border-blue-600 ring-1 ring-blue-600 text-slate-900 dark:text-slate-100'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <LineChart className={`w-4 h-4 mb-1.5 ${chartType === 'area' ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`} />
                  <div className="text-xs font-semibold">Alan / Çizgi</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Sürekli dalga</div>
                </button>
              </div>
            </div>

            {/* 2. Teknik Göstergeler (Indicators) */}
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-2">
                Teknik Katmanlar & Göstergeler
              </span>
              <div className="space-y-2">
                {/* Visible High & Low Levels Toggle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={showHighLow}
                  onClick={() => {
                    triggerHaptic('light');
                    handleToggleHighLow();
                  }}
                  className="w-full p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 stroke-[1.75]" />
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Tepe & Dip Seviyeleri</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Ekranda görünen mumların sayısal tepe ve dip fiyat çizgileri</div>
                    </div>
                  </div>
                  <div
                    className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                      showHighLow ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                        showHighLow ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </div>
                </button>

                {/* Volume Toggle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={showVolume}
                  onClick={() => {
                    triggerHaptic('light');
                    setShowVolume(!showVolume);
                  }}
                  className="w-full p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Layers className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0 stroke-[1.75]" />
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">İşlem Hacmi (VOL Barları)</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Alt panelde yeşil/kırmızı hacim histogramı</div>
                    </div>
                  </div>
                  <div
                    className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                      showVolume ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                        showVolume ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </div>
                </button>

                {/* EMA / SMA Toggle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={showEMA}
                  onClick={() => {
                    triggerHaptic('light');
                    setShowEMA(!showEMA);
                  }}
                  className="w-full p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Activity className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 stroke-[1.75]" />
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Hareketli Ortalamalar (EMA 20 & SMA 50)</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Kısa ve orta vadeli trend kılavuzları</div>
                    </div>
                  </div>
                  <div
                    className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                      showEMA ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                        showEMA ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </div>
                </button>

                {/* Portfolio Cost Line Toggle */}
                {userAsset && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showCostLine}
                    onClick={() => {
                      triggerHaptic('light');
                      handleToggleCostLine();
                    }}
                    className="w-full p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Tag className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 stroke-[1.75]" />
                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Cüzdan Maliyeti</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatCurrency(userCostUsd, 'USD', 1)} seviyesinde referans çizgisi
                        </div>
                      </div>
                    </div>
                    <div
                      className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                        showCostLine ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                          showCostLine ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </div>
                  </button>
                )}
              </div>
            </div>

            {/* 3. Zaman Dilimleri (Intervals) */}
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-2">
                Zaman Periyodu
              </span>
              <div className="grid grid-cols-7 gap-1.5">
                {INTERVALS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      handleIntervalChange(item.value);
                    }}
                    className={`py-2 rounded-lg text-xs font-semibold border text-center transition cursor-pointer ${
                      interval === item.value
                        ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Close / Confirm Button */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                setIsSettingsOpen(false);
              }}
              className="w-full min-h-11 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold text-xs shadow-xs transition-colors cursor-pointer mt-1 active:scale-[0.98]"
            >
              Uygula ve Grafiğe Dön
            </button>
          </div>
        </Modal>
      )}

      {isAlertModalOpen && (
        <PriceAlertsModal
          isOpen
          onClose={() => setIsAlertModalOpen(false)}
          initialSymbol={selectedSymbol}
        />
      )}

      {isQuickAddOpen && (
        <Suspense fallback={null}>
          <AddAssetModal
            isOpen
            initialSymbol={selectedSymbol}
            onClose={() => setIsQuickAddOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
