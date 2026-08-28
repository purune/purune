export const THEME_STORAGE_KEY = 'purune-theme';

export const themes = [
  { id: 'forest', label: '포레스트', swatch: '#3db89a' },
  { id: 'navy', label: '네이비', swatch: '#3d6fd4' },
  { id: 'light', label: '라이트', swatch: '#e8eef8' },
  { id: 'dark', label: '다크', swatch: '#1a1d24' },
  { id: 'slate', label: '슬레이트', swatch: '#64748b' },
];

export function getStoredTheme() {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (themes.some((t) => t.id === stored)) return stored;
  } catch {
    /* ignore */
  }
  return 'dark';
}

export function storeTheme(themeId) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, themeId);
  } catch {
    /* ignore */
  }
}
