import { useMemo, useState } from 'react';
import type { FC } from 'react';
import {
  Download,
  History,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
} from 'lucide-react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { useWalletDisplay } from '../../hooks/useWalletDisplay';
import { buildTransactionsCsv } from '../../utils/portfolioAnalytics';
import { cleanSymbol, formatDateTime, formatNumber } from '../../utils/formatters';
import type { PortfolioTransactionType } from '../../types/crypto';

type FilterType = 'all' | 'inflow' | 'sell' | 'adjust';

const TYPE_META: Record<
  PortfolioTransactionType,
  { label: string; badge: string }
> = {
  buy: {
    label: 'Alım',
    badge: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400',
  },
  dca: {
    label: 'DCA Alım',
    badge: 'bg-blue-50 dark:bg-blue-950/50 border-blue-200/80 dark:border-blue-800/70 text-blue-700 dark:text-blue-300',
  },
  sell: {
    label: 'Satış',
    badge: 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400',
  },
  edit: {
    label: 'Düzenleme',
    badge: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/70 text-amber-800 dark:text-amber-300',
  },
  import: {
    label: 'İçe Aktarım',
    badge: 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200/80 dark:border-indigo-800/70 text-indigo-700 dark:text-indigo-300',
  },
};

export const TransactionHistoryPanel: FC = () => {
  const transactions = useCryptoStore((state) => state.transactions);
  const removeTransaction = useCryptoStore((state) => state.removeTransaction);
  const clearTransactions = useCryptoStore((state) => state.clearTransactions);
  const hideBalances = useCryptoStore((state) => state.hideBalances);
  const { formatBalance, formatUsd } = useWalletDisplay();

  const [filter, setFilter] = useState<FilterType>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return transactions;
    if (filter === 'inflow') {
      return transactions.filter((tx) => tx.type === 'buy' || tx.type === 'dca');
    }
    if (filter === 'sell') {
      return transactions.filter((tx) => tx.type === 'sell');
    }
    return transactions.filter((tx) => tx.type === 'edit' || tx.type === 'import');
  }, [filter, transactions]);

  const handleExportCsv = () => {
    const csv = buildTransactionsCsv(transactions);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().split('T')[0];
    const link = document.createElement('a');
    link.href = url;
    link.download = `tracex-ledger-${dateStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleClearAll = () => {
    if (
      transactions.length > 0 &&
      window.confirm('Bu portföy grubundaki tüm işlem kayıtlarını temizlemek istediğinize emin misiniz?')
    ) {
      clearTransactions();
    }
  };

  return (
    <section className="forced-border-fallback rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs animate-tabEnter">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <History className="w-4.5 h-4.5 text-blue-600 dark:text-blue-400 stroke-[1.75]" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Otomatik İşlem Defteri ({transactions.length})
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Alım, DCA, satış, düzenleme ve toplu içe aktarımlar anlık kaydedilir
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {transactions.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 stroke-[1.75]" />
                <span>CSV İndir</span>
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1 min-h-9 px-2.5 py-1.5 rounded-lg border border-rose-200/80 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-xs font-semibold text-rose-700 dark:text-rose-400 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 stroke-[1.75]" />
                <span className="hidden sm:inline">Temizle</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filter Pills */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'all', label: 'Tümü' },
            { id: 'inflow', label: 'Alım & DCA' },
            { id: 'sell', label: 'Satışlar' },
            { id: 'adjust', label: 'Düzenleme & Aktarım' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-8 px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              filter === tab.id
                ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Entries */}
      {filtered.length === 0 ? (
        <div className="py-10 text-center">
          <RefreshCw className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600 mb-2 stroke-[1.75]" />
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {transactions.length === 0
              ? 'Henüz kayıtlı işlem yok. Bir varlık eklediğinizde veya sattığınızda defter burada oluşur.'
              : 'Bu filtrede işlem kaydı bulunamadı.'}
          </p>
        </div>
      ) : (
        <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.map((tx) => {
            const { base } = cleanSymbol(tx.symbol);
            const meta = TYPE_META[tx.type];
            const isPnlPos = (tx.realizedPnLUsd ?? 0) >= 0;

            return (
              <div
                key={tx.id}
                className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-xs tabular-nums"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold shrink-0 ${meta.badge}`}
                  >
                    {meta.label}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {base}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {hideBalances ? '••••' : formatNumber(tx.amount, 5)} · Birim {formatUsd(tx.priceUsd)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {formatDateTime(tx.timestamp)}
                      {tx.note ? ` · ${tx.note}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 ml-auto shrink-0">
                  <div className="text-right">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {hideBalances ? '••••••' : formatBalance(tx.totalUsd)}
                    </div>
                    {tx.realizedPnLUsd !== undefined && (
                      <div
                        className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${
                          isPnlPos
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {isPnlPos ? (
                          <ArrowUpRight className="w-3 h-3 stroke-[2]" />
                        ) : (
                          <ArrowDownRight className="w-3 h-3 stroke-[2]" />
                        )}
                        K/Z: {hideBalances ? '••••' : formatBalance(tx.realizedPnLUsd)}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => removeTransaction(tx.id)}
                    aria-label={`${base} işlem kaydını sil`}
                    title="Kaydı Sil"
                    className="min-h-9 min-w-9 p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5 stroke-[1.75]" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
