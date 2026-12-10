import React, { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ArrowDownRight, ArrowUpRight, BarChart2, Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import type { PortfolioAsset } from '../../types/crypto';
import { useCryptoStore } from '../../store/useCryptoStore';
import { cleanSymbol, formatNumber, formatPercentage } from '../../utils/formatters';
import { useWalletDisplay } from '../../hooks/useWalletDisplay';
import { valuePortfolioPosition, type PriceLookup } from '../../utils/portfolioValuation';
import { CashReserveBadge } from './CashReserveBadge';

interface PortfolioItemProps {
  asset: PortfolioAsset;
  index?: number;
  showPnL?: boolean;
  onSellClick: (asset: PortfolioAsset) => void;
  onBuyMoreClick: (symbol: string) => void;
  onEditClick: (asset: PortfolioAsset) => void;
}

const PortfolioItemInner: React.FC<PortfolioItemProps> = ({
  asset,
  index = 0,
  showPnL = false,
  onSellClick,
  onBuyMoreClick,
  onEditClick,
}) => {
  const { base, quote } = cleanSymbol(asset.symbol);
  const ticker = useCryptoStore((state) => state.tickers[asset.symbol]);
  const quotePrices = useCryptoStore(
    useShallow((state) => {
      const prices: PriceLookup = {};
      if (quote === 'TRY') prices.USDTTRY = state.tickers.USDTTRY ?? state.tryRate;
      if (quote === 'EUR') prices.EURUSDT = state.tickers.EURUSDT ?? state.eurRate;
      if (!['USD', 'USDT', 'TRY', 'EUR'].includes(quote)) {
        prices[`${quote}USDT`] = state.tickers[`${quote}USDT`];
        prices[`USDT${quote}`] = state.tickers[`USDT${quote}`];
      }
      return prices;
    })
  );
  const removePortfolioAsset = useCryptoStore((state) => state.removePortfolioAsset);
  const setSelectedCoinForChart = useCryptoStore((state) => state.setSelectedCoinForChart);
  const hideBalances = useCryptoStore((state) => state.hideBalances);
  const tryRate = useCryptoStore((state) => state.tryRate);
  const eurRate = useCryptoStore((state) => state.eurRate);
  const { formatBalance, formatSecondary, formatUsd } = useWalletDisplay();
  const isStale = !ticker || ticker.source === 'cache';
  const valuation = useMemo(() => {
    const prices: PriceLookup = { ...quotePrices, [asset.symbol]: ticker };
    return valuePortfolioPosition(asset, ticker?.price ?? asset.buyPrice, prices, { tryRate, eurRate });
  }, [asset, eurRate, quotePrices, ticker, tryRate]);
  const currentPrice = valuation.currentUnitPriceUsd;
  const currentValue = valuation.currentValueUsd;
  const pnlAmount = valuation.pnlUsd;
  const pnlPercent = valuation.pnlPercent;
  const isProfit = pnlAmount >= 0;

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm(`${base} pozisyonunu silmek istediğinize emin misiniz?`)) {
      removePortfolioAsset(asset.id);
    }
  };

  const handleOpenChart = () => {
    setSelectedCoinForChart(asset.symbol);
  };

  return (
    <div
      style={{ '--stagger-idx': Math.min(index, 8) } as React.CSSProperties}
      className="forced-border-fallback relative flex flex-col p-4 bg-white border border-slate-200 rounded-xl shadow-xs transition-all duration-150 stagger-item hover:border-slate-300 hover:shadow-sm lg:hover:-translate-y-0.5"
    >
      {isStale && (
        <span
          aria-hidden="true"
          className="absolute left-1.5 top-3 bottom-3 w-1 rounded-full bg-amber-400 animate-pulse"
        />
      )}
      {/* Top Row: Symbol, quantity and current total value */}
      <div className="flex items-start justify-between gap-2 min-w-0 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-slate-100 text-slate-800 border border-slate-200/80 flex items-center justify-center font-semibold text-xs shrink-0">
            {base.substring(0, 3)}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-semibold text-slate-900 text-sm sm:text-base truncate">{base}</span>
              <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded shrink-0">
                {quote}
              </span>
            </div>
            <div className="text-xs text-slate-500 font-medium mt-0.5 tabular-nums truncate">
              {hideBalances ? '••••' : formatNumber(asset.amount, 6)} {base}
            </div>
          </div>
        </div>

        {/* Current total value */}
        <div className={`text-right shrink-0 tabular-nums transition-opacity duration-500 ${isStale ? 'opacity-65 saturate-[.7]' : 'opacity-100'}`}>
          <div className="text-sm sm:text-base font-semibold text-slate-900 tracking-tight">
            {hideBalances ? '••••••' : formatBalance(currentValue)}
          </div>
          <div className="text-[11px] font-medium text-slate-500">
            {hideBalances ? '••' : `≈ ${formatSecondary(currentValue)}`}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-slate-500">
            Birim: {ticker ? formatUsd(currentPrice) : '...'}
          </div>
        </div>
      </div>

      {/* Cost and unit price comparison */}
      {showPnL && (
        <div className={`flex items-center justify-between py-2.5 border-b border-slate-100 transition-opacity duration-500 ${isStale ? 'opacity-65 saturate-[.7]' : 'opacity-100'}`}>
          <div className="text-xs tabular-nums">
            <span className="text-[11px] text-slate-500 block font-medium">Ort. Alış (USD)</span>
            <span className="text-slate-900 font-semibold">
              {hideBalances ? '••••' : formatUsd(valuation.costBasisUsd)}
            </span>
          </div>

          <div className="text-right text-xs tabular-nums">
            <span className="text-[11px] text-slate-500 block font-medium">Açık Kâr / Zarar</span>
            {hideBalances ? (
              <span className="text-xs font-semibold text-slate-500">••••••</span>
            ) : (
              <span
                className={`inline-flex items-center gap-0.5 font-semibold px-2 py-0.5 rounded-md border ${
                  isProfit
                    ? 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                    : 'bg-rose-50 border-rose-200/80 text-rose-700'
                }`}
              >
                {isProfit ? <ArrowUpRight className="w-3.5 h-3.5 stroke-[2]" /> : <ArrowDownRight className="w-3.5 h-3.5 stroke-[2]" />}
                {formatBalance(pnlAmount)} ({formatPercentage(pnlPercent)})
              </span>
            )}
          </div>
        </div>
      )}

      {valuation.isStable && (
        <div className="mt-2.5">
          <CashReserveBadge
            valueUsd={valuation.currentValueUsd}
            hideBalances={hideBalances}
          />
        </div>
      )}

      {/* Bottom Action Bar */}
      <div className="flex items-center justify-between pt-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onBuyMoreClick(asset.symbol)}
            className="flex items-center gap-1 min-h-9 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 text-emerald-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer active:scale-[0.98]"
            title="DCA ile pozisyona ek alım yap"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2]" /> Al
          </button>

          <button
            type="button"
            onClick={() => onSellClick(asset)}
            className="flex items-center gap-1 min-h-9 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200/80 text-rose-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer active:scale-[0.98]"
            title="Kısmi veya tam satış yap"
          >
            <Minus className="w-3.5 h-3.5 stroke-[2]" /> Sat
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onEditClick(asset)}
            title="Miktar ve Maliyeti Düzenle"
            aria-label={`${base} pozisyonunu düzenle`}
            className="min-h-9 min-w-9 p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer flex items-center justify-center"
          >
            <Pencil className="w-4 h-4 stroke-[1.75]" />
          </button>
          <button
            type="button"
            onClick={handleOpenChart}
            title="Canlı Grafiği Aç"
            aria-label={`${base} canlı grafiği aç`}
            className="min-h-9 min-w-9 p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer flex items-center justify-center"
          >
            <BarChart2 className="w-4 h-4 stroke-[1.75]" />
          </button>
          <button
            type="button"
            onClick={handleDelete}
            title="Pozisyonu Tamamen Kaldır"
            aria-label={`${base} pozisyonunu sil`}
            className="min-h-9 min-w-9 p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer flex items-center justify-center"
          >
            <Trash2 className="w-4 h-4 stroke-[1.75]" />
          </button>
        </div>
      </div>
    </div>
  );
};

export const PortfolioItem = React.memo(PortfolioItemInner);
