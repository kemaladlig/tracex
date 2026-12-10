import React, { useState } from 'react';
import {
  Bell,
  Eye,
  EyeOff,
  Download,
  Smartphone,
  Share,
  PlusSquare,
  Sun,
  Moon,
  Search,
} from 'lucide-react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useColorScheme } from '../../hooks/useColorScheme';
import { triggerHaptic } from '../../utils/haptics';
import { Modal } from './Modal';
import { PriceAlertsModal } from './PriceAlertsModal';
import { BrandLogo } from './BrandLogo';

export const Header: React.FC = () => {
  const connectionStatus = useCryptoStore((state) => state.connectionStatus);
  const hideBalances = useCryptoStore((state) => state.hideBalances);
  const toggleHideBalances = useCryptoStore((state) => state.toggleHideBalances);
  const displayCurrency = useCryptoStore((state) => state.displayCurrency);
  const toggleDisplayCurrency = useCryptoStore((state) => state.toggleDisplayCurrency);
  const priceAlerts = useCryptoStore((state) => state.priceAlerts);
  const activeTab = useCryptoStore((state) => state.activeTab);
  const openCommandPalette = useCryptoStore((state) => state.openCommandPalette);

  const { isDark, toggleColorScheme } = useColorScheme();
  const { isInstallable, isStandalone, installApp } = usePWAInstall();
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [showAlertsModal, setShowAlertsModal] = useState(false);
  const activeAlertsCount = priceAlerts.filter((alert) => !alert.triggeredAt).length;

  const handleInstallClick = () => {
    setShowInstallGuide(true);
  };

  return (
    <>
      <header className="sticky top-0 z-30 w-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-4 md:px-6 py-2.5 pt-safe transition-colors">
        <div className="flex items-center justify-between max-w-lg mx-auto md:max-w-none 2xl:max-w-400">
          {/* Brand Stamp (mobile/tablet only — desktop sidebar owns branding) */}
          <div className="flex items-center gap-2 lg:hidden">
            <BrandLogo className="w-8 h-8 rounded-lg shadow-xs shrink-0" />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-900 dark:text-slate-100 tracking-tight text-base leading-none">
                  TraceX
                </span>
                <span className="hidden sm:inline-block text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded-md">
                  v2.5
                </span>
                <span
                  title={
                    connectionStatus === 'connected'
                      ? 'Canlı Akış Aktif'
                      : connectionStatus === 'connecting'
                      ? 'Bağlantı Kuruluyor...'
                      : 'Bağlantı Kesildi'
                  }
                  className={`inline-block w-2 h-2 rounded-full shrink-0 ${
                    connectionStatus === 'connected'
                      ? 'bg-emerald-500 ring-2 ring-emerald-500/20 animate-livePulse'
                      : connectionStatus === 'connecting'
                      ? 'bg-amber-500 ring-2 ring-amber-500/20 animate-livePulse'
                      : 'bg-rose-500 ring-2 ring-rose-500/20'
                  }`}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                Piyasa & Portföy
              </p>
            </div>
          </div>

          {/* Action Controls */}
          <div className="flex items-center gap-1 sm:gap-2 ml-auto">
            {/* Command Palette Trigger */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                openCommandPalette();
              }}
              title="Hızlı Komut & Coin Ara (⌘K)"
              aria-label="Hızlı Komut Paleti"
              className="flex min-h-11 min-w-11 sm:min-w-0 sm:px-3 items-center justify-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer active:scale-[0.98]"
            >
              <Search className="w-4 h-4 stroke-[1.75]" />
              <span className="hidden sm:inline text-xs font-medium">Ara</span>
              <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-500 dark:text-slate-400">
                ⌘K
              </kbd>
            </button>

            {/* Theme Toggle (Light / Dark) */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                toggleColorScheme();
              }}
              title={isDark ? 'Açık temaya geç' : 'Koyu temaya geç'}
              aria-label={isDark ? 'Açık temaya geç' : 'Koyu temaya geç'}
              className="flex min-h-11 min-w-11 items-center justify-center p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer active:scale-[0.98]"
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-amber-400 stroke-[1.75]" />
              ) : (
                <Moon className="w-4 h-4 stroke-[1.75]" />
              )}
            </button>

            {/* Price Alerts Button */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setShowAlertsModal(true);
              }}
              title="Fiyat Alarmları"
              aria-label={`Fiyat Alarmları (${activeAlertsCount} aktif)`}
              className="relative flex min-h-11 min-w-11 items-center justify-center p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer active:scale-[0.98]"
            >
              <Bell className="w-4 h-4 stroke-[1.75]" />
              {activeAlertsCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-4.5 min-h-4.5 px-1 rounded-full bg-blue-600 text-[10px] font-semibold text-white ring-2 ring-white dark:ring-slate-900 flex items-center justify-center tabular-nums">
                  {activeAlertsCount}
                </span>
              )}
            </button>

            {/* Global Balance Currency Toggle (TRY <-> USD) */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                toggleDisplayCurrency();
              }}
              title={
                displayCurrency === 'TRY'
                  ? 'Bakiyeler TRY gösteriliyor (USD için dokun)'
                  : 'Bakiyeler USD gösteriliyor (TRY için dokun)'
              }
              aria-label={
                displayCurrency === 'TRY'
                  ? 'Para birimini USD olarak değiştir'
                  : 'Para birimini TRY olarak değiştir'
              }
              className={`flex min-h-11 min-w-11 items-center justify-center px-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer active:scale-[0.98] ${
                displayCurrency === 'USD'
                  ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-500'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              {displayCurrency === 'TRY' ? '₺' : '$'}
            </button>

            {/* PWA Install / Home Screen Shortcut Button (Hidden on narrow mobile <420px to prevent crowding) */}
            {!isStandalone && (
              <button
                type="button"
                onClick={handleInstallClick}
                title="TraceX'i Ana Ekrana Ekle / İndir"
                aria-label="Uygulamayı yükle"
                className="hidden min-[420px]:flex min-h-11 min-w-11 items-center justify-center p-2 rounded-lg border border-blue-600 bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer active:scale-[0.98]"
              >
                <Download className="w-4 h-4 stroke-[1.75]" />
              </button>
            )}

            {/* Privacy Toggle - Displayed on Portfolio and Home tabs */}
            {(activeTab === 'portfolio' || activeTab === 'home') && (
              <button
                type="button"
                onClick={toggleHideBalances}
                title={hideBalances ? 'Bakiyeleri Göster' : 'Bakiyeleri Gizle'}
                aria-label={hideBalances ? 'Bakiyeleri Göster' : 'Bakiyeleri Gizle'}
                className={`flex min-h-11 min-w-11 items-center justify-center p-2 rounded-lg border transition-colors cursor-pointer active:scale-[0.98] ${
                  hideBalances
                    ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-500/30'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                {hideBalances ? (
                  <EyeOff className="w-4 h-4 stroke-[1.75]" />
                ) : (
                  <Eye className="w-4 h-4 stroke-[1.75]" />
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* PWA Home Screen Install Modal Guide */}
      <Modal
        isOpen={showInstallGuide}
        onClose={() => setShowInstallGuide(false)}
        size="sm"
        variant="centered"
        title={
          <span className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400 stroke-[1.75]" />
            Ana Ekrana Ekle (PWA)
          </span>
        }
      >
        <div className="p-5 overflow-y-auto no-scrollbar">
          {/* App Branding Info */}
          <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl mb-4">
            <img
              src="/icon.png"
              alt="TraceX Uygulama Simgesi"
              className="w-12 h-12 rounded-xl border border-slate-200 dark:border-slate-700 object-cover shadow-2xs"
            />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">TraceX Terminal</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                Yerel uygulama deneyimi, hızlı açılış ve tam ekran kullanım.
              </p>
            </div>
          </div>

          {/* How-to Instructions */}
          <div className="space-y-2.5 mb-5 text-xs text-slate-700 dark:text-slate-300">
            <div className="p-3 bg-blue-50/60 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-500/30 rounded-xl">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100 mb-1">
                <Share className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 stroke-[1.75]" />
                <span>iOS Safari Kullanıcıları</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Alt kısımdaki <strong>Paylaş (Share)</strong> butonuna dokunun, ardından{' '}
                <strong>&quot;Ana Ekrana Ekle&quot;</strong> seçeneğini seçin.
              </p>
            </div>

            <div className="p-3 bg-emerald-50/60 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/30 rounded-xl">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100 mb-1">
                <PlusSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 stroke-[1.75]" />
                <span>Android / Chrome Kullanıcıları</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Tarayıcı menüsünden (üç nokta) <strong>&quot;Uygulamayı Yükle&quot;</strong> veya{' '}
                <strong>&quot;Ana Ekrana Ekle&quot;</strong> butonuna dokunun.
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2.5">
            {isInstallable && (
              <button
                type="button"
                onClick={async () => {
                  await installApp();
                  setShowInstallGuide(false);
                }}
                className="flex-1 min-h-11 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 active:scale-[0.98]"
              >
                <Download className="w-3.5 h-3.5 stroke-[1.75]" />
                <span>Hemen Yükle</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowInstallGuide(false)}
              className={`min-h-11 py-2.5 px-4 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 shadow-2xs transition-colors cursor-pointer active:scale-[0.98] ${
                !isInstallable ? 'w-full' : ''
              }`}
            >
              Anladım
            </button>
          </div>
        </div>
      </Modal>

      {showAlertsModal && (
        <PriceAlertsModal
          isOpen
          onClose={() => setShowAlertsModal(false)}
        />
      )}
    </>
  );
};
