import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  GripVertical,
  Star,
} from 'lucide-react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { cleanSymbol, formatCurrency, formatPercentage } from '../../utils/formatters';
import { triggerHaptic } from '../../utils/haptics';

interface MarketItemProps {
  symbol: string;
  index: number;
  /** Kept for API compatibility — no longer rendered inline (star-only rail). */
  onQuickAdd?: (symbol: string) => void;
  canReorder?: boolean;
  isDragging?: boolean;
  isDragOver?: boolean;
  /** Drag handlers receive the row index so the parent can pass ONE stable callback (React.memo-safe). */
  onDragStart?: (index: number, e: React.DragEvent) => void;
  onDragOver?: (index: number, e: React.DragEvent) => void;
  onDragLeave?: () => void;
  onDrop?: (index: number, e: React.DragEvent) => void;
  onDragEnd?: () => void;
  onTouchStartHandle?: (e: React.TouchEvent, index: number) => void;
}

const MarketItemInner: React.FC<MarketItemProps> = ({
  symbol,
  index,
  canReorder = false,
  isDragging = false,
  isDragOver = false,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onTouchStartHandle,
}) => {
  const ticker = useCryptoStore((state) => state.tickers[symbol]);
  const setSelectedCoinForChart = useCryptoStore((state) => state.setSelectedCoinForChart);
  const watchlist = useCryptoStore((state) => state.watchlist);
  const toggleWatchlist = useCryptoStore((state) => state.toggleWatchlist);
  const isFavorite = watchlist.includes(symbol);
  const isStale = !ticker || ticker.source === 'cache';

  const [flashClass, setFlashClass] = useState<string>('');
  const prevPriceRef = useRef<number | undefined>(ticker?.price);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const prev = prevPriceRef.current;
    const next = ticker?.price;
    prevPriceRef.current = next;
    if (next === undefined || prev === undefined || next === prev) return;
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    setFlashClass(next > prev ? 'flash-up' : 'flash-down');
    flashTimerRef.current = setTimeout(() => setFlashClass(''), 450);
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, [ticker?.price]);

  const { base, quote } = cleanSymbol(symbol);
  const isPositive = (ticker?.changePercent24h ?? 0) >= 0;

  const handleItemClick = () => {
    setSelectedCoinForChart(symbol);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleItemClick();
    }
  };

  const handleToggleFavorite = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic('light');
    toggleWatchlist(symbol);
  };

  return (
    <div
      onClick={handleItemClick}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`${base} grafiğini aç`}
      draggable={canReorder}
      onDragStart={(e) => onDragStart?.(index, e)}
      onDragOver={(e) => onDragOver?.(index, e)}
      onDragLeave={onDragLeave}
      onDrop={(e) => onDrop?.(index, e)}
      onDragEnd={onDragEnd}
      data-drag-index={index}
      className={`forced-border-fallback group grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2 min-h-16 px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none cursor-pointer transition-all duration-150 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-sm lg:hover:-translate-y-0.5 ${
        isDragging
          ? 'opacity-45 border-dashed border-blue-500 bg-blue-50/40 dark:bg-blue-950/30'
          : isDragOver
          ? 'bg-blue-50/40 dark:bg-blue-950/30 ring-2 ring-blue-500 ring-inset'
          : ''
      }`}
    >
      {/* Col 1: Grip (favorites reorder only) + avatar */}
      <div className="flex items-center gap-1">
        {canReorder && (
          <div
            onTouchStart={(e) => {
              e.stopPropagation();
              onTouchStartHandle?.(e, index);
            }}
            onClick={(e) => e.stopPropagation()}
            className="touch-none select-none cursor-grab active:cursor-grabbing p-1 -ml-1 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors shrink-0"
            title="Sıralamak için tutup sürükleyin"
            aria-hidden="true"
          >
            <GripVertical className="w-4 h-4 stroke-[1.75]" />
          </div>
        )}
        <div className="relative w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center font-semibold text-xs text-slate-800 dark:text-slate-200 shrink-0">
          {base.substring(0, 3)}
          {isStale && !isDragging && !isDragOver && (
            <span
              aria-hidden="true"
              title="Canlı veri bekleniyor"
              className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 ring-2 ring-white dark:ring-slate-900 animate-livePulse"
            />
          )}
        </div>
      </div>

      {/* Col 2: Symbol + volume (truncates, never pushes price) */}
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm sm:text-[15px] tracking-tight truncate">
            {base}
          </span>
          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded shrink-0">
            {quote}
          </span>
        </div>
        <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
          {ticker?.quoteVolume
            ? ticker.quoteVolume >= 1_000_000_000
              ? `Hacim $${(ticker.quoteVolume / 1_000_000_000).toFixed(2)}B`
              : ticker.quoteVolume >= 1_000_000
              ? `Hacim $${(ticker.quoteVolume / 1_000_000).toFixed(1)}M`
              : `Hacim $${Math.round(ticker.quoteVolume / 1_000)}K`
            : 'Canlı veri'}
        </div>
      </div>

      {/* Col 3: Price block, right aligned */}
      <div
        className={`shrink-0 text-right tabular-nums transition-opacity duration-500 ${
          isStale ? 'opacity-65 saturate-[.7]' : 'opacity-100'
        }`}
      >
        <div
          className={`font-semibold text-sm sm:text-[15px] text-slate-900 dark:text-slate-100 tracking-tight px-1 py-0.5 rounded-md ${flashClass}`}
        >
          {ticker ? (
            formatCurrency(ticker.price, 'USD', 1)
          ) : (
            <span className="text-xs text-slate-400 dark:text-slate-500">Yükleniyor...</span>
          )}
        </div>
        <div className="flex items-center justify-end mt-0.5">
          {ticker ? (
            <span
              className={`inline-flex items-center justify-center gap-0.5 text-[11px] sm:text-xs font-semibold px-1.5 py-0.5 rounded-md border ${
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
              {formatPercentage(ticker.changePercent24h)}
            </span>
          ) : (
            <span className="text-xs text-slate-400 dark:text-slate-500">--</span>
          )}
        </div>
      </div>

      {/* Col 4: Star toggle button */}
      <button
        type="button"
        onClick={handleToggleFavorite}
        title={isFavorite ? 'Favorilerden Çıkar' : 'Favorilere Ekle'}
        aria-label={isFavorite ? `${base} favorilerden çıkar` : `${base} favorilere ekle`}
        aria-pressed={isFavorite}
        className={`w-10 h-11 -mr-1 grid place-items-center rounded-lg transition-colors cursor-pointer shrink-0 ${
          isFavorite
            ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40'
            : 'text-slate-300 dark:text-slate-600 hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
      >
        <Star
          className={`w-5 h-5 transition-transform active:scale-110 ${
            isFavorite
              ? 'fill-amber-400 text-amber-400'
              : 'stroke-current stroke-[1.75]'
          }`}
        />
      </button>
    </div>
  );
};

export const MarketItem = React.memo(MarketItemInner);
