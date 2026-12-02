import React, { useEffect } from 'react'
import {
  Appearance,
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  LogBox,
} from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { Provider } from 'react-redux'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
  useFonts as useNunitoFonts,
} from '@expo-google-fonts/nunito'
import { store, useAppDispatch, useAppSelector } from './src/store'
import {
  hydrateAuthThunk,
  selectAuthHydrated,
  selectUser,
} from './src/store/slices/authSlice'
import { bootstrapEstablishmentsThunk } from './src/store/slices/establishmentsSlice'
import { selectIsDark, systemThemeChanged, setOnline } from './src/store/slices/uiSlice'
import RootNavigator from './src/navigation/RootNavigator'
import { tokens } from './src/theme'
import { AppToast } from './src/components/ui/AppToast'
import { ErrorBoundary } from './src/components/ui/ErrorBoundary'

LogBox.ignoreLogs(['InteractionManager has been deprecated'])

function AppContent() {
  const dispatch = useAppDispatch()
  const hydrated = useAppSelector(selectAuthHydrated)
  const user = useAppSelector(selectUser)
  const isDark = useAppSelector(selectIsDark)
  const [showLaunchSplash, setShowLaunchSplash] = React.useState(true)
  const [nunitoLoaded] = useNunitoFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  })

  useEffect(() => {
    dispatch(hydrateAuthThunk())
  }, [dispatch])

  useEffect(() => {
    if (hydrated && user?.id) {
      dispatch(bootstrapEstablishmentsThunk(user.id))
    }
  }, [dispatch, hydrated, user?.id])

  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      dispatch(systemThemeChanged(colorScheme === 'dark' ? 'dark' : 'light'))
    })
    return () => sub.remove()
  }, [dispatch])

  useEffect(() => {
    dispatch(setOnline(true))
  }, [dispatch])

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowLaunchSplash(false)
    }, 1400)
    return () => clearTimeout(timer)
  }, [])

  if (showLaunchSplash || !hydrated || !nunitoLoaded) {
    return (
      <View style={styles.splash}>
        <View style={styles.splashMark}>
          <Text style={styles.splashLetter}>C</Text>
        </View>
        <Text style={styles.splashBrand}>CIFRA</Text>
        <ActivityIndicator size="small" color="#F0FDFA" style={styles.splashLoader} />
        <StatusBar style="light" />
      </View>
    )
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <RootNavigator />
      <AppToast />
    </>
  )
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <ErrorBoundary>
          <AppContent />
        </ErrorBoundary>
      </Provider>
    </SafeAreaProvider>
  )
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: tokens.light.primary,
  },
  splashMark: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashLetter: {
    color: '#F0FDFA',
    fontSize: 44,
    fontWeight: '900',
  },
  splashBrand: {
    marginTop: 14,
    color: '#F0FDFA',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 4,
  },
  splashLoader: {
    marginTop: 18,
  },
})
