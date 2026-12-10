import type { FC, ReactNode } from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import type { DataFreshness } from '../../types/crypto';
import { formatDateTime } from '../../utils/formatters';
import { InfoBadge } from './InfoBadge';
import { TERMINAL_TONE_CLASSES, type TerminalTone } from './terminalTokens';

export type { TerminalTone } from './terminalTokens';

export const StaleBadge: FC<{ label?: string }> = ({ label = 'Gecikmeli' }) => (
  <span className="inline-flex min-h-5 items-center gap-1.5 rounded-full border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
    {label}
  </span>
);

export const SourceFooter: FC<DataFreshness> = ({ source, updatedAt, isStale }) => (
  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-slate-100 dark:border-slate-800 pt-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
    <span className="min-w-0 truncate">Kaynak: {source}</span>
    <span className="flex items-center gap-2 whitespace-nowrap tabular-nums">
      {isStale && <StaleBadge />}
      <span>{formatDateTime(updatedAt)}</span>
    </span>
  </div>
);

interface TerminalCardProps {
  eyebrow: string;
  title: string;
  icon: ReactNode;
  children: ReactNode;
  className?: string;
  isStale?: boolean;
  compact?: boolean;
  action?: ReactNode;
  infoTitle?: string;
  infoContent?: string;
}

export const TerminalCard: FC<TerminalCardProps> = ({
  eyebrow,
  title,
  icon,
  children,
  className = '',
  isStale = false,
  compact = false,
  action,
  infoTitle,
  infoContent,
}) => (
  <section
    className={`forced-border-fallback min-w-0 rounded-xl border transition-colors duration-200 ${
      compact ? 'p-3.5' : 'p-4 sm:p-5'
    } ${
      isStale
        ? 'border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/60'
        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs'
    } ${className}`}
  >
    <header className={`${compact ? 'mb-3 pb-2.5' : 'mb-4 pb-3'} flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800`}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-blue-100 dark:border-blue-500/20 bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{eyebrow}</p>
          <h2 className="text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100 text-balance sm:text-base">{title}</h2>
        </div>
      </div>
      <div className="flex max-w-[55%] shrink-0 flex-wrap items-center justify-end gap-1.5">
        {isStale && <StaleBadge />}
        {action}
        {infoContent && <InfoBadge title={infoTitle} content={infoContent} />}
      </div>
    </header>
    {children}
  </section>
);

interface TerminalPageHeaderProps {
  kicker: string;
  title: string;
  subtitle: string;
  icon: ReactNode;
  status?: ReactNode;
  action?: ReactNode;
}

export const TerminalPageHeader: FC<TerminalPageHeaderProps> = ({
  kicker,
  title,
  subtitle,
  icon,
  status,
  action,
}) => (
  <header className="mb-5 flex items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
    <div className="min-w-0">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">{kicker}</p>
      <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance sm:text-2xl">
        <span className="shrink-0 text-blue-600 dark:text-blue-400">{icon}</span>
        {title}
      </h1>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">{subtitle}</p>
    </div>
    {(status || action) && (
      <div className="flex shrink-0 items-center gap-2.5">
        {status}
        {action}
      </div>
    )}
  </header>
);

interface MetricTileProps {
  label: string;
  value: string;
  detail: string;
  tone?: TerminalTone;
  onClick?: () => void;
  ariaLabel?: string;
  className?: string;
}

export const MetricTile: FC<MetricTileProps> = ({
  label,
  value,
  detail,
  tone = 'neutral',
  onClick,
  ariaLabel,
  className = '',
}) => {
  const content = (
    <>
      <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">{label}</span>
      <span className="mt-1.5 block text-xl font-semibold leading-none tabular-nums">{value}</span>
      <span className="mt-1.5 block truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{detail}</span>
    </>
  );
  const classes = `forced-border-fallback min-h-20 rounded-xl border p-3.5 text-left shadow-2xs transition-all duration-150 ${TERMINAL_TONE_CLASSES[tone]} ${className}`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`${label}, ${value}, ${detail}${ariaLabel ? `. ${ariaLabel}` : ''}`}
        className={`${classes} cursor-pointer hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-sm active:scale-[0.99]`}
      >
        {content}
      </button>
    );
  }

  return <div className={classes}>{content}</div>;
};

interface SegmentedControlProps<T extends string> {
  ariaLabel: string;
  options: ReadonlyArray<{ id: T; label: string }>;
  activeId: T;
  onChange: (id: T) => void;
  className?: string;
  idPrefix?: string;
}

export const SegmentedControl = <T extends string>({
  ariaLabel,
  options,
  activeId,
  onChange,
  className = '',
  idPrefix,
}: SegmentedControlProps<T>) => {
  const controlIdPrefix = idPrefix ?? ariaLabel.toLowerCase().replaceAll(' ', '-');
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`grid rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-1 ${className}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const isActive = activeId === option.id;
        return (
          <button
            key={option.id}
            id={`${controlIdPrefix}-${option.id}`}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-controls={`${controlIdPrefix}-${option.id}-panel`}
            onClick={() => onChange(option.id)}
            onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const currentIndex = options.findIndex((item) => item.id === option.id);
              const nextIndex = event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? options.length - 1
                  : (currentIndex + (event.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length;
              const nextOption = options[nextIndex];
              if (!nextOption) return;
              onChange(nextOption.id);
              const tablist = event.currentTarget.closest('[role="tablist"]');
              const buttons = tablist?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
              buttons?.[nextIndex]?.focus();
            }}
            tabIndex={isActive ? 0 : -1}
            className={`min-h-10 cursor-pointer rounded-lg px-2 py-1.5 text-xs transition-all sm:text-sm ${
              isActive
                ? 'bg-white dark:bg-slate-800 font-semibold text-slate-900 dark:text-slate-100 shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700'
                : 'font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
};

interface StatusBannerProps {
  title: string;
  detail?: string;
  tone?: 'warning' | 'error' | 'info';
  className?: string;
}

export const StatusBanner: FC<StatusBannerProps> = ({ title, detail, tone = 'warning', className = '' }) => {
  const toneClass =
    tone === 'error'
      ? 'border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-900 dark:text-rose-200'
      : tone === 'info'
        ? 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
        : 'border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-900 dark:text-amber-200';
  const Icon = tone === 'info' ? Info : AlertTriangle;

  return (
    <div role="status" className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs ${toneClass} ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <p className="font-semibold">{title}</p>
        {detail && <p className="mt-0.5 text-[11px] opacity-85">{detail}</p>}
      </div>
    </div>
  );
};
