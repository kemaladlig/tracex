import React from 'react';
import { useCryptoStore } from '../../store/useCryptoStore';
import { NAV_ITEMS } from './navItems';
import { triggerHaptic } from '../../utils/haptics';

export const BottomNav: React.FC = () => {
  const activeTab = useCryptoStore((state) => state.activeTab);
  const setActiveTab = useCryptoStore((state) => state.setActiveTab);

  return (
    <nav
      aria-label="Mobil gezinme"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe transition-colors"
    >
      <div className="max-w-lg mx-auto flex items-center justify-around px-2 py-1.5">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              aria-current={isActive ? 'page' : undefined}
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActiveTab(item.id);
              }}
              className={`flex min-h-12 flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 flex-1 py-1.5 mx-1 rounded-xl text-xs transition-colors cursor-pointer ${
                isActive
                  ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-semibold'
                  : 'text-slate-500 dark:text-slate-400 font-medium hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
              }`}
            >
              <Icon className="w-4.5 h-4.5 stroke-[1.75]" />
              <span className="text-[11px]">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
