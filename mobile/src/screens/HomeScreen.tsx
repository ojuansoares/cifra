import React, { useCallback, useMemo } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { Card } from '../components/ui/Card'
import { Heading, Text } from '../components/ui/Typography'
import { useTheme } from '../hooks/useTheme'
import { useAppDispatch, useAppSelector } from '../store'
import { selectUser } from '../store/slices/authSlice'
import {
  fetchEntriesThunk,
  selectEntries,
  selectMonthSummary,
} from '../store/slices/entriesSlice'
import { selectActiveEstablishment } from '../store/slices/establishmentsSlice'
import { fetchCategoriesThunk, selectCategories } from '../store/slices/categoriesSlice'
import { globalLayout } from '../theme/globalStyles'

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function StatCard({
  title,
  value,
  icon,
  tone,
}: {
  title: string
  value: string
  icon: any
  tone: 'income' | 'expense' | 'neutral'
}) {
  const { colors, withAlpha } = useTheme()
  const toneColor =
    tone === 'income' ? colors.income : tone === 'expense' ? colors.expense : colors.primary
  const toneBg =
    tone === 'income'
      ? colors.incomeContainer
      : tone === 'expense'
        ? colors.expenseContainer
        : withAlpha(colors.primary, 0.12)

  return (
    <Card style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: toneBg }]}>
        <Ionicons name={icon} size={20} color={toneColor} />
      </View>
      <Text size="xs" color="mutedForeground" weight="600">
        {title}
      </Text>
      <Heading size="lg" weight="800" style={{ color: toneColor }}>
        {value}
      </Heading>
    </Card>
  )
}

export default function HomeScreen() {
  const { colors, withAlpha } = useTheme()
  const dispatch = useAppDispatch()
  const navigation = useNavigation<any>()
  const user = useAppSelector(selectUser)
  const establishment = useAppSelector(selectActiveEstablishment)
  const entries = useAppSelector(selectEntries)
  const summary = useAppSelector(selectMonthSummary)
  const categories = useAppSelector(selectCategories)

  useFocusEffect(
    useCallback(() => {
      if (establishment?.id) {
        dispatch(fetchEntriesThunk({ establishmentId: establishment.id }))
        dispatch(fetchCategoriesThunk(establishment.id))
      }
    }, [dispatch, establishment?.id])
  )

  const pending = useMemo(() => {
    return entries
      .filter((e) => e.status === 'pendente' && e.type === 'custo')
      .sort((a, b) => a.entryDate.localeCompare(b.entryDate))
      .slice(0, 3)
  }, [entries])

  const categoryById = useMemo(() => {
    const map = new Map<string, { name: string; color: string }>()
    categories.forEach((c) => map.set(c.id, { name: c.name, color: c.color }))
    return map
  }, [categories])

  const monthLabel = format(new Date(), "MMMM 'de' yyyy", { locale: ptBR })
  const isPositive = summary.balance >= 0

  return (
    <ScrollView
      style={globalLayout.flex1}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient
        colors={[withAlpha(colors.primary, 0.18), 'transparent']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.heroGradient}
      />

      <View style={styles.hero}>
        <Text size="sm" color="mutedForeground" weight="600">
          Olá, {user?.name?.split(' ')[0] ?? 'usuário'}
        </Text>
        <Heading size="2xl" weight="800">
          Visão geral
        </Heading>
        <Text size="sm" color="mutedForeground" style={styles.heroSub}>
          {establishment?.name ?? 'Acompanhe o saldo do seu estabelecimento'} · {monthLabel}
        </Text>
      </View>

      <Card variant="elevated" style={styles.balanceCard}>
        <View style={styles.balanceHeader}>
          <Text size="xs" color="mutedForeground" weight="700">
            SALDO DO MÊS
          </Text>
          <View
            style={[
              styles.badge,
              {
                backgroundColor: withAlpha(
                  isPositive ? colors.income : colors.expense,
                  0.14
                ),
              },
            ]}
          >
            <Ionicons
              name={isPositive ? 'trending-up' : 'trending-down'}
              size={14}
              color={isPositive ? colors.income : colors.expense}
            />
            <Text
              size="xs"
              weight="700"
              style={{ color: isPositive ? colors.income : colors.expense }}
            >
              {isPositive ? 'No azul' : 'No vermelho'}
            </Text>
          </View>
        </View>
        <Heading
          size="4xl"
          weight="900"
          style={{ color: isPositive ? colors.primary : colors.expense }}
        >
          {formatBRL(summary.balance)}
        </Heading>
        <Text size="xs" color="mutedForeground">
          Receitas − Custos do mês corrente
          {summary.pendingCount > 0 ? ` · ${summary.pendingCount} pendente(s)` : ''}
        </Text>
      </Card>

      <View style={styles.statsRow}>
        <StatCard
          title="Receitas"
          value={formatBRL(summary.income)}
          icon="arrow-down-circle"
          tone="income"
        />
        <StatCard
          title="Custos"
          value={formatBRL(summary.expense)}
          icon="arrow-up-circle"
          tone="expense"
        />
      </View>

      <Card style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Heading size="lg" weight="800">
            Próximos pagamentos
          </Heading>
          <Ionicons name="calendar-outline" size={18} color={colors.mutedForeground} />
        </View>
        {pending.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="receipt-outline" size={32} color={colors.mutedForeground} />
            <Text size="sm" color="mutedForeground" style={styles.emptyText}>
              Nenhum pagamento pendente. Adicione custos em Lançamentos.
            </Text>
          </View>
        ) : (
          pending.map((entry) => {
            const cat = entry.categoryId ? categoryById.get(entry.categoryId) : null
            return (
              <View key={entry.id} style={styles.pendingRow}>
                <View
                  style={[
                    styles.pendingDot,
                    { backgroundColor: cat?.color ?? colors.expense },
                  ]}
                />
                <View style={{ flex: 1 }}>
                  <Text size="sm" weight="700" numberOfLines={1}>
                    {entry.description}
                  </Text>
                  <Text size="xs" color="mutedForeground">
                    {cat?.name ?? 'Sem categoria'} ·{' '}
                    {(() => {
                      try {
                        return format(parseISO(entry.entryDate), 'dd/MM', { locale: ptBR })
                      } catch {
                        return entry.entryDate
                      }
                    })()}
                  </Text>
                </View>
                <Heading size="sm" weight="800" style={{ color: colors.expense }}>
                  −{formatBRL(entry.amount)}
                </Heading>
              </View>
            )
          })
        )}
      </Card>

      <Card style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Heading size="lg" weight="800">
            Resumo rápido
          </Heading>
          <Ionicons name="pie-chart-outline" size={18} color={colors.mutedForeground} />
        </View>
        <View style={styles.quickRow}>
          <QuickAction
            icon="add-circle-outline"
            label="Novo lançamento"
            onPress={() => navigation.navigate('EntryForm')}
          />
          <QuickAction
            icon="pricetags-outline"
            label="Categorias"
            onPress={() => navigation.navigate('Categories')}
          />
          <QuickAction
            icon="storefront-outline"
            label="Estabelecimento"
            onPress={() => navigation.navigate('Establishment')}
          />
        </View>
      </Card>
    </ScrollView>
  )
}

function QuickAction({
  icon,
  label,
  onPress,
}: {
  icon: any
  label: string
  onPress: () => void
}) {
  const { colors, withAlpha } = useTheme()
  return (
    <Pressable onPress={onPress} style={{ flex: 1 }}>
      <Card style={styles.quickCard}>
        <View style={[styles.quickIcon, { backgroundColor: withAlpha(colors.primary, 0.12) }]}>
          <Ionicons name={icon} size={20} color={colors.primary} />
        </View>
        <Text size="xs" weight="700" style={styles.quickLabel} numberOfLines={2}>
          {label}
        </Text>
      </Card>
    </Pressable>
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
    height: 220,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  hero: {
    gap: 4,
    marginTop: 4,
  },
  heroSub: {
    marginTop: 4,
  },
  balanceCard: {
    gap: 8,
  },
  balanceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    gap: 6,
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionCard: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 24,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: 'rgba(120,120,120,0.3)',
  },
  emptyText: {
    textAlign: 'center',
    lineHeight: 20,
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  pendingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickCard: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    textAlign: 'center',
  },
})
