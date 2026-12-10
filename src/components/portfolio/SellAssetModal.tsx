import React, { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Check, MinusCircle } from 'lucide-react';
import type { PortfolioAsset } from '../../types/crypto';
import { useCryptoStore } from '../../store/useCryptoStore';
import { cleanSymbol, formatPercentage } from '../../utils/formatters';
import { usePortfolioValuation } from '../../hooks/usePortfolioPrices';
import { useWalletDisplay } from '../../hooks/useWalletDisplay';
import { Modal } from '../common/Modal';

interface SellAssetModalProps {
  asset: PortfolioAsset | null;
  isOpen: boolean;
  onClose: () => void;
}

export const SellAssetModal: React.FC<SellAssetModalProps> = ({ asset, isOpen, onClose }) => {
  const [sellAmount, setSellAmount] = useState<string>('');
  const [error, setError] = useState<string>('');

  const ticker = useCryptoStore((state) => (asset ? state.tickers[asset.symbol] : undefined));
  const { formatBalance, formatUsd } = useWalletDisplay();
  const sellPortfolioAsset = useCryptoStore((state) => state.sellPortfolioAsset);
  const valuation = usePortfolioValuation();

  if (!isOpen || !asset) return null;

  const { base } = cleanSymbol(asset.symbol);
  const livePrice = ticker?.price ?? asset.buyPrice;
  const position = valuation.positions.find((item) => item.asset.id === asset.id);
  const currentUnitPriceUsd = position?.currentUnitPriceUsd ?? 0;
  const costBasisUsd = position?.costBasisUsd ?? 0;

  const numSellAmount = parseFloat(sellAmount) || 0;
  const totalSellValue = numSellAmount * currentUnitPriceUsd;
  const costValue = numSellAmount * costBasisUsd;
  const pnlAmount = totalSellValue - costValue;
  const pnlPercent = costValue > 0 ? (pnlAmount / costValue) * 100 : 0;
  const isProfit = pnlAmount >= 0;

  const handlePercentageSelect = (percent: number) => {
    const calculated = (asset.amount * percent) / 100;
    // Format to 6 decimals
    setSellAmount(calculated.toFixed(6).replace(/\.?0+$/, ''));
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (numSellAmount <= 0) {
      setError('Lütfen satılacak geçerli bir miktar girin.');
      return;
    }
    if (numSellAmount > asset.amount) {
      setError(`En fazla ${asset.amount} ${base} satabilirsiniz.`);
      return;
    }

    sellPortfolioAsset(asset.id, numSellAmount, livePrice);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      variant="centered"
      title={
        <span className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200/80 dark:border-rose-800/70 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <MinusCircle className="w-4.5 h-4.5 stroke-[1.75]" />
          </span>
          <span>Pozisyon Satışı · {base}</span>
        </span>
      }
      subtitle={`Mevcut: ${asset.amount} ${base}`}
    >
      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 no-scrollbar">
          {/* Live Price and Cost Overview Box */}
          <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block mb-0.5">Ort. Alış (USD)</span>
              <span className="block font-semibold text-slate-900 dark:text-slate-100 text-sm">{formatUsd(costBasisUsd)}</span>
            </div>
            <div className="p-3 bg-blue-50/60 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/70 rounded-xl">
              <span className="text-[11px] text-blue-700 dark:text-blue-300 font-medium block mb-0.5">Canlı Satış Fiyatı (USD)</span>
              <span className="block font-semibold text-slate-900 dark:text-slate-100 text-sm">{formatUsd(currentUnitPriceUsd)}</span>
            </div>
          </div>

          {/* Amount Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="sell-asset-amount" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Satılacak Miktar ({base})
              </label>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Eldeki: {asset.amount}
              </span>
            </div>

            <div className="relative">
              <input
                id="sell-asset-amount"
                type="number"
                step="any"
                placeholder="0.00"
                value={sellAmount}
                onChange={(e) => {
                  setSellAmount(e.target.value);
                  setError('');
                }}
                className="w-full min-h-11 px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-sm font-semibold tabular-nums focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            {/* Percentage Chips */}
            <div className="grid grid-cols-4 gap-1.5 mt-2">
              {[25, 50, 75, 100].map((pct) => (
                <button
                  type="button"
                  key={pct}
                  onClick={() => handlePercentageSelect(pct)}
                  className="min-h-9 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums transition-colors cursor-pointer active:scale-[0.98]"
                >
                  %{pct}
                </button>
              ))}
            </div>
          </div>

          {/* Realized PnL Calculation Box */}
          {numSellAmount > 0 && (
            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl tabular-nums space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Toplam Tahsilat</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">{formatBalance(totalSellValue)}</span>
              </div>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200/80 dark:border-slate-700">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Gerçekleşecek K/Z</span>
                <span
                  className={`inline-flex items-center gap-0.5 font-semibold ${
                    isProfit ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {isProfit ? <ArrowUpRight className="w-3.5 h-3.5 stroke-[2]" /> : <ArrowDownRight className="w-3.5 h-3.5 stroke-[2]" />}
                  {formatBalance(pnlAmount)} ({formatPercentage(pnlPercent)})
                </span>
              </div>
            </div>
          )}

          {error && <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{error}</p>}
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="p-4 pb-safe border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/90 shrink-0 z-10 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-11 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer active:scale-[0.98]"
          >
            İptal
          </button>
          <button
            type="submit"
            className="flex-1 min-h-11 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 active:scale-[0.98]"
          >
            <Check className="w-4 h-4 stroke-[2]" /> Satışı Gerçekleştir
          </button>
        </div>
      </form>
    </Modal>
  );
};
