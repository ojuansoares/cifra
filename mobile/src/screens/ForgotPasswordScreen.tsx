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
import { useAppDispatch } from '../store'
import { showToast } from '../store/slices/uiSlice'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { Heading, Text } from '../components/ui/Typography'

type Props = StackScreenProps<AuthStackParamList, 'ForgotPassword'>

export default function ForgotPasswordScreen({ navigation }: Readonly<Props>) {
  const { colors } = useTheme()
  const dispatch = useAppDispatch()

  const [email, setEmail] = React.useState('')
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
        duration: 340,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start()
  }, [panelOpacity, panelTranslateY])

  const handleSend = () => {
    if (!email.trim()) return
    dispatch(
      showToast({
        type: 'info',
        title: 'Em breve',
        message:
          'A recuperação de senha ficará disponível quando o banco estiver conectado.',
      })
    )
    navigation.goBack()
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
                Informe seu email. A recuperação será ativada quando o backend estiver
                conectado.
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
                label="Enviar instruções"
                onPress={handleSend}
                disabled={!email.trim()}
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
