export interface PositionSizingInput {
  accountBalanceUsd: number;
  riskPercent: number;
  entryPrice: number;
  stopLossPrice: number;
  takeProfitPrice?: number;
  leverage?: number;
}

export interface PositionSizingResult {
  isValid: boolean;
  error?: string;
  side: 'long' | 'short';
  riskAmountUsd: number;
  stopDistancePercent: number;
  positionSizeUnits: number;
  positionNotionalUsd: number;
  requiredMarginUsd: number;
  rewardAmountUsd: number | null;
  riskRewardRatio: number | null;
  liquidationWarning: boolean;
}

export interface DcaScenarioInput {
  currentAmount: number;
  currentAvgPrice: number;
  addBudgetUsd: number;
  addPrice: number;
  targetPrice?: number;
}

export interface DcaScenarioResult {
  isValid: boolean;
  error?: string;
  addedUnits: number;
  newTotalAmount: number;
  newAvgPrice: number;
  avgImprovementPercent: number;
  totalInvestedUsd: number;
  projectedValueAtTargetUsd: number | null;
  projectedPnlUsd: number | null;
  projectedPnlPercent: number | null;
}

export const calculatePositionSizing = (
  input: PositionSizingInput
): PositionSizingResult => {
  const {
    accountBalanceUsd,
    riskPercent,
    entryPrice,
    stopLossPrice,
    takeProfitPrice,
    leverage = 1,
  } = input;

  const empty = (error: string): PositionSizingResult => ({
    isValid: false,
    error,
    side: 'long',
    riskAmountUsd: 0,
    stopDistancePercent: 0,
    positionSizeUnits: 0,
    positionNotionalUsd: 0,
    requiredMarginUsd: 0,
    rewardAmountUsd: null,
    riskRewardRatio: null,
    liquidationWarning: false,
  });

  if (!Number.isFinite(accountBalanceUsd) || accountBalanceUsd <= 0) {
    return empty('Hesap bakiyesi 0’dan büyük olmalıdır.');
  }
  if (!Number.isFinite(riskPercent) || riskPercent <= 0 || riskPercent > 100) {
    return empty('Risk oranı %0 ile %100 arasında olmalıdır.');
  }
  if (!Number.isFinite(entryPrice) || entryPrice <= 0) {
    return empty('Giriş fiyatı geçerli olmalıdır.');
  }
  if (!Number.isFinite(stopLossPrice) || stopLossPrice <= 0) {
    return empty('Stop-loss fiyatı geçerli olmalıdır.');
  }
  if (Math.abs(entryPrice - stopLossPrice) < 1e-12) {
    return empty('Giriş fiyatı ile stop-loss aynı olamaz.');
  }

  const safeLeverage = Number.isFinite(leverage) && leverage >= 1 ? leverage : 1;
  const side: 'long' | 'short' = stopLossPrice < entryPrice ? 'long' : 'short';
  const riskPerUnit = Math.abs(entryPrice - stopLossPrice);
  const stopDistancePercent = Number(((riskPerUnit / entryPrice) * 100).toFixed(2));
  const riskAmountUsd = Number((accountBalanceUsd * (riskPercent / 100)).toFixed(2));
  const positionSizeUnits = riskAmountUsd / riskPerUnit;
  const positionNotionalUsd = positionSizeUnits * entryPrice;
  const requiredMarginUsd = positionNotionalUsd / safeLeverage;

  let rewardAmountUsd: number | null = null;
  let riskRewardRatio: number | null = null;
  if (takeProfitPrice !== undefined && Number.isFinite(takeProfitPrice) && takeProfitPrice > 0) {
    const favorableMove =
      side === 'long' ? takeProfitPrice - entryPrice : entryPrice - takeProfitPrice;
    if (favorableMove > 0) {
      rewardAmountUsd = Number((positionSizeUnits * favorableMove).toFixed(2));
      riskRewardRatio = Number((favorableMove / riskPerUnit).toFixed(2));
    } else {
      rewardAmountUsd = 0;
      riskRewardRatio = 0;
    }
  }

  const liquidationThresholdPct = safeLeverage > 1 ? 100 / safeLeverage : Infinity;
  const liquidationWarning =
    (safeLeverage > 1 && stopDistancePercent >= liquidationThresholdPct * 0.9) ||
    requiredMarginUsd > accountBalanceUsd;

  return {
    isValid: true,
    side,
    riskAmountUsd,
    stopDistancePercent,
    positionSizeUnits,
    positionNotionalUsd,
    requiredMarginUsd,
    rewardAmountUsd,
    riskRewardRatio,
    liquidationWarning,
  };
};

export const calculateDcaScenario = (
  input: DcaScenarioInput
): DcaScenarioResult => {
  const { currentAmount, currentAvgPrice, addBudgetUsd, addPrice, targetPrice } = input;
  const empty = (error: string): DcaScenarioResult => ({
    isValid: false,
    error,
    addedUnits: 0,
    newTotalAmount: 0,
    newAvgPrice: 0,
    avgImprovementPercent: 0,
    totalInvestedUsd: 0,
    projectedValueAtTargetUsd: null,
    projectedPnlUsd: null,
    projectedPnlPercent: null,
  });

  if (!Number.isFinite(currentAmount) || currentAmount < 0) {
    return empty('Mevcut miktar geçerli olmalıdır.');
  }
  if (!Number.isFinite(currentAvgPrice) || currentAvgPrice < 0) {
    return empty('Mevcut ortalama fiyat geçerli olmalıdır.');
  }
  if (!Number.isFinite(addBudgetUsd) || addBudgetUsd <= 0) {
    return empty('Ek alım tutarı 0’dan büyük olmalıdır.');
  }
  if (!Number.isFinite(addPrice) || addPrice <= 0) {
    return empty('Ek alım fiyatı 0’dan büyük olmalıdır.');
  }

  const existingCostUsd = currentAmount * currentAvgPrice;
  const addedUnits = addBudgetUsd / addPrice;
  const newTotalAmount = currentAmount + addedUnits;
  const totalInvestedUsd = existingCostUsd + addBudgetUsd;
  const newAvgPrice = newTotalAmount > 0 ? totalInvestedUsd / newTotalAmount : addPrice;
  const avgImprovementPercent =
    currentAmount > 0 && currentAvgPrice > 0
      ? Number((((currentAvgPrice - newAvgPrice) / currentAvgPrice) * 100).toFixed(2))
      : 0;

  let projectedValueAtTargetUsd: number | null = null;
  let projectedPnlUsd: number | null = null;
  let projectedPnlPercent: number | null = null;

  if (targetPrice !== undefined && Number.isFinite(targetPrice) && targetPrice > 0) {
    projectedValueAtTargetUsd = newTotalAmount * targetPrice;
    projectedPnlUsd = projectedValueAtTargetUsd - totalInvestedUsd;
    projectedPnlPercent =
      totalInvestedUsd > 0
        ? Number(((projectedPnlUsd / totalInvestedUsd) * 100).toFixed(2))
        : 0;
  }

  return {
    isValid: true,
    addedUnits,
    newTotalAmount,
    newAvgPrice,
    avgImprovementPercent,
    totalInvestedUsd,
    projectedValueAtTargetUsd,
    projectedPnlUsd,
    projectedPnlPercent,
  };
};
