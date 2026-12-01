import React from 'react'
import { Modal, Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '../../hooks/useTheme'
import { Button } from './Button'
import { Heading, Text } from './Typography'

interface ConfirmModalProps {
  visible: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  destructive = false,
  onConfirm,
  onCancel,
}: Readonly<ConfirmModalProps>) {
  const { colors, withAlpha } = useTheme()

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable
          style={[
            styles.card,
            {
              backgroundColor: colors.card,
              borderColor: withAlpha(colors.border, 0.6),
            },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <Heading size="lg" weight="800">
            {title}
          </Heading>
          <Text size="sm" color="mutedForeground" style={styles.message}>
            {message}
          </Text>

          <View style={styles.actions}>
            <Button label={cancelLabel} variant="ghost" onPress={onCancel} size="sm" />
            <Button
              label={confirmLabel}
              variant={destructive ? 'destructive' : 'primary'}
              onPress={onConfirm}
              size="sm"
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 10,
  },
  message: {
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 8,
  },
})
