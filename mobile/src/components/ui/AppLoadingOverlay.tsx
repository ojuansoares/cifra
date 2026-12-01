import React from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { tokens } from '../../theme'

interface Props {
  visible: boolean
  message?: string
}

export function AppLoadingOverlay({ visible, message = 'Carregando...' }: Readonly<Props>) {
  if (!visible) return null

  return (
    <View style={styles.overlay} pointerEvents="auto">
      <View style={styles.box}>
        <ActivityIndicator size="large" color={tokens.light.primary} />
        <Text style={styles.message}>{message}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(2, 44, 34, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10000,
  },
  box: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 28,
    paddingVertical: 24,
    alignItems: 'center',
    gap: 12,
    minWidth: 180,
  },
  message: {
    fontSize: 14,
    fontWeight: '600',
    color: '#022C22',
  },
})
