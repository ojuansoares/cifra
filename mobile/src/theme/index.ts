export const tokens = {
  light: {
    background: '#F0FDF4',
    foreground: '#022C22',
    primary: '#059669',
    primaryForeground: '#F0FDFA',
    secondary: '#0D9488',
    accent: '#D1FAE5',
    accentForeground: '#064E3B',
    muted: '#DCFCE7',
    mutedForeground: '#4D7C6A',
    border: '#BBF7D0',
    destructive: '#DC2626',
    destructiveForeground: '#FEF2F2',
    card: '#FFFFFF',
    headerBackground: '#FFFFFF',
    tabBarBackground: '#FFFFFF',
    success: '#059669',
    successContainer: '#D1FAE5',
    expense: '#E11D48',
    expenseContainer: '#FFE4E6',
    income: '#059669',
    incomeContainer: '#D1FAE5',
    info: '#0EA5E9',
    infoContainer: '#E0F2FE',
    warning: '#F59E0B',
    warningContainer: '#FEF3C7',
  },
  dark: {
    background: '#022C22',
    foreground: '#ECFDF5',
    primary: '#10B981',
    primaryForeground: '#022C22',
    secondary: '#14B8A6',
    accent: '#064E3B',
    accentForeground: '#D1FAE5',
    muted: '#064E3B',
    mutedForeground: '#6EE7B7',
    border: '#065F46',
    destructive: '#F87171',
    destructiveForeground: '#1F1215',
    card: '#064E3B',
    headerBackground: '#043D30',
    tabBarBackground: '#043D30',
    success: '#34D399',
    successContainer: '#064E3B',
    expense: '#FB7185',
    expenseContainer: '#4C0519',
    income: '#34D399',
    incomeContainer: '#064E3B',
    info: '#38BDF8',
    infoContainer: '#0C2436',
    warning: '#FBBF24',
    warningContainer: '#332A10',
  },
} as const

export type ThemePalette = typeof tokens.light
export type ThemeMode = keyof typeof tokens

export function withAlpha(hex: string, alpha: number): string {
  if (!hex) return `rgba(0, 0, 0, ${alpha})`
  const sanitized = hex.replace('#', '')
  const [r, g, b] = sanitized.length === 3
    ? sanitized.split('').map((c) => parseInt(`${c}${c}`, 16))
    : [
        parseInt(sanitized.slice(0, 2), 16),
        parseInt(sanitized.slice(2, 4), 16),
        parseInt(sanitized.slice(4, 6), 16),
      ]

  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`
}
