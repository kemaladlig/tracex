import React, { useEffect, useState } from 'react';
import { WifiOff, Wifi } from 'lucide-react';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';

export const OfflineBanner: React.FC = () => {
  const { isOnline, reconnectNonce } = useNetworkStatus();
  const [dismissedNonce, setDismissedNonce] = useState(0);

  // Derived visibility: no sync setState in effects — hide runs purely from the timeout callback
  const showRestored = isOnline && reconnectNonce > 0 && reconnectNonce !== dismissedNonce;

  useEffect(() => {
    if (!showRestored) return;
    const timer = setTimeout(() => setDismissedNonce(reconnectNonce), 3500);
    return () => clearTimeout(timer);
  }, [showRestored, reconnectNonce]);

  if (!isOnline) {
    return (
      <div role="status" className="w-full bg-slate-900 dark:bg-slate-950 text-slate-100 border-b border-slate-800 dark:border-slate-800/80 px-4 py-2 text-xs flex items-center justify-between gap-2 animate-feedback">
        <div className="flex items-center gap-2 font-semibold">
          <WifiOff className="w-3.5 h-3.5 text-amber-400 stroke-[1.75]" />
          <span>Bağlantı Kesildi</span>
        </div>
        <span className="text-[11px] text-slate-300">
          Önbellekteki son fiyatlar gösteriliyor
        </span>
      </div>
    );
  }

  if (showRestored) {
    return (
      <div role="status" className="w-full bg-emerald-600 text-white px-4 py-2 text-xs flex items-center justify-between gap-2 animate-feedback">
        <div className="flex items-center gap-2 font-semibold">
          <Wifi className="w-3.5 h-3.5 text-emerald-100 stroke-[1.75]" />
          <span>Bağlantı Yenilendi</span>
        </div>
        <span className="text-[11px] text-emerald-50">
          Canlı veri akışı senkronize edildi
        </span>
      </div>
    );
  }

  return null;
};
