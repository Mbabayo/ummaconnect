export type AppLanguage = 'en' | 'ha' | 'ar';

export interface ThemePreset {
  id: string;
  name: string;
  nameHa: string;
  nameAr: string;
  isDark: boolean;
  primary: string;
  primaryDark: string;
  accent: string;
  accentSoft: string;
  canvas: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  border: string;
  swatch: [string, string, string];
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'islamic-green-gold',
    name: 'Islamic Green & Gold',
    nameHa: 'Koren Musulunci da Zinariya',
    nameAr: 'الأخضر الإسلامي والذهبي',
    isDark: false,
    primary: '#0B5D3B',
    primaryDark: '#063B25',
    accent: '#C99A2E',
    accentSoft: '#FDF6E3',
    canvas: '#F6F4EC',
    surface: '#FFFFFF',
    surfaceAlt: '#EEF3EE',
    text: '#14241B',
    textMuted: '#4C6255',
    border: '#DFE5DC',
    swatch: ['#0B5D3B', '#C99A2E', '#F6F4EC'],
  },
  {
    id: 'emerald-green',
    name: 'Emerald Green',
    nameHa: 'Koren Zumurud',
    nameAr: 'الأخضر الزمردي',
    isDark: false,
    primary: '#047857',
    primaryDark: '#064E3B',
    accent: '#10B981',
    accentSoft: '#ECFDF5',
    canvas: '#F4F8F6',
    surface: '#FFFFFF',
    surfaceAlt: '#E6F4EE',
    text: '#0F241D',
    textMuted: '#47655A',
    border: '#D6E6DF',
    swatch: ['#047857', '#10B981', '#F4F8F6'],
  },
  {
    id: 'royal-blue',
    name: 'Royal Blue',
    nameHa: 'Shuɗin Sarauta',
    nameAr: 'الأزرق الملكي',
    isDark: false,
    primary: '#1E3A8A',
    primaryDark: '#172554',
    accent: '#C99A2E',
    accentSoft: '#FEF9EC',
    canvas: '#F4F6FA',
    surface: '#FFFFFF',
    surfaceAlt: '#E9EEF8',
    text: '#101B33',
    textMuted: '#4B5B7C',
    border: '#D8DFEC',
    swatch: ['#1E3A8A', '#C99A2E', '#F4F6FA'],
  },
  {
    id: 'white-gold',
    name: 'White & Gold',
    nameHa: 'Fari da Zinariya',
    nameAr: 'الأبيض والذهبي',
    isDark: false,
    primary: '#8A6714',
    primaryDark: '#5F460D',
    accent: '#C99A2E',
    accentSoft: '#FAF5E6',
    canvas: '#FCFBFA',
    surface: '#FFFFFF',
    surfaceAlt: '#F5F0E3',
    text: '#1F1B12',
    textMuted: '#69604E',
    border: '#E9E2D2',
    swatch: ['#8A6714', '#C99A2E', '#FCFBFA'],
  },
  {
    id: 'dark-islamic',
    name: 'Dark Islamic Theme',
    nameHa: 'Duhu na Musulunci',
    nameAr: 'الوضع الإسلامي الداكن',
    isDark: true,
    primary: '#12734A',
    primaryDark: '#072C1D',
    accent: '#E2BA57',
    accentSoft: '#193528',
    canvas: '#0A1611',
    surface: '#11221A',
    surfaceAlt: '#172E23',
    text: '#F2F5F2',
    textMuted: '#9FB5A8',
    border: '#213D2F',
    swatch: ['#0A1611', '#12734A', '#E2BA57'],
  },
  {
    id: 'black-gold',
    name: 'Black & Gold',
    nameHa: 'Baƙi da Zinariya',
    nameAr: 'الأسود والذهبي',
    isDark: true,
    primary: '#B58923',
    primaryDark: '#1C1914',
    accent: '#E9C567',
    accentSoft: '#292214',
    canvas: '#0E0D0B',
    surface: '#181612',
    surfaceAlt: '#221F18',
    text: '#F5F1E6',
    textMuted: '#AFA692',
    border: '#322C20',
    swatch: ['#0E0D0B', '#E9C567', '#221F18'],
  },
  {
    id: 'cream-brown',
    name: 'Cream & Brown',
    nameHa: 'Kirim da Ruwan Ƙasa',
    nameAr: 'الكريمي والبني',
    isDark: false,
    primary: '#5D3E2B',
    primaryDark: '#3D271A',
    accent: '#A97142',
    accentSoft: '#F6EDE4',
    canvas: '#F6F1EA',
    surface: '#FFFDFA',
    surfaceAlt: '#EDE3D7',
    text: '#2B1D14',
    textMuted: '#6D5748',
    border: '#E1D4C5',
    swatch: ['#5D3E2B', '#A97142', '#F6F1EA'],
  },
  {
    id: 'ramadan',
    name: 'Ramadan Night',
    nameHa: 'Daren Ramadan',
    nameAr: 'ليالي رمضان',
    isDark: true,
    primary: '#1E466E',
    primaryDark: '#0D2136',
    accent: '#F0C65A',
    accentSoft: '#162F4B',
    canvas: '#091524',
    surface: '#0F2238',
    surfaceAlt: '#152F4D',
    text: '#F3F6FA',
    textMuted: '#9CB2C9',
    border: '#203E5F',
    swatch: ['#091524', '#1E466E', '#F0C65A'],
  },
];

export function applyTheme(theme: ThemePreset): void {
  const root = document.documentElement;
  root.style.setProperty('--uc-primary', theme.primary);
  root.style.setProperty('--uc-primary-dark', theme.primaryDark);
  root.style.setProperty('--uc-accent', theme.accent);
  root.style.setProperty('--uc-accent-soft', theme.accentSoft);
  root.style.setProperty('--uc-canvas', theme.canvas);
  root.style.setProperty('--uc-surface', theme.surface);
  root.style.setProperty('--uc-surface-alt', theme.surfaceAlt);
  root.style.setProperty('--uc-text', theme.text);
  root.style.setProperty('--uc-text-muted', theme.textMuted);
  root.style.setProperty('--uc-border', theme.border);
  if (theme.isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', theme.primary);
}
