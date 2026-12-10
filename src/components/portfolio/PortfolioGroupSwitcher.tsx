import React, { useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  FolderKanban,
  Plus,
  Download,
  Upload,
  Trash2,
  Edit2,
  Check,
  X,
  FileSpreadsheet,
} from 'lucide-react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { useWalletDisplay } from '../../hooks/useWalletDisplay';
import { buildPortfolioValuation } from '../../utils/portfolioValuation';
import type { PortfolioBackupData } from '../../types/crypto';

const CONVERSION_SYMBOLS = ['USDTTRY', 'EURUSDT', 'BTCUSDT', 'ETHUSDT', 'BNBUSDT'];

export const PortfolioGroupSwitcher: React.FC = () => {
  const portfolioGroups = useCryptoStore((state) => state.portfolioGroups);
  const activeGroupId = useCryptoStore((state) => state.activeGroupId);
  const hideBalances = useCryptoStore((state) => state.hideBalances);
  const tryRate = useCryptoStore((state) => state.tryRate);
  const eurRate = useCryptoStore((state) => state.eurRate);
  const switchPortfolioGroup = useCryptoStore((state) => state.switchPortfolioGroup);
  const createPortfolioGroup = useCryptoStore((state) => state.createPortfolioGroup);
  const renamePortfolioGroup = useCryptoStore((state) => state.renamePortfolioGroup);
  const deletePortfolioGroup = useCryptoStore((state) => state.deletePortfolioGroup);
  const exportBackupData = useCryptoStore((state) => state.exportBackupData);
  const importBackupData = useCryptoStore((state) => state.importBackupData);
  const { formatBalance } = useWalletDisplay();

  const groupPrices = useCryptoStore(
    useShallow((state) => {
      const prices: Record<string, number | undefined> = {};
      const symbols = new Set<string>(CONVERSION_SYMBOLS);
      for (const group of state.portfolioGroups) {
        for (const asset of group.assets) {
          symbols.add(asset.symbol);
        }
      }
      for (const symbol of symbols) {
        prices[symbol] = state.tickers[symbol]?.price;
      }
      return prices;
    })
  );

  const allGroupsTotalUsd = useMemo(() => {
    if (portfolioGroups.length <= 1) return 0;
    return portfolioGroups.reduce(
      (sum, group) =>
        sum + buildPortfolioValuation(group.assets, groupPrices, {}, { tryRate, eurRate }).totalValueUsd,
      0
    );
  }, [eurRate, groupPrices, portfolioGroups, tryRate]);

  const [isCreating, setIsCreating] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeGroup = portfolioGroups.find((g) => g.id === activeGroupId) || portfolioGroups[0];

  const showFeedback = (text: string, isError = false) => {
    setFeedbackMessage({ text, isError });
    setTimeout(() => {
      setFeedbackMessage(null);
    }, 3500);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    createPortfolioGroup(newGroupName.trim());
    setNewGroupName('');
    setIsCreating(false);
    showFeedback('Yeni portföy grubu oluşturuldu.');
  };

  const handleStartRename = (group: { id: string; name: string }) => {
    setEditingGroupId(group.id);
    setEditName(group.name);
  };

  const handleSaveRename = (groupId: string) => {
    if (editName.trim()) {
      renamePortfolioGroup(groupId, editName.trim());
      showFeedback('Grup adı güncellendi.');
    }
    setEditingGroupId(null);
    setEditName('');
  };

  const handleDelete = (groupId: string, name: string) => {
    if (portfolioGroups.length <= 1) {
      showFeedback('Tek kalan ana portföy grubu silinemez.', true);
      return;
    }
    if (window.confirm(`"${name}" portföy grubunu ve içindeki kayıtları silmek istediğinize emin misiniz?`)) {
      deletePortfolioGroup(groupId);
      showFeedback(`"${name}" grubu silindi.`);
    }
  };

  const handleExportJSON = () => {
    try {
      const data = exportBackupData();
      const jsonStr = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const now = new Date();
      const dateStr = now.toISOString().split('T')[0];
      const link = document.createElement('a');
      link.href = url;
      link.download = `tracex-portfolio-backup-${dateStr}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showFeedback('Yedek JSON dosyası indirildi.');
    } catch {
      showFeedback('Yedek dışa aktarma hatası oluştu.', true);
    }
  };

  const handleTriggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const text = evt.target?.result as string;
        const parsed = JSON.parse(text) as PortfolioBackupData;
        const result = importBackupData(parsed);
        showFeedback(result.message, !result.success);
      } catch {
        showFeedback('Geçersiz JSON formatı. Lütfen TraceX yedeği seçin.', true);
      } finally {
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="forced-border-fallback rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 mb-4 shadow-xs">
      {/* Top Bar: Group Title & Backup/Restore Actions */}
      <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
          <FolderKanban className="w-4 h-4 text-blue-600 dark:text-blue-400 stroke-[1.75]" />
          <span>Portföy Grupları</span>
          <span className="text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full tabular-nums">
            {portfolioGroups.length}
          </span>
        </div>

        {/* JSON Backup / Restore Buttons */}
        <div className="flex items-center gap-1.5">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".json"
            className="hidden"
          />

          <button
            type="button"
            onClick={handleExportJSON}
            title="Tüm portföyü ve takip listesini JSON olarak indir"
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-medium transition-colors cursor-pointer"
          >
            <Download className="w-3 h-3 stroke-[1.75]" />
            <span>Yedek Al</span>
          </button>

          <button
            type="button"
            onClick={handleTriggerFileInput}
            title="Daha önce indirdiğiniz TraceX JSON yedeğini yükleyin"
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-medium transition-colors cursor-pointer"
          >
            <Upload className="w-3 h-3 stroke-[1.75]" />
            <span>Yükle</span>
          </button>
        </div>
      </div>

      {/* Feedback Toast Banner if any */}
      {feedbackMessage && (
        <div
          className={`mb-2.5 px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 ${
            feedbackMessage.isError
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300'
          }`}
        >
          <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
          <span>{feedbackMessage.text}</span>
        </div>
      )}

      {/* Horizontal Group Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {portfolioGroups.map((group) => {
          const isActive = group.id === activeGroupId;
          const isEditing = editingGroupId === group.id;

          if (isEditing) {
            return (
              <div
                key={group.id}
                className="flex items-center gap-1 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-2 py-1 rounded-lg shrink-0"
              >
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  maxLength={18}
                  className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-2 py-0.5 text-xs font-medium text-slate-900 dark:text-slate-100 rounded-md focus:outline-none focus:border-blue-600 w-24"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => handleSaveRename(group.id)}
                  className="p-1 bg-emerald-600 text-white rounded-md hover:bg-emerald-700 cursor-pointer"
                  title="Kaydet"
                >
                  <Check className="w-3 h-3 stroke-[2]" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingGroupId(null)}
                  className="p-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  title="Vazgeç"
                >
                  <X className="w-3 h-3 stroke-[2]" />
                </button>
              </div>
            );
          }

          return (
            <div
              key={group.id}
              className={`group flex items-center rounded-lg border text-xs font-semibold shrink-0 transition-colors ${
                isActive
                  ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600 shadow-2xs'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <button
                type="button"
                onClick={() => switchPortfolioGroup(group.id)}
                className="px-3 py-1.5 flex items-center gap-1.5 cursor-pointer"
              >
                <span className="truncate max-w-27.5">{group.name}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold tabular-nums ${
                    isActive ? 'bg-white/15 text-white' : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {group.assets.length}
                </span>
              </button>

              {/* Group Mini Actions (Rename & Delete) */}
              <div
                className={`flex items-center gap-0.5 pr-1.5 border-l ${
                  isActive ? 'border-slate-700 dark:border-blue-500' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleStartRename(group)}
                  title="Grubu Yeniden Adlandır"
                  className={`p-1 rounded cursor-pointer transition-colors ${
                    isActive ? 'text-slate-300 hover:text-white' : 'text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Edit2 className="w-3 h-3 stroke-[1.75]" />
                </button>
                {portfolioGroups.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDelete(group.id, group.name)}
                    title="Grubu Sil"
                    className={`p-1 rounded cursor-pointer transition-colors ${
                      isActive ? 'text-rose-300 hover:text-rose-200' : 'text-slate-400 hover:text-rose-600 dark:hover:text-rose-400'
                    }`}
                  >
                    <Trash2 className="w-3 h-3 stroke-[1.75]" />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {/* Add New Group Button or Inline Input */}
        {isCreating ? (
          <form
            onSubmit={handleCreateSubmit}
            className="flex items-center gap-1 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-2 py-1 rounded-lg shrink-0"
          >
            <input
              type="text"
              placeholder="Grup Adı..."
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              maxLength={18}
              className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-2 py-0.5 text-xs font-medium text-slate-900 dark:text-slate-100 rounded-md focus:outline-none focus:border-blue-600 w-24"
              autoFocus
            />
            <button
              type="submit"
              className="p-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer"
              title="Ekle"
            >
              <Check className="w-3 h-3 stroke-[2]" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsCreating(false);
                setNewGroupName('');
              }}
              className="p-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              title="İptal"
            >
              <X className="w-3 h-3 stroke-[2]" />
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200/80 dark:border-blue-800/70 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 text-xs font-semibold transition-colors cursor-pointer shrink-0"
            title="Yeni Portföy Grubu Ekle"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2]" />
            <span>Yeni Grup</span>
          </button>
        )}
      </div>

      {/* Active Group Context Caption & All-Groups Consolidated Net Worth */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
        <span>
          Aktif Kasa: <strong className="text-slate-900 dark:text-slate-100">{activeGroup?.name}</strong> ·{' '}
          <span className="tabular-nums">{activeGroup?.assets.length || 0} Pozisyon</span>
        </span>
        {portfolioGroups.length > 1 && (
          <span className="bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/70 px-2 py-0.5 rounded-md text-blue-700 dark:text-blue-300 font-semibold tabular-nums">
            Tüm Kasalar: {hideBalances ? '••••••' : formatBalance(allGroupsTotalUsd, 0)}
          </span>
        )}
      </div>
    </div>
  );
};
