import React, { useMemo, useState } from 'react';
import { Check, Pencil, Sparkles } from 'lucide-react';
import type { PortfolioAsset } from '../../types/crypto';
import { useCryptoStore } from '../../store/useCryptoStore';
import { cleanSymbol, formatCurrency } from '../../utils/formatters';
import { useWalletDisplay } from '../../hooks/useWalletDisplay';
import { Modal } from '../common/Modal';

interface EditAssetModalProps {
  asset: PortfolioAsset | null;
  isOpen: boolean;
  onClose: () => void;
}

export const EditAssetModal: React.FC<EditAssetModalProps> = ({ asset, isOpen, onClose }) => {
  const [amount, setAmount] = useState<string>(() => (asset ? String(asset.amount) : ''));
  const [buyPrice, setBuyPrice] = useState<string>(() => (asset ? String(asset.buyPrice) : ''));
  const [error, setError] = useState<string>('');

  const ticker = useCryptoStore((state) => (asset ? state.tickers[asset.symbol] : undefined));
  const tryRate = useCryptoStore((state) => state.tryRate);
  const updatePortfolioAsset = useCryptoStore((state) => state.updatePortfolioAsset);
  const { formatBalance, formatUsd } = useWalletDisplay();

  const enteredAmount = useMemo(() => {
    const parsed = parseFloat(amount);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [amount]);

  const enteredPrice = useMemo(() => {
    const parsed = parseFloat(buyPrice);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [buyPrice]);

  if (!isOpen || !asset) return null;

  const { base, quote } = cleanSymbol(asset.symbol);
  const isTryQuoted = quote === 'TRY';

  const handleUseLivePrice = () => {
    if (ticker?.price) {
      setBuyPrice(String(ticker.price));
      setError('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (enteredAmount <= 0) {
      setError('Lütfen geçerli bir adet girin (0\'dan büyük).');
      return;
    }
    if (enteredPrice <= 0) {
      setError('Lütfen geçerli bir alış fiyatı girin (0\'dan büyük).');
      return;
    }

    updatePortfolioAsset(asset.id, {
      amount: enteredAmount,
      buyPrice: enteredPrice,
    });
    onClose();
  };

  const estimatedTotalUsd =
    enteredAmount > 0 && enteredPrice > 0
      ? isTryQuoted && tryRate > 0
        ? (enteredAmount * enteredPrice) / tryRate
        : enteredAmount * enteredPrice
      : 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      variant="centered"
      title={
        <span className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <Pencil className="w-4 h-4 stroke-[1.75]" />
          </span>
          <span>Pozisyonu Düzenle · {base}</span>
        </span>
      }
      subtitle={`${asset.symbol} miktar ve ortalama maliyetini güncelleyin`}
    >
      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
        <div className="flex-1 overflow-y-auto p-5 space-y-4 no-scrollbar">
          <div>
            <label htmlFor="edit-asset-amount" className="block text-xs font-medium text-slate-700 mb-1.5">
              Miktar ({base})
            </label>
            <input
              id="edit-asset-amount"
              type="number"
              step="any"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError('');
              }}
              placeholder="Örn: 0.25"
              className="w-full min-h-11 px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 text-sm font-semibold tabular-nums focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="edit-asset-price" className="block text-xs font-medium text-slate-700">
                Birim Alış Maliyeti ({isTryQuoted ? 'TRY' : 'USD'})
              </label>
              {ticker?.price && (
                <button
                  type="button"
                  onClick={handleUseLivePrice}
                  className="text-[11px] text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 px-2 py-0.5 rounded-md flex items-center gap-1 font-semibold transition-colors cursor-pointer tabular-nums"
                >
                  <Sparkles className="w-3 h-3" /> Canlı: {formatUsd(ticker.price)}
                </button>
              )}
            </div>
            <input
              id="edit-asset-price"
              type="number"
              step="any"
              value={buyPrice}
              onChange={(e) => {
                setBuyPrice(e.target.value);
                setError('');
              }}
              placeholder="Örn: 92000"
              className="w-full min-h-11 px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 text-sm font-semibold tabular-nums focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
            {!isTryQuoted && (
              <p className="mt-1.5 text-[11px] font-medium text-slate-500 text-right tabular-nums">
                {enteredPrice > 0
                  ? `≈ ${formatCurrency(enteredPrice, 'TRY', tryRate)} karşılığı`
                  : 'USD cinsinden girin'}
              </p>
            )}
          </div>

          {estimatedTotalUsd > 0 && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs tabular-nums">
              <span className="font-medium text-slate-600">Yeni Toplam Maliyet</span>
              <span className="font-semibold text-slate-900">{formatBalance(estimatedTotalUsd)}</span>
            </div>
          )}

          {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}
        </div>

        <div className="p-4 pb-safe border-t border-slate-200 bg-slate-50/90 shrink-0 z-10 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-11 py-2.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer active:scale-[0.98]"
          >
            İptal
          </button>
          <button
            type="submit"
            className="flex-1 min-h-11 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 active:scale-[0.98]"
          >
            <Check className="w-4 h-4 stroke-[2]" /> Değişiklikleri Kaydet
          </button>
        </div>
      </form>
    </Modal>
  );
};
