import { useMemo, useState } from 'react';
import type { FC } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  PieChart,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { usePortfolioValuation } from '../../hooks/usePortfolioPrices';
import { useWalletDisplay } from '../../hooks/useWalletDisplay';
import {
  computePortfolioRiskMetrics,
  computeRebalancePlan,
} from '../../utils/portfolioAnalytics';
import { formatNumber } from '../../utils/formatters';

export const PortfolioRiskPanel: FC = () => {
  const valuation = usePortfolioValuation();
  const targetWeights = useCryptoStore((state) => state.targetWeights);
  const setTargetWeights = useCryptoStore((state) => state.setTargetWeights);
  const hideBalances = useCryptoStore((state) => state.hideBalances);
  const { formatBalance } = useWalletDisplay();

  const [draftOverride, setDraftOverride] = useState<Record<string, number> | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const activeDraft = useMemo(() => {
    if (draftOverride) return draftOverride;
    if (Object.keys(targetWeights).length > 0) return targetWeights;
    const auto: Record<string, number> = {};
    if (valuation.totalValueUsd > 0) {
      for (const pos of valuation.positions) {
        auto[pos.asset.symbol.toUpperCase()] = Number(
          ((pos.currentValueUsd / valuation.totalValueUsd) * 100).toFixed(1)
        );
      }
    }
    return auto;
  }, [draftOverride, targetWeights, valuation]);

  const risk = useMemo(() => computePortfolioRiskMetrics(valuation), [valuation]);
  const rebalance = useMemo(
    () => computeRebalancePlan(valuation, activeDraft, 10),
    [activeDraft, valuation]
  );

  const handleWeightChange = (symbol: string, raw: string) => {
    const num = parseFloat(raw);
    const clamped = Number.isFinite(num) ? Math.max(0, Math.min(100, num)) : 0;
    setDraftOverride({ ...activeDraft, [symbol.toUpperCase()]: clamped });
    setSavedNotice(false);
  };

  const applyEqualPreset = () => {
    const count = valuation.positions.length;
    if (count === 0) return;
    const equal = Number((100 / count).toFixed(1));
    const next: Record<string, number> = {};
    valuation.positions.forEach((pos, idx) => {
      const sym = pos.asset.symbol.toUpperCase();
      next[sym] =
        idx === count - 1
          ? Number(Math.max(0, 100 - equal * (count - 1)).toFixed(1))
          : equal;
    });
    setDraftOverride(next);
    setTargetWeights(next);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const applyCurrentPreset = () => {
    const next: Record<string, number> = {};
    if (valuation.totalValueUsd > 0) {
      valuation.positions.forEach((pos) => {
        next[pos.asset.symbol.toUpperCase()] = Number(
          ((pos.currentValueUsd / valuation.totalValueUsd) * 100).toFixed(1)
        );
      });
    }
    setDraftOverride(next);
    setTargetWeights(next);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const applyCorePreset = () => {
    const next: Record<string, number> = {
      BTCUSDT: 60,
      ETHUSDT: 25,
      USDTUSDT: 15,
    };
    const filtered: Record<string, number> = {};
    const symbols = new Set(valuation.positions.map((p) => p.asset.symbol.toUpperCase()));
    if (symbols.has('BTCUSDT') || symbols.has('ETHUSDT')) {
      for (const sym of symbols) {
        filtered[sym] = next[sym] ?? 0;
      }
      if (!symbols.has('USDTUSDT')) {
        filtered.BTCUSDT = symbols.has('BTCUSDT') ? 70 : 0;
        filtered.ETHUSDT = symbols.has('ETHUSDT') ? 30 : 0;
      }
      setDraftOverride(filtered);
      setTargetWeights(filtered);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2000);
    } else {
      applyEqualPreset();
    }
  };

  const handleSaveTargets = () => {
    setTargetWeights(activeDraft);
    setDraftOverride(null);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  if (valuation.positions.length === 0) {
    return (
      <div className="forced-border-fallback rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center shadow-xs">
        <Scale className="w-8 h-8 mx-auto text-slate-400 dark:text-slate-500 mb-3 stroke-[1.75]" />
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Risk & Dengeleme Analizi Hazır Değil
        </h3>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
          Yoğunlaşma skoru, stres senaryoları ve hedef ağırlık planı oluşturmak için önce en az bir varlık ekleyin.
        </p>
      </div>
    );
  }

  const concentrationBadge =
    risk.concentrationLevel === 'balanced'
      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
      : risk.concentrationLevel === 'moderate'
        ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/70 text-amber-800 dark:text-amber-300'
        : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400';

  return (
    <div className="space-y-4 animate-tabEnter">
      {/* 1. Risk & Concentration Summary */}
      <section className="forced-border-fallback rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            {risk.concentrationLevel === 'balanced' ? (
              <ShieldCheck className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400 stroke-[1.75]" />
            ) : (
              <ShieldAlert className="w-4.5 h-4.5 text-amber-600 dark:text-amber-400 stroke-[1.75]" />
            )}
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Portföy Risk & Yoğunlaşma İstihbaratı
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Herfindahl-Hirschman (HHI) dağılım ölçümü ve piyasa şok simülasyonu
              </p>
            </div>
          </div>

          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${concentrationBadge}`}>
            {risk.concentrationLabel}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-2.5 tabular-nums">
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-3">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              Çeşitlendirme Skoru
            </span>
            <span className="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100 block">
              {risk.diversificationScore}
              <span className="text-xs font-medium text-slate-400"> / 100</span>
            </span>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-3">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              HHI / Efektif Varlık
            </span>
            <span className="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100 block">
              {risk.hhi}
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {' '}· {risk.effectiveAssetCount}x
              </span>
            </span>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-3">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              En Büyük Ağırlık
            </span>
            <span className="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100 block">
              {risk.topAssetSymbol ?? '—'}{' '}
              <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                %{risk.topAssetWeightPercent}
              </span>
            </span>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-3">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              Nakit (Stablecoin) Payı
            </span>
            <span className="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100 block">
              %{risk.stablecoinRatioPercent}
            </span>
          </div>
        </div>

        {/* Stress Scenarios */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Activity className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 stroke-[1.75]" />
              Piyasa Stres Testi (Riskli Varlıklara Uygulanan Şok)
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Stablecoin rezervleri korunur
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 tabular-nums">
            {risk.stressScenarios.map((scenario) => {
              const isPos = scenario.shockPercent >= 0;
              return (
                <div
                  key={scenario.shockPercent}
                  className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-2.5 text-center"
                >
                  <span
                    className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                      isPos
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
                        : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {scenario.label}
                  </span>
                  <div className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {hideBalances ? '••••••' : formatBalance(scenario.projectedValueUsd, 0)}
                  </div>
                  <div
                    className={`text-[11px] font-medium ${
                      isPos
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {hideBalances
                      ? '••••'
                      : `${scenario.deltaUsd >= 0 ? '+' : ''}${formatBalance(scenario.deltaUsd, 0)}`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Target Rebalance Planner */}
      <section className="forced-border-fallback rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <PieChart className="w-4.5 h-4.5 text-blue-600 dark:text-blue-400 stroke-[1.75]" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Hedef Ağırlık & Dengeleme Planı
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Portföy hedeflerinizi belirleyin; sapma tutarını ve önerilen alım/satım miktarını görün
              </p>
            </div>
          </div>

          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
              rebalance.isTargetSumValid
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
                : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/70 text-amber-800 dark:text-amber-300'
            }`}
          >
            Toplam Hedef: %{rebalance.totalTargetWeightPercent}
          </span>
        </div>

        {/* Presets & Save */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={applyEqualPreset}
              className="min-h-9 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              Eşit Ağırlık
            </button>
            <button
              type="button"
              onClick={applyCurrentPreset}
              className="min-h-9 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              Mevcut Dağılımı Al
            </button>
            <button
              type="button"
              onClick={applyCorePreset}
              className="min-h-9 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              Çekirdek BTC/ETH
            </button>
          </div>

          <button
            type="button"
            onClick={handleSaveTargets}
            className="inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer active:scale-[0.98]"
          >
            <Check className="w-3.5 h-3.5 stroke-[2]" />
            <span>{savedNotice ? 'Kaydedildi' : 'Planı Kaydet'}</span>
          </button>
        </div>

        {/* Allocation Drift Rows */}
        <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {rebalance.items.map((item) => {
            const actionBadge =
              item.action === 'buy'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
                : item.action === 'sell'
                  ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300';

            return (
              <div
                key={item.symbol}
                className="py-3 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 tabular-nums"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {item.baseAsset}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Mevcut %{item.currentWeightPercent}
                    </span>
                    <span
                      className={`text-[11px] font-medium ${
                        item.driftPercent > 0
                          ? 'text-amber-600 dark:text-amber-400'
                          : item.driftPercent < 0
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-slate-400'
                      }`}
                    >
                      ({item.driftPercent >= 0 ? '+' : ''}
                      {item.driftPercent}% sapma)
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full max-w-xs rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${Math.min(100, Math.max(2, item.currentWeightPercent))}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor={`target-${item.symbol}`}
                    className="text-[11px] font-medium text-slate-500 dark:text-slate-400"
                  >
                    Hedef %
                  </label>
                  <input
                    id={`target-${item.symbol}`}
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={activeDraft[item.symbol] ?? item.targetWeightPercent}
                    onChange={(e) => handleWeightChange(item.symbol, e.target.value)}
                    className="w-20 min-h-9 px-2.5 py-1 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-right text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${actionBadge}`}
                  >
                    {item.action === 'buy' ? (
                      <>
                        <ArrowUpRight className="w-3.5 h-3.5 stroke-[2]" />
                        <span>
                          Al: {hideBalances ? '••••' : formatBalance(item.deltaUsd, 0)}
                        </span>
                      </>
                    ) : item.action === 'sell' ? (
                      <>
                        <ArrowDownRight className="w-3.5 h-3.5 stroke-[2]" />
                        <span>
                          Sat: {hideBalances ? '••••' : formatBalance(Math.abs(item.deltaUsd), 0)}
                        </span>
                      </>
                    ) : (
                      <span>Dengede</span>
                    )}
                  </span>
                  {item.action !== 'hold' && item.suggestedQuantity > 0 && !hideBalances && (
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      ≈ {formatNumber(item.suggestedQuantity, 4)} {item.baseAsset}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
