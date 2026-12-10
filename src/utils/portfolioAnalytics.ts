import type { PortfolioTransaction } from '../types/crypto';
import type { PortfolioValuationSummary } from './portfolioValuation';
import { isStableAsset, parseTradingPair } from './portfolioValuation';

export type ConcentrationLevel = 'balanced' | 'moderate' | 'concentrated';

export interface StressScenario {
  shockPercent: number;
  label: string;
  projectedValueUsd: number;
  deltaUsd: number;
}

export interface PortfolioRiskMetrics {
  hhi: number;
  effectiveAssetCount: number;
  diversificationScore: number;
  topAssetSymbol: string | null;
  topAssetWeightPercent: number;
  top3WeightPercent: number;
  stablecoinRatioPercent: number;
  riskyExposurePercent: number;
  concentrationLevel: ConcentrationLevel;
  concentrationLabel: string;
  stressScenarios: StressScenario[];
}

export interface RebalanceItem {
  symbol: string;
  baseAsset: string;
  currentValueUsd: number;
  currentWeightPercent: number;
  targetWeightPercent: number;
  driftPercent: number;
  deltaUsd: number;
  action: 'buy' | 'sell' | 'hold';
  suggestedQuantity: number;
}

export interface RebalancePlan {
  items: RebalanceItem[];
  totalTargetWeightPercent: number;
  totalBuyUsd: number;
  totalSellUsd: number;
  isTargetSumValid: boolean;
}

const STRESS_SHOCKS = [-10, -25, -40, 25, 50] as const;

export const computePortfolioRiskMetrics = (
  valuation: PortfolioValuationSummary
): PortfolioRiskMetrics => {
  const totalValueUsd = valuation.totalValueUsd;
  if (totalValueUsd <= 0 || valuation.positions.length === 0) {
    return {
      hhi: 0,
      effectiveAssetCount: 0,
      diversificationScore: 0,
      topAssetSymbol: null,
      topAssetWeightPercent: 0,
      top3WeightPercent: 0,
      stablecoinRatioPercent: 0,
      riskyExposurePercent: 0,
      concentrationLevel: 'balanced',
      concentrationLabel: 'Pozisyon Yok',
      stressScenarios: STRESS_SHOCKS.map((shockPercent) => ({
        shockPercent,
        label: shockPercent >= 0 ? `+%${shockPercent}` : `%${shockPercent}`,
        projectedValueUsd: 0,
        deltaUsd: 0,
      })),
    };
  }

  const weights = valuation.positions
    .map((position) => ({
      symbol: position.baseAsset,
      valueUsd: position.currentValueUsd,
      weight: position.currentValueUsd / totalValueUsd,
    }))
    .filter((item) => item.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  const sumSqWeights = weights.reduce((sum, item) => sum + item.weight * item.weight, 0);
  const hhi = Math.round(sumSqWeights * 10000);
  const effectiveAssetCount =
    sumSqWeights > 0 ? Number((1 / sumSqWeights).toFixed(2)) : 0;

  // Map HHI (1000..10000) cleanly to 0..100 diversification score (10000 = single coin -> 0)
  const rawDivScore = weights.length <= 1 ? 0 : Math.round(((10000 - hhi) / 9000) * 100);
  const diversificationScore = Math.max(0, Math.min(100, rawDivScore));

  const topAsset = weights[0];
  const topAssetSymbol = topAsset?.symbol ?? null;
  const topAssetWeightPercent = Number(((topAsset?.weight ?? 0) * 100).toFixed(1));
  const top3WeightPercent = Number(
    (weights.slice(0, 3).reduce((sum, item) => sum + item.weight, 0) * 100).toFixed(1)
  );

  const stablecoinRatioPercent = Number(valuation.stableWeightPercent.toFixed(1));
  const riskyExposurePercent = Number(Math.max(0, 100 - stablecoinRatioPercent).toFixed(1));

  let concentrationLevel: ConcentrationLevel = 'balanced';
  let concentrationLabel = 'Dengeli Dağılım';
  if (hhi >= 4500 || topAssetWeightPercent >= 60) {
    concentrationLevel = 'concentrated';
    concentrationLabel = 'Yüksek Yoğunlaşma';
  } else if (hhi >= 2500 || topAssetWeightPercent >= 40) {
    concentrationLevel = 'moderate';
    concentrationLabel = 'Orta Yoğunlaşma';
  }

  const stableValue = valuation.stableValueUsd;
  const riskyValue = Math.max(0, totalValueUsd - stableValue);

  const stressScenarios: StressScenario[] = STRESS_SHOCKS.map((shockPercent) => {
    const deltaUsd = riskyValue * (shockPercent / 100);
    const projectedValueUsd = Math.max(0, stableValue + riskyValue + deltaUsd);
    return {
      shockPercent,
      label: shockPercent >= 0 ? `+%${shockPercent}` : `%${shockPercent}`,
      projectedValueUsd,
      deltaUsd,
    };
  });

  return {
    hhi,
    effectiveAssetCount,
    diversificationScore,
    topAssetSymbol,
    topAssetWeightPercent,
    top3WeightPercent,
    stablecoinRatioPercent,
    riskyExposurePercent,
    concentrationLevel,
    concentrationLabel,
    stressScenarios,
  };
};

export const computeRebalancePlan = (
  valuation: PortfolioValuationSummary,
  targetWeights: Record<string, number>,
  thresholdUsd = 10
): RebalancePlan => {
  const totalValueUsd = valuation.totalValueUsd;
  const posBySymbol = new Map(
    valuation.positions.map((pos) => [pos.asset.symbol.toUpperCase(), pos])
  );

  const symbolSet = new Set<string>();
  for (const pos of valuation.positions) {
    symbolSet.add(pos.asset.symbol.toUpperCase());
  }
  for (const [sym, weight] of Object.entries(targetWeights)) {
    if (Number.isFinite(weight) && weight > 0) {
      symbolSet.add(sym.toUpperCase());
    }
  }

  const items: RebalanceItem[] = [];
  let totalTargetWeightPercent = 0;
  let totalBuyUsd = 0;
  let totalSellUsd = 0;

  for (const symbol of symbolSet) {
    const pos = posBySymbol.get(symbol);
    const currentValueUsd = pos?.currentValueUsd ?? 0;
    const currentWeightPercent =
      totalValueUsd > 0 ? Number(((currentValueUsd / totalValueUsd) * 100).toFixed(1)) : 0;
    const rawTarget = targetWeights[symbol] ?? 0;
    const targetWeightPercent = Number.isFinite(rawTarget)
      ? Math.max(0, Math.min(100, rawTarget))
      : 0;
    totalTargetWeightPercent += targetWeightPercent;

    const targetValueUsd = totalValueUsd * (targetWeightPercent / 100);
    const deltaUsd = targetValueUsd - currentValueUsd;
    const driftPercent = Number((currentWeightPercent - targetWeightPercent).toFixed(1));

    let action: RebalanceItem['action'] = 'hold';
    if (totalValueUsd > 0) {
      if (deltaUsd > thresholdUsd) {
        action = 'buy';
        totalBuyUsd += deltaUsd;
      } else if (deltaUsd < -thresholdUsd) {
        action = 'sell';
        totalSellUsd += Math.abs(deltaUsd);
      }
    }

    const unitPrice = pos?.currentUnitPriceUsd ?? (isStableAsset(symbol) ? 1 : 0);
    const suggestedQuantity = unitPrice > 0 ? Math.abs(deltaUsd) / unitPrice : 0;

    items.push({
      symbol,
      baseAsset: pos?.baseAsset ?? parseTradingPair(symbol).baseAsset,
      currentValueUsd,
      currentWeightPercent,
      targetWeightPercent,
      driftPercent,
      deltaUsd,
      action,
      suggestedQuantity,
    });
  }

  items.sort((a, b) => Math.abs(b.deltaUsd) - Math.abs(a.deltaUsd));

  return {
    items,
    totalTargetWeightPercent: Number(totalTargetWeightPercent.toFixed(1)),
    totalBuyUsd,
    totalSellUsd,
    isTargetSumValid: Math.abs(totalTargetWeightPercent - 100) <= 0.5,
  };
};

const csvEscape = (value: string | number | undefined): string => {
  const str = value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
};

const TX_TYPE_LABELS: Record<PortfolioTransaction['type'], string> = {
  buy: 'Alım',
  dca: 'DCA Ek Alım',
  sell: 'Satış',
  edit: 'Düzenleme',
  import: 'İçe Aktarım',
};

export const buildTransactionsCsv = (
  transactions: readonly PortfolioTransaction[]
): string => {
  const header = 'Tarih,Islem,Sembol,Miktar,BirimFiyatUSD,ToplamUSD,RealizeKZ_USD,Not';
  const rows = transactions.map((tx) => {
    const isoDate = new Date(tx.timestamp).toISOString();
    return [
      csvEscape(isoDate),
      csvEscape(TX_TYPE_LABELS[tx.type] ?? tx.type),
      csvEscape(tx.symbol),
      csvEscape(tx.amount),
      csvEscape(Number(tx.priceUsd.toFixed(6))),
      csvEscape(Number(tx.totalUsd.toFixed(2))),
      csvEscape(tx.realizedPnLUsd !== undefined ? Number(tx.realizedPnLUsd.toFixed(2)) : ''),
      csvEscape(tx.note),
    ].join(',');
  });
  return [header, ...rows].join('\n');
};
