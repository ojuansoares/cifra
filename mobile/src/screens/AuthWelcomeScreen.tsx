import React from 'react'
import { StackScreenProps } from '@react-navigation/stack'
import { Animated, Easing, StyleSheet, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { Button } from '../components/ui/Button'
import { Heading, Text } from '../components/ui/Typography'
import { AuthStackParamList } from '../navigation/types'

type Props = StackScreenProps<AuthStackParamList, 'AuthWelcome'>

function BrandMark({ size = 96 }: { size?: number }) {
  return (
    <View style={[styles.markOuter, { width: size, height: size, borderRadius: size / 2 }]}>
      <LinearGradient
        colors={['#10B981', '#059669']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.markInner, { width: size - 12, height: size - 12, borderRadius: (size - 12) / 2 }]}
      >
        <Heading size="3xl" weight="900" style={styles.markLetter}>
          C
        </Heading>
      </LinearGradient>
    </View>
  )
}

export default function AuthWelcomeScreen({ navigation }: Readonly<Props>) {
  const logoOpacity = React.useRef(new Animated.Value(0)).current
  const logoTranslateY = React.useRef(new Animated.Value(-22)).current
  const [isNavigating, setIsNavigating] = React.useState(false)

  React.useEffect(() => {
    Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(logoTranslateY, {
        toValue: 0,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start()
  }, [logoOpacity, logoTranslateY])

  const goToLogin = React.useCallback(() => {
    if (isNavigating) return
    setIsNavigating(true)
    navigation.navigate('Login')
  }, [isNavigating, navigation])

  return (
    <View style={styles.screen}>
      <LinearGradient
        colors={['#064E3B', '#059669', '#10B981']}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={styles.gradient}
      />

      <View style={styles.brandArea}>
        <Animated.View
          style={{
            opacity: logoOpacity,
            transform: [{ translateY: logoTranslateY }],
          }}
        >
          <BrandMark size={120} />
        </Animated.View>
        <Animated.Text
          style={[
            styles.brandText,
            {
              opacity: logoOpacity,
              transform: [{ translateY: logoTranslateY }],
            },
          ]}
        >
          CIFRA
        </Animated.Text>
        <Animated.Text
          style={[
            styles.brandTagline,
            {
              opacity: logoOpacity,
            },
          ]}
        >
          Finanças do seu estabelecimento
        </Animated.Text>
      </View>

      <View style={styles.bottomArea}>
        <Button
          label="Começar"
          size="lg"
          variant="outline"
          onPress={goToLogin}
          disabled={isNavigating}
          style={styles.startButton}
          textColor="#F0FDFA"
        />
      </View>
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
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 44,
  },
  markOuter: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  markInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  markLetter: {
    color: '#F0FDFA',
    fontSize: 48,
  },
  brandText: {
    marginTop: 20,
    color: '#F0FDFA',
    fontSize: 44,
    fontWeight: '900',
    letterSpacing: 3,
    textShadowColor: 'rgba(0,0,0,0.18)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  brandTagline: {
    marginTop: 8,
    color: 'rgba(240,253,244,0.85)',
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  bottomArea: {
    paddingHorizontal: 24,
    paddingBottom: 36,
    alignItems: 'center',
    gap: 10,
  },
  startButton: {
    width: '100%',
    backgroundColor: 'rgba(240,253,244,0.12)',
    borderColor: '#F0FDFA',
  },
})
