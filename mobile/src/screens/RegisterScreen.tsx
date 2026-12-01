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
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { Heading, Text } from '../components/ui/Typography'
import { useTheme } from '../hooks/useTheme'
import { AuthStackParamList } from '../navigation/types'
import { useAppDispatch, useAppSelector } from '../store'
import { showToast } from '../store/slices/uiSlice'
import { registerThunk, selectAuthError, selectAuthLoading } from '../store/slices/authSlice'

type Props = StackScreenProps<AuthStackParamList, 'Register'>

export default function RegisterScreen({ navigation }: Readonly<Props>) {
  const dispatch = useAppDispatch()
  const { colors } = useTheme()
  const isLoading = useAppSelector(selectAuthLoading)
  const authError = useAppSelector(selectAuthError)

  React.useEffect(() => {
    if (authError) {
      dispatch(showToast({ type: 'error', message: authError }))
    }
  }, [authError, dispatch])

  const [name, setName] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [confirmPassword, setConfirmPassword] = React.useState('')
  const [showPassword, setShowPassword] = React.useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false)

  const panelTranslateY = React.useRef(new Animated.Value(48)).current
  const panelOpacity = React.useRef(new Animated.Value(0)).current

  const hasMinLength = password.length >= 6
  const hasUppercase = /[A-Z]/.test(password)
  const hasNumber = /\d/.test(password)

  let missingPasswordRule: string | null = null
  if (!hasMinLength) {
    missingPasswordRule = 'Falta: pelo menos 6 caracteres.'
  } else if (!hasUppercase) {
    missingPasswordRule = 'Falta: 1 letra maiúscula.'
  } else if (!hasNumber) {
    missingPasswordRule = 'Falta: 1 número.'
  }

  const hasStrongPassword = !missingPasswordRule
  const isConfirmFilled = confirmPassword.length > 0
  const passwordMatches = password === confirmPassword

  let passwordValidationMessage: string | null = missingPasswordRule
  if (!passwordValidationMessage && password.length > 0 && !isConfirmFilled) {
    passwordValidationMessage = 'Falta: confirmar a senha.'
  }
  if (!passwordValidationMessage && isConfirmFilled && !passwordMatches) {
    passwordValidationMessage = 'As senhas não conferem.'
  }

  const canSubmit =
    name.trim().length > 0 &&
    email.trim().length > 0 &&
    hasStrongPassword &&
    isConfirmFilled &&
    passwordMatches &&
    !isLoading

  React.useEffect(() => {
    Animated.parallel([
      Animated.timing(panelTranslateY, {
        toValue: 0,
        duration: 390,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(panelOpacity, {
        toValue: 1,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start()
  }, [panelOpacity, panelTranslateY])

  const handleRegister = async () => {
    if (!canSubmit) return
    try {
      await dispatch(
        registerThunk({
          name: name.trim(),
          email: email.trim(),
          password,
        })
      ).unwrap()
      dispatch(showToast({ type: 'success', title: 'Conta criada', message: 'Bem-vindo ao CIFRA!' }))
    } catch {
      // erro já tratado no estado global de auth
    }
  }

  return (
    <View style={styles.screen}>
      <LinearGradient
        colors={['#064E3B', '#059669']}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={styles.gradient}
      />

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
            showsVerticalScrollIndicator={false}
          >
            <Card variant="organic" style={styles.card}>
              <View style={styles.backRow}>
                <Pressable onPress={() => navigation.goBack()} hitSlop={8}>
                  <Ionicons name="chevron-back" size={24} color={colors.foreground} />
                </Pressable>
              </View>

              <Heading size="3xl" weight="800" style={styles.title}>
                Criar conta
              </Heading>
              <Text size="sm" color="mutedForeground" style={styles.subtitle}>
                Cadastre-se para começar a controlar custos e receitas.
              </Text>

              <Input
                autoCapitalize="words"
                placeholder="Nome"
                value={name}
                onChangeText={setName}
                leftIcon={
                  <Ionicons name="person-outline" size={18} color={colors.mutedForeground} />
                }
              />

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
                  <Ionicons name="lock-closed-outline" size={18} color={colors.mutedForeground} />
                }
                rightIcon={
                  <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={colors.mutedForeground}
                    />
                  </Pressable>
                }
              />

              <Input
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry={!showConfirmPassword}
                placeholder="Confirmar senha"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                leftIcon={
                  <Ionicons name="shield-checkmark-outline" size={18} color={colors.mutedForeground} />
                }
                rightIcon={
                  <Pressable onPress={() => setShowConfirmPassword((v) => !v)} hitSlop={8}>
                    <Ionicons
                      name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={colors.mutedForeground}
                    />
                  </Pressable>
                }
              />

              {passwordValidationMessage ? (
                <Text size="xs" color="mutedForeground" style={styles.hint}>
                  {passwordValidationMessage}
                </Text>
              ) : null}

              <Button
                label={isLoading ? 'Criando conta...' : 'Criar conta'}
                onPress={handleRegister}
                disabled={!canSubmit}
                loading={isLoading}
                style={styles.buttonSpacing}
              />

              <View style={styles.loginRow}>
                <Text size="sm" color="mutedForeground">
                  Já tem uma conta?{' '}
                </Text>
                <Pressable onPress={() => navigation.goBack()}>
                  <Text size="sm" weight="700" color="primary">
                    Entrar
                  </Text>
                </Pressable>
              </View>
            </Card>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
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
  keyboardContainer: {
    flex: 1,
    paddingTop: 48,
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
    paddingBottom: 24,
  },
  card: {
    width: '100%',
    gap: 12,
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  backRow: {
    marginBottom: 4,
  },
  title: {
    color: '#059669',
  },
  subtitle: {
    marginBottom: 8,
  },
  hint: {
    alignSelf: 'flex-start',
  },
  buttonSpacing: {
    marginTop: 4,
  },
  loginRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
})
