import React from 'react'
import {
  View,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Easing,
  ScrollView,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { StackScreenProps } from '@react-navigation/stack'
import { LinearGradient } from 'expo-linear-gradient'
import { AuthStackParamList } from '../navigation/types'
import { useTheme } from '../hooks/useTheme'
import { useAppDispatch, useAppSelector } from '../store'
import { showToast } from '../store/slices/uiSlice'
import {
  forgotPasswordThunk,
  selectAuthLoading,
} from '../store/slices/authSlice'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { Heading, Text } from '../components/ui/Typography'

type Props = StackScreenProps<AuthStackParamList, 'ForgotPassword'>

export default function ForgotPasswordScreen({ navigation }: Readonly<Props>) {
  const { colors } = useTheme()
  const dispatch = useAppDispatch()
  const isLoading = useAppSelector(selectAuthLoading)

  const [email, setEmail] = React.useState('')
  const [sent, setSent] = React.useState(false)
  const panelTranslateY = React.useRef(new Animated.Value(46)).current
  const panelOpacity = React.useRef(new Animated.Value(0)).current

  React.useEffect(() => {
    Animated.parallel([
      Animated.timing(panelTranslateY, {
        toValue: 0,
        duration: 380,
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

  const handleSend = async () => {
    if (!email.trim() || isLoading) return
    try {
      await dispatch(forgotPasswordThunk(email.trim())).unwrap()
      setSent(true)
      dispatch(
        showToast({
          type: 'info',
          title: 'Email enviado',
          message:
            'Se a conta existir, você receberá as instruções de recuperação.',
        })
      )
    } catch {
      // erro no estado global de auth
    }
  }

  if (sent) {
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
              { opacity: panelOpacity, transform: [{ translateY: panelTranslateY }] },
            ]}
          >
            <ScrollView
              contentContainerStyle={styles.container}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Card variant="organic" style={styles.card}>
                <View style={{ alignItems: 'center', marginBottom: 16 }}>
                  <Ionicons
                    name="mail-unread-outline"
                    size={48}
                    color={colors.primary}
                  />
                </View>
                <Heading style={{ textAlign: 'center', marginBottom: 8 }}>
                  Verifique seu email
                </Heading>
                <Text
                  size="sm"
                  color="mutedForeground"
                  style={{ textAlign: 'center', marginBottom: 24 }}
                >
                  Se existir uma conta para {email.trim()}, enviamos um link de
                  recuperação. Abra o email para redefinir a senha.
                </Text>
                <Button
                  label="Voltar ao login"
                  onPress={() => navigation.navigate('Login')}
                />
              </Card>
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    )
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
            scrollEnabled={false}
            bounces={false}
            showsVerticalScrollIndicator={false}
          >
            <Card variant="organic" style={styles.card}>
              <View style={styles.backRow}>
                <Pressable onPress={() => navigation.goBack()} hitSlop={8}>
                  <Ionicons name="chevron-back" size={24} color={colors.foreground} />
                </Pressable>
              </View>

              <Heading size="3xl" weight="800" style={styles.title}>
                Esqueceu a senha?
              </Heading>
              <Text size="sm" color="mutedForeground" style={styles.subtitle}>
                Informe seu email. Enviaremos um link para redefinir a senha.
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

              <Button
                label={isLoading ? 'Enviando...' : 'Enviar instruções'}
                onPress={handleSend}
                disabled={!email.trim() || isLoading}
                loading={isLoading}
                style={styles.buttonSpacing}
              />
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
  brandArea: {
    flex: 0.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyboardContainer: {
    flex: 1.4,
    paddingTop: 56,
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
    lineHeight: 20,
  },
  buttonSpacing: {
    marginTop: 4,
  },
})
