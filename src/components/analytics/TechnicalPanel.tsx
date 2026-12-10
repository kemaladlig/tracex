import type { FC } from 'react';
import { Target, TrendingDown, TrendingUp } from 'lucide-react';
import type { MarketAnalyticsData } from '../../types/crypto';
import { AnalyticsCard, SourceFooter } from './AnalyticsPrimitives';

type TechnicalData = MarketAnalyticsData['technicalIndicator'];

interface TechnicalPanelProps {
  technicalIndicator: TechnicalData;
}

interface AverageRow {
  label: string;
  value: number;
}

export const TechnicalPanel: FC<TechnicalPanelProps> = ({ technicalIndicator }) => {
  const rsiTone =
    technicalIndicator.rsiStatus === 'oversold'
      ? 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
      : technicalIndicator.rsiStatus === 'overbought'
        ? 'bg-rose-50 border-rose-200/80 text-rose-700'
        : 'bg-amber-50 border-amber-200/80 text-amber-800';
  const averages: AverageRow[] = [
    { label: '20G SMA', value: technicalIndicator.sma20Price },
    ...(technicalIndicator.ema50Price !== undefined
      ? [{ label: '50G EMA', value: technicalIndicator.ema50Price }]
      : []),
    ...(technicalIndicator.sma200Price !== undefined
      ? [{ label: '200G SMA', value: technicalIndicator.sma200Price }]
      : []),
  ];

  return (
    <AnalyticsCard
      eyebrow="Teknik Görünüm"
      title="Fiyat, RSI ve Ortalama Yapısı"
      icon={<Target className="h-4 w-4 stroke-[1.75]" />}
      isStale={technicalIndicator.freshness.isStale}
      action={
        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${rsiTone}`}>
          RSI {technicalIndicator.rsi14}
        </span>
      }
      infoTitle="BTC teknik seviyeleri"
      infoContent={`${technicalIndicator.trendLabel} RSI 30 altı aşırı satım, 70 üzeri aşırı alım bölgesidir.`}
    >
      <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-stretch">
        <div className="border-b border-slate-100 pb-4 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-5">
          <p className="text-[11px] font-medium text-slate-500">BTC günlük kapanış</p>
          <p className="mt-1 text-4xl font-semibold leading-none tracking-tight text-slate-900 tabular-nums sm:text-5xl">
            ${Math.round(technicalIndicator.currentPrice).toLocaleString('en-US')}
          </p>
          <p className="mt-3 text-xs leading-relaxed text-slate-600">{technicalIndicator.trendLabel}</p>
          {technicalIndicator.crossSignal && (
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800">
              {technicalIndicator.crossSignal.toLowerCase().includes('golden') ? (
                <TrendingUp className="h-3.5 w-3.5 text-emerald-600 stroke-[2]" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5 text-rose-600 stroke-[2]" />
              )}
              {technicalIndicator.crossSignal}
            </div>
          )}
        </div>

        <div className="min-w-0">
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-700">Relative Strength Index (RSI 14)</p>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${rsiTone}`}>
                {technicalIndicator.rsiLabel}
              </span>
            </div>
            <div className="relative h-3 overflow-visible rounded-full bg-slate-100">
              <div className="flex h-full overflow-hidden rounded-full">
                <div className="w-[30%] bg-emerald-300/80" />
                <div className="w-[40%] bg-amber-200/80" />
                <div className="w-[30%] bg-rose-300/80" />
              </div>
              <span
                className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-900 ring-2 ring-white shadow-sm"
                style={{ left: `${Math.max(1, Math.min(99, technicalIndicator.rsi14))}%` }}
                title={`RSI ${technicalIndicator.rsi14}`}
              />
            </div>
            <div className="mt-2 flex justify-between text-[11px] font-medium text-slate-500">
              <span>0 · Aşırı Satım</span>
              <span>50 · Nötr</span>
              <span>100 · Aşırı Alım</span>
            </div>
          </div>

          <div className={`mt-5 grid gap-2.5 ${averages.length >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
            {averages.map((average) => {
              const distance = ((technicalIndicator.currentPrice - average.value) / average.value) * 100;
              const isAbove = distance >= 0;
              return (
                <div key={average.label} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 tabular-nums">
                  <p className="text-[11px] font-medium text-slate-500">{average.label}</p>
                  <p className="mt-1 text-base font-semibold text-slate-900">${Math.round(average.value).toLocaleString('en-US')}</p>
                  <p className={`mt-1 text-xs font-semibold ${isAbove ? 'text-emerald-700' : 'text-rose-700'}`}>
                    Fiyat {isAbove ? 'üstünde' : 'altında'} %{Math.abs(distance).toFixed(1)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <SourceFooter {...technicalIndicator.freshness} />
    </AnalyticsCard>
  );
};
