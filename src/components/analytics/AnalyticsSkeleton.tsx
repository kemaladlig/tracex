import type { FC } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';

export const AnalyticsSkeleton: FC = () => (
  <div className="px-4 pb-24 pt-4 md:px-6 lg:pb-10" aria-busy="true" aria-label="Analiz verileri yükleniyor">
    <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
      <div>
        <div className="mb-2 h-3 w-28 animate-pulse rounded-md bg-slate-200/80 dark:bg-slate-800" />
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-blue-600 dark:text-blue-400 stroke-[1.75]" />
          <div className="h-6 w-44 animate-pulse rounded-md bg-slate-200/80 dark:bg-slate-800" />
        </div>
      </div>
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <RefreshCw className="h-4 w-4 animate-spin text-blue-600 dark:text-blue-400" />
      </div>
    </div>

    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6 shadow-md">
      <div className="h-3 w-36 animate-pulse rounded-md bg-slate-700" />
      <div className="mt-4 h-7 w-4/5 animate-pulse rounded-md bg-slate-700" />
      <div className="mt-3 h-3 w-full animate-pulse rounded-md bg-slate-800" />
      <div className="mt-2 h-3 w-2/3 animate-pulse rounded-md bg-slate-800" />
      <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-800">
        <div className="h-full w-1/2 animate-pulse bg-blue-500/60" />
      </div>
    </div>

    <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="h-22 animate-pulse rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs" />
      ))}
    </div>

    <div className="mt-4 grid gap-4 lg:grid-cols-12">
      <div className="h-80 animate-pulse rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs lg:col-span-8" />
      <div className="h-64 animate-pulse rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs lg:col-span-4" />
    </div>
  </div>
);
