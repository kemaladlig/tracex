import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const createStorageMock = () => {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  };
};

let useCryptoStore: typeof import('../useCryptoStore').useCryptoStore;

beforeAll(async () => {
  vi.stubGlobal('localStorage', createStorageMock());
  ({ useCryptoStore } = await import('../useCryptoStore'));
});

beforeEach(() => {
  useCryptoStore.setState({
    watchlist: ['BTCUSDT'],
    portfolio: [],
    transactions: [],
    targetWeights: {},
    portfolioGroups: [
      {
        id: 'group-main',
        name: 'Portföy 1',
        assets: [],
        transactions: [],
        targetWeights: {},
        realizedPnL: 0,
        createdAt: 1,
      },
    ],
    activeGroupId: 'group-main',
    realizedPnL: 0,
    displayCurrency: 'TRY',
    priceAlerts: [],
    recentTriggeredAlerts: [],
    tickers: {},
    tryRate: 40,
    eurRate: 1.1,
  });
});

describe('useCryptoStore', () => {
  it('stores exact per-unit costBasisUsd for new assets regardless of quantity', () => {
    const store = useCryptoStore.getState();

    store.addPortfolioAsset({ symbol: 'SOLUSDT', amount: 10, buyPrice: 150 });
    store.addPortfolioAsset({ symbol: 'BTCUSDT', amount: 0.1, buyPrice: 90000 });

    const portfolio = useCryptoStore.getState().portfolio;
    const sol = portfolio.find((a) => a.symbol === 'SOLUSDT');
    const btc = portfolio.find((a) => a.symbol === 'BTCUSDT');

    expect(sol?.costBasisUsd).toBe(150);
    expect(btc?.costBasisUsd).toBe(90000);
  });

  it('computes weighted average buyPrice and costBasisUsd on DCA add', () => {
    const store = useCryptoStore.getState();
    store.addPortfolioAsset({ symbol: 'ETHUSDT', amount: 1, buyPrice: 2000 });
    store.addPortfolioAsset({ symbol: 'ETHUSDT', amount: 3, buyPrice: 3000 });

    const eth = useCryptoStore.getState().portfolio.find((a) => a.symbol === 'ETHUSDT');
    expect(eth?.amount).toBe(4);
    expect(eth?.buyPrice).toBe(2750);
    expect(eth?.costBasisUsd).toBe(2750);
  });

  it('updates an existing portfolio asset and syncs the active portfolio group', () => {
    const store = useCryptoStore.getState();
    store.addPortfolioAsset({ symbol: 'SOLUSDT', amount: 5, buyPrice: 120 });

    const sol = useCryptoStore.getState().portfolio[0];
    expect(sol).toBeDefined();

    store.updatePortfolioAsset(sol.id, { amount: 8, buyPrice: 145 });

    const nextState = useCryptoStore.getState();
    const updated = nextState.portfolio[0];
    expect(updated.amount).toBe(8);
    expect(updated.buyPrice).toBe(145);
    expect(updated.costBasisUsd).toBe(145);
    expect(nextState.portfolioGroups[0].assets[0].amount).toBe(8);
    expect(nextState.portfolioGroups[0].assets[0].buyPrice).toBe(145);
  });

  it('manages price alerts lifecycle and displayCurrency toggle', () => {
    const store = useCryptoStore.getState();
    expect(store.displayCurrency).toBe('TRY');

    store.toggleDisplayCurrency();
    expect(useCryptoStore.getState().displayCurrency).toBe('USD');

    store.addPriceAlert('BTCUSDT', 105000, 'above');
    store.addPriceAlert('ETHUSDT', 2500, 'below');
    const alerts = useCryptoStore.getState().priceAlerts;
    expect(alerts).toHaveLength(2);

    const btcAlert = alerts.find((a) => a.symbol === 'BTCUSDT')!;
    store.triggerPriceAlerts([btcAlert.id]);

    let state = useCryptoStore.getState();
    expect(state.priceAlerts.find((a) => a.id === btcAlert.id)?.triggeredAt).toBeTypeOf('number');
    expect(state.recentTriggeredAlerts).toHaveLength(1);

    store.dismissTriggeredAlert(btcAlert.id);
    expect(useCryptoStore.getState().recentTriggeredAlerts).toHaveLength(0);

    store.clearTriggeredAlerts();
    state = useCryptoStore.getState();
    expect(state.priceAlerts).toHaveLength(1);
    expect(state.priceAlerts[0].symbol).toBe('ETHUSDT');

    store.removePriceAlert(state.priceAlerts[0].id);
    expect(useCryptoStore.getState().priceAlerts).toHaveLength(0);
  });

  it('auto-records buy, dca, edit, and sell transactions per portfolio group and isolates targetWeights', () => {
    const store = useCryptoStore.getState();

    store.addPortfolioAsset({ symbol: 'BTCUSDT', amount: 0.2, buyPrice: 80000 });
    store.addPortfolioAsset({ symbol: 'BTCUSDT', amount: 0.1, buyPrice: 95000 });

    const btc = useCryptoStore.getState().portfolio.find((a) => a.symbol === 'BTCUSDT')!;
    store.updatePortfolioAsset(btc.id, { amount: 0.3, buyPrice: 84000 });
    store.sellPortfolioAsset(btc.id, 0.1, 90000);
    store.setTargetWeights({ BTCUSDT: 65, ETHUSDT: 35 });

    const mainState = useCryptoStore.getState();
    expect(mainState.transactions).toHaveLength(4);
    expect(mainState.transactions[0].type).toBe('sell');
    expect(mainState.transactions[0].realizedPnLUsd).toBeCloseTo(600, 2);
    expect(mainState.transactions[1].type).toBe('edit');
    expect(mainState.transactions[2].type).toBe('dca');
    expect(mainState.transactions[3].type).toBe('buy');
    expect(mainState.targetWeights).toEqual({ BTCUSDT: 65, ETHUSDT: 35 });

    const secondId = mainState.createPortfolioGroup('Uzun Vade');
    expect(useCryptoStore.getState().transactions).toHaveLength(0);
    expect(useCryptoStore.getState().targetWeights).toEqual({});

    useCryptoStore.getState().switchPortfolioGroup('group-main');
    expect(useCryptoStore.getState().transactions).toHaveLength(4);
    expect(useCryptoStore.getState().targetWeights).toEqual({ BTCUSDT: 65, ETHUSDT: 35 });

    expect(secondId).toBeTruthy();
  });
});
