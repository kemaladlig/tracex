import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Trash2 } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('TraceX ErrorBoundary caught an error:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleClearAndReset = async () => {
    try {
      if ('caches' in window) {
        const cacheKeys = await window.caches.keys();
        await Promise.all(cacheKeys.map((key) => window.caches.delete(key)));
      }
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((r) => r.unregister()));
      }
    } catch (e) {
      console.warn('Clear cache error:', e);
    }
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-50 dark:bg-rose-500/15 border border-rose-200/80 dark:border-rose-500/30 rounded-full mb-4">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 stroke-[1.75]" />
              <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                Sistem Kurtarma Modu
              </span>
            </div>

            <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2 tracking-tight text-balance">
              Arayüz Yüklenirken Bir Hata Oluştu
            </h1>

            <p className="text-xs text-slate-600 dark:text-slate-300 mb-4 leading-relaxed">
              Önbellekte eski sürüm dosyaları kalmış veya geçici bir veri uyumsuzluğu yaşanmış olabilir. Portföy verileriniz yerel depolamada güvendedir.
            </p>

            {this.state.error && (
              <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-left mb-5 overflow-x-auto text-xs text-slate-700 dark:text-slate-200 font-mono">
                {this.state.error.message || 'Bilinmeyen çalışma zamanı hatası.'}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 min-h-11 flex items-center justify-center gap-1.5 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-xs font-semibold text-xs transition-colors cursor-pointer active:scale-[0.98]"
              >
                <RefreshCw className="w-3.5 h-3.5 stroke-[1.75]" />
                <span>Yeniden Başlat</span>
              </button>

              <button
                type="button"
                onClick={this.handleClearAndReset}
                className="flex-1 min-h-11 flex items-center justify-center gap-1.5 py-2.5 px-4 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg shadow-2xs font-semibold text-xs transition-colors cursor-pointer text-slate-700 dark:text-slate-200 active:scale-[0.98]"
              >
                <Trash2 className="w-3.5 h-3.5 stroke-[1.75]" />
                <span>Önbelleği Temizle</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
