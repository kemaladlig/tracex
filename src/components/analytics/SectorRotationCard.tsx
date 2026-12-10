import { useEffect, useState } from 'react';
import type { FC } from 'react';
import { ArrowDownRight, ArrowUpRight, Layers3 } from 'lucide-react';
import type { SectorRotationItem } from '../../types/crypto';
import { fetchSectorRotation } from '../../services/analyticsEnhancementsApi';
import { useCryptoStore } from '../../store/useCryptoStore';
import { AnalyticsCard, SourceFooter } from './AnalyticsPrimitives';

interface SectorRotationCardProps {
  refreshNonce?: number;
}

const formatCompactVolume = (volumeUsd: number): string => {
  if (volumeUsd >= 1_000_000_000) return `$${(volumeUsd / 1_000_000_000).toFixed(2)}B`;
  if (volumeUsd >= 1_000_000) return `$${(volumeUsd / 1_000_000).toFixed(0)}M`;
  return `$${Math.round(volumeUsd / 1_000)}K`;
};

export const SectorRotationCard: FC<SectorRotationCardProps> = ({ refreshNonce = 0 }) => {
  const setSelectedCoinForChart = useCryptoStore((state) => state.setSelectedCoinForChart);
  const [sectors, setSectors] = useState<SectorRotationItem[]>([]);
  const [updatedAt, setUpdatedAt] = useState<number>(0);
  const [isStale, setIsStale] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let alive = true;
    void fetchSectorRotation(refreshNonce > 0)
      .then((res) => {
        if (!alive) return;
        setSectors(res.sectors);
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

  const leadingSector = sectors[0];

  return (
    <AnalyticsCard
      eyebrow="Sermaye Akışı"
      title="Sektör Rotasyon Matrisi"
      icon={<Layers3 className="h-4 w-4 stroke-[1.75]" />}
      isStale={isStale}
      action={
        leadingSector ? (
          <span className="rounded-full border border-blue-200/80 dark:border-blue-800/70 bg-blue-50 dark:bg-blue-950/60 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:text-blue-300">
            Lider: {leadingSector.label}
          </span>
        ) : undefined
      }
      infoTitle="Sektör Rotasyonu"
      infoContent="Layer 1, Layer 2, Yapay Zeka, DeFi ve Meme kategorilerindeki 24 saatlik hacim ağırlıklı ortalama performansı ve yükselen coin genişliğini karşılaştırır."
    >
      {isLoading ? (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }, (_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60"
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {sectors.map((sector) => {
            const isPositive = sector.weightedChange24h >= 0;
            return (
              <div
                key={sector.id}
                className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-3.5 flex flex-col justify-between tabular-nums"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {sector.label}
                    </span>
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${
                        isPositive
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400'
                          : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70 text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {isPositive ? (
                        <ArrowUpRight className="h-3 w-3 stroke-[2]" />
                      ) : (
                        <ArrowDownRight className="h-3 w-3 stroke-[2]" />
                      )}
                      {sector.weightedChange24h >= 0 ? '+' : ''}
                      {sector.weightedChange24h.toFixed(2)}%
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Genişlik</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {sector.advancingCount}/{sector.totalCount} (%{sector.breadthPercent})
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700">
                    <div
                      className={`h-full rounded-full ${isPositive ? 'bg-emerald-500' : 'bg-rose-500'}`}
                      style={{ width: `${Math.max(4, sector.breadthPercent)}%` }}
                    />
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400 truncate">
                    Hacim: <strong className="text-slate-800 dark:text-slate-200">{formatCompactVolume(sector.totalVolumeUsd)}</strong>
                  </span>
                  {sector.leaderSymbol !== '-' && (
                    <button
                      type="button"
                      onClick={() => setSelectedCoinForChart(`${sector.leaderSymbol}USDT`)}
                      className="text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer shrink-0"
                      title={`${sector.leaderSymbol} grafiğini aç`}
                    >
                      {sector.leaderSymbol} {sector.leaderChange24h >= 0 ? '+' : ''}
                      {sector.leaderChange24h.toFixed(1)}%
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <SourceFooter
        source="Binance Spot · 24S Hacim Ağırlıklı Sektör Sepeti"
        updatedAt={updatedAt}
        isStale={isStale}
      />
    </AnalyticsCard>
  );
};
