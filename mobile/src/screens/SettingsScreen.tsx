import React from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { StackScreenProps } from '@react-navigation/stack'
import { Ionicons } from '@expo/vector-icons'
import { Card } from '../components/ui/Card'
import { Heading, Text } from '../components/ui/Typography'
import { useTheme } from '../hooks/useTheme'
import { useAppDispatch, useAppSelector } from '../store'
import { AppStackParamList } from '../navigation/types'
import {
  setThemeMode,
  selectThemeMode,
  showToast,
} from '../store/slices/uiSlice'
import { globalLayout } from '../theme/globalStyles'

type Props = StackScreenProps<AppStackParamList, 'Settings'>

const THEME_OPTIONS: Array<{ key: 'light' | 'dark' | 'auto'; label: string; icon: any }> = [
  { key: 'light', label: 'Claro', icon: 'sunny-outline' },
  { key: 'dark', label: 'Escuro', icon: 'moon-outline' },
  { key: 'auto', label: 'Automático', icon: 'phone-portrait-outline' },
]

export default function SettingsScreen(_: Readonly<Props>) {
  const { colors, withAlpha } = useTheme()
  const dispatch = useAppDispatch()
  const themeMode = useAppSelector(selectThemeMode)

  return (
    <ScrollView
      style={globalLayout.flex1}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Card style={styles.section}>
        <Heading size="lg" weight="800">
          Aparência
        </Heading>
        <Text size="xs" color="mutedForeground">
          Tema do aplicativo
        </Text>

        <View style={styles.themeRow}>
          {THEME_OPTIONS.map((option) => {
            const isActive = themeMode === option.key
            return (
              <View
                key={option.key}
                style={[
                  styles.themeChip,
                  {
                    backgroundColor: isActive ? colors.primary : withAlpha(colors.card, 0.8),
                    borderColor: isActive ? colors.primary : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name={option.icon}
                  size={16}
                  color={isActive ? colors.primaryForeground : colors.mutedForeground}
                />
                <Text
                  size="xs"
                  weight="700"
                  style={{
                    color: isActive ? colors.primaryForeground : colors.foreground,
                  }}
                >
                  {option.label}
                </Text>
              </View>
            )
          })}
        </View>

        <View style={styles.themeButtons}>
          {THEME_OPTIONS.map((option) => (
            <Text
              key={option.key}
              weight="700"
              size="sm"
              style={{
                color: themeMode === option.key ? colors.primary : colors.mutedForeground,
                paddingHorizontal: 12,
                paddingVertical: 8,
              }}
              onPress={() => dispatch(setThemeMode(option.key))}
            >
              {option.label}
            </Text>
          ))}
        </View>
      </Card>

      <Card style={styles.section}>
        <Heading size="lg" weight="800">
          Dados & sincronização
        </Heading>
        <View style={styles.infoRow}>
          <Ionicons name="cloud-offline-outline" size={20} color={colors.mutedForeground} />
          <View style={{ flex: 1 }}>
            <Text size="sm" weight="600">
              Modo offline ativo
            </Text>
            <Text size="xs" color="mutedForeground">
              Conta e sessão ficam neste aparelho. O banco (Supabase) será conectado em
              seguida.
            </Text>
          </View>
        </View>
        <View
          style={[
            styles.badge,
            { backgroundColor: withAlpha(colors.primary, 0.12), borderColor: withAlpha(colors.primary, 0.2) },
          ]}
        >
          <Ionicons name="checkmark-circle-outline" size={14} color={colors.primary} />
          <Text size="xs" weight="700" style={{ color: colors.primary }}>
            Preparado para API
          </Text>
        </View>
      </Card>

      <Card style={styles.section}>
        <Heading size="lg" weight="800">
          Sobre
        </Heading>
        <View style={styles.aboutRow}>
          <Text size="sm" color="mutedForeground">
            App
          </Text>
          <Text size="sm" weight="700">
            CIFRA
          </Text>
        </View>
        <View style={styles.aboutRow}>
          <Text size="sm" color="mutedForeground">
            Versão
          </Text>
          <Text size="sm" weight="700">
            1.0.0
          </Text>
        </View>
        <View style={styles.aboutRow}>
          <Text size="sm" color="mutedForeground">
            Plataforma
          </Text>
          <Text size="sm" weight="700">
            iOS
          </Text>
        </View>
        <Text
          size="sm"
          weight="700"
          color="primary"
          onPress={() =>
            dispatch(
              showToast({
                type: 'info',
                message: 'Em breve: exportação de dados e conta na nuvem.',
              })
            )
          }
        >
          Exportar dados (em breve)
        </Text>
      </Card>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  section: {
    gap: 12,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  themeButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  infoRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  aboutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
})
