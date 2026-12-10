import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  LineChart,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { fetchAllUsdtPairs, type CoinSearchResult } from '../../services/binanceApi';
import { cleanSymbol, formatCurrency } from '../../utils/formatters';
import { triggerHaptic } from '../../utils/haptics';
import { Modal } from './Modal';

interface PriceAlertsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSymbol?: string;
}

const formatPresetTarget = (price: number): string => {
  if (!Number.isFinite(price) || price <= 0) return '';
  if (price >= 1000) return String(Math.round(price));
  if (price >= 1) return price.toFixed(2);
  return price.toPrecision(4);
};

export const PriceAlertsModal: React.FC<PriceAlertsModalProps> = ({
  isOpen,
  onClose,
  initialSymbol = '',
}) => {
  const [symbolInput, setSymbolInput] = useState<string>(() =>
    initialSymbol ? cleanSymbol(initialSymbol).base : 'BTC'
  );
  const [targetPriceInput, setTargetPriceInput] = useState<string>('');
  const [condition, setCondition] = useState<'above' | 'below'>('above');
  const [hasManualCondition, setHasManualCondition] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [allCoins, setAllCoins] = useState<CoinSearchResult[]>([]);
  const [error, setError] = useState('');
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const tickers = useCryptoStore((state) => state.tickers);
  const priceAlerts = useCryptoStore((state) => state.priceAlerts);
  const addPriceAlert = useCryptoStore((state) => state.addPriceAlert);
  const removePriceAlert = useCryptoStore((state) => state.removePriceAlert);
  const clearTriggeredAlerts = useCryptoStore((state) => state.clearTriggeredAlerts);
  const setSelectedCoinForChart = useCryptoStore((state) => state.setSelectedCoinForChart);

  useEffect(() => {
    if (!isOpen) return;
    let alive = true;
    fetchAllUsdtPairs().then((coins) => {
      if (alive) setAllCoins(coins);
    });
    return () => {
      alive = false;
    };
  }, [isOpen]);

  const formattedSymbol = useMemo(() => {
    let s = symbolInput.trim().toUpperCase();
    if (s && !s.endsWith('USDT') && !s.endsWith('BUSD')) {
      s = `${s}USDT`;
    }
    return s;
  }, [symbolInput]);

  const livePrice =
    tickers[formattedSymbol]?.price ??
    allCoins.find((c) => c.symbol === formattedSymbol)?.price ??
    0;

  const filteredCoins = useMemo(() => {
    const q = symbolInput.trim().toUpperCase();
    if (!q) return allCoins.slice(0, 12);
    return allCoins
      .filter((c) => c.baseAsset.includes(q) || c.symbol.includes(q))
      .slice(0, 12);
  }, [allCoins, symbolInput]);

  const activeAlerts = useMemo(
    () => priceAlerts.filter((a) => !a.triggeredAt),
    [priceAlerts]
  );
  const triggeredAlerts = useMemo(
    () => priceAlerts.filter((a) => Boolean(a.triggeredAt)),
    [priceAlerts]
  );

  if (!isOpen) return null;

  const handleTargetChange = (val: string) => {
    setTargetPriceInput(val);
    setError('');
    const parsed = parseFloat(val);
    if (!hasManualCondition && Number.isFinite(parsed) && parsed > 0 && livePrice > 0) {
      setCondition(parsed >= livePrice ? 'above' : 'below');
    }
  };

  const handleApplyPreset = (pct: number) => {
    if (livePrice <= 0) return;
    triggerHaptic('light');
    const nextPrice = livePrice * (1 + pct / 100);
    setTargetPriceInput(formatPresetTarget(nextPrice));
    setCondition(pct >= 0 ? 'above' : 'below');
    setHasManualCondition(false);
    setError('');
  };

  const handleRequestNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
    } catch {
      // Ignore environments rejecting permission requests
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formattedSymbol) {
      setError('Lütfen bir coin sembolü girin.');
      return;
    }
    const target = parseFloat(targetPriceInput);
    if (!Number.isFinite(target) || target <= 0) {
      setError('Lütfen 0\'dan büyük bir hedef fiyat (USD) girin.');
      return;
    }

    addPriceAlert(formattedSymbol, target, condition);
    triggerHaptic('medium');
    setTargetPriceInput('');
    setHasManualCondition(false);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      variant="sheet"
      title={
        <span className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-500/15 border border-blue-100 dark:border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4 stroke-[1.75]" />
          </span>
          <span>Fiyat Alarmları ({activeAlerts.length})</span>
        </span>
      }
      subtitle="Canlı WebSocket akışı ile anlık hedef takibi"
    >
      <div className="flex-1 overflow-y-auto p-5 space-y-5 no-scrollbar">
        {notifPermission === 'default' && (
          <div className="p-3 bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/30 rounded-xl flex items-center justify-between gap-3">
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300 leading-snug">
              Tarayıcı bildirimlerini açarak uygulama arka plandayken de uyarı alabilirsiniz.
            </div>
            <button
              type="button"
              onClick={handleRequestNotifications}
              className="shrink-0 min-h-9 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer active:scale-[0.98]"
            >
              İzin Ver
            </button>
          </div>
        )}

        {/* New Alert Form */}
        <form
          onSubmit={handleSubmit}
          className="p-4 bg-slate-50/70 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl space-y-3.5"
        >
          <div className="relative">
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="alert-symbol-input" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Coin Sembolü
              </label>
              {livePrice > 0 && (
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                  Canlı: <strong className="text-slate-900 dark:text-slate-100">{formatCurrency(livePrice, 'USD', 1)}</strong>
                </span>
              )}
            </div>
            <div className="relative flex items-center">
              <Search className="absolute left-3 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                id="alert-symbol-input"
                type="text"
                value={symbolInput}
                onFocus={() => setIsDropdownOpen(true)}
                onChange={(e) => {
                  setSymbolInput(e.target.value);
                  setIsDropdownOpen(true);
                  setError('');
                }}
                placeholder="BTC, ETH, SOL..."
                className="w-full min-h-11 pl-9 pr-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-medium text-slate-900 dark:text-slate-100 uppercase focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            {isDropdownOpen && filteredCoins.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg max-h-44 overflow-y-auto z-30 divide-y divide-slate-100 dark:divide-slate-800 no-scrollbar">
                {filteredCoins.map((coin) => (
                  <button
                    key={coin.symbol}
                    type="button"
                    onClick={() => {
                      setSymbolInput(coin.baseAsset);
                      setIsDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer text-xs transition-colors"
                  >
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{coin.baseAsset}/USDT</span>
                    <span className="font-medium text-slate-600 dark:text-slate-300 tabular-nums">{formatCurrency(coin.price, 'USD', 1)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setCondition('above');
                setHasManualCondition(true);
              }}
              aria-pressed={condition === 'above'}
              className={`min-h-11 flex items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                condition === 'above'
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 shadow-2xs'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 stroke-[1.75]" />
              Üstüne Çıkınca
            </button>
            <button
              type="button"
              onClick={() => {
                setCondition('below');
                setHasManualCondition(true);
              }}
              aria-pressed={condition === 'below'}
              className={`min-h-11 flex items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                condition === 'below'
                  ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/40 text-rose-800 dark:text-rose-300 shadow-2xs'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <TrendingDown className="w-3.5 h-3.5 stroke-[1.75]" />
              Altına İnince
            </button>
          </div>

          <div>
            <label htmlFor="alert-target-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Hedef Fiyat (USD)
            </label>
            <input
              id="alert-target-input"
              type="number"
              step="any"
              value={targetPriceInput}
              onChange={(e) => handleTargetChange(e.target.value)}
              placeholder={livePrice > 0 ? formatPresetTarget(livePrice) : 'Örn: 100000'}
              className="w-full min-h-11 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
            {livePrice > 0 && (
              <div className="grid grid-cols-4 gap-1.5 mt-2">
                {[-5, -2, 2, 5].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handleApplyPreset(pct)}
                    className={`min-h-9 py-1.5 rounded-lg border text-xs font-semibold tabular-nums cursor-pointer transition-colors active:scale-[0.98] ${
                      pct < 0
                        ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:border-rose-200 dark:hover:border-rose-500/30 text-rose-700 dark:text-rose-300'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 hover:border-emerald-200 dark:hover:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {pct > 0 ? `+${pct}%` : `${pct}%`}
                  </button>
                ))}
              </div>
            )}
          </div>

          {error && <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{error}</p>}

          <button
            type="submit"
            className="w-full min-h-11 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 active:scale-[0.98]"
          >
            <Check className="w-4 h-4 stroke-[2]" /> Alarm Kur
          </button>
        </form>

        {/* Active Alerts */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
            Aktif Alarmlar ({activeAlerts.length})
          </h3>
          {activeAlerts.length === 0 ? (
            <div className="p-5 bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-center text-xs text-slate-500 dark:text-slate-400">
              Henüz aktif fiyat alarmı bulunmuyor.
            </div>
          ) : (
            <div className="space-y-2">
              {activeAlerts.map((alert) => {
                const { base } = cleanSymbol(alert.symbol);
                const spot = tickers[alert.symbol]?.price ?? 0;
                const diffPct = spot > 0 ? ((alert.targetPrice - spot) / spot) * 100 : null;
                const isAbove = alert.condition === 'above';

                return (
                  <div
                    key={alert.id}
                    className="p-3 bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xs flex items-center justify-between gap-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCoinForChart(alert.symbol);
                        onClose();
                      }}
                      className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                    >
                      <span
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                          isAbove
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {isAbove ? (
                          <TrendingUp className="w-4 h-4 stroke-[1.75]" />
                        ) : (
                          <TrendingDown className="w-4 h-4 stroke-[1.75]" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{base}</span>
                          <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">
                            {isAbove ? '≥' : '≤'} {formatCurrency(alert.targetPrice, 'USD', 1)}
                          </span>
                        </div>
                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                          {spot > 0
                            ? `Şu an: ${formatCurrency(spot, 'USD', 1)} (${diffPct !== null ? `${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(1)}%` : ''})`
                            : 'Canlı fiyat bekleniyor'}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCoinForChart(alert.symbol);
                        onClose();
                      }}
                      title="Grafiği Aç"
                      aria-label={`${base} grafiğini aç`}
                      className="min-h-10 min-w-10 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                    >
                      <LineChart className="w-4 h-4 stroke-[1.75]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => removePriceAlert(alert.id)}
                      title="Alarmı Sil"
                      aria-label={`${base} alarmını sil`}
                      className="min-h-10 min-w-10 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:border-rose-200 dark:hover:border-rose-500/30 text-rose-600 dark:text-rose-400 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4 stroke-[1.75]" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Triggered History */}
        {triggeredAlerts.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <BellRing className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 stroke-[1.75]" />
                Tetiklenenler ({triggeredAlerts.length})
              </h3>
              <button
                type="button"
                onClick={clearTriggeredAlerts}
                className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
              >
                Temizle
              </button>
            </div>
            <div className="space-y-1.5">
              {triggeredAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 rounded-lg flex items-center justify-between text-xs"
                >
                  <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                    {cleanSymbol(alert.symbol).base} {alert.condition === 'above' ? '≥' : '≤'}{' '}
                    {formatCurrency(alert.targetPrice, 'USD', 1)}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                    {alert.triggeredAt
                      ? new Date(alert.triggeredAt).toLocaleTimeString('tr-TR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
