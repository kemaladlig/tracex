import { useCallback } from 'react';
import { useCryptoStore } from '../store/useCryptoStore';
import type { Currency } from '../types/crypto';
import { formatCurrency } from '../utils/formatters';

export interface WalletDisplay {
  primaryCurrency: Currency;
  /** Holdings, balances, costs and recommendation amounts formatted in active primaryCurrency. */
  formatBalance: (valueUsd: number, decimals?: number) => string;
  /** Counterpart currency of formatBalance (USD when primary is TRY, TRY when primary is USD). */
  formatSecondary: (valueUsd: number, decimals?: number) => string;
  /** Individual crypto prices and technical levels are always shown in USD. */
  formatUsd: (valueUsd: number, decimals?: number) => string;
}

export const useWalletDisplay = (): WalletDisplay => {
  const tryRate = useCryptoStore((state) => state.tryRate);
  const displayCurrency = useCryptoStore((state) => state.displayCurrency);

  const formatBalance = useCallback(
    (valueUsd: number, decimals?: number) =>
      displayCurrency === 'USD'
        ? formatCurrency(valueUsd, 'USD', 1, decimals)
        : formatCurrency(valueUsd, 'TRY', tryRate, decimals),
    [displayCurrency, tryRate]
  );

  const formatSecondary = useCallback(
    (valueUsd: number, decimals?: number) =>
      displayCurrency === 'USD'
        ? formatCurrency(valueUsd, 'TRY', tryRate, decimals)
        : formatCurrency(valueUsd, 'USD', 1, decimals),
    [displayCurrency, tryRate]
  );

  const formatUsd = useCallback(
    (valueUsd: number, decimals?: number) => formatCurrency(valueUsd, 'USD', 1, decimals),
    []
  );

  return { primaryCurrency: displayCurrency, formatBalance, formatSecondary, formatUsd };
};
