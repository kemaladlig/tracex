import { useCallback, useSyncExternalStore } from 'react';

export type ColorSchemePreference = 'system' | 'light' | 'dark';
export type ResolvedColorScheme = 'light' | 'dark';

const STORAGE_KEY = 'color-scheme';
const DARK_QUERY = '(prefers-color-scheme: dark)';
const LIGHT_THEME_COLOR = '#f8fafc';
const DARK_THEME_COLOR = '#0b1120';

const listeners = new Set<() => void>();
let initialized = false;

const getSystemScheme = (): ResolvedColorScheme => {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
};

const readStoredPreference = (): ColorSchemePreference => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'light' || raw === 'dark') return raw;
  } catch {
    // ignore storage errors
  }
  return 'system';
};

const syncHeadMeta = (pref: ColorSchemePreference, resolved: ResolvedColorScheme) => {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  const content = pref === 'system' ? 'light dark' : pref;
  if (meta && meta.content !== content) {
    meta.content = content;
  }
  const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const targetColor = resolved === 'dark' ? DARK_THEME_COLOR : LIGHT_THEME_COLOR;
  if (themeColorMeta && themeColorMeta.content !== targetColor) {
    themeColorMeta.content = targetColor;
  }
};

const computeSnapshot = (): string => {
  const pref = readStoredPreference();
  const resolved: ResolvedColorScheme = pref === 'system' ? getSystemScheme() : pref;
  syncHeadMeta(pref, resolved);
  return `${pref}:${resolved}`;
};

const notifyListeners = () => {
  computeSnapshot();
  listeners.forEach((listener) => listener());
};

const ensureGlobalListeners = () => {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  if (window.matchMedia) {
    const media = window.matchMedia(DARK_QUERY);
    // Keep stored override intact when system scheme changes (only update derived resolved state)
    const handleSystemChange = () => notifyListeners();
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', handleSystemChange);
    } else if (typeof media.addListener === 'function') {
      media.addListener(handleSystemChange);
    }
  }

  window.addEventListener('storage', (event) => {
    if (event.key === null || event.key === STORAGE_KEY) {
      notifyListeners();
    }
  });
};

const subscribe = (listener: () => void) => {
  ensureGlobalListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const getSnapshot = () => {
  ensureGlobalListeners();
  return computeSnapshot();
};

const getServerSnapshot = () => 'system:light';

export const setColorSchemePreference = (nextPref: ColorSchemePreference) => {
  try {
    if (nextPref === 'system') {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, nextPref);
    }
  } catch {
    // ignore storage failures; still update DOM meta below
  }
  const resolved: ResolvedColorScheme = nextPref === 'system' ? getSystemScheme() : nextPref;
  syncHeadMeta(nextPref, resolved);
  notifyListeners();
};

export const toggleColorSchemePreference = () => {
  const pref = readStoredPreference();
  const systemScheme = getSystemScheme();
  const currentResolved: ResolvedColorScheme = pref === 'system' ? systemScheme : pref;
  const target: ResolvedColorScheme = currentResolved === 'dark' ? 'light' : 'dark';

  // Two-state toggle: remove stored value when returning to system scheme
  if (target === systemScheme) {
    setColorSchemePreference('system');
  } else {
    setColorSchemePreference(target);
  }
};

export function useColorScheme() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [preference, resolvedTheme] = snapshot.split(':') as [ColorSchemePreference, ResolvedColorScheme];

  const toggleColorScheme = useCallback(() => {
    toggleColorSchemePreference();
  }, []);

  const setPreference = useCallback((nextPref: ColorSchemePreference) => {
    setColorSchemePreference(nextPref);
  }, []);

  return {
    preference,
    resolvedTheme,
    isDark: resolvedTheme === 'dark',
    toggleColorScheme,
    setPreference,
  };
}
