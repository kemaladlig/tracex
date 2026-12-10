import { useEffect, useState } from 'react';
import type { FC } from 'react';
import { Radar } from 'lucide-react';
import type { TechnicalScreenerRow } from '../../types/crypto';
import { fetchTechnicalScreener } from '../../services/analyticsEnhancementsApi';
import { useCryptoStore } from '../../store/useCryptoStore';
import { formatCurrency } from '../../utils/formatters';
import { AnalyticsCard, SourceFooter } from './AnalyticsPrimitives';

interface TechnicalScreenerCardProps {
  refreshNonce?: number;
}

const SIGNAL_STYLES: Record<TechnicalScreenerRow['signal'], string> = {
  bullish: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400',
  neutral: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/70 text-amber-800 dark:text-amber-300',
  bearish: 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400',
};

export const TechnicalScreenerCard: FC<TechnicalScreenerCardProps> = ({ refreshNonce = 0 }) => {
  const setSelectedCoinForChart = useCryptoStore((state) => state.setSelectedCoinForChart);
  const [rows, setRows] = useState<TechnicalScreenerRow[]>([]);
  const [updatedAt, setUpdatedAt] = useState<number>(0);
  const [isStale, setIsStale] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let alive = true;
    void fetchTechnicalScreener(refreshNonce > 0)
      .then((res) => {
        if (!alive) return;
        setRows(res.rows);
        setUpdatedAt(res.updatedAt);
        setIsStale(res.isStale);
        setIsLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setIsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [refreshNonce]);

  return (
    <AnalyticsCard
      eyebrow="Çoklu Coin Tarayıcı"
      title="Ana Piyasa Teknik Sinyal Matrisi (1G)"
      icon={<Radar className="h-4 w-4 stroke-[1.75]" />}
      isStale={isStale}
      infoTitle="Çoklu Teknik Tarama"
      infoContent="Majör kripto varlıkların günlük RSI 14, 20G SMA mesafesi, MACD histogramı ve 7G/30G getirilerini tek tabloda kıyaslar. Satıra dokunarak etkileşimli grafiği açabilirsiniz."
    >
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }, (_, idx) => (
            <div
              key={idx}
              className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800"
            />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
          Teknik tarama verisi alınamadı.
        </p>
      ) : (
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3">Varlık</th>
                <th className="py-2 px-2 text-right">Fiyat</th>
                <th className="py-2 px-2 text-right">RSI 14</th>
                <th className="py-2 px-2 text-right">20G SMA Fark</th>
                <th className="py-2 px-2 text-right">7G / 30G</th>
                <th className="py-2 pl-2 text-right">Yapı</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((row) => (
                <tr
                  key={row.symbol}
                  onClick={() => setSelectedCoinForChart(row.symbol)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                  title={`${row.baseAsset} grafiğini aç`}
                >
                  <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-slate-100">
                    {row.baseAsset}
                  </td>
                  <td className="py-2.5 px-2 text-right font-medium text-slate-800 dark:text-slate-200">
                    {formatCurrency(row.price, 'USD', 1)}
                  </td>
                  <td
                    className={`py-2.5 px-2 text-right font-semibold ${
                      row.rsi14 >= 70
                        ? 'text-rose-700 dark:text-rose-400'
                        : row.rsi14 <= 32
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {row.rsi14.toFixed(1)}
                  </td>
                  <td
                    className={`py-2.5 px-2 text-right font-semibold ${
                      row.distSma20Pct >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {row.distSma20Pct >= 0 ? '+' : ''}
                    {row.distSma20Pct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-2 text-right text-[11px] font-medium">
                    <span
                      className={
                        (row.return7d ?? 0) >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }
                    >
                      {row.return7d !== null ? `${row.return7d >= 0 ? '+' : ''}${row.return7d.toFixed(1)}%` : '—'}
                    </span>
                    <span className="mx-1 text-slate-300 dark:text-slate-600">/</span>
                    <span
                      className={
                        (row.return30d ?? 0) >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }
                    >
                      {row.return30d !== null ? `${row.return30d >= 0 ? '+' : ''}${row.return30d.toFixed(1)}%` : '—'}
                    </span>
                  </td>
                  <td className="py-2.5 pl-2 text-right">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${SIGNAL_STYLES[row.signal]}`}
                    >
                      {row.signalLabel}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <SourceFooter
        source="Binance Spot · Günlük Kapanış Taraması"
        updatedAt={updatedAt}
        isStale={isStale}
      />
    </AnalyticsCard>
  );
};
