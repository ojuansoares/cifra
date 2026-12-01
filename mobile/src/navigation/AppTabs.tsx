import React from 'react'
import { useNavigation } from '@react-navigation/native'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { Platform, Pressable, StyleSheet, View, Animated } from 'react-native'
import { BlurView } from 'expo-blur'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Heading, Text } from '../components/ui/Typography'
import { useTheme } from '../hooks/useTheme'
import HomeScreen from '../screens/HomeScreen'
import EntriesScreen from '../screens/EntriesScreen'
import ReportsScreen from '../screens/ReportsScreen'
import ProfileScreen from '../screens/ProfileScreen'
import { useAppSelector } from '../store'
import { selectUser } from '../store/slices/authSlice'

type AppTabsParamList = {
  Home: undefined
  Entries: undefined
  Reports: undefined
  Profile: undefined
}

const Tab = createBottomTabNavigator<AppTabsParamList>()

function BrandHeader() {
  const { colors, withAlpha } = useTheme()
  const user = useAppSelector(selectUser)

  return (
    <View
      style={[
        styles.regionBadge,
        {
          backgroundColor: withAlpha(colors.primary, 0.1),
          borderColor: withAlpha(colors.primary, 0.18),
        },
      ]}
    >
      <Ionicons name="cash-outline" size={14} color={colors.primary} />
      <Text weight="700" size="xs" style={{ color: colors.primary, marginLeft: 4 }}>
        {user?.name ?? 'CIFRA'}
      </Text>
    </View>
  )
}

const HeaderActions = React.memo(function HeaderActionsInner() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  const user = useAppSelector(selectUser)

  const initials = (user?.name ?? 'C')
    .split(' ')
    .map((p: string) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <>
      <Pressable
        onPress={() => navigation.getParent()?.navigate('Settings')}
        hitSlop={8}
        style={styles.headerAvatarButton}
        accessibilityRole="button"
        accessibilityLabel="Abrir configuracoes"
      >
        <View style={[styles.avatarCircle, { backgroundColor: colors.primary }]}>
          <Text weight="800" size="xs" style={{ color: colors.primaryForeground }}>
            {initials}
          </Text>
        </View>
      </Pressable>
    </>
  )
})

const ICONS: Record<string, { active: any; inactive: any; label: string }> = {
  Home: { active: 'wallet', inactive: 'wallet-outline', label: 'Início' },
  Entries: { active: 'swap-horizontal', inactive: 'swap-horizontal-outline', label: 'Lançamentos' },
  Reports: { active: 'bar-chart', inactive: 'bar-chart-outline', label: 'Relatórios' },
  Profile: { active: 'person', inactive: 'person-outline', label: 'Perfil' },
}

function TabBarItem({ route, isFocused, onPress }: any) {
  const { colors } = useTheme()
  const anim = React.useRef(new Animated.Value(isFocused ? 1 : 0)).current

  React.useEffect(() => {
    Animated.spring(anim, {
      toValue: isFocused ? 1 : 0,
      useNativeDriver: false,
      friction: 10,
      tension: 50,
      restDisplacementThreshold: 0.01,
      restSpeedThreshold: 0.01,
    }).start()
  }, [isFocused, anim])

  const config = ICONS[route.name] || ICONS.Home

  const backgroundColor = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ['transparent', colors.primary],
  })

  const maxWidth = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 120],
  })

  const opacity = anim.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0, 0, 1],
  })

  return (
    <Pressable onPress={onPress} style={styles.tabItemWrapper}>
      <Animated.View style={[styles.tabItem, { backgroundColor }]}>
        <View style={styles.iconWrapper}>
          <Animated.View
            style={{
              position: 'absolute',
              opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            }}
          >
            <Ionicons name={config.inactive} size={22} color={colors.mutedForeground} />
          </Animated.View>
          <Animated.View style={{ position: 'absolute', opacity: anim }}>
            <Ionicons name={config.active} size={22} color="#FFFFFF" />
          </Animated.View>
        </View>
        <Animated.View style={{ maxWidth, overflow: 'hidden' }}>
          <Animated.Text style={[styles.tabItemLabel, { opacity }]} numberOfLines={1}>
            {config.label}
          </Animated.Text>
        </Animated.View>
      </Animated.View>
    </Pressable>
  )
}

function CustomTabBar({ state, descriptors, navigation, insets }: any) {
  const { colors, isDark, withAlpha } = useTheme()
  const tabBarHeight = 66
  const floatingGap = 22
  const bottomOffset = insets.bottom + 14

  const glassBorder = withAlpha(colors.border, isDark ? 0.35 : 0.45)

  return (
    <View style={[styles.tabBarFloat, { bottom: bottomOffset, marginHorizontal: floatingGap }]}>
      <BlurView
        intensity={isDark ? 40 : 60}
        tint={isDark ? 'dark' : 'light'}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: withAlpha(colors.tabBarBackground, isDark ? 0.55 : 0.65),
            borderWidth: 1,
            borderColor: glassBorder,
            borderRadius: 30,
          },
        ]}
      />
      <View style={styles.tabBarRow}>
        {state.routes.map((route: any, index: number) => {
          const isFocused = state.index === index

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            })

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name)
            }
          }

          return (
            <TabBarItem key={route.key} route={route} isFocused={isFocused} onPress={onPress} />
          )
        })}
      </View>
    </View>
  )
}

export default function AppTabs() {
  const { isDark, colors, withAlpha } = useTheme()
  const insets = useSafeAreaInsets()

  const tabBarHeight = 66
  const bottomOffset = insets.bottom + 14
  const maskHeight = tabBarHeight + bottomOffset + 48

  const outerMaskTop = withAlpha(colors.background, 0)
  const outerMaskMid1 = withAlpha(colors.background, isDark ? 0.15 : 0.18)
  const outerMaskMid2 = withAlpha(colors.background, isDark ? 0.55 : 0.62)
  const outerMaskBottom = withAlpha(colors.background, 1)

  return (
    <View style={styles.root}>
      <Tab.Navigator
        safeAreaInsets={{ bottom: 0 }}
        tabBar={(props) => <CustomTabBar {...props} insets={insets} />}
        screenOptions={{
          headerShown: true,
          headerTitle: '',
          headerStyle: {
            backgroundColor: colors.headerBackground,
            borderBottomWidth: 1,
            borderBottomColor: withAlpha(colors.border, 0.75),
          },
          headerShadowVisible: false,
          headerLeftContainerStyle: { paddingLeft: 12 },
          headerRightContainerStyle: { paddingRight: 12 },
          headerLeft: () => <BrandHeader />,
          headerRight: () => <HeaderActions />,
          tabBarHideOnKeyboard: true,
          sceneStyle: { backgroundColor: colors.background },
        }}
      >
        <Tab.Screen name="Home" component={HomeScreen} />
        <Tab.Screen name="Entries" component={EntriesScreen} />
        <Tab.Screen name="Reports" component={ReportsScreen} />
        <Tab.Screen name="Profile" component={ProfileScreen} />
      </Tab.Navigator>

      <LinearGradient
        pointerEvents="none"
        colors={[outerMaskTop, outerMaskMid1, outerMaskMid2, outerMaskBottom]}
        locations={[0, 0.25, 0.65, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={[styles.behindMask, { bottom: 0, height: maskHeight }]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  headerAvatarButton: {
    marginHorizontal: 8,
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  regionBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  tabBarFloat: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 66,
    borderRadius: 30,
    overflow: 'hidden',
    zIndex: 4,
  },
  tabBarRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
  },
  behindMask: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 2,
  },
  tabItemWrapper: {
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderRadius: 999,
  },
  iconWrapper: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabItemLabel: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 13,
    marginLeft: 6,
  },
})
