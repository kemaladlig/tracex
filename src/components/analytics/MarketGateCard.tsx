import type { FC, ReactNode } from 'react';
import { Activity, BarChart3, Droplets, Gauge, TrendingUp } from 'lucide-react';
import type { MarketAnalyticsData } from '../../types/crypto';

type MarketAnalytics = MarketAnalyticsData;

interface MarketGateCardProps {
  marketGate: MarketAnalytics['marketGate'];
  macroPhase: MarketAnalytics['macroPhase'];
  technicalIndicator: MarketAnalytics['technicalIndicator'];
  marketBreadth: MarketAnalytics['marketBreadth'];
  volatilityRegime: MarketAnalytics['volatilityRegime'];
  stablecoinLiquidity: MarketAnalytics['stablecoinLiquidity'];
}

type GateTone = 'positive' | 'warning' | 'negative' | 'neutral';

const TONE_CLASSES: Record<GateTone, { border: string; text: string; dot: string }> = {
  positive: { border: 'border-emerald-500/30', text: 'text-emerald-300', dot: 'bg-emerald-400' },
  warning: { border: 'border-amber-500/30', text: 'text-amber-300', dot: 'bg-amber-400' },
  negative: { border: 'border-rose-500/30', text: 'text-rose-300', dot: 'bg-rose-400' },
  neutral: { border: 'border-slate-700/80', text: 'text-slate-300', dot: 'bg-slate-400' },
};

const CONFIDENCE_LABELS = {
  high: 'Yüksek güven',
  medium: 'Orta güven',
  low: 'Düşük güven',
} as const;

interface GateCheckProps {
  icon: ReactNode;
  label: string;
  value: string;
  detail: string;
  tone: GateTone;
}

const GateCheck: FC<GateCheckProps> = ({ icon, label, value, detail, tone }) => {
  const classes = TONE_CLASSES[tone];
  return (
    <div className={`rounded-xl border bg-white/4 p-3 ${classes.border}`}>
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
        {icon}
        <span>{label}</span>
      </div>
      <p className={`mt-1.5 text-lg font-semibold leading-none tabular-nums ${classes.text}`}>{value}</p>
      <p className="mt-1.5 text-[11px] text-slate-400">{detail}</p>
    </div>
  );
};

export const MarketGateCard: FC<MarketGateCardProps> = ({
  marketGate,
  macroPhase,
  technicalIndicator,
  marketBreadth,
  volatilityRegime,
  stablecoinLiquidity,
}) => {
  const statusTone: GateTone =
    marketGate.status === 'open'
      ? 'positive'
      : marketGate.status === 'risk'
        ? 'negative'
        : 'warning';
  const statusClasses = TONE_CLASSES[statusTone];
  const staleSources = [marketBreadth, volatilityRegime, stablecoinLiquidity].filter((item) => item.freshness.isStale).length;
  const trendPositive = technicalIndicator.currentPrice >= technicalIndicator.sma20Price;
  const volatilityTone: GateTone =
    volatilityRegime.status === 'high'
      ? 'negative'
      : volatilityRegime.status === 'active'
        ? 'warning'
        : 'positive';
  const liquidityTone: GateTone =
    stablecoinLiquidity.status === 'expanding'
      ? 'positive'
      : stablecoinLiquidity.status === 'contracting'
        ? 'negative'
        : 'neutral';
  const liquidityChange = `${stablecoinLiquidity.change30dPercent >= 0 ? '+' : ''}${stablecoinLiquidity.change30dPercent.toFixed(2)}%`;
  const statusDescription = {
    open: 'Risk dağıtımı dengeli',
    caution: 'Onay gerektiren karma yapı',
    risk: 'Korunma modu',
    wait: 'Yeni teyit bekleniyor',
  }[marketGate.status];

  return (
    <section className="forced-border-fallback relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 p-5 text-slate-100 shadow-md sm:p-6">
      <div className="pointer-events-none absolute -right-12 -top-14 h-40 w-40 rounded-full border-[18px] border-blue-500/10" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_220px] lg:items-stretch">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-300">
              <Activity className="h-3.5 w-3.5 stroke-[1.75]" />
              Piyasa Rejimi
            </span>
            <div className="flex items-center gap-2">
              {staleSources > 0 && (
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                  {staleSources} kaynak gecikti
                </span>
              )}
              <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                Güven: {CONFIDENCE_LABELS[macroPhase.confidence]}
              </span>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-semibold leading-tight tracking-tight text-white text-balance sm:text-2xl">
              {marketGate.label}
            </h2>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusClasses.border} ${statusClasses.text}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${statusClasses.dot}`} />
              {statusDescription}
            </span>
          </div>
          <p className="mt-2 max-w-3xl text-xs leading-relaxed text-slate-300 sm:text-sm">
            {marketGate.summary}
          </p>

          {macroPhase.signals.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5" aria-label="Tetiklenen makro sinyaller">
              {macroPhase.signals.slice(0, 6).map((sig) => (
                <span
                  key={sig}
                  className="inline-flex items-center rounded-md border border-slate-700/80 bg-slate-800/70 px-2 py-0.5 text-[11px] font-medium text-slate-200 tabular-nums"
                >
                  {sig}
                </span>
              ))}
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <GateCheck
              icon={<TrendingUp className="h-3.5 w-3.5" />}
              label="Trend"
              value={trendPositive ? 'Pozitif' : 'Baskılı'}
              detail={trendPositive ? 'BTC 20G üstü' : 'BTC 20G altı'}
              tone={trendPositive ? 'positive' : 'negative'}
            />
            <GateCheck
              icon={<BarChart3 className="h-3.5 w-3.5" />}
              label="Pazar genişliği"
              value={`%${marketBreadth.aboveSma20Percent}`}
              detail={`${marketBreadth.sampleSize} paritede 20G üstü`}
              tone={marketBreadth.aboveSma20Percent >= 55 ? 'positive' : marketBreadth.aboveSma20Percent < 40 ? 'negative' : 'warning'}
            />
            <GateCheck
              icon={<Gauge className="h-3.5 w-3.5" />}
              label="Volatilite"
              value={`%${volatilityRegime.atrPercent.toFixed(2)}`}
              detail={volatilityRegime.label}
              tone={volatilityTone}
            />
            <GateCheck
              icon={<Droplets className="h-3.5 w-3.5" />}
              label="Likidite · 30G"
              value={liquidityChange}
              detail={stablecoinLiquidity.label}
              tone={liquidityTone}
            />
          </div>
        </div>

        <aside className="flex items-center justify-between gap-4 border-t border-slate-700/80 pt-4 lg:flex-col lg:justify-center lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Mevcut Risk</p>
            <p className="mt-1 text-3xl font-semibold leading-none text-white tabular-nums">
              {macroPhase.riskScore}<span className="text-sm font-medium text-slate-400"> / 10</span>
            </p>
            <p className="mt-1.5 text-xs text-slate-400">{macroPhase.title}</p>
          </div>
          <div className="min-w-28 flex-1 lg:flex-none lg:w-full">
            <div className="grid grid-cols-2 gap-2 text-center tabular-nums">
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-2.5">
                <p className="text-lg font-semibold text-emerald-300">{marketGate.positiveChecks}</p>
                <p className="text-[11px] font-medium text-emerald-200/80">Açık</p>
              </div>
              <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-2.5">
                <p className="text-lg font-semibold text-rose-300">{marketGate.riskChecks}</p>
                <p className="text-[11px] font-medium text-rose-200/80">Risk</p>
              </div>
            </div>
            <p className="mt-2.5 text-center text-[11px] text-slate-400">İşlem sinyali değil, risk kontrolü.</p>
          </div>
        </aside>
      </div>
    </section>
  );
};
