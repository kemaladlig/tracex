import { useMemo, useState } from 'react';
import type { FC } from 'react';
import { AlertTriangle, Calculator, TrendingUp, Wallet } from 'lucide-react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { usePortfolioValuation } from '../../hooks/usePortfolioPrices';
import { useWalletDisplay } from '../../hooks/useWalletDisplay';
import {
  calculateDcaScenario,
  calculatePositionSizing,
} from '../../utils/tradeCalculator';
import { cleanSymbol, formatCurrency, formatNumber } from '../../utils/formatters';
import { Modal } from './Modal';
import { SegmentedControl } from './TerminalPrimitives';

interface TradeCalculatorModalProps {
  isOpen: boolean;
  initialSymbol: string | null;
  onClose: () => void;
}

type CalcTab = 'sizing' | 'dca';

const CALC_TABS: Array<{ id: CalcTab; label: string }> = [
  { id: 'sizing', label: 'Pozisyon Riski (R:R)' },
  { id: 'dca', label: 'DCA Simülatörü' },
];

export const TradeCalculatorModal: FC<TradeCalculatorModalProps> = ({
  isOpen,
  initialSymbol,
  onClose,
}) => {
  const portfolio = useCryptoStore((state) => state.portfolio);
  const tickers = useCryptoStore((state) => state.tickers);
  const valuation = usePortfolioValuation();
  const { formatUsd } = useWalletDisplay();

  const resolvedSymbol = (initialSymbol || 'BTCUSDT').toUpperCase();
  const { base } = cleanSymbol(resolvedSymbol);
  const livePrice = tickers[resolvedSymbol]?.price ?? 0;

  const heldAsset = useMemo(() => {
    const cleanTarget = resolvedSymbol.replace('USDT', '');
    return portfolio.find(
      (a) =>
        a.symbol.toUpperCase() === resolvedSymbol ||
        a.symbol.replace('USDT', '').toUpperCase() === cleanTarget
    );
  }, [portfolio, resolvedSymbol]);

  const heldValuation = useMemo(
    () => valuation.positions.find((pos) => pos.asset.id === heldAsset?.id),
    [heldAsset?.id, valuation.positions]
  );

  const [activeTab, setActiveTab] = useState<CalcTab>('sizing');

  // Sizing inputs
  const [accountBalance, setAccountBalance] = useState<string>(() =>
    valuation.totalValueUsd > 0 ? String(Math.round(valuation.totalValueUsd)) : '10000'
  );
  const [riskPercent, setRiskPercent] = useState<string>('2');
  const [entryPrice, setEntryPrice] = useState<string>(() =>
    livePrice > 0 ? String(livePrice) : '95000'
  );
  const [stopLossPrice, setStopLossPrice] = useState<string>(() =>
    livePrice > 0 ? String(Number((livePrice * 0.96).toPrecision(5))) : '91200'
  );
  const [takeProfitPrice, setTakeProfitPrice] = useState<string>(() =>
    livePrice > 0 ? String(Number((livePrice * 1.08).toPrecision(5))) : '102600'
  );
  const [leverage, setLeverage] = useState<string>('1');

  // DCA inputs
  const [dcaCurrentAmount, setDcaCurrentAmount] = useState<string>(() =>
    heldAsset ? String(heldAsset.amount) : '0.1'
  );
  const [dcaCurrentAvg, setDcaCurrentAvg] = useState<string>(() =>
    heldValuation ? String(Number(heldValuation.costBasisUsd.toFixed(4))) : livePrice > 0 ? String(livePrice) : '95000'
  );
  const [dcaAddBudget, setDcaAddBudget] = useState<string>('1000');
  const [dcaAddPrice, setDcaAddPrice] = useState<string>(() =>
    livePrice > 0 ? String(Number((livePrice * 0.92).toPrecision(5))) : '88000'
  );
  const [dcaTargetPrice, setDcaTargetPrice] = useState<string>(() =>
    livePrice > 0 ? String(Number((livePrice * 1.15).toPrecision(5))) : '110000'
  );

  const sizingResult = useMemo(
    () =>
      calculatePositionSizing({
        accountBalanceUsd: parseFloat(accountBalance) || 0,
        riskPercent: parseFloat(riskPercent) || 0,
        entryPrice: parseFloat(entryPrice) || 0,
        stopLossPrice: parseFloat(stopLossPrice) || 0,
        takeProfitPrice: parseFloat(takeProfitPrice) || undefined,
        leverage: parseFloat(leverage) || 1,
      }),
    [accountBalance, entryPrice, leverage, riskPercent, stopLossPrice, takeProfitPrice]
  );

  const dcaResult = useMemo(
    () =>
      calculateDcaScenario({
        currentAmount: parseFloat(dcaCurrentAmount) || 0,
        currentAvgPrice: parseFloat(dcaCurrentAvg) || 0,
        addBudgetUsd: parseFloat(dcaAddBudget) || 0,
        addPrice: parseFloat(dcaAddPrice) || 0,
        targetPrice: parseFloat(dcaTargetPrice) || undefined,
      }),
    [dcaAddBudget, dcaAddPrice, dcaCurrentAmount, dcaCurrentAvg, dcaTargetPrice]
  );

  if (!isOpen) return null;

  const rrBadgeClass =
    sizingResult.riskRewardRatio === null
      ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
      : sizingResult.riskRewardRatio >= 2
        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
        : sizingResult.riskRewardRatio >= 1
          ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/70 text-amber-800 dark:text-amber-300'
          : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      variant="centered"
      title={
        <span className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-800/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Calculator className="w-4 h-4 stroke-[1.75]" />
          </span>
          <span>Pozisyon Risk & DCA Simülatörü</span>
        </span>
      }
      subtitle={`${base}/USDT${livePrice > 0 ? ` · Canlı: ${formatUsd(livePrice)}` : ''}`}
    >
      <div className="flex-1 overflow-y-auto p-5 space-y-4 no-scrollbar">
        <SegmentedControl
          ariaLabel="Hesaplayıcı modu"
          idPrefix="calc-mode"
          options={CALC_TABS}
          activeId={activeTab}
          onChange={setActiveTab}
        />

        {activeTab === 'sizing' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="calc-balance" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Sermaye (USD)
                </label>
                <input
                  id="calc-balance"
                  type="number"
                  step="any"
                  value={accountBalance}
                  onChange={(e) => setAccountBalance(e.target.value)}
                  className="w-full min-h-10 px-3 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label htmlFor="calc-risk" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Maks. Risk (%)
                </label>
                <input
                  id="calc-risk"
                  type="number"
                  step="0.25"
                  value={riskPercent}
                  onChange={(e) => setRiskPercent(e.target.value)}
                  className="w-full min-h-10 px-3 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="calc-leverage" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Kaldıraç (x)
                </label>
                <input
                  id="calc-leverage"
                  type="number"
                  min={1}
                  max={125}
                  step={1}
                  value={leverage}
                  onChange={(e) => setLeverage(e.target.value)}
                  className="w-full min-h-10 px-3 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label htmlFor="calc-entry" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Giriş Fiyatı ($)
                </label>
                <input
                  id="calc-entry"
                  type="number"
                  step="any"
                  value={entryPrice}
                  onChange={(e) => setEntryPrice(e.target.value)}
                  className="w-full min-h-10 px-3 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label htmlFor="calc-sl" className="block text-[11px] font-medium text-rose-700 dark:text-rose-400 mb-1">
                  Stop-Loss ($)
                </label>
                <input
                  id="calc-sl"
                  type="number"
                  step="any"
                  value={stopLossPrice}
                  onChange={(e) => setStopLossPrice(e.target.value)}
                  className="w-full min-h-10 px-3 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label htmlFor="calc-tp" className="block text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mb-1">
                  Kâr Al / TP ($)
                </label>
                <input
                  id="calc-tp"
                  type="number"
                  step="any"
                  value={takeProfitPrice}
                  onChange={(e) => setTakeProfitPrice(e.target.value)}
                  className="w-full min-h-10 px-3 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            {sizingResult.isValid ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-4 space-y-3 tabular-nums">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-slate-700">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                        sizingResult.side === 'long'
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
                          : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {sizingResult.side === 'long' ? 'LONG PLAN' : 'SHORT PLAN'}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Stop Mesafesi: <strong className="text-slate-800 dark:text-slate-200">%{sizingResult.stopDistancePercent}</strong>
                    </span>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full border text-xs font-semibold ${rrBadgeClass}`}>
                    {sizingResult.riskRewardRatio !== null
                      ? `R:R 1 : ${sizingResult.riskRewardRatio.toFixed(2)}`
                      : 'R:R —'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Pozisyon Adedi</span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5 block">
                      {formatNumber(sizingResult.positionSizeUnits, 4)} {base}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Pozisyon Büyüklüğü</span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5 block">
                      {formatCurrency(sizingResult.positionNotionalUsd, 'USD', 1)}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Gerekli Marjin</span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5 block">
                      {formatCurrency(sizingResult.requiredMarginUsd, 'USD', 1)}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Risk / Hedef Kâr</span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5 block">
                      <span className="text-rose-600 dark:text-rose-400">-${sizingResult.riskAmountUsd}</span>
                      {sizingResult.rewardAmountUsd !== null && (
                        <span className="text-emerald-600 dark:text-emerald-400"> / +${sizingResult.rewardAmountUsd}</span>
                      )}
                    </span>
                  </div>
                </div>

                {sizingResult.liquidationWarning && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/50 p-2.5 text-xs text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 stroke-[1.75]" />
                    <span>
                      Dikkat: Gerekli marjin toplam sermayeyi veya stop-loss mesafesi likidasyon eşiğini aşıyor. Kaldıracı veya risk yüzdesini düşürün.
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs font-medium text-rose-700 dark:text-rose-300">
                {sizingResult.error}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="dca-amount" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Mevcut Adet ({base})
                </label>
                <input
                  id="dca-amount"
                  type="number"
                  step="any"
                  value={dcaCurrentAmount}
                  onChange={(e) => setDcaCurrentAmount(e.target.value)}
                  className="w-full min-h-10 px-3 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label htmlFor="dca-avg" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Mevcut Ort. Maliyet ($)
                </label>
                <input
                  id="dca-avg"
                  type="number"
                  step="any"
                  value={dcaCurrentAvg}
                  onChange={(e) => setDcaCurrentAvg(e.target.value)}
                  className="w-full min-h-10 px-3 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="dca-budget" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Ek Bütçe ($)
                </label>
                <input
                  id="dca-budget"
                  type="number"
                  step="any"
                  value={dcaAddBudget}
                  onChange={(e) => setDcaAddBudget(e.target.value)}
                  className="w-full min-h-10 px-3 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label htmlFor="dca-add-price" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Ek Alım Fiyatı ($)
                </label>
                <input
                  id="dca-add-price"
                  type="number"
                  step="any"
                  value={dcaAddPrice}
                  onChange={(e) => setDcaAddPrice(e.target.value)}
                  className="w-full min-h-10 px-3 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="col-span-1 sm:col-span-2">
                <label htmlFor="dca-target" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Senaryo Hedef Fiyat ($)
                </label>
                <input
                  id="dca-target"
                  type="number"
                  step="any"
                  value={dcaTargetPrice}
                  onChange={(e) => setDcaTargetPrice(e.target.value)}
                  className="w-full min-h-10 px-3 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            {dcaResult.isValid ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-4 space-y-3 tabular-nums">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Yeni Ort. Maliyet</span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5 block">
                      {formatUsd(dcaResult.newAvgPrice)}
                    </span>
                    {dcaResult.avgImprovementPercent !== 0 && (
                      <span
                        className={`text-[10px] font-semibold ${
                          dcaResult.avgImprovementPercent > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {dcaResult.avgImprovementPercent > 0
                          ? `-%${dcaResult.avgImprovementPercent} düşüş`
                          : `+%${Math.abs(dcaResult.avgImprovementPercent)} artış`}
                      </span>
                    )}
                  </div>

                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Toplam Adet</span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5 block">
                      {formatNumber(dcaResult.newTotalAmount, 4)} {base}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      +{formatNumber(dcaResult.addedUnits, 4)} ek
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Toplam Yatırım</span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5 block">
                      {formatCurrency(dcaResult.totalInvestedUsd, 'USD', 1)}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Hedefte Tahmini K/Z</span>
                    <span
                      className={`text-sm font-semibold mt-0.5 block ${
                        (dcaResult.projectedPnlUsd ?? 0) >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {dcaResult.projectedPnlUsd !== null
                        ? `${dcaResult.projectedPnlUsd >= 0 ? '+' : ''}${formatCurrency(dcaResult.projectedPnlUsd, 'USD', 1)}`
                        : '—'}
                    </span>
                    {dcaResult.projectedPnlPercent !== null && (
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        %{dcaResult.projectedPnlPercent >= 0 ? '+' : ''}
                        {dcaResult.projectedPnlPercent}
                      </span>
                    )}
                  </div>
                </div>

                {heldAsset && (
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    <Wallet className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 stroke-[1.75]" />
                    <span>
                      Cüzdanınızdaki mevcut {base} pozisyonu baz alınarak önceden dolduruldu.
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs font-medium text-rose-700 dark:text-rose-300">
                {dcaResult.error}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/90 flex items-center justify-between gap-2 shrink-0">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <TrendingUp className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 stroke-[1.75]" />
          Canlı simülasyon — işlem kaydetmez
        </span>
        <button
          type="button"
          onClick={onClose}
          className="min-h-10 px-4 py-2 bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
        >
          Kapat
        </button>
      </div>
    </Modal>
  );
};
