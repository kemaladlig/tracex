import { useState } from 'react';
import type { FC } from 'react';
import { Gauge, LineChart, PieChart, TrendingDown, TrendingUp } from 'lucide-react';
import type { MarketAnalyticsData } from '../../types/crypto';
import { classifyFng } from '../../services/onChainApi';
import { useColorScheme } from '../../hooks/useColorScheme';
import { AnalyticsCard, SourceFooter } from './AnalyticsPrimitives';

type FearAndGreedData = MarketAnalyticsData['fearAndGreed'];
type MarketDominanceData = MarketAnalyticsData['marketDominance'];
type MvrvData = MarketAnalyticsData['mvrvRatio'];

interface CyclePanelProps {
  fearAndGreed: FearAndGreedData;
  marketDominance: MarketDominanceData;
  mvrvRatio: MvrvData;
}

interface HoveredPoint {
  date: string;
  value: number;
}

const SentimentCard: FC<{ data: FearAndGreedData }> = ({ data }) => {
  const { isDark } = useColorScheme();
  const [hovered, setHovered] = useState<HoveredPoint | null>(null);
  const points = data.history;
  const values = points.map((point) => point.value);
  const minimum = values.length ? Math.min(...values) : 0;
  const maximum = values.length ? Math.max(...values) : 100;
  const delta = points.length >= 2 ? points[points.length - 1].value - points[0].value : 0;
  const isPositive = delta >= 0;
  const sentimentPositive = data.current >= 55;
  const sentimentNegative = data.current <= 45;
  const lineColor = sentimentPositive ? '#10b981' : sentimentNegative ? '#ef4444' : '#f59e0b';

  const width = 360;
  const height = 116;
  const padding = { top: 10, right: 8, bottom: 18, left: 25 };
  const chartBottom = height - padding.bottom;
  const rangeBuffer = Math.max(Math.ceil((maximum - minimum) * 0.18), 4);
  const chartMin = Math.max(0, minimum - rangeBuffer);
  const chartMax = Math.min(100, maximum + rangeBuffer);
  const chartRange = chartMax - chartMin || 1;
  const getX = (index: number) =>
    padding.left + (points.length <= 1 ? 0 : (index / (points.length - 1)) * (width - padding.left - padding.right));
  const getY = (value: number) =>
    padding.top + ((chartMax - value) / chartRange) * (chartBottom - padding.top);
  const gridValues = Array.from(new Set([
    minimum,
    maximum,
    ...[25, 50, 75].filter((value) => value >= chartMin && value <= chartMax),
  ])).sort((a, b) => a - b);
  const coordinates = points.map((point, index) => ({
    x: getX(index),
    y: getY(point.value),
    point,
  }));
  const linePath = coordinates
    .map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(' ');
  const areaPath = coordinates.length
    ? `${linePath} L ${coordinates[coordinates.length - 1].x.toFixed(1)} ${chartBottom} L ${coordinates[0].x.toFixed(1)} ${chartBottom} Z`
    : '';
  const periods = [
    { label: 'Dün', value: data.yesterday },
    { label: '1 hafta', value: data.lastWeek },
    { label: '1 ay', value: data.lastMonth },
  ];

  return (
    <AnalyticsCard
      eyebrow="Piyasa Duygusu"
      title="Korku & Açgözlülük"
      icon={<Gauge className="h-4 w-4 stroke-[1.75]" />}
      isStale={data.freshness.isStale}
      action={
        <span
          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
            sentimentPositive
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
              : sentimentNegative
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400'
              : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/70 text-amber-800 dark:text-amber-300'
          }`}
        >
          {data.current} · {data.classification}
        </span>
      }
      infoTitle="Korku & Açgözlülük"
      infoContent="Aşırı korku panik alım fırsatı, aşırı açgözlülük ise düzeltme riski olarak okunur. Tek başına işlem sinyali değildir."
      className="lg:col-span-8"
    >
      <div className="grid gap-4 sm:grid-cols-[155px_minmax(0,1fr)] sm:items-center">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3.5 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-4">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Bugünkü skor</p>
          <div className="mt-1 flex items-end gap-2 tabular-nums">
            <span className={`text-4xl font-semibold leading-none ${sentimentPositive ? 'text-emerald-700 dark:text-emerald-400' : sentimentNegative ? 'text-rose-700 dark:text-rose-400' : 'text-amber-700 dark:text-amber-400'}`}>
              {data.current}
            </span>
            <span className="pb-0.5 text-xs font-medium text-slate-400 dark:text-slate-500">/ 100</span>
          </div>
          <div
            className={`mt-3 inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold tabular-nums ${
              isPositive
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
                : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400'
            }`}
          >
            {isPositive ? <TrendingUp className="h-3 w-3 stroke-[2]" /> : <TrendingDown className="h-3 w-3 stroke-[2]" />}
            14G {delta >= 0 ? '+' : ''}{delta} puan
          </div>
        </div>

        <div className="min-w-0">
          <div className="mb-2 flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span>14 günlük duygu dalgası</span>
            <span className="text-slate-700 dark:text-slate-300 tabular-nums">
              {hovered ? `${hovered.date} · ${hovered.value}` : `Min ${minimum} · Max ${maximum}`}
            </span>
          </div>
          <div className="h-32 overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-1 sm:h-36">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="h-full w-full"
              preserveAspectRatio="none"
              role="img"
              aria-label="Son 14 günlük korku ve açgözlülük grafiği"
              onMouseLeave={() => setHovered(null)}
            >
              <defs>
                <linearGradient id="sentiment-area" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={lineColor} stopOpacity="0.22" />
                  <stop offset="100%" stopColor={lineColor} stopOpacity="0.01" />
                </linearGradient>
              </defs>
              {gridValues.map((tick) => (
                <g key={tick}>
                  <line
                    x1={padding.left}
                    x2={width - padding.right}
                    y1={getY(tick)}
                    y2={getY(tick)}
                    stroke={isDark ? '#334155' : '#cbd5e1'}
                    strokeWidth="0.8"
                    strokeDasharray={tick === 50 ? '4 3' : '2 4'}
                    strokeOpacity="0.7"
                  />
                  <text x="2" y={getY(tick) + 3} fill={isDark ? '#94a3b8' : '#64748b'} fontSize="7.5" fontWeight="600">
                    {tick}
                  </text>
                </g>
              ))}
              {areaPath && <path d={areaPath} fill="url(#sentiment-area)" />}
              {linePath && (
                <path d={linePath} fill="none" stroke={lineColor} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              )}
              {coordinates.map(({ x, y, point }, index) => {
                const isHovered = hovered?.date === point.date;
                const dotColor = point.value >= 55 ? '#10b981' : point.value <= 45 ? '#ef4444' : '#f59e0b';
                return (
                  <g key={`${point.date}-${index}`}>
                    <circle
                      cx={x}
                      cy={y}
                      r="11"
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHovered(point)}
                      onTouchStart={() => setHovered(point)}
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={isHovered ? 4.8 : 3}
                      fill={dotColor}
                      stroke={isDark ? '#0f172a' : '#ffffff'}
                      strokeWidth="1.5"
                      className="pointer-events-none transition-all"
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      <div className="mt-3.5 grid grid-cols-3 gap-2.5">
        {periods.map((period) => (
          <div key={period.label} className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 px-3 py-2.5 text-center">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{period.label}</p>
            <p className="mt-0.5 text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{period.value}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{classifyFng(period.value)}</p>
          </div>
        ))}
      </div>

      <SourceFooter {...data.freshness} />
    </AnalyticsCard>
  );
};

const MvrvCard: FC<{ data: MvrvData }> = ({ data }) => {
  const status = {
    dip: { label: 'Tarihî dip', badge: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400' },
    fair: { label: 'Döngü ortası', badge: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/70 text-amber-800 dark:text-amber-300' },
    heated: { label: 'Aşırı ısınma', badge: 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400' },
  }[data.status];
  const markerPosition = Math.max(2, Math.min(98, ((data.value - 0.5) / 3.5) * 100));

  return (
    <AnalyticsCard
      eyebrow="Zincir Üstü Analiz"
      title="MVRV Döngü Isıtıcısı"
      icon={<LineChart className="h-4 w-4 stroke-[1.75]" />}
      isStale={data.freshness.isStale}
      action={<span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${status.badge}`}>{status.label}</span>}
      infoTitle="MVRV oranı"
      infoContent={data.interpretation}
    >
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Piyasa / gerçekleşen değer</p>
          <p className="mt-1 text-4xl font-semibold leading-none text-slate-900 dark:text-slate-100 tabular-nums">{data.value.toFixed(2)}</p>
        </div>
        <div className="text-right text-[11px] font-medium leading-relaxed text-slate-500 dark:text-slate-400 tabular-nums">
          <p>0.8 · Dip</p>
          <p>1.0–3.5 · Sağlıklı</p>
          <p>3.7+ · Tepe</p>
        </div>
      </div>
      <div className="relative mt-5 h-2.5 overflow-visible rounded-full bg-gradient-to-r from-emerald-400 via-amber-300 to-rose-400">
        <span
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-900 dark:bg-white ring-2 ring-white dark:ring-slate-900 shadow-sm"
          style={{ left: `${markerPosition}%` }}
          title={`MVRV ${data.value}`}
        />
      </div>
      <p className="mt-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{data.interpretation}</p>
      <SourceFooter {...data.freshness} />
    </AnalyticsCard>
  );
};

const DominanceCard: FC<{ data: MarketDominanceData }> = ({ data }) => (
  <AnalyticsCard
    eyebrow="Pazar Yapısı"
    title="Hakimiyet Radarı"
    icon={<PieChart className="h-4 w-4 stroke-[1.75]" />}
    isStale={data.freshness.isStale}
    action={<span className="rounded-full border border-indigo-200/80 dark:border-indigo-800/70 bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums">BTC %{data.btcD}</span>}
    infoTitle="Pazar hakimiyeti"
    infoContent={data.interpretation}
  >
    <div>
      <div className="mb-2 flex justify-between gap-2 text-xs font-semibold tabular-nums">
        <span className="text-amber-700 dark:text-amber-400">BTC %{data.btcD}</span>
        <span className="text-indigo-700 dark:text-indigo-400">ETH %{data.ethD}</span>
        <span className="text-emerald-700 dark:text-emerald-400">Diğer %{data.altD}</span>
      </div>
      <div className="flex h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 gap-0.5">
        <div style={{ width: `${data.btcD}%` }} className="bg-amber-500 first:rounded-l-full" />
        <div style={{ width: `${data.ethD}%` }} className="bg-indigo-500" />
        <div style={{ width: `${data.altD}%` }} className="bg-emerald-500 last:rounded-r-full" />
      </div>
    </div>

    <div className="mt-4 grid grid-cols-2 gap-2.5 tabular-nums">
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-3">
        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Toplam değer</p>
        <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">${data.totalMarketCapUsd}T</p>
        <p className={`text-xs font-semibold ${data.mcapChange24h >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
          24S {data.mcapChange24h >= 0 ? '+' : ''}{data.mcapChange24h}%
        </p>
      </div>
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-3">
        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">24S hacim</p>
        <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">${data.totalVolume24hUsd}B</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">Tüm borsalar</p>
      </div>
    </div>
    <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
      &ldquo;Diğerleri&rdquo; stablecoin&apos;leri de içerir; tek başına altcoin sezonu sinyali değildir.
    </p>
    <SourceFooter {...data.freshness} />
  </AnalyticsCard>
);

export const CyclePanel: FC<CyclePanelProps> = ({ fearAndGreed, marketDominance, mvrvRatio }) => (
  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
    <SentimentCard data={fearAndGreed} />
    <div className="grid gap-4 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-1">
      <MvrvCard data={mvrvRatio} />
      <DominanceCard data={marketDominance} />
    </div>
  </div>
);
