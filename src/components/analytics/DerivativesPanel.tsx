import type { FC } from 'react';
import { BarChart3, Flame, Layers, TrendingDown, TrendingUp } from 'lucide-react';
import type { MarketAnalyticsData } from '../../types/crypto';
import { AnalyticsCard, SourceFooter } from './AnalyticsPrimitives';

type LongShortData = MarketAnalyticsData['longShortRatio'];
type FundingData = MarketAnalyticsData['fundingRate'];
type TakerData = MarketAnalyticsData['takerVolume'];
type OpenInterestData = MarketAnalyticsData['openInterest'];

interface DerivativesPanelProps {
  longShortRatio: LongShortData;
  fundingRate: FundingData;
  takerVolume: TakerData;
  openInterest: OpenInterestData;
}

const FUNDING_META = {
  bullish: { label: 'Longlar ödüyor', badge: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' },
  neutral: { label: 'Nötr', badge: 'bg-amber-500/15 border-amber-500/30 text-amber-300' },
  overheated: { label: 'Aşırı ısınma', badge: 'bg-rose-500/15 border-rose-500/30 text-rose-300' },
  bearish: { label: 'Shortlar ödüyor', badge: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' },
} as const;

const OPEN_INTEREST_META = {
  'long-buildup': 'Long birikimi',
  'short-buildup': 'Short birikimi',
  unwinding: 'Kaldıraç çözülüyor',
  neutral: 'Yatay pozisyon',
} as const;

const PositioningCard: FC<{ longShortRatio: LongShortData; fundingRate: FundingData }> = ({
  longShortRatio,
  fundingRate,
}) => {
  const funding = FUNDING_META[fundingRate.status];
  const oldestTimestamp = Math.min(
    longShortRatio.freshness.updatedAt || Number.MAX_SAFE_INTEGER,
    fundingRate.freshness.updatedAt || Number.MAX_SAFE_INTEGER,
  );

  return (
    <AnalyticsCard
      eyebrow="Vadeli Pozisyonlanma"
      title="Long / Short & Fonlama"
      icon={<Flame className="h-4 w-4 stroke-[1.75]" />}
      isStale={longShortRatio.freshness.isStale || fundingRate.freshness.isStale}
      action={
        <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800 tabular-nums">
          {longShortRatio.ratio.toFixed(2)}x
        </span>
      }
      infoTitle="Vadeli konumlanma"
      infoContent={`${longShortRatio.description} ${fundingRate.interpretation}`}
      className="lg:col-span-7"
    >
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_190px]">
        <div>
          <div className="mb-2.5 flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-slate-500">Hesap oranı</p>
              <p className="mt-1 text-4xl font-semibold leading-none text-slate-900 tabular-nums">{longShortRatio.ratio.toFixed(2)}</p>
            </div>
            {longShortRatio.trendDelta !== undefined && (
              <span
                className={`rounded-md border px-2 py-1 text-[11px] font-semibold tabular-nums ${
                  longShortRatio.trendDelta >= 0
                    ? 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                    : 'bg-rose-50 border-rose-200/80 text-rose-700'
                }`}
              >
                2.5S {longShortRatio.trendDelta >= 0 ? '+' : ''}{longShortRatio.trendDelta}
              </span>
            )}
          </div>
          <div className="flex h-3 overflow-hidden rounded-full bg-slate-100 gap-0.5">
            <div style={{ width: `${longShortRatio.longPercent}%` }} className="bg-emerald-500 first:rounded-l-full" />
            <div style={{ width: `${longShortRatio.shortPercent}%` }} className="bg-rose-500 last:rounded-r-full" />
          </div>
          <div className="mt-2 flex justify-between text-xs font-semibold tabular-nums">
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <TrendingUp className="h-3.5 w-3.5 stroke-[2]" /> Long %{longShortRatio.longPercent}
            </span>
            <span className="inline-flex items-center gap-1 text-rose-700">
              Short %{longShortRatio.shortPercent} <TrendingDown className="h-3.5 w-3.5 stroke-[2]" />
            </span>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-600">{longShortRatio.description}</p>
        </div>

        <div className="rounded-xl bg-slate-900 p-4 text-slate-100">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Fonlama Oranı</p>
          <p className="mt-2 text-3xl font-semibold leading-none text-blue-300 tabular-nums">%{fundingRate.ratePercent}</p>
          <p className="mt-1 text-[11px] font-medium text-slate-400">{fundingRate.intervalLabel}</p>
          <span className={`mt-3.5 inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${funding.badge}`}>
            {funding.label}
          </span>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-300">{fundingRate.interpretation}</p>
        </div>
      </div>

      <SourceFooter
        source={`${longShortRatio.freshness.source} · ${fundingRate.freshness.source}`}
        updatedAt={oldestTimestamp === Number.MAX_SAFE_INTEGER ? 0 : oldestTimestamp}
        isStale={longShortRatio.freshness.isStale || fundingRate.freshness.isStale}
      />
    </AnalyticsCard>
  );
};

const TakerFlowCard: FC<{ data: TakerData }> = ({ data }) => (
  <AnalyticsCard
    eyebrow="Emir Akışı"
    title="Taker Baskısı"
    icon={<BarChart3 className="h-4 w-4 stroke-[1.75]" />}
    isStale={data.freshness.isStale}
    action={<span className="rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 tabular-nums">%{data.buyPercent} alış</span>}
    infoTitle="Taker emir akışı"
    infoContent="Piyasa emriyle gerçekleşen agresif alış ve satış hacminin dağılımıdır."
  >
    <div className="flex items-end justify-between gap-3 tabular-nums">
      <div>
        <p className="text-[11px] font-medium text-slate-500">Alış / satış</p>
        <p className="mt-1 text-2xl font-semibold text-slate-900">{data.buyPercent} / {data.sellPercent}</p>
      </div>
      <p className="text-right text-[11px] font-medium text-slate-500">
        Oran<br /><span className="text-base font-semibold text-slate-900">{data.ratio.toFixed(2)}</span>
      </p>
    </div>
    <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-slate-100 gap-0.5">
      <div style={{ width: `${data.buyPercent}%` }} className="bg-emerald-500 first:rounded-l-full" />
      <div style={{ width: `${data.sellPercent}%` }} className="bg-rose-500 last:rounded-r-full" />
    </div>
    <p className="mt-3.5 inline-flex rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800">
      {data.signal}
    </p>
    <SourceFooter {...data.freshness} />
  </AnalyticsCard>
);

const OpenInterestCard: FC<{ data: OpenInterestData }> = ({ data }) => {
  const bias = data.bias ? OPEN_INTEREST_META[data.bias] : OPEN_INTEREST_META.neutral;
  const isPositive = data.change24hUsd >= 0;

  return (
    <AnalyticsCard
      eyebrow="Açık Pozisyon"
      title="Open Interest"
      icon={<Layers className="h-4 w-4 stroke-[1.75]" />}
      isStale={data.freshness.isStale}
      action={<span className="rounded-full border border-indigo-200/80 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 tabular-nums">${data.valueUsd}B</span>}
      infoTitle="Açık pozisyon"
      infoContent={data.interpretation}
    >
      <div className="flex items-end justify-between gap-3 tabular-nums">
        <div>
          <p className="text-[11px] font-medium text-slate-500">24S değişim</p>
          <p className={`mt-1 text-3xl font-semibold ${isPositive ? 'text-emerald-700' : 'text-rose-700'}`}>
            {isPositive ? '+' : ''}${data.change24hUsd}M
          </p>
        </div>
        <p className="text-right text-[11px] font-medium text-slate-500">
          BTC miktarı<br /><span className="text-sm font-semibold text-slate-900">{Math.round(data.amountBtc).toLocaleString('tr-TR')}</span>
        </p>
      </div>
      <p className="mt-4 inline-flex rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
        {bias}
      </p>
      <p className="mt-3 text-xs leading-relaxed text-slate-600">{data.interpretation}</p>
      <SourceFooter {...data.freshness} />
    </AnalyticsCard>
  );
};

export const DerivativesPanel: FC<DerivativesPanelProps> = ({
  longShortRatio,
  fundingRate,
  takerVolume,
  openInterest,
}) => (
  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
    <PositioningCard longShortRatio={longShortRatio} fundingRate={fundingRate} />
    <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
      <TakerFlowCard data={takerVolume} />
      <OpenInterestCard data={openInterest} />
    </div>
  </div>
);
