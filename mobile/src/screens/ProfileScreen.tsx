import React from 'react'
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ConfirmModal } from '../components/ui/ConfirmModal'
import { Heading, Text } from '../components/ui/Typography'
import { useTheme } from '../hooks/useTheme'
import { useAppDispatch, useAppSelector } from '../store'
import { logoutThunk, selectUser } from '../store/slices/authSlice'
import { selectActiveEstablishment } from '../store/slices/establishmentsSlice'
import {
  authenticateBiometric,
  canOfferBiometricLogin,
  getBiometricLabel,
  isBiometricEnabled,
  setBiometricEnabled,
} from '../services/BiometricService'
import { showToast } from '../store/slices/uiSlice'
import { globalLayout } from '../theme/globalStyles'

export default function ProfileScreen() {
  const navigation = useNavigation<any>()
  const dispatch = useAppDispatch()
  const { colors, withAlpha } = useTheme()
  const user = useAppSelector(selectUser)
  const establishment = useAppSelector(selectActiveEstablishment)
  const [showLogout, setShowLogout] = React.useState(false)
  const [biometricAvailable, setBiometricAvailable] = React.useState(false)
  const [biometricEnabled, setBiometricEnabledState] = React.useState(false)
  const [biometricLabel, setBiometricLabel] = React.useState('Face ID')

  useFocusEffect(
    React.useCallback(() => {
      let mounted = true
      const loadState = async () => {
        const [available, enabled, label] = await Promise.all([
          canOfferBiometricLogin(),
          isBiometricEnabled(),
          getBiometricLabel(),
        ])
        if (!mounted) return
        setBiometricAvailable(available)
        setBiometricEnabledState(enabled)
        setBiometricLabel(label)
      }
      loadState()
      return () => {
        mounted = false
      }
    }, [])
  )

  const initials = (user?.name ?? 'C')
    .split(' ')
    .map((p: string) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const handleLogout = async () => {
    setShowLogout(false)
    await dispatch(logoutThunk())
    const locked = biometricEnabled
    dispatch(
      showToast({
        type: 'success',
        title: 'Até mais',
        message: locked
          ? `Sessão bloqueada. Use ${biometricLabel} na próxima vez.`
          : 'Sessão encerrada.',
      })
    )
  }

  const handleBiometricToggle = async (next: boolean) => {
    if (!biometricAvailable) return
    if (next) {
      const ok = await authenticateBiometric(`Ativar ${biometricLabel}`)
      if (!ok) return
      await setBiometricEnabled(true)
      setBiometricEnabledState(true)
      dispatch(
        showToast({
          type: 'success',
          title: `${biometricLabel} ativado`,
          message: 'Use para entrar mais rápido no app.',
        })
      )
    } else {
      await setBiometricEnabled(false)
      setBiometricEnabledState(false)
      dispatch(
        showToast({
          type: 'success',
          title: `${biometricLabel} desativado`,
          message: 'Entrará com email e senha.',
        })
      )
    }
  }

  return (
    <ScrollView
      style={globalLayout.flex1}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient
        colors={[withAlpha(colors.primary, 0.2), 'transparent']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.heroGradient}
      />

      <View style={styles.profileHeader}>
        <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
          <Heading size="2xl" weight="900" style={{ color: colors.primaryForeground }}>
            {initials}
          </Heading>
        </View>
        <Heading size="xl" weight="800">
          {user?.name ?? 'Usuário'}
        </Heading>
        <Text size="sm" color="mutedForeground">
          {user?.email ?? ''}
        </Text>
      </View>

      <Card style={styles.section}>
        <Heading size="lg" weight="800">
          Estabelecimento
        </Heading>
        <Pressable
          style={styles.placeholderRow}
          onPress={() => navigation.navigate('Establishment')}
        >
          <Ionicons name="storefront-outline" size={22} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text size="sm" weight="600">
              {establishment?.name ?? 'Cadastrar estabelecimento'}
            </Text>
            <Text size="xs" color="mutedForeground">
              {establishment
                ? 'Nome, tipo de negócio e seleção de ativo'
                : 'Criar seu primeiro negócio'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
        </Pressable>
        <Pressable
          style={styles.placeholderRow}
          onPress={() => navigation.navigate('Categories')}
        >
          <Ionicons name="pricetags-outline" size={22} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text size="sm" weight="600">
              Categorias
            </Text>
            <Text size="xs" color="mutedForeground">
              Custos e receitas do negócio
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
        </Pressable>
      </Card>

      <Card style={styles.section}>
        <Heading size="lg" weight="800">
          Preferências
        </Heading>

        <View style={styles.placeholderRow}>
          <Ionicons name="color-palette-outline" size={22} color={colors.mutedForeground} />
          <View style={{ flex: 1 }}>
            <Text size="sm" weight="600">
              Tema
            </Text>
            <Text size="xs" color="mutedForeground">
              Claro, escuro ou automático
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
        </View>

        <View style={styles.placeholderRow}>
          <Ionicons name="notifications-outline" size={22} color={colors.mutedForeground} />
          <View style={{ flex: 1 }}>
            <Text size="sm" weight="600">
              Notificações
            </Text>
            <Text size="xs" color="mutedForeground">
              Alertas de vencimento e metas
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
        </View>

        {biometricAvailable ? (
          <View style={styles.placeholderRow}>
            <Ionicons name="finger-print-outline" size={22} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text size="sm" weight="600">
                Entrar com {biometricLabel}
              </Text>
              <Text size="xs" color="mutedForeground">
                Desbloqueie as finanças com o rosto ou digital
              </Text>
            </View>
            <Switch
              value={biometricEnabled}
              onValueChange={handleBiometricToggle}
              trackColor={{ false: colors.border, true: withAlpha(colors.primary, 0.45) }}
              thumbColor={biometricEnabled ? colors.primary : colors.mutedForeground}
            />
          </View>
        ) : (
          <View style={styles.placeholderRow}>
            <Ionicons name="finger-print-outline" size={22} color={colors.mutedForeground} />
            <View style={{ flex: 1 }}>
              <Text size="sm" weight="600">
                Biometria
              </Text>
              <Text size="xs" color="mutedForeground">
                Indisponível neste dispositivo
              </Text>
            </View>
          </View>
        )}

        <Button
          label="Abrir configurações"
          variant="outline"
          size="sm"
          onPress={() => navigation.navigate('Settings')}
        />
      </Card>

      <Card style={styles.section}>
        <Heading size="lg" weight="800">
          Conta
        </Heading>
        <Text size="xs" color="mutedForeground" style={styles.hint}>
          Sessão guardada localmente neste aparelho. A sincronização com a nuvem será
          ativada depois do vínculo com o banco.
        </Text>
        <Button
          label="Sair da conta"
          variant="destructive"
          onPress={() => setShowLogout(true)}
        />
      </Card>

      <ConfirmModal
        visible={showLogout}
        title="Sair da conta?"
        message="Você precisará entrar novamente para acessar o app."
        confirmLabel="Sair"
        cancelLabel="Cancelar"
        destructive
        onConfirm={handleLogout}
        onCancel={() => setShowLogout(false)}
      />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 120,
    gap: 14,
  },
  heroGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 200,
  },
  profileHeader: {
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    marginBottom: 4,
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  section: {
    gap: 12,
  },
  placeholderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  hint: {
    lineHeight: 18,
  },
})
