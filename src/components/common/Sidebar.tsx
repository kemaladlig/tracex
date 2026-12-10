import React, { useEffect, useState } from 'react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { NAV_ITEMS } from './navItems';
import { triggerHaptic } from '../../utils/haptics';
import { formatCurrency, formatPercentage } from '../../utils/formatters';
import { fetchFearGreed, type FearGreedSnapshot } from '../../services/onChainApi';

export const Sidebar: React.FC = () => {
  const activeTab = useCryptoStore((state) => state.activeTab);
  const setActiveTab = useCryptoStore((state) => state.setActiveTab);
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
    <aside className="hidden lg:flex fixed left-0 top-0 z-40 h-screen w-60 flex-col bg-white border-r border-slate-200">
      {/* Brand Header */}
      <div className="px-5 py-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-xs tracking-tight shadow-xs shrink-0">
            TX
          </div>
          <div>
            <div className="font-semibold text-slate-900 tracking-tight text-base leading-none">
              TraceX
            </div>
            <p className="text-[11px] text-slate-500 font-medium mt-1">
              Piyasa & Portföy
            </p>
          </div>
        </div>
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
                  ? 'bg-blue-50 text-blue-700 font-semibold'
                  : 'text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4.5 h-4.5 shrink-0 stroke-[1.75]" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Live Mini Widget: BTC + Fear & Greed */}
      <div className="mx-3 mb-3 p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl">
        <div className="flex items-center justify-between gap-1.5 mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            BTC / USDT
          </span>
          {btcTicker && (
            <span
              className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-md tabular-nums ${
                btcTicker.changePercent24h >= 0
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                  : 'bg-rose-50 text-rose-700 border border-rose-200/80'
              }`}
            >
              {formatPercentage(btcTicker.changePercent24h)}
            </span>
          )}
        </div>
        <div className="text-lg font-semibold text-slate-900 tabular-nums leading-none tracking-tight">
          {btcTicker ? formatCurrency(btcTicker.price, 'USD', 1) : '—'}
        </div>
        <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-200/70 text-[11px] font-medium text-slate-500">
          <span>Korku & Açgözlülük</span>
          <span className="font-semibold text-slate-900 tabular-nums" title={fng?.classification ?? undefined}>
            {fng ? fng.value : '—'}
          </span>
        </div>
      </div>

      {/* Status Footer */}
      <div className="px-4 py-3 border-t border-slate-100 flex items-center gap-2 text-xs font-medium text-slate-600">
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
        <span className="ml-auto bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded text-[11px] font-medium tabular-nums">
          1–4
        </span>
      </div>
    </aside>
  );
};
