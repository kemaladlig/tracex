import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { priceToUsd } from '../utils/portfolioValuation';
import type {
  ConnectionStatus,
  Currency,
  MarketAnalyticsData,
  PortfolioAsset,
  PortfolioBackupData,
  PortfolioGroup,
  PortfolioTransaction,
  PriceAlert,
  TabType,
  TickerData,
} from '../types/crypto';

const MAX_TRANSACTIONS_PER_GROUP = 300;

const appendTransactions = (
  existing: PortfolioTransaction[] | undefined,
  incoming: PortfolioTransaction[]
): PortfolioTransaction[] => {
  const safeExisting = Array.isArray(existing) ? existing : [];
  return [...incoming, ...safeExisting].slice(0, MAX_TRANSACTIONS_PER_GROUP);
};

const createTransactionRecord = (
  tx: Omit<PortfolioTransaction, 'id' | 'timestamp'>
): PortfolioTransaction => ({
  ...tx,
  id: `tx-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
  timestamp: Date.now(),
});

interface CryptoState {
  // Watchlist & Portfolio Groups (Persisted)
  watchlist: string[];
  portfolioGroups: PortfolioGroup[];
  activeGroupId: string;
  portfolio: PortfolioAsset[];
  transactions: PortfolioTransaction[];
  targetWeights: Record<string, number>;
  hideBalances: boolean;
  displayCurrency: Currency;
  realizedPnL: number;
  priceAlerts: PriceAlert[];

  // Realtime Data (Memory only)
  tickers: Record<string, TickerData>;
  tryRate: number;
  eurRate: number;
  analyticsData: MarketAnalyticsData | null;
  activeTab: TabType;
  selectedCoinForChart: string | null;
  connectionStatus: ConnectionStatus;
  recentTriggeredAlerts: PriceAlert[];
  isCommandPaletteOpen: boolean;
  isCalculatorOpen: boolean;
  calculatorSymbol: string | null;

  activeMarketSymbols: string[];
  setActiveMarketSymbols: (symbols: string[]) => void;

  // Group Management Actions
  createPortfolioGroup: (name?: string) => string;
  switchPortfolioGroup: (groupId: string) => void;
  renamePortfolioGroup: (groupId: string, newName: string) => void;
  deletePortfolioGroup: (groupId: string) => boolean;

  // Backup & Restore Actions
  exportBackupData: () => PortfolioBackupData;
  importBackupData: (backup: PortfolioBackupData) => { success: boolean; message: string };

  // Asset Actions (Operate on Active Group)
  setAnalyticsData: (data: MarketAnalyticsData) => void;
  addToWatchlist: (symbol: string) => void;
  removeFromWatchlist: (symbol: string) => void;
  toggleWatchlist: (symbol: string) => void;
  moveWatchlistItem: (symbol: string, direction: 'up' | 'down') => void;
  reorderWatchlist: (sourceIndex: number, targetIndex: number) => void;
  addPortfolioAsset: (asset: Omit<PortfolioAsset, 'id' | 'timestamp'>) => void;
  updatePortfolioAsset: (id: string, updates: { amount: number; buyPrice: number }) => void;
  bulkAddPortfolioAssets: (assets: Omit<PortfolioAsset, 'id' | 'timestamp'>[]) => void;
  sellPortfolioAsset: (id: string, sellAmount: number, sellPrice: number) => { pnl: number; success: boolean };
  removePortfolioAsset: (id: string) => void;
  updateTicker: (data: Partial<TickerData> & { symbol: string; price: number }) => void;
  updateTickersBatch: (
    dataList: (Partial<TickerData> & { symbol: string; price: number })[],
    source?: 'ws' | 'rest'
  ) => void;
  setActiveTab: (tab: TabType) => void;
  setSelectedCoinForChart: (symbol: string | null) => void;
  setConnectionStatus: (status: ConnectionStatus) => void;
  toggleHideBalances: () => void;
  setDisplayCurrency: (currency: Currency) => void;
  toggleDisplayCurrency: () => void;

  // Price Alert Actions
  addPriceAlert: (symbol: string, targetPrice: number, condition: 'above' | 'below') => void;
  removePriceAlert: (id: string) => void;
  triggerPriceAlerts: (ids: string[]) => void;
  dismissTriggeredAlert: (id: string) => void;
  clearTriggeredAlerts: () => void;

  // Target Weights & Transaction Ledger Actions
  setTargetWeights: (weights: Record<string, number>) => void;
  removeTransaction: (id: string) => void;
  clearTransactions: () => void;

  // Ephemeral Command Palette & Calculator Modals
  openCommandPalette: () => void;
  closeCommandPalette: () => void;
  openTradeCalculator: (symbol?: string) => void;
  closeTradeCalculator: () => void;
}

const DEFAULT_WATCHLIST = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'USDTTRY'];

const DEFAULT_INITIAL_ASSETS: PortfolioAsset[] = [
  {
    id: 'default-btc',
    symbol: 'BTCUSDT',
    amount: 0.15,
    buyPrice: 85000,
    timestamp: Date.now() - 86400000 * 7,
  },
  {
    id: 'default-eth',
    symbol: 'ETHUSDT',
    amount: 1.5,
    buyPrice: 2800,
    timestamp: Date.now() - 86400000 * 3,
  },
];

const DEFAULT_GROUPS: PortfolioGroup[] = [
  {
    id: 'group-main',
    name: 'Portföy 1',
    assets: DEFAULT_INITIAL_ASSETS,
    realizedPnL: 0,
    createdAt: Date.now() - 86400000 * 30,
    transactions: [],
    targetWeights: {},
  },
  {
    id: 'group-spot',
    name: 'Portföy 2',
    assets: [],
    realizedPnL: 0,
    createdAt: Date.now() - 86400000 * 10,
    transactions: [],
    targetWeights: {},
  },
];

const TICKERS_CACHE_KEY = 'tracex_cached_tickers';
let lastTickerPersistTime = 0;

const getCachedTickers = (): Record<string, TickerData> => {
  try {
    const raw = localStorage.getItem(TICKERS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        // Cache'ten gelen her ticker bilinçli olarak stale işaretlenir:
        // fiyat boş kalmaz ama ilk WS paketi gelene kadar soluk gösterilir.
        const marked: Record<string, TickerData> = {};
        for (const key of Object.keys(parsed)) {
          const t = parsed[key];
          if (t && typeof t.price === 'number') {
            marked[key] = { ...t, isLive: false, source: 'cache' as const };
          }
        }
        return marked;
      }
    }
  } catch {
    // ignore
  }
  return {};
};

const initialCachedTickers = getCachedTickers();

export const useCryptoStore = create<CryptoState>()(
  persist(
    (set, get) => ({
      watchlist: DEFAULT_WATCHLIST,
      portfolioGroups: DEFAULT_GROUPS,
      activeGroupId: 'group-main',
      portfolio: DEFAULT_INITIAL_ASSETS,
      transactions: [],
      targetWeights: {},
      hideBalances: false,
      displayCurrency: 'TRY',
      realizedPnL: 0,
      priceAlerts: [],
      tickers: initialCachedTickers,
      tryRate: initialCachedTickers['USDTTRY']?.price || 38.65,
      eurRate: 1.08,
      analyticsData: null,
      activeTab: 'home',
      selectedCoinForChart: null,
      connectionStatus: 'connecting',
      recentTriggeredAlerts: [],
      isCommandPaletteOpen: false,
      isCalculatorOpen: false,
      calculatorSymbol: null,
      activeMarketSymbols: [],
      setActiveMarketSymbols: (activeMarketSymbols) => set({ activeMarketSymbols }),

      setAnalyticsData: (analyticsData) => set({ analyticsData }),
      toggleHideBalances: () => set((state) => ({ hideBalances: !state.hideBalances })),
      setDisplayCurrency: (displayCurrency) => set({ displayCurrency }),
      toggleDisplayCurrency: () =>
        set((state) => ({ displayCurrency: state.displayCurrency === 'TRY' ? 'USD' : 'TRY' })),

      addPriceAlert: (rawSymbol, targetPrice, condition) => {
        const symbol = rawSymbol.trim().toUpperCase();
        if (!symbol || !Number.isFinite(targetPrice) || targetPrice <= 0) return;
        const alert: PriceAlert = {
          id: `alert-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          symbol,
          targetPrice,
          condition,
          createdAt: Date.now(),
        };
        set((state) => ({ priceAlerts: [alert, ...state.priceAlerts] }));
      },

      removePriceAlert: (id) => {
        set((state) => ({
          priceAlerts: state.priceAlerts.filter((a) => a.id !== id),
          recentTriggeredAlerts: state.recentTriggeredAlerts.filter((a) => a.id !== id),
        }));
      },

      triggerPriceAlerts: (ids) => {
        if (!ids || ids.length === 0) return;
        const idSet = new Set(ids);
        const now = Date.now();
        set((state) => {
          const newlyTriggered: PriceAlert[] = [];
          const nextAlerts = state.priceAlerts.map((alert) => {
            if (idSet.has(alert.id) && !alert.triggeredAt) {
              const updated = { ...alert, triggeredAt: now };
              newlyTriggered.push(updated);
              return updated;
            }
            return alert;
          });
          if (newlyTriggered.length === 0) return state;
          const existingIds = new Set(state.recentTriggeredAlerts.map((a) => a.id));
          const mergedRecent = [
            ...newlyTriggered.filter((a) => !existingIds.has(a.id)),
            ...state.recentTriggeredAlerts,
          ].slice(0, 5);
          return {
            priceAlerts: nextAlerts,
            recentTriggeredAlerts: mergedRecent,
          };
        });
      },

      dismissTriggeredAlert: (id) => {
        set((state) => ({
          recentTriggeredAlerts: state.recentTriggeredAlerts.filter((a) => a.id !== id),
        }));
      },

      clearTriggeredAlerts: () => {
        set((state) => ({
          priceAlerts: state.priceAlerts.filter((a) => !a.triggeredAt),
          recentTriggeredAlerts: [],
        }));
      },

      addToWatchlist: (rawSymbol: string) => {
        const symbol = rawSymbol.trim().toUpperCase();
        if (!symbol) return;
        const current = get().watchlist;
        if (!current.includes(symbol)) {
          set({ watchlist: [...current, symbol] });
        }
      },

      removeFromWatchlist: (symbol: string) => {
        const current = get().watchlist;
        set({ watchlist: current.filter((s) => s !== symbol) });
      },

      toggleWatchlist: (rawSymbol: string) => {
        const symbol = rawSymbol.trim().toUpperCase();
        if (!symbol) return;
        const current = get().watchlist;
        if (current.includes(symbol)) {
          set({ watchlist: current.filter((s) => s !== symbol) });
        } else {
          set({ watchlist: [...current, symbol] });
        }
      },

      moveWatchlistItem: (symbol: string, direction: 'up' | 'down') => {
        const current = get().watchlist;
        const index = current.indexOf(symbol);
        if (index === -1) return;

        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= current.length) return;

        const nextList = [...current];
        const [removed] = nextList.splice(index, 1);
        nextList.splice(targetIndex, 0, removed);

        set({ watchlist: nextList });
      },

      reorderWatchlist: (sourceIndex: number, targetIndex: number) => {
        const current = [...get().watchlist];
        if (
          sourceIndex < 0 ||
          sourceIndex >= current.length ||
          targetIndex < 0 ||
          targetIndex >= current.length ||
          sourceIndex === targetIndex
        ) {
          return;
        }
        const [moved] = current.splice(sourceIndex, 1);
        current.splice(targetIndex, 0, moved);
        set({ watchlist: current });
      },

      // --- Multi-Portfolio Group Management ---
      createPortfolioGroup: (name?: string) => {
        const state = get();
        const trimmed = name?.trim();
        const groupName = trimmed || `Portföy ${state.portfolioGroups.length + 1}`;
        const newGroupId = `group-${Date.now()}`;
        const newGroup: PortfolioGroup = {
          id: newGroupId,
          name: groupName,
          assets: [],
          realizedPnL: 0,
          createdAt: Date.now(),
          transactions: [],
          targetWeights: {},
        };

        set({
          portfolioGroups: [...state.portfolioGroups, newGroup],
          activeGroupId: newGroupId,
          portfolio: [],
          transactions: [],
          targetWeights: {},
          realizedPnL: 0,
        });

        return newGroupId;
      },

      switchPortfolioGroup: (groupId: string) => {
        const state = get();
        const target = state.portfolioGroups.find((g) => g.id === groupId);
        if (!target) return;

        set({
          activeGroupId: target.id,
          portfolio: [...target.assets],
          transactions: Array.isArray(target.transactions) ? [...target.transactions] : [],
          targetWeights: target.targetWeights ? { ...target.targetWeights } : {},
          realizedPnL: target.realizedPnL,
        });
      },

      renamePortfolioGroup: (groupId: string, newName: string) => {
        const trimmed = newName.trim();
        if (!trimmed) return;
        set((state) => ({
          portfolioGroups: state.portfolioGroups.map((g) =>
            g.id === groupId ? { ...g, name: trimmed } : g
          ),
        }));
      },

      deletePortfolioGroup: (groupId: string) => {
        const state = get();
        if (state.portfolioGroups.length <= 1) {
          return false; // Cannot delete last remaining portfolio group
        }

        const remaining = state.portfolioGroups.filter((g) => g.id !== groupId);
        let nextActive = remaining[0];
        if (state.activeGroupId === groupId) {
          nextActive = remaining[0];
        } else {
          nextActive = remaining.find((g) => g.id === state.activeGroupId) || remaining[0];
        }

        set({
          portfolioGroups: remaining,
          activeGroupId: nextActive.id,
          portfolio: [...nextActive.assets],
          transactions: Array.isArray(nextActive.transactions) ? [...nextActive.transactions] : [],
          targetWeights: nextActive.targetWeights ? { ...nextActive.targetWeights } : {},
          realizedPnL: nextActive.realizedPnL,
        });

        return true;
      },

      // --- Backup & Restore ---
      exportBackupData: () => {
        const state = get();
        return {
          version: '2.5',
          exportedAt: Date.now(),
          groups: state.portfolioGroups,
          activeGroupId: state.activeGroupId,
          watchlist: state.watchlist,
          priceAlerts: state.priceAlerts,
        };
      },

      importBackupData: (backup: PortfolioBackupData) => {
        if (!backup || !Array.isArray(backup.groups) || backup.groups.length === 0) {
          return { success: false, message: 'Geçersiz veya boş yedek dosyası.' };
        }

        // Validate group schema integrity
        const validGroups: PortfolioGroup[] = backup.groups
          .filter((g) => g && typeof g.id === 'string' && typeof g.name === 'string')
          .map((g) => ({
            id: g.id,
            name: g.name,
            assets: Array.isArray(g.assets)
              ? g.assets.map((a) => ({
                  id: a.id || `asset-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
                  symbol: (a.symbol || '').toUpperCase(),
                  amount: Number(a.amount) || 0,
                  buyPrice: Number(a.buyPrice) || 0,
                  costBasisUsd:
                    Number.isFinite(a.costBasisUsd) && (a.costBasisUsd ?? 0) > 0
                      ? a.costBasisUsd
                      : undefined,
                  timestamp: Number(a.timestamp) || Date.now(),
                }))
              : [],
            realizedPnL: Number(g.realizedPnL) || 0,
            createdAt: Number(g.createdAt) || Date.now(),
            transactions: Array.isArray(g.transactions)
              ? g.transactions.filter(
                  (tx): tx is PortfolioTransaction =>
                    Boolean(tx) &&
                    typeof tx.id === 'string' &&
                    typeof tx.symbol === 'string' &&
                    Number.isFinite(tx.amount) &&
                    Number.isFinite(tx.priceUsd)
                )
              : [],
            targetWeights:
              g.targetWeights && typeof g.targetWeights === 'object' ? g.targetWeights : {},
          }));

        if (validGroups.length === 0) {
          return { success: false, message: 'Yedek dosyasında geçerli portföy grubu bulunamadı.' };
        }

        const targetActiveId = validGroups.some((g) => g.id === backup.activeGroupId)
          ? backup.activeGroupId
          : validGroups[0].id;

        const activeGroup = validGroups.find((g) => g.id === targetActiveId) || validGroups[0];
        const validAlerts = Array.isArray(backup.priceAlerts)
          ? backup.priceAlerts.filter(
              (a): a is PriceAlert =>
                Boolean(a) &&
                typeof a.id === 'string' &&
                typeof a.symbol === 'string' &&
                typeof a.targetPrice === 'number' &&
                Number.isFinite(a.targetPrice) &&
                a.targetPrice > 0 &&
                (a.condition === 'above' || a.condition === 'below')
            )
          : null;

        set((state) => ({
          portfolioGroups: validGroups,
          activeGroupId: activeGroup.id,
          portfolio: [...activeGroup.assets],
          transactions: Array.isArray(activeGroup.transactions) ? [...activeGroup.transactions] : [],
          targetWeights: activeGroup.targetWeights ? { ...activeGroup.targetWeights } : {},
          realizedPnL: activeGroup.realizedPnL,
          watchlist: Array.isArray(backup.watchlist) && backup.watchlist.length > 0
            ? backup.watchlist
            : state.watchlist,
          priceAlerts: validAlerts ?? state.priceAlerts,
        }));

        return {
          success: true,
          message: `${validGroups.length} portföy grubu başarıyla geri yüklendi.`,
        };
      },

      // --- Asset Actions on Active Group ---
      addPortfolioAsset: (assetData) => {
        const cleanSymbol = assetData.symbol.trim().toUpperCase();
        const state = get();
        const currentPortfolio = state.portfolio;
        const currentWatchlist = state.watchlist;
        const incomingUnitCostUsd =
          assetData.costBasisUsd ??
          priceToUsd(cleanSymbol, assetData.buyPrice, state.tickers, {
            tryRate: state.tryRate,
            eurRate: state.eurRate,
          });

        const existingIndex = currentPortfolio.findIndex((p) => p.symbol === cleanSymbol);

        let updatedPortfolio: PortfolioAsset[];
        if (existingIndex > -1) {
          const existing = currentPortfolio[existingIndex];
          const totalAmount = existing.amount + assetData.amount;
          const weightedBuyPrice =
            (existing.amount * existing.buyPrice + assetData.amount * assetData.buyPrice) / totalAmount;
          const existingUnitCostUsd =
            existing.costBasisUsd ??
            priceToUsd(existing.symbol, existing.buyPrice, state.tickers, {
              tryRate: state.tryRate,
              eurRate: state.eurRate,
            });
          const weightedCostBasisUsd =
            totalAmount > 0
              ? (existing.amount * existingUnitCostUsd + assetData.amount * incomingUnitCostUsd) / totalAmount
              : incomingUnitCostUsd;

          const updatedAsset: PortfolioAsset = {
            ...existing,
            amount: totalAmount,
            buyPrice: weightedBuyPrice,
            costBasisUsd: weightedCostBasisUsd,
            timestamp: Date.now(),
          };

          updatedPortfolio = [...currentPortfolio];
          updatedPortfolio[existingIndex] = updatedAsset;
        } else {
          const newAsset: PortfolioAsset = {
            ...assetData,
            id: `asset-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            symbol: cleanSymbol,
            costBasisUsd: incomingUnitCostUsd,
            timestamp: Date.now(),
          };
          updatedPortfolio = [newAsset, ...currentPortfolio];
        }

        const isDca = existingIndex > -1;
        const txRecord = createTransactionRecord({
          type: isDca ? 'dca' : 'buy',
          symbol: cleanSymbol,
          amount: assetData.amount,
          priceUsd: incomingUnitCostUsd,
          totalUsd: assetData.amount * incomingUnitCostUsd,
          note: isDca ? 'Mevcut pozisyona DCA alımı' : 'Yeni pozisyon açılışı',
        });
        const updatedTransactions = appendTransactions(state.transactions, [txRecord]);

        const updatedGroups = state.portfolioGroups.map((g) =>
          g.id === state.activeGroupId
            ? { ...g, assets: updatedPortfolio, transactions: updatedTransactions }
            : g
        );

        if (!currentWatchlist.includes(cleanSymbol)) {
          set({
            watchlist: [...currentWatchlist, cleanSymbol],
            portfolio: updatedPortfolio,
            transactions: updatedTransactions,
            portfolioGroups: updatedGroups,
          });
        } else {
          set({
            portfolio: updatedPortfolio,
            transactions: updatedTransactions,
            portfolioGroups: updatedGroups,
          });
        }
      },

      updatePortfolioAsset: (id, updates) => {
        if (!Number.isFinite(updates.amount) || updates.amount <= 0) return;
        if (!Number.isFinite(updates.buyPrice) || updates.buyPrice <= 0) return;

        set((state) => {
          const target = state.portfolio.find((asset) => asset.id === id);
          if (!target) return state;

          const updatedUnitCostUsd = priceToUsd(target.symbol, updates.buyPrice, state.tickers, {
            tryRate: state.tryRate,
            eurRate: state.eurRate,
          });

          const updatedPortfolio = state.portfolio.map((asset) =>
            asset.id === id
              ? {
                  ...asset,
                  amount: updates.amount,
                  buyPrice: updates.buyPrice,
                  costBasisUsd: updatedUnitCostUsd,
                  timestamp: Date.now(),
                }
              : asset
          );

          const txRecord = createTransactionRecord({
            type: 'edit',
            symbol: target.symbol,
            amount: updates.amount,
            priceUsd: updatedUnitCostUsd,
            totalUsd: updates.amount * updatedUnitCostUsd,
            note: 'Pozisyon miktar / maliyet güncellemesi',
          });
          const updatedTransactions = appendTransactions(state.transactions, [txRecord]);

          const updatedGroups = state.portfolioGroups.map((g) =>
            g.id === state.activeGroupId
              ? { ...g, assets: updatedPortfolio, transactions: updatedTransactions }
              : g
          );

          return {
            portfolio: updatedPortfolio,
            transactions: updatedTransactions,
            portfolioGroups: updatedGroups,
          };
        });
      },

      bulkAddPortfolioAssets: (incomingAssets) => {
        if (!incomingAssets || incomingAssets.length === 0) return;
        const state = get();
        let updatedPortfolio = [...state.portfolio];
        const newWatchlistItems: string[] = [];
        const newTransactions: PortfolioTransaction[] = [];

        incomingAssets.forEach((assetData) => {
          const cleanSymbol = assetData.symbol.trim().toUpperCase();
          if (!cleanSymbol || assetData.amount <= 0) return;
          const incomingUnitCostUsd =
            assetData.costBasisUsd ??
            priceToUsd(cleanSymbol, assetData.buyPrice, state.tickers, {
              tryRate: state.tryRate,
              eurRate: state.eurRate,
            });
          const existingIndex = updatedPortfolio.findIndex((p) => p.symbol === cleanSymbol);

          if (existingIndex > -1) {
            const existing = updatedPortfolio[existingIndex];
            const totalAmount = existing.amount + assetData.amount;
            const weightedBuyPrice =
              (existing.amount * existing.buyPrice + assetData.amount * assetData.buyPrice) / totalAmount;
            const existingUnitCostUsd =
              existing.costBasisUsd ??
              priceToUsd(existing.symbol, existing.buyPrice, state.tickers, {
                tryRate: state.tryRate,
                eurRate: state.eurRate,
              });

            updatedPortfolio[existingIndex] = {
              ...existing,
              amount: totalAmount,
              buyPrice: weightedBuyPrice,
              costBasisUsd:
                totalAmount > 0
                  ? (existing.amount * existingUnitCostUsd + assetData.amount * incomingUnitCostUsd) / totalAmount
                  : incomingUnitCostUsd,
              timestamp: Date.now(),
            };
          } else {
            const newAsset: PortfolioAsset = {
              id: `asset-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
              symbol: cleanSymbol,
              amount: assetData.amount,
              buyPrice: assetData.buyPrice,
              costBasisUsd: incomingUnitCostUsd,
              timestamp: Date.now(),
            };
            updatedPortfolio.unshift(newAsset);
          }

          newTransactions.push(
            createTransactionRecord({
              type: 'import',
              symbol: cleanSymbol,
              amount: assetData.amount,
              priceUsd: incomingUnitCostUsd,
              totalUsd: assetData.amount * incomingUnitCostUsd,
              note: 'Akıllı toplu içe aktarım',
            })
          );

          if (!state.watchlist.includes(cleanSymbol) && !newWatchlistItems.includes(cleanSymbol)) {
            newWatchlistItems.push(cleanSymbol);
          }
        });

        const updatedTransactions = appendTransactions(state.transactions, newTransactions);
        const updatedGroups = state.portfolioGroups.map((g) =>
          g.id === state.activeGroupId
            ? { ...g, assets: updatedPortfolio, transactions: updatedTransactions }
            : g
        );

        set({
          portfolio: updatedPortfolio,
          transactions: updatedTransactions,
          portfolioGroups: updatedGroups,
          watchlist: newWatchlistItems.length > 0 ? [...state.watchlist, ...newWatchlistItems] : state.watchlist,
        });
      },

      sellPortfolioAsset: (id, sellAmount, sellPrice) => {
        const state = get();
        const currentPortfolio = state.portfolio;
        const asset = currentPortfolio.find((p) => p.id === id);
        if (!asset || sellAmount <= 0) return { pnl: 0, success: false };

        const actualSellAmount = Math.min(sellAmount, asset.amount);
        const sellUnitPriceUsd = priceToUsd(asset.symbol, sellPrice, state.tickers, {
          tryRate: state.tryRate,
          eurRate: state.eurRate,
        });
        const costBasisUsd =
          asset.costBasisUsd ??
          priceToUsd(asset.symbol, asset.buyPrice, state.tickers, {
            tryRate: state.tryRate,
            eurRate: state.eurRate,
          });
        const pnl = actualSellAmount * (sellUnitPriceUsd - costBasisUsd);
        const remainingAmount = asset.amount - actualSellAmount;

        let updatedPortfolio: PortfolioAsset[];
        if (remainingAmount <= 0.00000001) {
          updatedPortfolio = currentPortfolio.filter((p) => p.id !== id);
        } else {
          updatedPortfolio = currentPortfolio.map((p) =>
            p.id === id ? { ...p, amount: remainingAmount } : p
          );
        }

        const newRealizedPnL = state.realizedPnL + pnl;
        const txRecord = createTransactionRecord({
          type: 'sell',
          symbol: asset.symbol,
          amount: actualSellAmount,
          priceUsd: sellUnitPriceUsd,
          totalUsd: actualSellAmount * sellUnitPriceUsd,
          realizedPnLUsd: pnl,
          note: remainingAmount <= 0.00000001 ? 'Tam pozisyon kapanışı' : 'Kısmi satış',
        });
        const updatedTransactions = appendTransactions(state.transactions, [txRecord]);

        const updatedGroups = state.portfolioGroups.map((g) =>
          g.id === state.activeGroupId
            ? {
                ...g,
                assets: updatedPortfolio,
                realizedPnL: newRealizedPnL,
                transactions: updatedTransactions,
              }
            : g
        );

        set({
          portfolio: updatedPortfolio,
          transactions: updatedTransactions,
          realizedPnL: newRealizedPnL,
          portfolioGroups: updatedGroups,
        });

        return { pnl, success: true };
      },

      removePortfolioAsset: (id: string) => {
        set((state) => {
          const updatedPortfolio = state.portfolio.filter((asset) => asset.id !== id);
          const updatedGroups = state.portfolioGroups.map((g) =>
            g.id === state.activeGroupId ? { ...g, assets: updatedPortfolio } : g
          );
          return {
            portfolio: updatedPortfolio,
            portfolioGroups: updatedGroups,
          };
        });
      },

      updateTicker: (incoming) => {
        set((state) => {
          const prev = state.tickers[incoming.symbol];
          let direction: 'up' | 'down' | null = null;

          if (prev && prev.price !== incoming.price) {
            direction = incoming.price > prev.price ? 'up' : 'down';
          } else if (prev) {
            direction = prev.direction;
          }

          const updated: TickerData = {
            symbol: incoming.symbol,
            price: incoming.price,
            changePercent24h: incoming.changePercent24h ?? prev?.changePercent24h ?? 0,
            changeAmount24h: incoming.changeAmount24h ?? prev?.changeAmount24h ?? 0,
            high24h: incoming.high24h ?? prev?.high24h ?? incoming.price,
            low24h: incoming.low24h ?? prev?.low24h ?? incoming.price,
            volume: incoming.volume ?? prev?.volume ?? 0,
            quoteVolume: incoming.quoteVolume ?? prev?.quoteVolume ?? 0,
            direction,
            lastUpdated: Date.now(),
            isLive: true,
            source: 'ws',
          };

          let tryRate = state.tryRate;
          let eurRate = state.eurRate;
          if (incoming.symbol === 'USDTTRY') {
            tryRate = incoming.price;
          } else if (incoming.symbol === 'EURUSDT') {
            eurRate = incoming.price;
          }

          return {
            tickers: {
              ...state.tickers,
              [incoming.symbol]: updated,
            },
            tryRate,
            eurRate,
          };
        });
      },

      updateTickersBatch: (incomingList, source = 'ws') => {
        if (!incomingList || incomingList.length === 0) return;
        set((state) => {
          const nextTickers = { ...state.tickers };
          let tryRate = state.tryRate;
          let eurRate = state.eurRate;
          let changed = false;

          for (let i = 0; i < incomingList.length; i++) {
            const incoming = incomingList[i];
            if (!incoming.symbol || incoming.price === undefined) continue;

            const prev = nextTickers[incoming.symbol];
            // Binance ile birebir eşleşme kuralı: REST prefill, canlı WS verisini ASLA ezemez.
            // WS her zaman kazanır; REST sadece sembol ilk kez görülüyorsa (veya canlı değilse) dolar.
            if (source === 'rest' && prev?.isLive && prev?.source === 'ws') {
              continue;
            }
            if (source === 'rest' && prev && Date.now() - (prev.lastUpdated ?? 0) < 5000 && prev.source === 'ws') {
              continue;
            }

            let direction: 'up' | 'down' | null = null;
            if (prev && prev.price !== incoming.price) {
              direction = incoming.price > prev.price ? 'up' : 'down';
            } else if (prev) {
              direction = prev.direction;
            }

            const isLive = source === 'ws';
            nextTickers[incoming.symbol] = {
              symbol: incoming.symbol,
              price: incoming.price,
              changePercent24h: incoming.changePercent24h ?? prev?.changePercent24h ?? 0,
              changeAmount24h: incoming.changeAmount24h ?? prev?.changeAmount24h ?? 0,
              high24h: incoming.high24h ?? prev?.high24h ?? incoming.price,
              low24h: incoming.low24h ?? prev?.low24h ?? incoming.price,
              volume: incoming.volume ?? prev?.volume ?? 0,
              quoteVolume: incoming.quoteVolume ?? prev?.quoteVolume ?? 0,
              direction,
              lastUpdated: isLive ? Date.now() : prev?.lastUpdated ?? 0,
              isLive,
              source,
            };
            changed = true;

            if (incoming.symbol === 'USDTTRY') {
              tryRate = incoming.price;
            } else if (incoming.symbol === 'EURUSDT') {
              eurRate = incoming.price;
            }
          }

          if (!changed) return state;

          const now = Date.now();
          if (now - lastTickerPersistTime > 4000) {
            lastTickerPersistTime = now;
            try {
              localStorage.setItem(TICKERS_CACHE_KEY, JSON.stringify(nextTickers));
            } catch {
              // Ignore quota issues
            }
          }

          return {
            tickers: nextTickers,
            tryRate,
            eurRate,
          };
        });
      },

      setActiveTab: (tab) => set({ activeTab: tab }),
      setSelectedCoinForChart: (symbol) => set({ selectedCoinForChart: symbol }),
      setConnectionStatus: (status) => set({ connectionStatus: status }),

      setTargetWeights: (weights) => {
        const sanitized: Record<string, number> = {};
        for (const [sym, val] of Object.entries(weights)) {
          if (Number.isFinite(val) && val > 0) {
            sanitized[sym.toUpperCase()] = Math.min(100, Number(val.toFixed(1)));
          }
        }
        set((state) => ({
          targetWeights: sanitized,
          portfolioGroups: state.portfolioGroups.map((g) =>
            g.id === state.activeGroupId ? { ...g, targetWeights: sanitized } : g
          ),
        }));
      },

      removeTransaction: (id) => {
        set((state) => {
          const updatedTransactions = state.transactions.filter((tx) => tx.id !== id);
          return {
            transactions: updatedTransactions,
            portfolioGroups: state.portfolioGroups.map((g) =>
              g.id === state.activeGroupId ? { ...g, transactions: updatedTransactions } : g
            ),
          };
        });
      },

      clearTransactions: () => {
        set((state) => ({
          transactions: [],
          portfolioGroups: state.portfolioGroups.map((g) =>
            g.id === state.activeGroupId ? { ...g, transactions: [] } : g
          ),
        }));
      },

      openCommandPalette: () => set({ isCommandPaletteOpen: true }),
      closeCommandPalette: () => set({ isCommandPaletteOpen: false }),
      openTradeCalculator: (symbol) =>
        set({
          isCalculatorOpen: true,
          calculatorSymbol: symbol ? symbol.toUpperCase() : null,
        }),
      closeTradeCalculator: () => set({ isCalculatorOpen: false }),
    }),
    {
      name: 'tracex-storage-v3',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        watchlist: state.watchlist,
        portfolioGroups: state.portfolioGroups,
        activeGroupId: state.activeGroupId,
        portfolio: state.portfolio,
        transactions: state.transactions,
        targetWeights: state.targetWeights,
        hideBalances: state.hideBalances,
        displayCurrency: state.displayCurrency,
        realizedPnL: state.realizedPnL,
        priceAlerts: state.priceAlerts,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;

        try {
          if (state.displayCurrency !== 'TRY' && state.displayCurrency !== 'USD') {
            state.displayCurrency = 'TRY';
          }
          if (!Array.isArray(state.priceAlerts)) {
            state.priceAlerts = [];
          }
          // Auto-migration from flat portfolio to portfolioGroups
          if (!Array.isArray(state.portfolioGroups) || state.portfolioGroups.length === 0) {
            const assets = Array.isArray(state.portfolio) && state.portfolio.length > 0
              ? state.portfolio
              : DEFAULT_INITIAL_ASSETS;

            state.portfolioGroups = [
              {
                id: 'group-main',
                name: 'Portföy 1',
                assets,
                realizedPnL: state.realizedPnL || 0,
                createdAt: Date.now(),
              },
              {
                id: 'group-spot',
                name: 'Portföy 2',
                assets: [],
                realizedPnL: 0,
                createdAt: Date.now(),
              },
            ];
            state.activeGroupId = 'group-main';
          } else {
            // Keep group names intact, ensuring safe assets array and valid realizedPnL
            state.portfolioGroups = state.portfolioGroups.map((g, idx) => {
              if (!g) return g;
              const safeAssets = Array.isArray(g.assets) ? g.assets : [];
              return {
                ...g,
                name: g.name || `Portföy ${idx + 1}`,
                assets: safeAssets,
                realizedPnL: typeof g.realizedPnL === 'number' ? g.realizedPnL : 0,
                transactions: Array.isArray(g.transactions) ? g.transactions : [],
                targetWeights:
                  g.targetWeights && typeof g.targetWeights === 'object' ? g.targetWeights : {},
              };
            });
          }

          // Validate active group and synchronize active state
          const active =
            (Array.isArray(state.portfolioGroups) &&
              state.portfolioGroups.find((g) => g && g.id === state.activeGroupId)) ||
            (Array.isArray(state.portfolioGroups) && state.portfolioGroups[0]) ||
            DEFAULT_GROUPS[0];

          state.activeGroupId = active.id;
          state.portfolio = Array.isArray(active.assets) ? [...active.assets] : [];
          state.transactions = Array.isArray(active.transactions) ? [...active.transactions] : [];
          state.targetWeights = active.targetWeights ? { ...active.targetWeights } : {};
          state.realizedPnL = active.realizedPnL || 0;
        } catch (err) {
          console.warn('TraceX store rehydration fallback applied:', err);
          state.portfolioGroups = DEFAULT_GROUPS;
          state.activeGroupId = 'group-main';
          state.portfolio = DEFAULT_INITIAL_ASSETS;
        }
      },
    }
  )
);
