import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Search, X, Check, ArrowUpRight, ArrowDownRight, Loader2 } from 'lucide-react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { fetchAllUsdtPairs } from '../../services/binanceApi';
import type { CoinSearchResult } from '../../services/binanceApi';
import { formatCurrency, formatPercentage } from '../../utils/formatters';
import { Modal } from '../common/Modal';

interface AddWatchlistModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AddWatchlistModal: React.FC<AddWatchlistModalProps> = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const [coins, setCoins] = useState<CoinSearchResult[]>([]);
  const [coinsLoaded, setCoinsLoaded] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const watchlist = useCryptoStore((state) => state.watchlist);
  const addToWatchlist = useCryptoStore((state) => state.addToWatchlist);

  useEffect(() => {
    if (!isOpen || coinsLoaded) return;

    let isMounted = true;
    fetchAllUsdtPairs().then((res) => {
      if (isMounted) {
        setCoins(res);
        setCoinsLoaded(true);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [isOpen, coinsLoaded]);

  const loading = isOpen && !coinsLoaded;

  const filteredCoins = useMemo(() => {
    const clean = query.trim().toUpperCase();
    if (!clean) {
      return coins.slice(0, 25);
    }
    return coins
      .filter((c) => c.baseAsset.includes(clean) || c.symbol.includes(clean))
      .slice(0, 50);
  }, [coins, query]);

  if (!isOpen) return null;

  const handleAdd = (symbolToAdd: string) => {
    if (watchlist.includes(symbolToAdd)) return;

    addToWatchlist(symbolToAdd);
    setNotification(`${symbolToAdd.replace('USDT', '')} takibe eklendi.`);
    setTimeout(() => setNotification(null), 2000);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Coin Ekle"
      subtitle="Binance 400+ spot paritesi"
      size="lg"
    >
      {/* Live Notification Banner */}
      {notification && (
        <div className="bg-emerald-50 dark:bg-emerald-950/60 border-b border-emerald-200 dark:border-emerald-800/70 px-5 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2 animate-feedback">
          <Check className="w-4 h-4 stroke-[2]" />
          <span>{notification}</span>
        </div>
      )}

      {/* Search Bar Input */}
      <div className="p-4 pb-3 shrink-0 border-b border-slate-100 dark:border-slate-800">
        <div className="relative flex items-center">
          <Search className="absolute left-3.5 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Coin veya sembol ara..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            aria-label="Coin veya sembol ara"
            className="w-full min-h-11 pl-10 pr-9 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 text-sm placeholder-slate-400 dark:placeholder-slate-500 uppercase shadow-2xs focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Aramayı temizle"
              className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[1.75]" />
            </button>
          )}
        </div>
      </div>

      {/* Coin List */}
      <div className="flex-1 overflow-y-auto px-4 py-2 divide-y divide-slate-100 dark:divide-slate-800 no-scrollbar">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-500 dark:text-slate-400 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600 dark:text-blue-400" />
            <span className="text-xs font-medium">Borsa listesi taranıyor...</span>
          </div>
        ) : filteredCoins.length > 0 ? (
          filteredCoins.map((coin) => {
            const isAdded = watchlist.includes(coin.symbol);
            const isPositive = coin.changePercent24h >= 0;

            return (
              <div
                key={coin.symbol}
                className="flex items-center justify-between py-3 px-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-xs font-semibold shrink-0">
                    {coin.baseAsset.substring(0, 3)}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm">{coin.baseAsset}</span>
                      <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                        USDT
                      </span>
                    </div>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatCurrency(coin.price)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex items-center gap-0.5 text-xs font-semibold px-2 py-0.5 rounded-md border tabular-nums ${
                      isPositive
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
                        : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {isPositive ? (
                      <ArrowUpRight className="w-3 h-3 stroke-[2]" />
                    ) : (
                      <ArrowDownRight className="w-3 h-3 stroke-[2]" />
                    )}
                    {formatPercentage(coin.changePercent24h)}
                  </div>

                  {isAdded ? (
                    <span className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400 text-xs font-semibold rounded-lg">
                      <Check className="w-3.5 h-3.5 stroke-[2]" /> Eklendi
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleAdd(coin.symbol)}
                      className="flex items-center gap-1 min-h-9 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer active:scale-[0.98]"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2]" /> Ekle
                    </button>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-center py-10 text-slate-500 dark:text-slate-400 text-xs">
            &quot;{query}&quot; ile eşleşen bir Binance USDT paritesi bulunamadı.
          </div>
        )}
      </div>
    </Modal>
  );
};
