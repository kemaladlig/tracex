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
      ? 'bg-rose-50 border-rose-200/80 text-rose-700'
      : volatilityRegime.status === 'active'
        ? 'bg-amber-50 border-amber-200/80 text-amber-800'
        : 'bg-emerald-50 border-emerald-200/80 text-emerald-700';
  const liquidityTone =
    stablecoinLiquidity.status === 'expanding'
      ? 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
      : stablecoinLiquidity.status === 'contracting'
        ? 'bg-rose-50 border-rose-200/80 text-rose-700'
        : 'bg-slate-100 border-slate-200 text-slate-700';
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
      <div className="grid gap-3 md:grid-cols-3">
        <section className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <BarChart3 className="h-3.5 w-3.5 text-blue-600 stroke-[1.75]" /> Pazar genişliği
            </span>
            <span className="text-[11px] font-medium text-slate-500 tabular-nums">Top {marketBreadth.sampleSize}</span>
          </div>
          <p className="mt-2.5 text-3xl font-semibold leading-none text-slate-900 tabular-nums">%{marketBreadth.aboveSma20Percent}</p>
          <p className="mt-1 text-[11px] text-slate-500">20 günlük ortalamanın üstünde</p>
          <div className="mt-3.5 space-y-2.5 tabular-nums">
            <div>
              <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-700"><span>20G üstü</span><span>%{marketBreadth.aboveSma20Percent}</span></div>
              <div className="h-2 rounded-full bg-slate-200/80 overflow-hidden"><div className="h-full rounded-full bg-blue-600" style={{ width: `${marketBreadth.aboveSma20Percent}%` }} /></div>
            </div>
            <div>
              <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-700"><span>50G üstü</span><span>%{marketBreadth.aboveSma50Percent}</span></div>
              <div className="h-2 rounded-full bg-slate-200/80 overflow-hidden"><div className="h-full rounded-full bg-indigo-500" style={{ width: `${marketBreadth.aboveSma50Percent}%` }} /></div>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-600">{marketBreadth.interpretation}</p>
          <SourceFooter {...marketBreadth.freshness} />
        </section>

        <section className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <Gauge className="h-3.5 w-3.5 text-blue-600 stroke-[1.75]" /> BTC volatilite
            </span>
            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${volatilityTone}`}>
              {volatilityRegime.label}
            </span>
          </div>
          <p className="mt-2.5 text-3xl font-semibold leading-none text-slate-900 tabular-nums">%{volatilityRegime.atrPercent.toFixed(2)}</p>
          <p className="mt-1 text-[11px] text-slate-500">Günlük ATR14 / fiyat</p>
          <div className="relative mt-4 h-2.5 rounded-full bg-gradient-to-r from-emerald-400 via-amber-300 to-rose-400">
            <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-900 ring-2 ring-white shadow-sm" style={{ left: `${volatilityPosition}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-[11px] font-medium text-slate-500">
            <span>Sakin</span><span>Normal</span><span>Yüksek</span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-600">{volatilityRegime.interpretation}</p>
          <SourceFooter {...volatilityRegime.freshness} />
        </section>

        <section className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <Droplets className="h-3.5 w-3.5 text-blue-600 stroke-[1.75]" /> Stablecoin likidite
            </span>
            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${liquidityTone}`}>
              {stablecoinLiquidity.label}
            </span>
          </div>
          <p className="mt-2.5 text-3xl font-semibold leading-none text-slate-900 tabular-nums">${supplyBillions.toFixed(1)}B</p>
          <p className="mt-1 text-[11px] text-slate-500">Dolaşımdaki USD-pegged arz</p>
          <div className="mt-3.5 grid grid-cols-2 gap-2 tabular-nums">
            <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-center">
              <p className="text-[11px] font-medium text-slate-500">7 gün</p>
              <p className={`mt-1 text-sm font-semibold ${stablecoinLiquidity.change7dPercent >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>{percentChange(stablecoinLiquidity.change7dPercent)}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-center">
              <p className="text-[11px] font-medium text-slate-500">30 gün</p>
              <p className={`mt-1 text-sm font-semibold ${stablecoinLiquidity.change30dPercent >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>{percentChange(stablecoinLiquidity.change30dPercent)}</p>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-600">{stablecoinLiquidity.interpretation}</p>
          <SourceFooter {...stablecoinLiquidity.freshness} />
        </section>
      </div>
    </AnalyticsCard>
  );
};
