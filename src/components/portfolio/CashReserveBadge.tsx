import { WalletCards } from 'lucide-react';
import { useWalletDisplay } from '../../hooks/useWalletDisplay';

interface CashReserveBadgeProps {
  valueUsd: number;
  hideBalances: boolean;
}

export const CashReserveBadge = ({ valueUsd, hideBalances }: CashReserveBadgeProps) => {
  const { formatBalance, formatSecondary } = useWalletDisplay();

  return (
    <div className="mb-1 flex items-center justify-between gap-2 rounded-lg border border-sky-200/80 dark:border-sky-800/70 bg-sky-50/70 dark:bg-sky-950/40 px-3 py-2">
      <span className="flex min-w-0 items-center gap-2">
        <WalletCards className="h-3.5 w-3.5 shrink-0 text-sky-700 dark:text-sky-400 stroke-[1.75]" />
        <span className="text-[11px] font-semibold text-sky-900 dark:text-sky-300">Nakit Rezervi</span>
      </span>
      <span className="shrink-0 text-right tabular-nums">
        <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
          {hideBalances ? '••••' : formatBalance(valueUsd)}
        </span>
        <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {hideBalances ? '••' : formatSecondary(valueUsd)}
        </span>
      </span>
    </div>
  );
};
