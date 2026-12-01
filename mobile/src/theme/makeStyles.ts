import { useMemo } from 'react'
import { StyleSheet } from 'react-native'
import { useTheme, AppTheme } from '../hooks/useTheme'

type NamedStyles<T> = StyleSheet.NamedStyles<T> | StyleSheet.NamedStyles<any>

export function makeStyles<T extends NamedStyles<T> | NamedStyles<any>>(
  stylesFactory: (theme: AppTheme) => T
) {
  return () => {
    const theme = useTheme()
    return useMemo(() => StyleSheet.create(stylesFactory(theme)), [theme.mode])
  }
}
