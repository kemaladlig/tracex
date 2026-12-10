import React, { useState, useMemo } from 'react';
import { ArrowRight, Check, Trash2, HelpCircle, FileText, Zap } from 'lucide-react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { useWalletDisplay } from '../../hooks/useWalletDisplay';
import { parsePortfolioText, type ParsedAssetDraft } from '../../utils/portfolioParser';
import { Modal } from '../common/Modal';

interface SmartImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface EditableDraftAsset extends ParsedAssetDraft {
  priceInput: string;
}

export const SmartImportModal: React.FC<SmartImportModalProps> = ({ isOpen, onClose }) => {
  const [rawText, setRawText] = useState('');
  // User edits layered over the parse result: price overrides + removals, both keyed by symbol.
  // This keeps edits alive across textarea keystrokes and lets live prices fill in purely by derivation —
  // no effects, so no sync setState and no missed ticker updates.
  const [priceOverrides, setPriceOverrides] = useState<Record<string, string>>({});
  const [removedSymbols, setRemovedSymbols] = useState<string[]>([]);
  const [useLivePriceDefault, setUseLivePriceDefault] = useState(true);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const tickers = useCryptoStore((state) => state.tickers);
  const bulkAddPortfolioAssets = useCryptoStore((state) => state.bulkAddPortfolioAssets);
  const { formatBalance } = useWalletDisplay();

  // Parse + price resolution derived from raw text, edits, toggle, and live tickers
  const drafts: EditableDraftAsset[] = useMemo(() => {
    if (!rawText.trim()) return [];
    return parsePortfolioText(rawText)
      .filter((p) => !removedSymbols.includes(p.symbol))
      .map((p) => {
        const override = priceOverrides[p.symbol];
        let priceInput = override ?? (p.buyPrice !== undefined ? String(p.buyPrice) : '');
        if (!priceInput && useLivePriceDefault) {
          const livePrice = tickers[p.symbol]?.price;
          if (livePrice) priceInput = String(livePrice);
        }
        return { ...p, priceInput };
      });
  }, [rawText, removedSymbols, priceOverrides, useLivePriceDefault, tickers]);

  if (!isOpen) return null;

  const handlePriceChange = (index: number, val: string) => {
    const symbol = drafts[index]?.symbol;
    if (!symbol) return;
    setPriceOverrides((prev) => ({ ...prev, [symbol]: val }));
  };

  const handleRemoveItem = (index: number) => {
    const symbol = drafts[index]?.symbol;
    if (!symbol) return;
    setRemovedSymbols((prev) => (prev.includes(symbol) ? prev : [...prev, symbol]));
  };

  const totalCalculatedValue = drafts.reduce((sum, item) => {
    const price = parseFloat(item.priceInput) || tickers[item.symbol]?.price || 0;
    return sum + item.amount * price;
  }, 0);

  const handleImportAll = () => {
    if (drafts.length === 0) return;

    const payload = drafts.map((item) => {
      const livePrice = tickers[item.symbol]?.price || 0;
      const parsedPrice = parseFloat(item.priceInput);
      const buyPrice = !isNaN(parsedPrice) && parsedPrice > 0 ? parsedPrice : (livePrice > 0 ? livePrice : 1);

      return {
        symbol: item.symbol,
        amount: item.amount,
        buyPrice,
      };
    });

    bulkAddPortfolioAssets(payload);
    setFeedbackMessage(`${payload.length} varlık başarıyla portföyünüze aktarıldı!`);

    setTimeout(() => {
      setFeedbackMessage(null);
      setRawText('');
      setPriceOverrides({});
      setRemovedSymbols([]);
      onClose();
    }, 900);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      variant="centered"
      title={
        <span className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-800/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Zap className="w-4 h-4 stroke-[1.75]" />
          </span>
          <span>Akıllı Portföy İçe Aktar</span>
        </span>
      }
      subtitle="Binance TR / Web Kopyasını Yapıştırın"
    >
      {/* Scrollable Body */}
      <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1 no-scrollbar">
        {/* Info Hint */}
        <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-800/70">
          <div className="flex items-start gap-2.5">
            <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5 stroke-[1.75]" />
            <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong className="font-semibold text-slate-900 dark:text-slate-100">Nasıl Kullanılır? </strong>
              Binance TR veya herhangi bir borsadaki varlık tablonuzu seçip kopyalayın ve aşağıdaki alana yapıştırın. Sistem coinleri ve bakiyeleri otomatik ayıklar.
            </div>
          </div>
        </div>

        {/* Text Input Box */}
        <div>
          <div className="flex items-center justify-between mb-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            <label htmlFor="smart-import-textarea">Borsa Metnini veya Listeyi Yapıştırın</label>
            {drafts.length > 0 && (
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                ✓ {drafts.length} Varlık Tespit Edildi
              </span>
            )}
          </div>
          <textarea
            id="smart-import-textarea"
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Örnek: Binance TR bakiyelerini buraya yapıştırın veya:&#10;BTC 0.05&#10;ETH 1.2&#10;SOL 15"
            className="w-full p-3 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 resize-y placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
        </div>

        {/* Pricing Policy Toggle */}
        <label className="p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-between gap-3 cursor-pointer">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 stroke-[1.75]" />
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Alış fiyatı bilinmeyenleri canlı piyasa fiyatından başlat
            </span>
          </div>
          <input
            type="checkbox"
            checked={useLivePriceDefault}
            onChange={(e) => setUseLivePriceDefault(e.target.checked)}
            className="w-4 h-4 accent-blue-600 cursor-pointer shrink-0"
          />
        </label>

        {/* Parsed Assets Preview Table */}
        {drafts.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>Algılanan Varlıklar ({drafts.length})</span>
              <span className="text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                Tahmini Toplam: <strong className="text-slate-900 dark:text-slate-100">{formatBalance(totalCalculatedValue)}</strong>
              </span>
            </div>

            <div className="border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
              {drafts.map((asset, idx) => {
                const livePrice = tickers[asset.symbol]?.price;
                return (
                  <div
                    key={asset.symbol}
                    className="p-3 flex items-center justify-between gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-xs transition-colors"
                  >
                    <div className="w-24 shrink-0">
                      <span className="font-semibold text-slate-900 dark:text-slate-100 block text-xs">{asset.baseAsset}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block truncate tabular-nums">
                        Miktar: {asset.amount}
                      </span>
                    </div>

                    <div className="flex-1 flex items-center gap-2 justify-end">
                      <div className="text-right">
                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
                          Maliyet ($)
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={asset.priceInput}
                          onChange={(e) => handlePriceChange(idx, e.target.value)}
                          placeholder={livePrice ? String(livePrice) : 'Maliyet'}
                          className="w-24 px-2 py-1 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md text-right font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-blue-600 text-xs"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        title="Listeden Kaldır"
                        aria-label={`${asset.baseAsset} listeden kaldır`}
                        className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-md transition-colors cursor-pointer ml-1"
                      >
                        <Trash2 className="w-4 h-4 stroke-[1.75]" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : rawText.trim().length > 0 ? (
          <div className="p-3.5 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 rounded-xl text-center text-xs text-amber-800 dark:text-amber-300">
            Metin içerisinde uygun bir bakiye formatı bulunamadı. Lütfen coin sembolü ve miktar içerdiğinden emin olun.
          </div>
        ) : null}

        {feedbackMessage && (
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 rounded-xl text-center font-semibold text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-center gap-2">
            <Check className="w-4 h-4 stroke-[2]" />
            <span>{feedbackMessage}</span>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/90 flex items-center justify-between gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 px-4 py-2 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
        >
          İptal
        </button>

        <button
          type="button"
          onClick={handleImportAll}
          disabled={drafts.length === 0}
          className={`flex items-center gap-1.5 min-h-11 px-5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            drafts.length > 0
              ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs active:scale-[0.98]'
              : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
          }`}
        >
          <span className="tabular-nums">{drafts.length} Varlığı Portföye Aktar</span>
          <ArrowRight className="w-4 h-4 stroke-[1.75]" />
        </button>
      </div>
    </Modal>
  );
};
