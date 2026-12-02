import React from 'react'
import { StackScreenProps } from '@react-navigation/stack'
import { Ionicons } from '@expo/vector-icons'
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useFocusEffect } from '@react-navigation/native'
import { useTheme } from '../hooks/useTheme'
import { AuthStackParamList } from '../navigation/types'
import { useAppDispatch, useAppSelector } from '../store'
import { showToast } from '../store/slices/uiSlice'
import {
  loginThunk,
  unlockWithBiometricThunk,
  selectAuthError,
  selectAuthLoading,
} from '../store/slices/authSlice'
import {
  authenticateBiometric,
  canOfferBiometricLogin,
  canUseBiometricLogin,
  getBiometricLabel,
  isBiometricEnabled,
  setBiometricEnabled,
} from '../services/BiometricService'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ConfirmModal } from '../components/ui/ConfirmModal'
import { Input } from '../components/ui/Input'
import { Heading, Text } from '../components/ui/Typography'

type Props = StackScreenProps<AuthStackParamList, 'Login'>

export default function LoginScreen({ navigation }: Readonly<Props>) {
  const dispatch = useAppDispatch()
  const { colors } = useTheme()
  const isLoading = useAppSelector(selectAuthLoading)
  const authError = useAppSelector(selectAuthError)

  React.useEffect(() => {
    if (authError) {
      dispatch(showToast({ type: 'error', message: authError }))
    }
  }, [authError, dispatch])

  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [showPassword, setShowPassword] = React.useState(false)
  const [canUseBiometric, setCanUseBiometric] = React.useState(false)
  const [showBiometricOption, setShowBiometricOption] = React.useState(false)
  const [isBiometricLoading, setIsBiometricLoading] = React.useState(false)
  const [showEnableBiometric, setShowEnableBiometric] = React.useState(false)
  const [showSessionAlert, setShowSessionAlert] = React.useState(false)
  const [biometricLabel, setBiometricLabel] = React.useState('Face ID')
  const logoOpacity = React.useRef(new Animated.Value(0)).current
  const panelTranslateY = React.useRef(new Animated.Value(46)).current
  const panelOpacity = React.useRef(new Animated.Value(0)).current

  const hasMinPassword = password.length >= 6
  const canSubmit = email.trim().length > 0 && hasMinPassword
  const isSubmitDisabled = !canSubmit || isLoading

  useFocusEffect(
    React.useCallback(() => {
      let mounted = true
      const loadBiometricState = async () => {
        const [canUse, canOffer, label] = await Promise.all([
          canUseBiometricLogin(),
          canOfferBiometricLogin(),
          getBiometricLabel(),
        ])
        if (!mounted) return
        setCanUseBiometric(canUse)
        setShowBiometricOption(canOffer)
        setBiometricLabel(label)
      }
      loadBiometricState()
      return () => {
        mounted = false
      }
    }, [])
  )

  React.useEffect(() => {
    Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(panelTranslateY, {
        toValue: 0,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(panelOpacity, {
        toValue: 1,
        duration: 340,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start()
  }, [logoOpacity, panelOpacity, panelTranslateY])

  const handleLogin = async () => {
    if (!canSubmit) return
    try {
      await dispatch(loginThunk({ email: email.trim(), password })).unwrap()
      dispatch(showToast({ type: 'success', title: 'Bem-vindo', message: 'Login realizado com sucesso.' }))

      const available = await canOfferBiometricLogin()
      const enabled = await isBiometricEnabled()
      if (available && !enabled) {
        setShowEnableBiometric(true)
      } else if (enabled) {
        setCanUseBiometric(true)
      }
    } catch {
      // erro já tratado no estado global de auth
    }
  }

  const handleBiometricLogin = async () => {
    if (isBiometricLoading) return
    setIsBiometricLoading(true)
    try {
      const authenticated = await authenticateBiometric(`Entrar com ${biometricLabel}`)
      if (!authenticated) return

      await dispatch(unlockWithBiometricThunk()).unwrap()
      dispatch(
        showToast({
          type: 'success',
          title: 'Desbloqueado',
          message: `Acesso liberado com ${biometricLabel}.`,
        })
      )
    } catch (err: any) {
      const message =
        err?.message ?? `Não foi possível desbloquear com ${biometricLabel}.`
      if (String(message).toLowerCase().includes('sessão não encontrada')) {
        setShowSessionAlert(true)
      } else {
        dispatch(showToast({ type: 'error', title: 'Atenção', message }))
      }
    } finally {
      setIsBiometricLoading(false)
    }
  }

  const handleEnableBiometric = async () => {
    const confirmed = await authenticateBiometric(`Ativar ${biometricLabel}`)
    if (!confirmed) return
    await setBiometricEnabled(true)
    setCanUseBiometric(true)
    setShowBiometricOption(true)
    setShowEnableBiometric(false)
    dispatch(
      showToast({
        type: 'success',
        title: `${biometricLabel} ativado`,
        message: `Use ${biometricLabel} para entrar mais rápido.`,
      })
    )
  }

  const biometricButtonLabel = isBiometricLoading
    ? 'Validando...'
    : canUseBiometric
      ? `Entrar com ${biometricLabel}`
      : `Ativar ${biometricLabel}`

  return (
    <View style={styles.screen}>
      <LinearGradient
        colors={['#064E3B', '#059669']}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={styles.gradient}
      />

      <View style={styles.brandArea}>
        <Animated.View
          style={[
            styles.logoBadge,
            {
              opacity: logoOpacity,
            },
          ]}
        >
          <Heading size="2xl" weight="900" style={styles.logoLetter}>
            C
          </Heading>
        </Animated.View>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Animated.View
          style={[
            styles.bottomSheet,
            {
              opacity: panelOpacity,
              transform: [{ translateY: panelTranslateY }],
            },
          ]}
        >
          <ScrollView
            contentContainerStyle={styles.container}
            keyboardShouldPersistTaps="handled"
            scrollEnabled={false}
            bounces={false}
            showsVerticalScrollIndicator={false}
          >
            <Card variant="organic" style={styles.card}>
              <Heading size="3xl" weight="800" style={styles.title}>
                Login
              </Heading>
              <Text size="sm" color="mutedForeground" style={styles.subtitle}>
                Entre para gerenciar as finanças do seu estabelecimento.
              </Text>

              <Input
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                placeholder="Email"
                value={email}
                onChangeText={setEmail}
                leftIcon={
                  <Ionicons name="mail-outline" size={18} color={colors.mutedForeground} />
                }
              />

              <Input
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry={!showPassword}
                placeholder="Senha"
                value={password}
                onChangeText={setPassword}
                leftIcon={
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color={colors.mutedForeground}
                  />
                }
                rightIcon={
                  <Pressable
                    onPress={() => setShowPassword((value) => !value)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={colors.mutedForeground}
                    />
                  </Pressable>
                }
              />

              {!hasMinPassword && password.length > 0 ? (
                <Text size="xs" color="mutedForeground" style={styles.hint}>
                  A senha precisa ter pelo menos 6 caracteres.
                </Text>
              ) : null}

              <View style={styles.forgotRow}>
                <Pressable onPress={() => navigation.push('ForgotPassword')}>
                  <Text size="sm" weight="700" color="primary">
                    Esqueceu a senha?
                  </Text>
                </Pressable>
              </View>

              <Button
                label={isLoading ? 'Entrando...' : 'Entrar'}
                onPress={handleLogin}
                disabled={isSubmitDisabled}
                loading={isLoading}
                style={styles.buttonSpacing}
              />

              {showBiometricOption ? (
                <Button
                  label={biometricButtonLabel}
                  variant="outline"
                  onPress={handleBiometricLogin}
                  disabled={isLoading || isBiometricLoading}
                  loading={isBiometricLoading}
                  leftIcon={
                    <Ionicons
                      name={canUseBiometric ? 'finger-print-outline' : 'scan-outline'}
                      size={18}
                      color={colors.primary}
                    />
                  }
                />
              ) : null}

              <View style={styles.registerRow}>
                <Text size="sm" color="mutedForeground">
                  Não tem uma conta?{' '}
                </Text>
                <Pressable onPress={() => navigation.push('Register')}>
                  <Text size="sm" weight="700" color="primary">
                    Registre-se
                  </Text>
                </Pressable>
              </View>
            </Card>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>

      <ConfirmModal
        visible={showEnableBiometric}
        title={`Ativar ${biometricLabel}?`}
        message={`Use ${biometricLabel} para entrar mais rápido e com segurança neste aparelho.`}
        confirmLabel="Ativar"
        cancelLabel="Agora não"
        onConfirm={handleEnableBiometric}
        onCancel={() => setShowEnableBiometric(false)}
      />

      <ConfirmModal
        visible={showSessionAlert}
        title="Sessão não encontrada"
        message="Faça login com email e senha novamente para vincular o Face ID neste aparelho."
        confirmLabel="OK"
        cancelLabel="Fechar"
        onConfirm={() => setShowSessionAlert(false)}
        onCancel={() => setShowSessionAlert(false)}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#059669',
  },
  gradient: {
    ...StyleSheet.absoluteFillObject,
  },
  brandArea: {
    flex: 0.85,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 8,
  },
  logoBadge: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoLetter: {
    color: '#F0FDFA',
    fontSize: 40,
  },
  keyboardContainer: {
    flex: 1.5,
  },
  bottomSheet: {
    flex: 1,
    backgroundColor: '#F0FDF4',
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 12,
    justifyContent: 'flex-start',
  },
  card: {
    width: '100%',
    gap: 12,
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  title: {
    color: '#059669',
  },
  subtitle: {
    marginBottom: 8,
  },
  buttonSpacing: {
    marginTop: 4,
  },
  hint: {
    alignSelf: 'flex-start',
  },
  forgotRow: {
    alignItems: 'flex-end',
  },
  registerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
})
