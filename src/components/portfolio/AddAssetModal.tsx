import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Sparkles, Search, Check } from 'lucide-react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { fetchAllUsdtPairs } from '../../services/binanceApi';
import type { CoinSearchResult } from '../../services/binanceApi';
import { formatCurrency, formatNumber } from '../../utils/formatters';
import { priceToUsd } from '../../utils/portfolioValuation';
import { Modal } from '../common/Modal';

interface AddAssetModalProps {
  isOpen: boolean;
  initialSymbol?: string;
  onClose: () => void;
}

export const AddAssetModal: React.FC<AddAssetModalProps> = ({
  isOpen,
  initialSymbol = '',
  onClose,
}) => {
  // Mounted-on-open by the parent — form state initializes straight from props (no sync setState in effects)
  const [symbol, setSymbol] = useState(() =>
    initialSymbol ? initialSymbol.replace('USDT', '') : ''
  );
  const [amount, setAmount] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  const [error, setError] = useState('');
  const [allCoins, setAllCoins] = useState<CoinSearchResult[]>([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const tickers = useCryptoStore((state) => state.tickers);
  const portfolio = useCryptoStore((state) => state.portfolio);
  const tryRate = useCryptoStore((state) => state.tryRate);
  const eurRate = useCryptoStore((state) => state.eurRate);
  const addPortfolioAsset = useCryptoStore((state) => state.addPortfolioAsset);

  // Coin universe loads async after mount; loading state is derived from allCoins, never set synchronously here
  useEffect(() => {
    let alive = true;
    fetchAllUsdtPairs().then((res) => {
      if (alive) setAllCoins(res);
    });
    return () => {
      alive = false;
    };
  }, []);

  const currentFormattedSymbol = useMemo(() => {
    let s = symbol.trim().toUpperCase();
    if (s && !s.endsWith('USDT') && !s.endsWith('BUSD')) {
      s = `${s}USDT`;
    }
    return s;
  }, [symbol]);

  const filteredCoins = useMemo(() => {
    const s = symbol.trim().toUpperCase();
    if (!s) return allCoins.slice(0, 15);
    return allCoins
      .filter((c) => c.baseAsset.includes(s) || c.symbol.includes(s))
      .slice(0, 15);
  }, [allCoins, symbol]);

  const liveTicker = tickers[currentFormattedSymbol];

  // The field is USD-only; this derived value feeds the read-only ₺ reference line and DCA preview
  const enteredAmount = useMemo(() => {
    const parsed = parseFloat(amount);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [amount]);

  const enteredPriceUsd = useMemo(() => {
    const parsed = parseFloat(buyPrice);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [buyPrice]);

  const existingPosition = useMemo(
    () => portfolio.find((p) => p.symbol === currentFormattedSymbol),
    [currentFormattedSymbol, portfolio]
  );

  const dcaPreview = useMemo(() => {
    if (!existingPosition || enteredAmount <= 0 || enteredPriceUsd <= 0) return null;
    const existingUnitUsd =
      existingPosition.costBasisUsd ??
      priceToUsd(existingPosition.symbol, existingPosition.buyPrice, tickers, { tryRate, eurRate });
    const incomingUnitUsd = priceToUsd(currentFormattedSymbol, enteredPriceUsd, tickers, {
      tryRate,
      eurRate,
    });
    const newTotalAmount = existingPosition.amount + enteredAmount;
    const newAvgUsd =
      newTotalAmount > 0
        ? (existingPosition.amount * existingUnitUsd + enteredAmount * incomingUnitUsd) / newTotalAmount
        : incomingUnitUsd;

    const liveSpotUsd =
      liveTicker?.price ??
      allCoins.find((c) => c.symbol === currentFormattedSymbol)?.price ??
      0;
    const breakEvenDeltaPct = liveSpotUsd > 0 ? ((newAvgUsd - liveSpotUsd) / liveSpotUsd) * 100 : null;

    return {
      existingUnitUsd,
      newAvgUsd,
      newTotalAmount,
      breakEvenDeltaPct,
    };
  }, [
    allCoins,
    currentFormattedSymbol,
    enteredAmount,
    enteredPriceUsd,
    eurRate,
    existingPosition,
    liveTicker?.price,
    tickers,
    tryRate,
  ]);

  const handleSelectCoin = (coin: CoinSearchResult) => {
    setSymbol(coin.baseAsset);
    setBuyPrice(coin.price.toString());
    setIsDropdownOpen(false);
  };

  const handleUseCurrentPrice = () => {
    if (liveTicker && liveTicker.price) {
      setBuyPrice(liveTicker.price.toString());
    } else {
      const found = allCoins.find((c) => c.symbol === currentFormattedSymbol);
      if (found) {
        setBuyPrice(found.price.toString());
      }
    }
  };

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const formattedSymbol = currentFormattedSymbol;
    if (!formattedSymbol) {
      setError('Lütfen bir coin seçin veya girin.');
      return;
    }

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Lütfen geçerli bir adet girin (0\'dan büyük).');
      return;
    }

    const numPrice = parseFloat(buyPrice);
    if (isNaN(numPrice) || numPrice <= 0) {
      setError('Lütfen geçerli bir alış fiyatı girin (0\'dan büyük).');
      return;
    }

    addPortfolioAsset({
      symbol: formattedSymbol,
      amount: numAmount,
      buyPrice: numPrice,
    });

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
          <span className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <Plus className="w-4.5 h-4.5 stroke-[2]" />
          </span>
          <span>Varlık Girişi</span>
        </span>
      }
      subtitle="Aynı coin varsa ortalama maliyet (DCA) hesaplanır"
    >
      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 no-scrollbar">
          {/* Symbol Input with Autocomplete */}
          <div className="relative">
            <label htmlFor="add-asset-symbol" className="block text-xs font-medium text-slate-700 mb-1.5">
              Coin Sembolü (Binance)
            </label>
            <div className="relative flex items-center">
              <Search className="absolute left-3.5 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                id="add-asset-symbol"
                type="text"
                placeholder="Örn: BTC, ETH, SOL, PEPE..."
                value={symbol}
                onFocus={() => setIsDropdownOpen(true)}
                onChange={(e) => {
                  setSymbol(e.target.value);
                  setIsDropdownOpen(true);
                }}
                className="w-full min-h-11 pl-10 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 text-sm font-medium focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 uppercase"
              />
            </div>

            {/* Dropdown Suggestions */}
            {isDropdownOpen && filteredCoins.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg max-h-44 overflow-y-auto z-50 divide-y divide-slate-100 no-scrollbar">
                {filteredCoins.map((coin) => (
                  <button
                    key={coin.symbol}
                    type="button"
                    onClick={() => handleSelectCoin(coin)}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 text-left hover:bg-slate-50 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-slate-900 text-xs">{coin.baseAsset}</span>
                      <span className="text-[11px] text-slate-500">/USDT</span>
                    </div>
                    <span className="text-xs text-slate-700 font-semibold tabular-nums">
                      {formatCurrency(coin.price)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Amount Input */}
          <div>
            <label htmlFor="add-asset-amount" className="block text-xs font-medium text-slate-700 mb-1.5">
              Alınan Miktar (Adet)
            </label>
            <input
              id="add-asset-amount"
              type="number"
              step="any"
              placeholder="Örn: 0.25 veya 500"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full min-h-11 px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 text-sm font-semibold tabular-nums focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          {/* Buy Price Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="add-asset-price" className="block text-xs font-medium text-slate-700">
                Birim Alış Fiyatı (USD)
              </label>
              {(liveTicker || allCoins.some((c) => c.symbol === currentFormattedSymbol)) && (
                <button
                  type="button"
                  onClick={handleUseCurrentPrice}
                  className="text-[11px] text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 px-2 py-0.5 rounded-md flex items-center gap-1 font-semibold transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" /> Canlı Fiyatı Kullan
                </button>
              )}
            </div>
            <input
              id="add-asset-price"
              type="number"
              step="any"
              placeholder="Örn: 92000 veya 185.50"
              value={buyPrice}
              onChange={(e) => setBuyPrice(e.target.value)}
              className="w-full min-h-11 px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 text-sm font-semibold tabular-nums focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
            <p className="mt-1.5 text-[11px] font-medium text-slate-500 text-right tabular-nums">
              {enteredPriceUsd > 0 ? `≈ ${formatCurrency(enteredPriceUsd, 'TRY', tryRate)} karşılığı` : 'USD cinsinden girin'}
            </p>
          </div>

          {dcaPreview && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  DCA Önizleme
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  Toplam: {formatNumber(dcaPreview.newTotalAmount, 6)}
                </span>
              </div>
              <div className="flex items-center justify-between tabular-nums">
                <span className="text-slate-600 font-medium">Ort. Maliyet:</span>
                <span className="font-semibold text-slate-900">
                  {formatCurrency(dcaPreview.existingUnitUsd, 'USD', 1)} → {formatCurrency(dcaPreview.newAvgUsd, 'USD', 1)}
                </span>
              </div>
              {dcaPreview.breakEvenDeltaPct !== null && (
                <div className="flex items-center justify-between tabular-nums">
                  <span className="text-slate-600 font-medium">Başabaş Farkı:</span>
                  <span
                    className={`font-semibold ${
                      dcaPreview.breakEvenDeltaPct <= 0 ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {dcaPreview.breakEvenDeltaPct <= 0
                      ? `+%${Math.abs(dcaPreview.breakEvenDeltaPct).toFixed(1)} kârda`
                      : `+%${dcaPreview.breakEvenDeltaPct.toFixed(1)} gerekir`}
                  </span>
                </div>
              )}
            </div>
          )}

          {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}
        </div>

        {/* Sticky Bottom Action Bar */}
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
            <Check className="w-4 h-4 stroke-[2]" /> Portföye Kaydet
          </button>
        </div>
      </form>
    </Modal>
  );
};
