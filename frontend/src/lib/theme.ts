export type Theme = 'system' | 'light' | 'dark';
export const THEMES: Theme[] = ['system', 'light', 'dark'];

const KEY = 'fairmark.theme'; // also read in index.html, which sets the theme before first paint
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

export function getTheme(): Theme {
  const saved = localStorage.getItem(KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'system';
}

function apply() {
  const theme = getTheme();
  document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && systemDark.matches));
}

export function setTheme(theme: Theme) {
  localStorage.setItem(KEY, theme);
  apply();
}

export function startTheme() {
  apply();
  systemDark.addEventListener('change', apply);
}
