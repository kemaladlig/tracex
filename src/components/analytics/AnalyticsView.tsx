import { useEffect, useState } from 'react';
import type { FC } from 'react';
import { AlertTriangle, BarChart3, RefreshCw } from 'lucide-react';
import { fetchComprehensiveAnalytics } from '../../services/onChainApi';
import { useCryptoStore } from '../../store/useCryptoStore';
import { triggerHaptic } from '../../utils/haptics';
import { formatDateTime } from '../../utils/formatters';
import { MetricTile, SegmentedControl, StatusBanner, TerminalPageHeader } from '../common/TerminalPrimitives';
import type { TerminalTone } from '../common/terminalTokens';
import { AnalyticsSkeleton } from './AnalyticsSkeleton';
import { CyclePanel } from './CyclePanel';
import { DerivativesPanel } from './DerivativesPanel';
import { MarketConditionsPanel } from './MarketConditionsPanel';
import { MarketGateCard } from './MarketGateCard';
import { TechnicalPanel } from './TechnicalPanel';
import { DecisionBrief } from './DecisionBrief';
import { SectorRotationCard } from './SectorRotationCard';
import { TechnicalScreenerCard } from './TechnicalScreenerCard';

const ANALYTICS_AUTO_REFRESH_MS = 60 * 60 * 1000;

export type AnalyticsTab = 'overview' | 'cycle' | 'derivatives' | 'technical';

interface QuickSignal {
  tab: AnalyticsTab;
  label: string;
  value: string;
  detail: string;
  tone: TerminalTone;
}

const ANALYTICS_TABS: Array<{ id: AnalyticsTab; label: string }> = [
  { id: 'overview', label: 'Özet' },
  { id: 'cycle', label: 'Döngü' },
  { id: 'derivatives', label: 'Vadeli' },
  { id: 'technical', label: 'Teknik' },
];

const VALID_TABS = new Set<AnalyticsTab>(['overview', 'cycle', 'derivatives', 'technical']);

export const AnalyticsView: FC = () => {
  const analyticsData = useCryptoStore((state) => state.analyticsData);
  const setAnalyticsData = useCryptoStore((state) => state.setAnalyticsData);
  const hasCurrentAnalyticsShape = Boolean(
    analyticsData?.marketGate &&
    analyticsData.marketBreadth &&
    analyticsData.volatilityRegime &&
    analyticsData.stablecoinLiquidity
  );

  const [activeTab, setActiveTab] = useState<AnalyticsTab>(() => {
    try {
      const saved = localStorage.getItem('tracex-analytics-tab') as AnalyticsTab;
      return VALID_TABS.has(saved) ? saved : 'overview';
    } catch {
      return 'overview';
    }
  });

  const [isLoading, setIsLoading] = useState(!hasCurrentAnalyticsShape);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const handleTabChange = (tab: AnalyticsTab) => {
    triggerHaptic('light');
    setActiveTab(tab);
    try {
      localStorage.setItem('tracex-analytics-tab', tab);
    } catch {
      // Keep in-memory if storage is unavailable.
    }
  };

  const loadData = async (forceFresh = false) => {
    if (forceFresh) {
      setIsRefreshing(true);
      setRefreshNonce((n) => n + 1);
    }
    setLoadError(false);
    try {
      const data = await fetchComprehensiveAnalytics(forceFresh);
      setAnalyticsData(data);
      setIsLoading(false);
    } catch (error) {
      console.warn('Analytics refresh failed:', error);
      setLoadError(true);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    let alive = true;
    const refreshVisible = () => {
      if (!alive || document.visibilityState !== 'visible') return;
      void fetchComprehensiveAnalytics(false)
        .then((data) => {
          if (!alive) return;
          setAnalyticsData(data);
          setLoadError(false);
        })
        .catch((error) => {
          console.warn('Analytics auto-refresh failed:', error);
          if (alive) setLoadError(true);
        });
    };

    void fetchComprehensiveAnalytics(false)
      .then((data) => {
        if (!alive) return;
        setAnalyticsData(data);
        setIsLoading(false);
      })
      .catch((error) => {
        console.warn('Analytics initial load failed:', error);
        if (alive) {
          setLoadError(true);
          setIsLoading(false);
        }
      });

    const refreshTimer = window.setInterval(refreshVisible, ANALYTICS_AUTO_REFRESH_MS);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      alive = false;
      window.clearInterval(refreshTimer);
      document.removeEventListener('visibilitychange', refreshVisible);
    };
  }, [setAnalyticsData]);

  if (isLoading || (!analyticsData && !loadError)) {
    return <AnalyticsSkeleton />;
  }

  if (!analyticsData || !hasCurrentAnalyticsShape) {
    return (
      <div className="px-4 pb-24 pt-6 md:px-6 lg:pb-10">
        <section className="forced-border-fallback rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
          <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="h-5 w-5 stroke-[1.75]" />
            <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">Analiz verileri alınamadı</h1>
          </div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Bağlantını kontrol edip analiz terminalini yeniden yükle.</p>
          <button
            type="button"
            onClick={() => void loadData(true)}
            className="mt-4 min-h-11 cursor-pointer rounded-lg bg-blue-600 hover:bg-blue-700 px-4 text-xs font-semibold text-white shadow-xs transition-colors active:scale-[0.98]"
          >
            Tekrar dene
          </button>
        </section>
      </div>
    );
  }

  const {
    meta,
    macroPhase,
    fearAndGreed,
    marketDominance,
    longShortRatio,
    fundingRate,
    mvrvRatio,
    takerVolume,
    openInterest,
    technicalIndicator,
    marketBreadth,
    volatilityRegime,
    stablecoinLiquidity,
    marketGate,
  } = analyticsData;

  const quickSignals: QuickSignal[] = [
    {
      tab: 'cycle',
      label: 'Duygu',
      value: String(fearAndGreed.current),
      detail: fearAndGreed.classification,
      tone: fearAndGreed.current >= 55 ? 'positive' : fearAndGreed.current <= 45 ? 'negative' : 'neutral',
    },
    {
      tab: 'cycle',
      label: 'MVRV',
      value: mvrvRatio.value.toFixed(2),
      detail: mvrvRatio.status === 'dip' ? 'Tarihî dip' : mvrvRatio.status === 'heated' ? 'Aşırı ısınma' : 'Döngü ortası',
      tone: mvrvRatio.status === 'dip' ? 'positive' : mvrvRatio.status === 'heated' ? 'negative' : 'warning',
    },
    {
      tab: 'derivatives',
      label: 'Fonlama',
      value: `%${fundingRate.ratePercent}`,
      detail: fundingRate.status === 'overheated' ? 'Aşırı ısınma' : '8 saatlik',
      tone: fundingRate.status === 'overheated' ? 'negative' : 'neutral',
    },
    {
      tab: 'technical',
      label: 'RSI 14',
      value: String(technicalIndicator.rsi14),
      detail: technicalIndicator.rsiStatus === 'oversold' ? 'Aşırı satım' : technicalIndicator.rsiStatus === 'overbought' ? 'Aşırı alım' : 'Nötr',
      tone: technicalIndicator.rsiStatus === 'oversold' ? 'positive' : technicalIndicator.rsiStatus === 'overbought' ? 'negative' : 'warning',
    },
  ];

  return (
    <div className="px-4 pb-24 pt-4 md:px-6 lg:pb-10">
      <TerminalPageHeader
        kicker="Piyasa İstihbaratı"
        title="Analiz Terminali"
        subtitle="Piyasa rejimi, vadeli likidite ve zincir üstü döngü"
        icon={<BarChart3 className="h-5 w-5 stroke-[1.75]" />}
        status={
          <div className="hidden text-right sm:block">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Son tarama</p>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">{formatDateTime(meta.updatedAt)}</p>
          </div>
        }
        action={
          <button
            type="button"
            onClick={() => void loadData(true)}
            disabled={isRefreshing}
            aria-label="Analiz verilerini yenile"
            title="Verileri yenile"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 shadow-2xs transition-colors disabled:cursor-wait disabled:opacity-60 active:scale-[0.98]"
          >
            <RefreshCw className={`h-4 w-4 stroke-[1.75] ${isRefreshing ? 'animate-spin text-blue-600 dark:text-blue-400' : ''}`} />
          </button>
        }
      />

      {loadError && (
        <StatusBanner
          title="Son yenileme tamamlanamadı"
          detail="Görünen önbellek değerleri kullanılıyor."
          tone="error"
          className="mb-3"
        />
      )}

      {meta.isPartiallyStale && (
        <StatusBanner
          title={`${meta.staleSections.length} kaynak gecikti`}
          detail={`${meta.staleSections.join(' · ')} — ilgili kartlar gecikmeli olarak işaretlendi.`}
          className="mb-3"
        />
      )}

      <SegmentedControl
        ariaLabel="Analiz sekmeleri"
        idPrefix="analytics-tab"
        options={ANALYTICS_TABS}
        activeId={activeTab}
        onChange={handleTabChange}
        className="mb-4"
      />

      <div
        key={activeTab}
        id={`analytics-tab-${activeTab}-panel`}
        role="tabpanel"
        aria-labelledby={`analytics-tab-${activeTab}`}
        className="animate-tabEnter"
      >
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <MarketGateCard
              marketGate={marketGate}
              macroPhase={macroPhase}
              technicalIndicator={technicalIndicator}
              marketBreadth={marketBreadth}
              volatilityRegime={volatilityRegime}
              stablecoinLiquidity={stablecoinLiquidity}
            />

            <section aria-labelledby="quick-scan-title">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h2 id="quick-scan-title" className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Hızlı Tarama
                </h2>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Detay için dokun</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                {quickSignals.map((signal) => (
                  <MetricTile
                    key={signal.label}
                    label={signal.label}
                    value={signal.value}
                    detail={signal.detail}
                    tone={signal.tone}
                    onClick={() => handleTabChange(signal.tab)}
                    ariaLabel={`${signal.label} detay sekmesine git`}
                  />
                ))}
              </div>
            </section>

            <SectorRotationCard refreshNonce={refreshNonce} />

            <DecisionBrief data={analyticsData} />
          </div>
        )}

        {activeTab === 'cycle' && (
          <CyclePanel fearAndGreed={fearAndGreed} marketDominance={marketDominance} mvrvRatio={mvrvRatio} />
        )}

        {activeTab === 'derivatives' && (
          <DerivativesPanel
            longShortRatio={longShortRatio}
            fundingRate={fundingRate}
            takerVolume={takerVolume}
            openInterest={openInterest}
            refreshNonce={refreshNonce}
          />
        )}

        {activeTab === 'technical' && (
          <div className="grid min-w-0 gap-4">
            <TechnicalPanel technicalIndicator={technicalIndicator} />
            <TechnicalScreenerCard refreshNonce={refreshNonce} />
            <MarketConditionsPanel
              marketBreadth={marketBreadth}
              volatilityRegime={volatilityRegime}
              stablecoinLiquidity={stablecoinLiquidity}
            />
          </div>
        )}
      </div>

      <footer className="mt-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        Bu ekran bilgilendirme amaçlıdır; yatırım tavsiyesi değildir. On-chain ve vadeli göstergeler gecikmeli ya da önbellekten gelebilir.
      </footer>
    </div>
  );
};
