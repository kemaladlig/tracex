import React, { useEffect } from 'react';
import { BellRing, TrendingDown, TrendingUp, X } from 'lucide-react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { cleanSymbol, formatCurrency } from '../../utils/formatters';
import { triggerHaptic } from '../../utils/haptics';

const AUTO_DISMISS_MS = 10_000;

export const PriceAlertToast: React.FC = () => {
  const recentTriggeredAlerts = useCryptoStore((state) => state.recentTriggeredAlerts);
  const dismissTriggeredAlert = useCryptoStore((state) => state.dismissTriggeredAlert);
  const setSelectedCoinForChart = useCryptoStore((state) => state.setSelectedCoinForChart);

  useEffect(() => {
    if (recentTriggeredAlerts.length === 0) return;
    const timers = recentTriggeredAlerts.map((alert) =>
      window.setTimeout(() => {
        dismissTriggeredAlert(alert.id);
      }, AUTO_DISMISS_MS)
    );
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
    };
  }, [recentTriggeredAlerts, dismissTriggeredAlert]);

  if (recentTriggeredAlerts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-16 left-3 right-3 mx-auto max-w-md z-40 space-y-2 pointer-events-none lg:left-auto lg:right-6 lg:mx-0 lg:w-96"
    >
      {recentTriggeredAlerts.map((alert) => {
        const { base } = cleanSymbol(alert.symbol);
        const isAbove = alert.condition === 'above';

        return (
          <div
            key={alert.id}
            className="forced-border-fallback pointer-events-auto flex items-center justify-between gap-2.5 p-3 bg-white border border-slate-200 rounded-xl shadow-lg ring-1 ring-slate-900/5 animate-feedback"
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setSelectedCoinForChart(alert.symbol);
                dismissTriggeredAlert(alert.id);
              }}
              className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
            >
              <span
                className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                  isAbove
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {isAbove ? (
                  <TrendingUp className="w-4 h-4 stroke-[1.75]" />
                ) : (
                  <TrendingDown className="w-4 h-4 stroke-[1.75]" />
                )}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-600">
                  <BellRing className="w-3 h-3 shrink-0" />
                  <span>Fiyat Alarmı Tetiklendi</span>
                </div>
                <p className="text-sm font-semibold text-slate-900 truncate tabular-nums">
                  {base} {isAbove ? '≥' : '≤'} {formatCurrency(alert.targetPrice, 'USD', 1)}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => dismissTriggeredAlert(alert.id)}
              aria-label="Alarm bildirimini kapat"
              className="min-h-10 min-w-10 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4 stroke-[1.75]" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
