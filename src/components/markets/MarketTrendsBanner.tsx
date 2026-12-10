import React, { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Flame } from 'lucide-react';
import { fetchAllUsdtPairs } from '../../services/binanceApi';
import type { CoinSearchResult } from '../../services/binanceApi';
import { useCryptoStore } from '../../store/useCryptoStore';
import { formatCurrency, formatPercentage } from '../../utils/formatters';

interface MarketTrendsBannerProps {
  refreshNonce?: number;
}

export const MarketTrendsBanner: React.FC<MarketTrendsBannerProps> = ({ refreshNonce = 0 }) => {
  const [gainers, setGainers] = useState<CoinSearchResult[]>([]);
  const [losers, setLosers] = useState<CoinSearchResult[]>([]);
  const [activeTrend, setActiveTrend] = useState<'gainers' | 'losers'>('gainers');
  const [isLoading, setIsLoading] = useState(true);

  const setSelectedCoinForChart = useCryptoStore((state) => state.setSelectedCoinForChart);
  const addToWatchlist = useCryptoStore((state) => state.addToWatchlist);

  useEffect(() => {
    let isMounted = true;

    fetchAllUsdtPairs(refreshNonce > 0).then((coins) => {
      if (!isMounted) return;

      const activeCoins = coins.filter((c) => c.quoteVolume > 50000);

      const sortedGainers = [...activeCoins]
        .sort((a, b) => b.changePercent24h - a.changePercent24h)
        .slice(0, 6);

      const sortedLosers = [...activeCoins]
        .sort((a, b) => a.changePercent24h - b.changePercent24h)
        .slice(0, 6);

      setGainers(sortedGainers);
      setLosers(sortedLosers);
      setIsLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [refreshNonce]);

  const items = activeTrend === 'gainers' ? gainers : losers;

  const handleCardClick = (coin: CoinSearchResult) => {
    addToWatchlist(coin.symbol);
    setSelectedCoinForChart(coin.symbol);
  };

  return (
    <div className="forced-border-fallback p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs mt-1">
      {/* Header Tabs */}
      <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800 mb-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
          <Flame className="w-4 h-4 text-blue-600 dark:text-blue-400 stroke-[1.75]" />
          <span>24S Piyasa Bülteni</span>
        </div>

        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg" role="tablist" aria-label="Trend yönü">
          <button
            type="button"
            role="tab"
            aria-selected={activeTrend === 'gainers'}
            onClick={() => setActiveTrend('gainers')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
              activeTrend === 'gainers'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Yükselenler
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTrend === 'losers'}
            onClick={() => setActiveTrend('losers')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
              activeTrend === 'losers'
                ? 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Düşenler
          </button>
        </div>
      </div>

      {/* Horizontal Scroll Cards */}
      {isLoading ? (
        <div className="py-4 text-center text-xs text-slate-500 dark:text-slate-400 animate-pulse">
          Borsa verileri taranıyor...
        </div>
      ) : (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5 md:grid md:grid-cols-3 lg:grid-cols-6 md:overflow-visible">
          {items.map((coin) => {
            const isPositive = coin.changePercent24h >= 0;
            return (
              <button
                key={coin.symbol}
                type="button"
                onClick={() => handleCardClick(coin)}
                className="shrink-0 w-36 md:w-auto p-2.5 bg-slate-50/80 dark:bg-slate-800/70 hover:bg-slate-100/80 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/80 rounded-lg text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="font-semibold text-xs text-slate-900 dark:text-slate-100 truncate">
                    {coin.baseAsset}
                  </span>
                  <span
                    className={`inline-flex items-center shrink-0 text-[11px] font-semibold tabular-nums ${
                      isPositive ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {isPositive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                    {formatPercentage(coin.changePercent24h)}
                  </span>
                </div>
                <div className="font-medium text-xs text-slate-600 dark:text-slate-400 tabular-nums truncate">
                  {formatCurrency(coin.price, 'USD', 1)}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
