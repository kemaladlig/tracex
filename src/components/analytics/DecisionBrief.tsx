import type { FC, ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  Gauge,
  ShieldAlert,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { MarketAnalyticsData } from '../../types/crypto';

type MarketData = MarketAnalyticsData;
type Tone = 'positive' | 'warning' | 'negative' | 'neutral';
type Horizon = 'short' | 'mid' | 'long';

interface HorizonPlan {
  horizon: Horizon;
  label: string;
  timeframe: string;
  stance: string;
  action: string;
  reason: string;
  trigger: string;
  tone: Tone;
}

interface DecisionBriefProps {
  data: MarketData;
}

const TONE_CLASSES: Record<Tone, { card: string; label: string; icon: string }> = {
  positive: {
    card: 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/35',
    label: 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70',
    icon: 'text-emerald-600 dark:text-emerald-400',
  },
  warning: {
    card: 'border-amber-200 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/35',
    label: 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/70',
    icon: 'text-amber-600 dark:text-amber-400',
  },
  negative: {
    card: 'border-rose-200 dark:border-rose-800/70 bg-rose-50/50 dark:bg-rose-950/35',
    label: 'bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800/70',
    icon: 'text-rose-600 dark:text-rose-400',
  },
  neutral: {
    card: 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50',
    label: 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700',
    icon: 'text-slate-600 dark:text-slate-400',
  },
};

const percent = (value: number): string => `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;

const horizonMeta: Record<Horizon, { label: string; timeframe: string; icon: typeof Gauge }> = {
  short: { label: 'Kısa vade', timeframe: 'Saatler / 1-3 gün', icon: Gauge },
  mid: { label: 'Orta vade', timeframe: '1-4 hafta', icon: CalendarClock },
  long: { label: 'Uzun vade', timeframe: '1-12 ay', icon: Target },
};

const isRiskEnvironment = (data: MarketData): boolean =>
  data.marketGate.status === 'risk' ||
  data.volatilityRegime.status === 'high' ||
  data.marketBreadth.aboveSma20Percent < 35;

const buildPlans = (data: MarketData): HorizonPlan[] => {
  const { technicalIndicator, takerVolume, marketGate, marketBreadth, stablecoinLiquidity, mvrvRatio, fearAndGreed, macroPhase } = data;
  const shortBull =
    technicalIndicator.currentPrice >= technicalIndicator.sma20Price &&
    takerVolume.ratio >= 1.05 &&
    technicalIndicator.rsiStatus !== 'overbought' &&
    marketGate.status !== 'risk';
  const shortBear =
    technicalIndicator.currentPrice < technicalIndicator.sma20Price ||
    takerVolume.ratio < 0.9 ||
    technicalIndicator.rsiStatus === 'overbought' ||
    isRiskEnvironment(data);
  const midBull =
    (marketGate.status === 'open' || marketGate.status === 'caution') &&
    marketBreadth.aboveSma20Percent >= 50 &&
    stablecoinLiquidity.change30dPercent > -2;
  const midBear = marketGate.status === 'risk' || marketBreadth.aboveSma20Percent < 35 || stablecoinLiquidity.change30dPercent < -5;
  const longOpportunity = mvrvRatio.status === 'dip' || fearAndGreed.current <= 30;
  const longRisk = mvrvRatio.status === 'heated' || fearAndGreed.current >= 75;

  return [
    {
      horizon: 'short',
      ...horizonMeta.short,
      stance: shortBear ? 'Temkinli Kal' : shortBull ? 'Teyitli İvme' : 'Yön Bekle',
      action: shortBear
        ? 'Yeni pozisyon açmayı hızlandırma; mevcut riski azalt.'
        : shortBull
          ? 'Teyit gelen seçeneklerde kademeli pozisyon düşün.'
          : 'Fiyat kırılımını bekle; kaldıraçlı girişten kaçın.',
      reason: shortBear
        ? `BTC ${technicalIndicator.rsiStatus === 'overbought' ? 'aşırı alım' : '20G altında'} ve taker akışı zayıf.`
        : `BTC 20G ${shortBull ? 'üstünde' : 'çevresinde'}, taker oranı ${takerVolume.ratio.toFixed(2)}.`,
      trigger: shortBear ? 'RSI düşüşü + alıcı taker geri geliş' : '20G üzerinde kalıcılık + taker oranı > 1',
      tone: shortBear ? 'negative' : shortBull ? 'positive' : 'warning',
    },
    {
      horizon: 'mid',
      ...horizonMeta.mid,
      stance: midBear ? 'Riski Azalt' : midBull ? 'Biriktirme Lehine' : 'Kademeli Test',
      action: midBear
        ? 'Yeni sermayeyi böl ve mevcut kırılgan pozisyonları korumaya al.'
        : midBull
          ? 'Pozisyonları kademeli büyüt; tek seferde yoğunlaşma.'
          : 'Genişlik teyitini bekle; DCA planını küçük dilimlerle sürdür.',
      reason: `20G üstü parite %${marketBreadth.aboveSma20Percent}, stablecoin 30G ${percent(stablecoinLiquidity.change30dPercent)}.`,
      trigger: 'Pazar genişliği %50 üstü + stablecoin likiditesi toparlanıyor',
      tone: midBear ? 'negative' : midBull ? 'positive' : 'warning',
    },
    {
      horizon: 'long',
      ...horizonMeta.long,
      stance: longRisk ? 'Kâr Koru' : longOpportunity ? 'Birim Topla' : 'Planda Kal',
      action: longRisk
        ? 'Yeni tepe peşinde koşma; kârı kademeli realize et.'
        : longOpportunity
          ? 'Düşen korku veya MVRV bölgesinde planlı DCA fırsatı olarak değerlendir.'
          : 'Döngü ortasındaysan; düzenli katkı ve pozisyon sınırına uyum sürdür.',
      reason: `MVRV ${mvrvRatio.value.toFixed(2)}, FNG ${fearAndGreed.current}, genel risk ${macroPhase.riskScore}/10.`,
      trigger: 'Döngü verisi dip bölgesinden çıkış + likidite teyidi',
      tone: longRisk ? 'negative' : longOpportunity ? 'positive' : 'neutral',
    },
  ];
};

const buildSummary = (data: MarketData): { label: string; detail: string; tone: Tone } => {
  if (data.marketGate.status === 'risk' || isRiskEnvironment(data)) {
    return {
      label: 'Önce Koruma',
      detail: 'Risk dağılımı veya piyasa genişliği zayıf. Yeni risk eklemeden önce mevcut pozisyonları ve kaldıraç oranını gözden geçir.',
      tone: 'negative',
    };
  }
  if (data.marketGate.status === 'open') {
    return {
      label: 'Kontrollü Fırsat',
      detail: 'Kapı açık görünüyor. Kısa vadede teyit, orta vadede genişlik ve uzun vadede döngü disiplini birlikte kullanılmalı.',
      tone: 'positive',
    };
  }
  return {
    label: 'Bekle ve Doğrula',
    detail: 'Sinyaller henüz tek yönlü değil. Kırılım, genişlik veya likidite teyidi gelene kadar kademeli kalmak daha kontrollü.',
    tone: 'warning',
  };
};

const CONFIDENCE_LABELS = {
  high: 'Yüksek',
  medium: 'Orta',
  low: 'Düşük',
} as const;

const WatchItem: FC<{ icon: ReactNode; label: string; value: string; tone: Tone }> = ({ icon, label, value, tone }) => (
  <div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 px-3 py-2.5">
    <span className={TONE_CLASSES[tone].icon}>{icon}</span>
    <div className="min-w-0">
      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{value}</p>
    </div>
  </div>
);

export const DecisionBrief: FC<DecisionBriefProps> = ({ data }) => {
  const plans = buildPlans(data);
  const summary = buildSummary(data);
  const staleCount = data.meta.staleSections.length;
  const confidenceTone: Tone = data.macroPhase.confidence === 'high' ? 'positive' : data.macroPhase.confidence === 'medium' ? 'warning' : 'negative';
  const btcTone = data.technicalIndicator.currentPrice >= data.technicalIndicator.sma20Price ? 'positive' : 'negative';
  const liquidityTone = data.stablecoinLiquidity.change30dPercent >= 0 ? 'positive' : 'negative';
  const flowTone = data.takerVolume.ratio >= 1 ? 'positive' : 'negative';

  return (
    <section aria-labelledby="decision-brief-title" className="forced-border-fallback mt-4 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs animate-tabEnter">
      <header className="border-b border-slate-800 bg-slate-900 dark:bg-slate-950 p-5 text-slate-100">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-400">
              <BrainCircuit className="h-3.5 w-3.5 stroke-[1.75]" />
              Karar Çerçevesi
            </p>
            <h2 id="decision-brief-title" className="mt-1 text-lg font-semibold tracking-tight text-white text-balance sm:text-xl">
              Şu an ne yapmalı?
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-300">
              Sinyalleri tek bir yatırım tavsiyesine çevirmek yerine; kısa, orta ve uzun vade için karar çerçevesi kurar.
            </p>
          </div>
          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${TONE_CLASSES[confidenceTone].label}`}>
            Güven: {CONFIDENCE_LABELS[data.macroPhase.confidence]}
          </span>
        </div>
      </header>

      <div className="p-4 sm:p-5">
        <div className={`rounded-xl border p-4 ${TONE_CLASSES[summary.tone].card}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              {summary.tone === 'negative' ? (
                <ShieldAlert className={`mt-0.5 h-5 w-5 shrink-0 stroke-[1.75] ${TONE_CLASSES[summary.tone].icon}`} />
              ) : (
                <CheckCircle2 className={`mt-0.5 h-5 w-5 shrink-0 stroke-[1.75] ${TONE_CLASSES[summary.tone].icon}`} />
              )}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Genel yönlendirme</p>
                <p className="mt-0.5 text-base font-semibold text-slate-900 dark:text-slate-100">{summary.label}</p>
                <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">{summary.detail}</p>
              </div>
            </div>
            <div className="text-right tabular-nums">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Risk skoru</p>
              <p className="text-2xl font-semibold leading-none text-slate-900 dark:text-slate-100 mt-0.5">{data.macroPhase.riskScore}<span className="text-xs font-medium text-slate-500 dark:text-slate-400">/10</span></p>
            </div>
          </div>
        </div>

        <div className="mt-3.5 grid gap-3 lg:grid-cols-3">
          {plans.map((plan) => {
            const Icon = plan.horizon === 'short' ? horizonMeta.short.icon : plan.horizon === 'mid' ? horizonMeta.mid.icon : horizonMeta.long.icon;
            const classes = TONE_CLASSES[plan.tone];
            return (
              <article key={plan.horizon} className={`flex min-w-0 flex-col rounded-xl border p-4 ${classes.card}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className={`h-4 w-4 stroke-[1.75] ${classes.icon}`} />
                    <div>
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">{plan.label}</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{plan.timeframe}</p>
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${classes.label}`}>{plan.stance}</span>
                </div>
                <p className="mt-3 text-xs font-semibold leading-relaxed text-slate-800 dark:text-slate-100">{plan.action}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{plan.reason}</p>
                <div className="mt-auto border-t border-slate-200/70 dark:border-slate-700/70 pt-3">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Teyit arayın</p>
                  <p className="mt-0.5 text-xs font-semibold leading-relaxed text-slate-800 dark:text-slate-200">{plan.trigger}</p>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">İzlenecek Teyitler</h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Canlı sinyal radarı</span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            <WatchItem
              icon={data.technicalIndicator.currentPrice >= data.technicalIndicator.sma20Price ? <TrendingUp className="h-4 w-4 stroke-[1.75]" /> : <TrendingDown className="h-4 w-4 stroke-[1.75]" />}
              label="BTC trend"
              value={`20G ${data.technicalIndicator.currentPrice >= data.technicalIndicator.sma20Price ? 'üstü' : 'altı'} · RSI ${data.technicalIndicator.rsi14}`}
              tone={btcTone}
            />
            <WatchItem
              icon={flowTone === 'positive' ? <ArrowUpRight className="h-4 w-4 stroke-[1.75]" /> : <ArrowDownRight className="h-4 w-4 stroke-[1.75]" />}
              label="Taker akışı"
              value={`${data.takerVolume.signal} · ${data.takerVolume.ratio.toFixed(2)} oran`}
              tone={flowTone}
            />
            <WatchItem
              icon={<Gauge className="h-4 w-4 stroke-[1.75]" />}
              label="Likidite / 30G"
              value={`${data.stablecoinLiquidity.label} · ${percent(data.stablecoinLiquidity.change30dPercent)}`}
              tone={liquidityTone}
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs text-slate-500 dark:text-slate-400">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 stroke-[1.75]" />
          <span>{staleCount > 0 ? `${staleCount} kaynak gecikti; karar güveni düşüktür.` : 'Tüm kaynaklar güncel görünüyor.'}</span>
          <span className="ml-auto tabular-nums">Son tarama: {data.meta.updatedAt ? new Date(data.meta.updatedAt).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : 'bilinmiyor'}</span>
        </div>
      </div>
    </section>
  );
};
