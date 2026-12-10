import React, { useEffect, useState } from 'react';
import { Calculator, Search } from 'lucide-react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { NAV_ITEMS } from './navItems';
import { BrandLogo } from './BrandLogo';
import { triggerHaptic } from '../../utils/haptics';
import { formatCurrency, formatPercentage } from '../../utils/formatters';
import { fetchFearGreed, type FearGreedSnapshot } from '../../services/onChainApi';

export const Sidebar: React.FC = () => {
  const activeTab = useCryptoStore((state) => state.activeTab);
  const setActiveTab = useCryptoStore((state) => state.setActiveTab);
  const openCommandPalette = useCryptoStore((state) => state.openCommandPalette);
  const openTradeCalculator = useCryptoStore((state) => state.openTradeCalculator);
  const connectionStatus = useCryptoStore((state) => state.connectionStatus);
  // Per-symbol selector — sidebar must not re-render on every whole-map WS flush
  const btcTicker = useCryptoStore((state) => state.tickers['BTCUSDT']);
  const [fng, setFng] = useState<FearGreedSnapshot | null>(null);

  useEffect(() => {
    let alive = true;
    fetchFearGreed().then((snapshot) => {
      if (alive && snapshot) setFng(snapshot);
    });
    return () => {
      alive = false;
    };
  }, []);

  const statusText =
    connectionStatus === 'connected'
      ? 'Canlı akış'
      : connectionStatus === 'connecting'
      ? 'Bağlanıyor'
      : 'Çevrimdışı';

  return (
    <aside className="hidden lg:flex fixed left-0 top-0 z-40 h-screen w-60 flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-colors">
      {/* Brand Header */}
      <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <BrandLogo className="w-9 h-9 rounded-lg shadow-xs shrink-0" />
          <div>
            <div className="font-semibold text-slate-900 dark:text-slate-100 tracking-tight text-base leading-none">
              TraceX
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
              Piyasa & Portföy
            </p>
          </div>
        </div>
      </div>

      {/* Quick Command Palette Trigger */}
      <div className="px-3 pt-3">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            openCommandPalette();
          }}
          className="flex items-center justify-between w-full min-h-10 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-slate-400 stroke-[1.75]" />
            <span>Hızlı Ara...</span>
          </span>
          <kbd className="px-1.5 py-0.5 text-[10px] font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-500 dark:text-slate-400">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Nav Items */}
      <nav aria-label="Ana gezinme" className="flex-1 flex flex-col gap-1 p-3 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              aria-current={isActive ? 'page' : undefined}
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActiveTab(item.id);
              }}
              className={`flex items-center gap-3 w-full min-h-11 px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
                isActive
                  ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 font-medium hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-4.5 h-4.5 shrink-0 stroke-[1.75]" />
              <span>{item.label}</span>
            </button>
          );
        })}

        <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            openTradeCalculator('BTCUSDT');
          }}
          className="flex items-center gap-3 w-full min-h-11 px-3 py-2 rounded-lg text-sm text-slate-600 dark:text-slate-400 font-medium hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
        >
          <Calculator className="w-4.5 h-4.5 shrink-0 text-blue-600 dark:text-blue-400 stroke-[1.75]" />
          <span>Risk & DCA Hesapla</span>
        </button>
      </nav>

      {/* Live Mini Widget: BTC + Fear & Greed */}
      <div className="mx-3 mb-3 p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 rounded-xl">
        <div className="flex items-center justify-between gap-1.5 mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            BTC / USDT
          </span>
          {btcTicker && (
            <span
              className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-md tabular-nums ${
                btcTicker.changePercent24h >= 0
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/30'
                  : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-500/30'
              }`}
            >
              {formatPercentage(btcTicker.changePercent24h)}
            </span>
          )}
        </div>
        <div className="text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums leading-none tracking-tight">
          {btcTicker ? formatCurrency(btcTicker.price, 'USD', 1) : '—'}
        </div>
        <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/80 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <span>Korku & Açgözlülük</span>
          <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums" title={fng?.classification ?? undefined}>
            {fng ? fng.value : '—'}
          </span>
        </div>
      </div>

      {/* Status Footer */}
      <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            connectionStatus === 'connected'
              ? 'bg-emerald-500 ring-2 ring-emerald-500/20 animate-livePulse'
              : connectionStatus === 'connecting'
              ? 'bg-amber-500 ring-2 ring-amber-500/20 animate-livePulse'
              : 'bg-rose-500 ring-2 ring-rose-500/20'
          }`}
        />
        <span>{statusText}</span>
        <span className="ml-auto bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded text-[11px] font-medium tabular-nums">
          1–4
        </span>
      </div>
    </aside>
  );
};
