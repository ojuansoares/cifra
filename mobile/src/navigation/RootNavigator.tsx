import * as React from 'react'
import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native'
import { createStackNavigator } from '@react-navigation/stack'
import { useAppSelector } from '../store'
import { selectIsAuth } from '../store/slices/authSlice'
import { selectIsDark } from '../store/slices/uiSlice'
import { tokens, withAlpha } from '../theme'
import AuthStack from './AuthStack'
import AppTabs from './AppTabs'
import SettingsScreen from '../screens/SettingsScreen'
import EntryFormScreen from '../screens/EntryFormScreen'
import CategoriesScreen from '../screens/CategoriesScreen'
import EstablishmentScreen from '../screens/EstablishmentScreen'
import { AppStackParamList } from './types'

const AppStack = createStackNavigator<AppStackParamList>()

function AuthenticatedNavigator() {
  const isDark = useAppSelector(selectIsDark)
  const palette = isDark ? tokens.dark : tokens.light

  return (
    <AppStack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: palette.headerBackground,
          borderBottomWidth: 1,
          borderBottomColor: withAlpha(palette.border, 0.75),
          shadowOpacity: 0,
          elevation: 0,
        },
        headerTintColor: palette.foreground,
      }}
    >
      <AppStack.Screen
        name="Tabs"
        component={AppTabs}
        options={{ headerShown: false }}
      />
      <AppStack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          title: 'Configurações',
        }}
      />
      <AppStack.Screen
        name="EntryForm"
        component={EntryFormScreen}
        options={({ route }) => ({
          title: route.params?.entryId ? 'Editar lançamento' : 'Novo lançamento',
        })}
      />
      <AppStack.Screen
        name="Categories"
        component={CategoriesScreen}
        options={{ title: 'Categorias' }}
      />
      <AppStack.Screen
        name="Establishment"
        component={EstablishmentScreen}
        options={{ title: 'Estabelecimento' }}
      />
    </AppStack.Navigator>
  )
}

export default function RootNavigator() {
  const isAuth = useAppSelector(selectIsAuth)
  const isDark = useAppSelector(selectIsDark)
  const baseTheme = isDark ? DarkTheme : DefaultTheme
  const palette = isDark ? tokens.dark : tokens.light

  return (
    <NavigationContainer
      theme={{
        ...baseTheme,
        colors: {
          ...baseTheme.colors,
          primary: palette.primary,
          background: palette.background,
          card: palette.card,
          text: palette.foreground,
          border: palette.border,
          notification: palette.secondary,
        },
      }}
    >
      {isAuth ? <AuthenticatedNavigator /> : <AuthStack />}
    </NavigationContainer>
  )
}
