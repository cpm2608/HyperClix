type ThemePreference = 'system' | 'dark' | 'light' | 'amoled';

function resolveTheme(pref: ThemePreference): 'dark' | 'light' | 'amoled' {
  if (pref === 'dark' || pref === 'light' || pref === 'amoled') return pref;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return 'dark';
}

export function applyTheme(pref: ThemePreference): 'dark' | 'light' | 'amoled' {
  const resolved = resolveTheme(pref);
  document.documentElement.setAttribute('data-theme', resolved);
  return resolved;
}
