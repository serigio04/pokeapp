export interface GuideTheme {
  headerBg: string;
  headerBorder: string;
  cardAccent: string;
  badgeBg: string;
  accentText: string;
}

const DEFAULT_THEME: GuideTheme = {
  headerBg: 'from-slate-800 via-slate-900 to-slate-900',
  headerBorder: 'border-slate-700',
  cardAccent: 'hover:border-slate-500',
  badgeBg: 'bg-slate-700 text-white',
  accentText: 'text-slate-300',
};

export const GUIDE_THEMES: Record<string, GuideTheme> = {
  'rojo-fuego': {
    headerBg: 'from-red-600/45 via-orange-600/30 to-slate-900',
    headerBorder: 'border-orange-500/45',
    cardAccent: 'hover:border-orange-500/70',
    badgeBg: 'bg-gradient-to-r from-red-600 to-orange-500 text-white',
    accentText: 'text-orange-400',
  },
  'verde-hoja': {
    headerBg: 'from-emerald-600/40 via-lime-600/25 to-slate-900',
    headerBorder: 'border-emerald-500/45',
    cardAccent: 'hover:border-emerald-500/70',
    badgeBg: 'bg-gradient-to-r from-emerald-600 to-lime-500 text-slate-950',
    accentText: 'text-emerald-400',
  },
  esmeralda: {
    headerBg: 'from-teal-600/40 via-emerald-600/25 to-slate-900',
    headerBorder: 'border-teal-400/45',
    cardAccent: 'hover:border-teal-400/70',
    badgeBg: 'bg-gradient-to-r from-teal-500 to-emerald-500 text-slate-950',
    accentText: 'text-teal-300',
  },
};

export function getGuideTheme(gameId: string): GuideTheme {
  return GUIDE_THEMES[gameId] ?? DEFAULT_THEME;
}