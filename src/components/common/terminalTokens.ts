export type TerminalTone = 'positive' | 'negative' | 'neutral' | 'warning';

export const TERMINAL_TONE_CLASSES: Record<TerminalTone, string> = {
  positive: 'border-emerald-200 bg-emerald-50/70 text-emerald-900',
  negative: 'border-rose-200 bg-rose-50/70 text-rose-900',
  warning: 'border-amber-200 bg-amber-50/70 text-amber-900',
  neutral: 'border-slate-200 bg-white text-slate-900',
};
