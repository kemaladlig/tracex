import { useEffect, useState } from 'react';
import type { FC } from 'react';
import { CandlestickChart } from 'lucide-react';
import type { FuturesBasisRow } from '../../types/crypto';
import { fetchFuturesMatrix } from '../../services/analyticsEnhancementsApi';
import { useCryptoStore } from '../../store/useCryptoStore';
import { formatCurrency } from '../../utils/formatters';
import { AnalyticsCard, SourceFooter } from './AnalyticsPrimitives';

interface FuturesMatrixCardProps {
  refreshNonce?: number;
}

export const FuturesMatrixCard: FC<FuturesMatrixCardProps> = ({ refreshNonce = 0 }) => {
  const setSelectedCoinForChart = useCryptoStore((state) => state.setSelectedCoinForChart);
  const [rows, setRows] = useState<FuturesBasisRow[]>([]);
  const [updatedAt, setUpdatedAt] = useState<number>(0);
  const [isStale, setIsStale] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let alive = true;
    void fetchFuturesMatrix(refreshNonce > 0)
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
      eyebrow="Çoklu Varlık Vadeli Matris"
      title="Fonlama APR & Spot-Vadeli Baz Spread"
      icon={<CandlestickChart className="h-4 w-4 stroke-[1.75]" />}
      isStale={isStale}
      infoTitle="Baz (Basis) & Yıllıklandırılmış Fonlama"
      infoContent="Mark fiyatı ile Spot Endeks fiyatı arasındaki fark vadeli prim/iskontoyu (basis) gösterir. Yıllık APR = 8 saatlik fonlama × 3 × 365 olarak hesaplanır."
    >
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }, (_, idx) => (
            <div
              key={idx}
              className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800"
            />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
          Binance Futures prim verisi alınamadı.
        </p>
      ) : (
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3">Kontrat</th>
                <th className="py-2 px-2 text-right">Mark Fiyat</th>
                <th className="py-2 px-2 text-right">Baz Spread</th>
                <th className="py-2 px-2 text-right">8S Fonlama</th>
                <th className="py-2 pl-2 text-right">Yıllık APR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((row) => {
                const highFunding = Math.abs(row.fundingRatePercent) >= 0.03;
                return (
                  <tr
                    key={row.symbol}
                    onClick={() => setSelectedCoinForChart(row.symbol)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                    title={`${row.baseAsset} grafiğini aç`}
                  >
                    <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-slate-100">
                      {row.baseAsset}
                      <span className="ml-1 text-[10px] font-medium text-slate-400">PERP</span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-medium text-slate-800 dark:text-slate-200">
                      {formatCurrency(row.markPrice, 'USD', 1)}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right font-semibold ${
                        row.basisPercent > 0.05
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : row.basisPercent < -0.05
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {row.basisPercent >= 0 ? '+' : ''}
                      {row.basisPercent.toFixed(3)}%
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right font-semibold ${
                        highFunding
                          ? 'text-rose-700 dark:text-rose-400'
                          : row.fundingRatePercent >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {row.fundingRatePercent >= 0 ? '+' : ''}
                      {row.fundingRatePercent.toFixed(4)}%
                    </td>
                    <td className="py-2.5 pl-2 text-right font-semibold text-slate-900 dark:text-slate-100">
                      {row.annualizedApr >= 0 ? '+' : ''}
                      %{row.annualizedApr.toFixed(1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <SourceFooter
        source="Binance Futures · USDT-M Sürekli Kontratlar"
        updatedAt={updatedAt}
        isStale={isStale}
      />
    </AnalyticsCard>
  );
};
