import type { FC } from 'react';
import { BarChart3, Droplets, Gauge } from 'lucide-react';
import type { MarketAnalyticsData } from '../../types/crypto';
import { AnalyticsCard, SourceFooter } from './AnalyticsPrimitives';

type MarketAnalytics = MarketAnalyticsData;

interface MarketConditionsPanelProps {
  marketBreadth: MarketAnalytics['marketBreadth'];
  volatilityRegime: MarketAnalytics['volatilityRegime'];
  stablecoinLiquidity: MarketAnalytics['stablecoinLiquidity'];
}

const percentChange = (value: number): string => `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;

export const MarketConditionsPanel: FC<MarketConditionsPanelProps> = ({
  marketBreadth,
  volatilityRegime,
  stablecoinLiquidity,
}) => {
  const volatilityTone =
    volatilityRegime.status === 'high'
      ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400'
      : volatilityRegime.status === 'active'
        ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/70 text-amber-800 dark:text-amber-300'
        : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400';
  const liquidityTone =
    stablecoinLiquidity.status === 'expanding'
      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
      : stablecoinLiquidity.status === 'contracting'
        ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400'
        : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300';
  const supplyBillions = stablecoinLiquidity.totalSupplyUsd / 1_000_000_000;
  const volatilityPosition = Math.max(2, Math.min(98, (volatilityRegime.atrPercent / 6) * 100));

  return (
    <AnalyticsCard
      eyebrow="Pazar Koşulları"
      title="Genişlik, Oynaklık ve Likidite"
      icon={<BarChart3 className="h-4 w-4 stroke-[1.75]" />}
      isStale={marketBreadth.freshness.isStale || volatilityRegime.freshness.isStale || stablecoinLiquidity.freshness.isStale}
      infoTitle="Pazar koşulları nasıl kullanılır?"
      infoContent="Bu üçlü, yükselişin genişliğini, günlük risk bantlarını ve serbest stablecoin likiditesinin yönünü birlikte gösterir. Tek başına alım veya satım sinyali üretmez."
    >
      <div className="grid min-w-0 gap-3 md:grid-cols-3">
        <section className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <BarChart3 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 stroke-[1.75]" /> Pazar genişliği
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">Top {marketBreadth.sampleSize}</span>
          </div>
          <p className="mt-2.5 text-3xl font-semibold leading-none text-slate-900 dark:text-slate-100 tabular-nums">%{marketBreadth.aboveSma20Percent}</p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">20 günlük ortalamanın üstünde</p>
          <div className="mt-3.5 space-y-2.5 tabular-nums">
            <div>
              <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300"><span>20G üstü</span><span>%{marketBreadth.aboveSma20Percent}</span></div>
              <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden"><div className="h-full rounded-full bg-blue-600" style={{ width: `${marketBreadth.aboveSma20Percent}%` }} /></div>
            </div>
            <div>
              <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300"><span>50G üstü</span><span>%{marketBreadth.aboveSma50Percent}</span></div>
              <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden"><div className="h-full rounded-full bg-indigo-500" style={{ width: `${marketBreadth.aboveSma50Percent}%` }} /></div>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{marketBreadth.interpretation}</p>
          <SourceFooter {...marketBreadth.freshness} />
        </section>

        <section className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <Gauge className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 stroke-[1.75]" /> BTC volatilite
            </span>
            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${volatilityTone}`}>
              {volatilityRegime.label}
            </span>
          </div>
          <p className="mt-2.5 text-3xl font-semibold leading-none text-slate-900 dark:text-slate-100 tabular-nums">%{volatilityRegime.atrPercent.toFixed(2)}</p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Günlük ATR14 / fiyat</p>
          <div className="relative mt-4 h-2.5 rounded-full bg-gradient-to-r from-emerald-400 via-amber-300 to-rose-400">
            <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-900 dark:bg-white ring-2 ring-white dark:ring-slate-900 shadow-sm" style={{ left: `${volatilityPosition}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span>Sakin</span><span>Normal</span><span>Yüksek</span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{volatilityRegime.interpretation}</p>
          <SourceFooter {...volatilityRegime.freshness} />
        </section>

        <section className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <Droplets className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 stroke-[1.75]" /> Stablecoin likidite
            </span>
            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${liquidityTone}`}>
              {stablecoinLiquidity.label}
            </span>
          </div>
          <p className="mt-2.5 text-3xl font-semibold leading-none text-slate-900 dark:text-slate-100 tabular-nums">${supplyBillions.toFixed(1)}B</p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Dolaşımdaki USD-pegged arz</p>
          <div className="mt-3.5 grid grid-cols-2 gap-2 tabular-nums">
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-center">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">7 gün</p>
              <p className={`mt-1 text-sm font-semibold ${stablecoinLiquidity.change7dPercent >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>{percentChange(stablecoinLiquidity.change7dPercent)}</p>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-center">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">30 gün</p>
              <p className={`mt-1 text-sm font-semibold ${stablecoinLiquidity.change30dPercent >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>{percentChange(stablecoinLiquidity.change30dPercent)}</p>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{stablecoinLiquidity.interpretation}</p>
          <SourceFooter {...stablecoinLiquidity.freshness} />
        </section>
      </div>
    </AnalyticsCard>
  );
};
