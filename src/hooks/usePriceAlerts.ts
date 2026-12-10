import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useCryptoStore } from '../store/useCryptoStore';
import { cleanSymbol, formatCurrency } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';

/**
 * Monitors untriggered price alerts against live WebSocket/REST ticker prices
 * and fires haptic, in-app toast, and optional browser notifications.
 */
export const usePriceAlerts = () => {
  const priceAlerts = useCryptoStore((state) => state.priceAlerts);
  const triggerPriceAlerts = useCryptoStore((state) => state.triggerPriceAlerts);

  const livePrices = useCryptoStore(
    useShallow((state) => {
      const prices: Record<string, number | undefined> = {};
      for (const alert of state.priceAlerts) {
        if (alert.triggeredAt) continue;
        const ticker = state.tickers[alert.symbol];
        if (ticker && ticker.source !== 'cache' && ticker.price > 0) {
          prices[alert.symbol] = ticker.price;
        }
      }
      return prices;
    })
  );

  useEffect(() => {
    const matched = priceAlerts.filter((alert) => {
      if (alert.triggeredAt) return false;
      const price = livePrices[alert.symbol];
      if (!price || price <= 0) return false;
      return alert.condition === 'above' ? price >= alert.targetPrice : price <= alert.targetPrice;
    });

    if (matched.length === 0) return;

    triggerPriceAlerts(matched.map((alert) => alert.id));
    triggerHaptic('success');

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      for (const alert of matched) {
        const { base } = cleanSymbol(alert.symbol);
        const dirLabel = alert.condition === 'above' ? 'üzerine çıktı' : 'altına indi';
        try {
          new Notification(`TraceX Alarm: ${base}`, {
            body: `${base} ${formatCurrency(alert.targetPrice, 'USD', 1)} hedefinin ${dirLabel}.`,
            icon: '/icon.png',
          });
        } catch {
          // Ignore environments blocking constructor-based Notification
        }
      }
    }
  }, [livePrices, priceAlerts, triggerPriceAlerts]);
};
