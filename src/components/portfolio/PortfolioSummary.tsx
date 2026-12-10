import React from 'react';
import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronUp, Plus, ShieldCheck, WalletCards, Zap } from 'lucide-react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { usePortfolioValuation } from '../../hooks/usePortfolioPrices';
import { formatPercentage } from '../../utils/formatters';
import { useWalletDisplay } from '../../hooks/useWalletDisplay';
import { InfoBadge } from '../common/InfoBadge';

interface PortfolioSummaryProps {
  onAddClick: () => void;
  onSmartImportClick?: () => void;
  showDetails: boolean;
  onToggleDetails: () => void;
}

const ALLOCATION_PALETTE = [
  'bg-blue-600',
  'bg-emerald-500',
  'bg-indigo-500',
  'bg-amber-500',
  'bg-cyan-500',
  'bg-slate-400',
];

export const PortfolioSummary: React.FC<PortfolioSummaryProps> = ({
  onAddClick,
  onSmartImportClick,
  showDetails,
  onToggleDetails,
}) => {
  const portfolio = useCryptoStore((state) => state.portfolio);
  const valuation = usePortfolioValuation();
  const hideBalances = useCryptoStore((state) => state.hideBalances);
  const realizedPnL = useCryptoStore((state) => state.realizedPnL);
  const { formatBalance, formatSecondary } = useWalletDisplay();

  const totalCurrentValue = valuation.totalValueUsd;
  const totalCost = valuation.totalCostUsd;
  const totalPnL = valuation.pnlUsd;
  const totalPnLPercent = valuation.pnlPercent;
  const isProfit = totalPnL >= 0;
  const assetValues = valuation.positions
    .map((position) => ({
      symbol: position.baseAsset,
      value: position.currentValueUsd,
      percent: totalCurrentValue > 0 ? (position.currentValueUsd / totalCurrentValue) * 100 : 0,
    }))
    .sort((a, b) => b.value - a.value);
  const isRealizedProfit = realizedPnL >= 0;

  return (
    <div className="forced-border-fallback relative rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 mb-4 shadow-xs">
      {/* Top Ledger Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-slate-900 dark:bg-blue-600 text-white flex items-center justify-center shrink-0">
            <WalletCards className="w-4 h-4 stroke-[1.75]" />
          </div>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Net Portföy Değeri
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <div className="flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/70 px-2 py-0.5 rounded-full whitespace-nowrap">
            <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400 stroke-[1.75] shrink-0" /> Yerel Kasa
          </div>
          <InfoBadge
            title="Cüzdan Güvenliği"
            content="Tüm varlık kayıtlarınız ve hesaplamalar sadece cihazınızdaki yerel hafızada (LocalStorage) tutulur. Hiçbir sunucuya veri gönderilmez."
          />
        </div>
      </div>

      {/* Main Balance Display with Privacy Mode Support */}
      <div className="mb-3.5">
        <div className="flex items-start justify-between gap-2.5">
          <div>
            <div className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
              {hideBalances ? '••••••••' : formatBalance(totalCurrentValue)}
            </div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {hideBalances ? '••••••' : `≈ ${formatSecondary(totalCurrentValue)}`}
            </p>
          </div>

          {/* Toggle Details Button */}
          <button
            type="button"
            onClick={onToggleDetails}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700 px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors shrink-0"
            title={showDetails ? 'Özeti ve varlık K/Z sadeleştir' : 'Açık K/Z ve tüm analiz detaylarını göster'}
          >
            <span>{showDetails ? 'Sade Görünüm' : 'Detaylı Analiz'}</span>
            {showDetails ? (
              <ChevronUp className="w-3.5 h-3.5 stroke-[1.75]" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 stroke-[1.75]" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Details Section */}
      {showDetails && (
        <div className="space-y-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 animate-tabEnter">
          {/* Open PnL & Realized PnL Row */}
          <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Açık K/Z:</span>
              {hideBalances ? (
                <span className="text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-md">
                  ••••••
                </span>
              ) : (
                <span
                  className={`inline-flex items-center gap-0.5 text-xs font-semibold px-2 py-0.5 rounded-md border tabular-nums ${
                    isProfit
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
                      : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {isProfit ? <ArrowUpRight className="w-3 h-3 stroke-[2]" /> : <ArrowDownRight className="w-3 h-3 stroke-[2]" />}
                  {formatBalance(totalPnL)} ({formatPercentage(totalPnLPercent)})
                </span>
              )}
            </div>

            {realizedPnL !== 0 && (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 dark:text-slate-400 font-medium text-[11px]">Realize:</span>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border tabular-nums ${
                    isRealizedProfit
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
                      : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {formatBalance(realizedPnL)}
                </span>
                <InfoBadge
                  title="Realize Kâr / Zarar"
                  content="Geçmişte satışı tamamlanan işlemlerden elde edilen net nakit kâr veya zararı temsil eder."
                />
              </div>
            )}
          </div>

          {/* Best & Worst Performer Badges */}
          {portfolio.length >= 2 && !hideBalances && (() => {
            const performers = valuation.positions.map((position) => ({
              symbol: position.baseAsset,
              pnlPercent: position.pnlPercent,
              pnlAmount: position.pnlUsd,
            }));
            const sorted = [...performers].sort((a, b) => b.pnlPercent - a.pnlPercent);
            const best = sorted[0];
            const worst = sorted[sorted.length - 1];
            if (!best || !worst || best.symbol === worst.symbol) return null;

            return (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-2.5 bg-emerald-50/50 dark:bg-emerald-950/35 border border-emerald-200/70 dark:border-emerald-800/60 rounded-xl">
                  <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                    <ArrowUpRight className="w-3 h-3 text-emerald-600 dark:text-emerald-400 stroke-[2]" /> Lider Varlık
                  </span>
                  <div className="flex items-baseline justify-between mt-1 tabular-nums">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">{best.symbol}</span>
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      {best.pnlPercent >= 0 ? '+' : ''}
                      {best.pnlPercent.toFixed(1)}%
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block tabular-nums mt-0.5">
                    {best.pnlAmount >= 0 ? '+' : ''}
                    {formatBalance(best.pnlAmount)}
                  </span>
                </div>

                <div className="p-2.5 bg-rose-50/50 dark:bg-rose-950/35 border border-rose-200/70 dark:border-rose-800/60 rounded-xl">
                  <span className="text-[11px] font-semibold text-rose-800 dark:text-rose-300 flex items-center gap-1">
                    <ArrowDownRight className="w-3 h-3 text-rose-600 dark:text-rose-400 stroke-[2]" /> En Çok Gerileyen
                  </span>
                  <div className="flex items-baseline justify-between mt-1 tabular-nums">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">{worst.symbol}</span>
                    <span
                      className={`text-xs font-semibold ${
                        worst.pnlPercent >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {worst.pnlPercent >= 0 ? '+' : ''}
                      {worst.pnlPercent.toFixed(1)}%
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block tabular-nums mt-0.5">
                    {worst.pnlAmount >= 0 ? '+' : ''}
                    {formatBalance(worst.pnlAmount)}
                  </span>
                </div>
              </div>
            );
          })()}

          {/* Asset Allocation Ruler Bar */}
          {assetValues.length > 0 && totalCurrentValue > 0 && !hideBalances && (
            <div className="pt-1">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-medium mb-1.5">
                <span>Varlık Dağılımı</span>
                <span className="tabular-nums">{portfolio.length} Kalem</span>
              </div>

              {/* Segmented Ruler Bar */}
              <div className="w-full h-2.5 rounded-full overflow-hidden flex gap-0.5 bg-slate-100 dark:bg-slate-800">
                {assetValues.map((asset, idx) => (
                  <div
                    key={asset.symbol}
                    style={{ width: `${Math.max(asset.percent, 2)}%` }}
                    className={`${ALLOCATION_PALETTE[idx % ALLOCATION_PALETTE.length]} first:rounded-l-full last:rounded-r-full`}
                    title={`${asset.symbol}: %${asset.percent.toFixed(1)}`}
                  />
                ))}
              </div>

              {/* Asset percentage chips (top 7 by value) */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-2.5">
                {assetValues.slice(0, 7).map((asset, idx) => (
                  <div key={asset.symbol} className="flex items-center gap-1.5 text-[11px] font-medium tabular-nums">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        ALLOCATION_PALETTE[idx % ALLOCATION_PALETTE.length]
                      }`}
                    />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{asset.symbol}</span>
                    <span className="text-slate-500 dark:text-slate-400">%{asset.percent.toFixed(0)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom Summary Stats & Add Button */}
      <div className="flex flex-col sm:flex-row lg:flex-col gap-3 pt-3.5 border-t border-slate-100 dark:border-slate-800 mt-3">
        <div className="flex items-center justify-between sm:justify-start lg:justify-between gap-4 text-xs tabular-nums">
          <div>
            <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium">Toplam Maliyet</span>
            <span className="text-slate-900 dark:text-slate-100 font-semibold">
              {hideBalances ? '••••' : formatBalance(totalCost)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium">Varlık</span>
            <span className="text-slate-900 dark:text-slate-100 font-semibold whitespace-nowrap">{portfolio.length} Pozisyon</span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:ml-auto lg:ml-0">
          {onSmartImportClick && (
            <button
              type="button"
              onClick={onSmartImportClick}
              title="Binance TR veya metin ile toplu içe aktar"
              className="flex-1 sm:flex-none lg:flex-1 flex items-center justify-center gap-1.5 min-h-10 px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer whitespace-nowrap active:scale-[0.98]"
            >
              <Zap className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 stroke-[1.75] shrink-0" />
              <span>İçe Aktar</span>
            </button>
          )}

          <button
            type="button"
            onClick={onAddClick}
            className="flex-1 sm:flex-none lg:flex-1 flex items-center justify-center gap-1.5 min-h-10 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer whitespace-nowrap active:scale-[0.98]"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2] shrink-0" />
            <span>Varlık Ekle</span>
          </button>
        </div>
      </div>
    </div>
  );
};
