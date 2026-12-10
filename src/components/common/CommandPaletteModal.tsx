import { useEffect, useMemo, useState } from 'react';
import type { FC } from 'react';
import {
  Activity,
  Calculator,
  Compass,
  Coins,
  Eye,
  EyeOff,
  Home,
  Moon,
  Search,
  Sun,
  Wallet,
} from 'lucide-react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { useColorScheme } from '../../hooks/useColorScheme';
import { fetchAllUsdtPairs, type CoinSearchResult } from '../../services/binanceApi';
import { cleanSymbol, formatCurrency, formatPercentage } from '../../utils/formatters';
import { Modal } from './Modal';

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface PaletteEntry {
  id: string;
  group: 'command' | 'portfolio' | 'market';
  label: string;
  subtitle: string;
  symbol?: string;
  rightText?: string;
  run: () => void;
}

export const CommandPaletteModal: FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [marketCoins, setMarketCoins] = useState<CoinSearchResult[]>([]);

  const portfolio = useCryptoStore((state) => state.portfolio);
  const tickers = useCryptoStore((state) => state.tickers);
  const hideBalances = useCryptoStore((state) => state.hideBalances);
  const displayCurrency = useCryptoStore((state) => state.displayCurrency);
  const setActiveTab = useCryptoStore((state) => state.setActiveTab);
  const setSelectedCoinForChart = useCryptoStore((state) => state.setSelectedCoinForChart);
  const toggleHideBalances = useCryptoStore((state) => state.toggleHideBalances);
  const toggleDisplayCurrency = useCryptoStore((state) => state.toggleDisplayCurrency);
  const openTradeCalculator = useCryptoStore((state) => state.openTradeCalculator);
  const { isDark, toggleColorScheme } = useColorScheme();

  useEffect(() => {
    if (!isOpen) return;
    let alive = true;
    void fetchAllUsdtPairs().then((coins) => {
      if (alive) setMarketCoins(coins);
    });
    return () => {
      alive = false;
    };
  }, [isOpen]);

  const cleanQuery = query.trim().toLowerCase();

  const entries = useMemo<PaletteEntry[]>(() => {
    const commands: PaletteEntry[] = [
      {
        id: 'cmd-home',
        group: 'command',
        label: 'Özet Sekmesine Geç',
        subtitle: 'Canlı BTC kokpiti ve hızlı barometre',
        run: () => {
          setActiveTab('home');
          onClose();
        },
      },
      {
        id: 'cmd-markets',
        group: 'command',
        label: 'Piyasa Sekmesine Geç',
        subtitle: 'Takip listesi, kategoriler ve sıralama',
        run: () => {
          setActiveTab('markets');
          onClose();
        },
      },
      {
        id: 'cmd-analytics',
        group: 'command',
        label: 'Analiz Terminaline Geç',
        subtitle: 'Sektör rotasyonu, vadeli baz ve teknik tarama',
        run: () => {
          setActiveTab('analytics');
          onClose();
        },
      },
      {
        id: 'cmd-portfolio',
        group: 'command',
        label: 'Cüzdan & Risk Sekmesine Geç',
        subtitle: 'Portföy, dengeleme planı ve işlem geçmişi',
        run: () => {
          setActiveTab('portfolio');
          onClose();
        },
      },
      {
        id: 'cmd-calc',
        group: 'command',
        label: 'Pozisyon Risk & DCA Hesaplayıcı',
        subtitle: 'R:R oranı, stop-loss lot ve ortalama maliyet simülatörü',
        run: () => {
          onClose();
          openTradeCalculator('BTCUSDT');
        },
      },
      {
        id: 'cmd-theme',
        group: 'command',
        label: isDark ? 'Açık Temaya Geç' : 'Koyu Temaya Geç',
        subtitle: 'TraceX Institutional görünüm temasını değiştir',
        run: () => {
          toggleColorScheme();
          onClose();
        },
      },
      {
        id: 'cmd-currency',
        group: 'command',
        label: `Para Birimi: ${displayCurrency === 'TRY' ? 'USD ($) Yap' : 'TRY (₺) Yap'}`,
        subtitle: 'Cüzdan ve özet ekranlarında görüntülenen birim',
        run: () => {
          toggleDisplayCurrency();
          onClose();
        },
      },
      {
        id: 'cmd-privacy',
        group: 'command',
        label: hideBalances ? 'Bakiyeleri Göster' : 'Bakiyeleri Gizle',
        subtitle: 'Gizlilik modunu aç veya kapat',
        run: () => {
          toggleHideBalances();
          onClose();
        },
      },
    ];

    const matchedCommands = cleanQuery
      ? commands.filter(
          (c) =>
            c.label.toLowerCase().includes(cleanQuery) ||
            c.subtitle.toLowerCase().includes(cleanQuery)
        )
      : commands.slice(0, 6);

    const portfolioEntries: PaletteEntry[] = portfolio
      .filter((asset) => {
        if (!cleanQuery) return true;
        const { base } = cleanSymbol(asset.symbol);
        return (
          base.toLowerCase().includes(cleanQuery) ||
          asset.symbol.toLowerCase().includes(cleanQuery)
        );
      })
      .slice(0, 5)
      .map((asset) => {
        const { base } = cleanSymbol(asset.symbol);
        const live = tickers[asset.symbol]?.price;
        return {
          id: `port-${asset.id}`,
          group: 'portfolio',
          symbol: asset.symbol,
          label: `${base} Pozisyonu`,
          subtitle: hideBalances ? 'Cüzdan varlığı · Miktar gizli' : `Cüzdan: ${asset.amount} ${base}`,
          rightText: live ? formatCurrency(live, 'USD', 1) : undefined,
          run: () => {
            onClose();
            setSelectedCoinForChart(asset.symbol);
          },
        };
      });

    const marketMatches = (cleanQuery
      ? marketCoins.filter(
          (c) =>
            c.baseAsset.toLowerCase().includes(cleanQuery) ||
            c.symbol.toLowerCase().includes(cleanQuery)
        )
      : marketCoins
    )
      .slice(0, 12)
      .map(
        (coin): PaletteEntry => ({
          id: `mkt-${coin.symbol}`,
          group: 'market',
          symbol: coin.symbol,
          label: `${coin.baseAsset} / USDT`,
          subtitle: formatPercentage(coin.changePercent24h),
          rightText: formatCurrency(coin.price, 'USD', 1),
          run: () => {
            onClose();
            setSelectedCoinForChart(coin.symbol);
          },
        })
      );

    return [...matchedCommands, ...portfolioEntries, ...marketMatches];
  }, [
    cleanQuery,
    displayCurrency,
    hideBalances,
    isDark,
    marketCoins,
    onClose,
    openTradeCalculator,
    portfolio,
    setActiveTab,
    setSelectedCoinForChart,
    tickers,
    toggleColorScheme,
    toggleDisplayCurrency,
    toggleHideBalances,
  ]);

  if (!isOpen) return null;

  const safeActiveIndex = Math.min(activeIndex, Math.max(0, entries.length - 1));

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((idx) => (entries.length ? (idx + 1) % entries.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((idx) =>
        entries.length ? (idx <= 0 ? entries.length - 1 : idx - 1) : 0
      );
    } else if (e.key === 'Enter' && entries[safeActiveIndex]) {
      e.preventDefault();
      entries[safeActiveIndex].run();
    }
  };

  const renderIcon = (entry: PaletteEntry) => {
    if (entry.id === 'cmd-home') return <Home className="w-4 h-4 stroke-[1.75]" />;
    if (entry.id === 'cmd-markets') return <Compass className="w-4 h-4 stroke-[1.75]" />;
    if (entry.id === 'cmd-analytics') return <Activity className="w-4 h-4 stroke-[1.75]" />;
    if (entry.id === 'cmd-portfolio') return <Wallet className="w-4 h-4 stroke-[1.75]" />;
    if (entry.id === 'cmd-calc') return <Calculator className="w-4 h-4 stroke-[1.75]" />;
    if (entry.id === 'cmd-theme') {
      return isDark ? (
        <Sun className="w-4 h-4 text-amber-400 stroke-[1.75]" />
      ) : (
        <Moon className="w-4 h-4 stroke-[1.75]" />
      );
    }
    if (entry.id === 'cmd-privacy') {
      return hideBalances ? (
        <Eye className="w-4 h-4 stroke-[1.75]" />
      ) : (
        <EyeOff className="w-4 h-4 stroke-[1.75]" />
      );
    }
    return <Coins className="w-4 h-4 stroke-[1.75]" />;
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      variant="centered"
      title={
        <span className="flex items-center gap-2">
          <Search className="w-4 h-4 text-blue-600 dark:text-blue-400 stroke-[1.75]" />
          <span>Hızlı Komut & Coin Ara</span>
        </span>
      }
      subtitle="↑↓ ile gezin · Enter ile aç · Hesapla simgesiyle R:R simülatörüne git"
    >
      <div className="p-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
        <div className="relative flex items-center">
          <Search className="absolute left-3.5 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Coin sembolü (BTC, SOL), sekme veya hesaplayıcı ara..."
            aria-label="Komut veya coin ara"
            className="w-full min-h-11 pl-10 pr-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-2 divide-y divide-slate-100 dark:divide-slate-800 no-scrollbar">
        {entries.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            &quot;{query}&quot; için eşleşen komut veya coin bulunamadı.
          </div>
        ) : (
          entries.map((entry, idx) => {
            const isSelected = idx === safeActiveIndex;
            return (
              <div
                key={entry.id}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-xl transition-colors ${
                  isSelected
                    ? 'bg-blue-50/80 dark:bg-blue-950/50'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <button
                  type="button"
                  onClick={entry.run}
                  className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                      isSelected
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {renderIcon(entry)}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {entry.label}
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                      {entry.subtitle}
                    </span>
                  </span>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {entry.rightText && (
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                      {entry.rightText}
                    </span>
                  )}
                  {entry.symbol && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onClose();
                        openTradeCalculator(entry.symbol);
                      }}
                      title={`${entry.symbol} için Risk & DCA Hesapla`}
                      aria-label={`${entry.symbol} risk hesaplayıcı`}
                      className="min-h-8 min-w-8 p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer flex items-center justify-center"
                    >
                      <Calculator className="w-3.5 h-3.5 stroke-[1.75]" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </Modal>
  );
};
