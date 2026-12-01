import { Platform } from 'react-native'
import { useAppSelector } from '../store'
import { selectIsDark } from '../store/slices/uiSlice'
import { tokens, withAlpha } from '../theme'

export function useTheme() {
  const isDark = useAppSelector(selectIsDark)
  const colors = isDark ? tokens.dark : tokens.light

  const shadows = {
    soft: Platform.select({
      ios: {
        shadowColor: '#059669',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 10,
      },
      default: {},
    }),
    float: Platform.select({
      ios: {
        shadowColor: '#10B981',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.14,
        shadowRadius: 20,
      },
      default: {},
    }),
  } as const

  return {
    isDark,
    mode: isDark ? 'dark' : 'light',
    colors,
    shadows,
    withAlpha,
  }
}

export type AppTheme = ReturnType<typeof useTheme>
