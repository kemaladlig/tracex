import React, { useState, useMemo, useCallback, Suspense, lazy } from 'react';
import { ArrowUpDown, Coins, Plus, Zap } from 'lucide-react';
import type { PortfolioAsset } from '../../types/crypto';
import { useCryptoStore } from '../../store/useCryptoStore';
import { usePortfolioValuation } from '../../hooks/usePortfolioPrices';
import { PortfolioSummary } from './PortfolioSummary';
import { PortfolioGroupSwitcher } from './PortfolioGroupSwitcher';
import { PortfolioItem } from './PortfolioItem';

// Portfolio dialogs are heavy — load their chunks only when the user actually opens them
const AddAssetModal = lazy(() =>
  import('./AddAssetModal').then((m) => ({ default: m.AddAssetModal }))
);
const SellAssetModal = lazy(() =>
  import('./SellAssetModal').then((m) => ({ default: m.SellAssetModal }))
);
const EditAssetModal = lazy(() =>
  import('./EditAssetModal').then((m) => ({ default: m.EditAssetModal }))
);
const SmartImportModal = lazy(() =>
  import('./SmartImportModal').then((m) => ({ default: m.SmartImportModal }))
);

type SortOption = 'value' | 'pnl' | 'name';

export const PortfolioList: React.FC = () => {
  const portfolio = useCryptoStore((state) => state.portfolio);
  const valuation = usePortfolioValuation();
  const valuationById = useMemo(
    () => new Map(valuation.positions.map((position) => [position.asset.id, position])),
    [valuation.positions]
  );

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSmartImportOpen, setIsSmartImportOpen] = useState(false);
  const [selectedSymbolForBuy, setSelectedSymbolForBuy] = useState<string>('');
  const [assetToSell, setAssetToSell] = useState<PortfolioAsset | null>(null);
  const [assetToEdit, setAssetToEdit] = useState<PortfolioAsset | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('value');

  const [showDetails, setShowDetails] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tracex-portfolio-details') === 'true';
    } catch {
      return false;
    }
  });

  const toggleDetails = () => {
    setShowDetails((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('tracex-portfolio-details', String(next));
      } catch {}
      return next;
    });
  };

  const sortedPortfolio = useMemo(() => {
    const list = [...portfolio];
    if (sortBy === 'name') {
      return list.sort((a, b) => a.symbol.localeCompare(b.symbol));
    }
    if (sortBy === 'value') {
      return list.sort((a, b) =>
        (valuationById.get(b.id)?.currentValueUsd ?? 0) - (valuationById.get(a.id)?.currentValueUsd ?? 0)
      );
    }
    if (sortBy === 'pnl') {
      return list.sort((a, b) => (valuationById.get(b.id)?.pnlUsd ?? 0) - (valuationById.get(a.id)?.pnlUsd ?? 0));
    }
    return list;
  }, [portfolio, sortBy, valuationById]);

  const handleBuyMore = useCallback((symbol: string) => {
    setSelectedSymbolForBuy(symbol);
    setIsAddModalOpen(true);
  }, []);

  const handleOpenAdd = useCallback(() => {
    setSelectedSymbolForBuy('');
    setIsAddModalOpen(true);
  }, []);

  const handleSell = useCallback((item: PortfolioAsset) => setAssetToSell(item), []);
  const handleEdit = useCallback((item: PortfolioAsset) => setAssetToEdit(item), []);

  const handleAddClose = useCallback(() => {
    setIsAddModalOpen(false);
    setSelectedSymbolForBuy('');
  }, []);

  const handleSmartImportClose = useCallback(() => setIsSmartImportOpen(false), []);
  const handleSellClose = useCallback(() => setAssetToSell(null), []);
  const handleEditClose = useCallback(() => setAssetToEdit(null), []);

  return (
    <div className="flex flex-col pb-36 lg:pb-10 px-4 md:px-6 w-full">
      {/* Multi-Portfolio Group Tabs & Backup Toolbar */}
      <div className="mt-4 stagger-item" style={{ '--stagger-idx': 0 } as React.CSSProperties}>
        <PortfolioGroupSwitcher />
      </div>

      {/* Desktop: sticky summary beside the asset grid */}
      <div className="lg:flex lg:items-start lg:gap-4">
        {/* Portfolio Top PnL Summary */}
        <div
          className="stagger-item lg:w-80 xl:w-88 lg:shrink-0 lg:sticky lg:top-17.5"
          style={{ '--stagger-idx': 1 } as React.CSSProperties}
        >
          <PortfolioSummary
            onAddClick={handleOpenAdd}
            onSmartImportClick={() => setIsSmartImportOpen(true)}
            showDetails={showDetails}
            onToggleDetails={toggleDetails}
          />
        </div>

        {/* Assets List Section */}
        <div className="flex-1 min-w-0">
          {/* Assets List Section Header & Sorter */}
          <div
            className="flex items-center justify-between px-1 mb-3 mt-4 lg:mt-0 stagger-item"
            style={{ '--stagger-idx': 2 } as React.CSSProperties}
          >
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <Coins className="w-4 h-4 text-blue-600 stroke-[1.75]" />
              <span className="tabular-nums">Varlıklarım ({portfolio.length})</span>
            </div>

            {portfolio.length > 1 && (
              <div className="flex items-center gap-1.5 bg-white border border-slate-300 px-2.5 py-1.5 rounded-lg shadow-2xs">
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 stroke-[1.75]" />
                <select
                  aria-label="Varlıkları sırala"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none cursor-pointer"
                >
                  <option value="value">Değere Göre</option>
                  <option value="pnl">Kâr / Zarara Göre</option>
                  <option value="name">İsme Göre</option>
                </select>
              </div>
            )}
          </div>

          {/* Assets Items */}
          {sortedPortfolio.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3 content-start">
              {sortedPortfolio.map((asset, idx) => (
                <PortfolioItem
                  key={asset.id}
                  asset={asset}
                  index={3 + idx}
                  showPnL={showDetails}
                  onBuyMoreClick={handleBuyMore}
                  onSellClick={handleSell}
                  onEditClick={handleEdit}
                />
              ))}
            </div>
          ) : (
            <div className="forced-border-fallback text-center py-12 px-4 rounded-2xl bg-white border border-slate-200 shadow-xs mt-2">
              <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-3">
                <Coins className="w-6 h-6 stroke-[1.75]" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900 mb-1">Henüz varlık bulunmuyor</h3>
              <p className="text-xs text-slate-500 mb-5 max-w-xs mx-auto leading-relaxed">
                Portföyünüzü ve anlık kâr/zarar durumunuzu takip etmek için ilk varlığınızı ekleyin veya borsa listenizi yapıştırın.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsSmartImportOpen(true)}
                  className="inline-flex items-center gap-1.5 min-h-10 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer active:scale-[0.98]"
                >
                  <Zap className="w-4 h-4 text-blue-600 stroke-[1.75]" /> Akıllı İçe Aktar
                </button>
                <button
                  type="button"
                  onClick={handleOpenAdd}
                  className="inline-flex items-center gap-1.5 min-h-10 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer active:scale-[0.98]"
                >
                  <Plus className="w-4 h-4 stroke-[2]" /> Tek Varlık Ekle
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add Modal — mounted (and chunk fetched) only while open */}
      {isAddModalOpen && (
        <Suspense fallback={null}>
          <AddAssetModal
            isOpen
            initialSymbol={selectedSymbolForBuy}
            onClose={handleAddClose}
          />
        </Suspense>
      )}

      {/* Smart Import Modal */}
      {isSmartImportOpen && (
        <Suspense fallback={null}>
          <SmartImportModal isOpen onClose={handleSmartImportClose} />
        </Suspense>
      )}

      {/* Sell Modal */}
      {assetToSell && (
        <Suspense fallback={null}>
          <SellAssetModal asset={assetToSell} isOpen onClose={handleSellClose} />
        </Suspense>
      )}

      {/* Edit Modal */}
      {assetToEdit && (
        <Suspense fallback={null}>
          <EditAssetModal asset={assetToEdit} isOpen onClose={handleEditClose} />
        </Suspense>
      )}
    </div>
  );
};
