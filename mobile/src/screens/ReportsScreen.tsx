import React, { useCallback, useMemo } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { addMonths, format, parseISO, startOfMonth } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { Card } from '../components/ui/Card'
import { Heading, Text } from '../components/ui/Typography'
import { useTheme } from '../hooks/useTheme'
import { useAppDispatch, useAppSelector } from '../store'
import {
  fetchEntriesThunk,
  selectEntries,
} from '../store/slices/entriesSlice'
import {
  selectActiveEstablishment,
} from '../store/slices/establishmentsSlice'
import { selectCategories, fetchCategoriesThunk } from '../store/slices/categoriesSlice'
import { globalLayout } from '../theme/globalStyles'
import { Entry } from '../repositories/entriesRepo'

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function monthKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

/** Categorias tipicamente fixas (aproximação p/ relatório). */
const FIXED_CATEGORY_NAMES = new Set([
  'Aluguel',
  'Energia',
  'Folha de pagamento',
  'Água e esgoto',
  'Internet',
  'Segurança',
])

interface MonthBucket {
  key: string
  label: string
  income: number
  expense: number
  balance: number
}

function buildMonthBuckets(entries: Entry[], months = 6): MonthBucket[] {
  const now = startOfMonth(new Date())
  const buckets: MonthBucket[] = []

  for (let i = months - 1; i >= 0; i--) {
    const d = addMonths(now, -i)
    buckets.push({
      key: monthKey(d),
      label: format(d, 'MMM', { locale: ptBR }).replace('.', ''),
      income: 0,
      expense: 0,
      balance: 0,
    })
  }

  const byKey = new Map(buckets.map((b) => [b.key, b]))

  for (const e of entries) {
    if (e.status === 'cancelado') continue
    const key = e.entryDate.slice(0, 7)
    const bucket = byKey.get(key)
    if (!bucket) continue
    if (e.type === 'receita') bucket.income += e.amount
    else bucket.expense += e.amount
  }

  for (const b of buckets) {
    b.balance = b.income - b.expense
  }

  return buckets
}

export default function ReportsScreen() {
  const { colors, withAlpha } = useTheme()
  const dispatch = useAppDispatch()
  const establishment = useAppSelector(selectActiveEstablishment)
  const entries = useAppSelector(selectEntries)
  const categories = useAppSelector(selectCategories)

  useFocusEffect(
    useCallback(() => {
      if (establishment?.id) {
        dispatch(fetchEntriesThunk({ establishmentId: establishment.id }))
        dispatch(fetchCategoriesThunk(establishment.id))
      }
    }, [dispatch, establishment?.id])
  )

  const metrics = useMemo(() => {
    const active = entries.filter((e) => e.status !== 'cancelado')

    let income = 0
    let expense = 0
    let fixedCost = 0
    let variableCost = 0
    let pendingToPay = 0

    const catById = new Map(categories.map((c) => [c.id, c]))
    const fixedByCat = new Map<string, number>()

    for (const e of active) {
      if (e.type === 'receita') {
        income += e.amount
        continue
      }
      expense += e.amount

      const cat = e.categoryId ? catById.get(e.categoryId) : null
      const isFixed =
        (cat && FIXED_CATEGORY_NAMES.has(cat.name)) || e.recurrence === 'mensal'

      if (isFixed) {
        fixedCost += e.amount
        const catName = cat?.name ?? 'Outros'
        fixedByCat.set(catName, (fixedByCat.get(catName) ?? 0) + e.amount)
      } else {
        variableCost += e.amount
      }

      if (e.status === 'pendente') {
        pendingToPay += e.amount
      }
    }

    const margin = income > 0 ? ((income - expense) / income) * 100 : 0
    // Ponto de equilíbrio ≈ custos fixos / margem (se margem > 0)
    const breakEven =
      margin > 0 && income > 0 ? fixedCost / (margin / 100) : income > 0 ? fixedCost : 0

    const topFixed = [...fixedByCat.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)

    return {
      income,
      expense,
      balance: income - expense,
      fixedCost,
      variableCost,
      pendingToPay,
      margin,
      breakEven,
      topFixed,
    }
  }, [entries, categories])

  const buckets = useMemo(() => buildMonthBuckets(entries, 6), [entries])
  const maxAbs = Math.max(
    1,
    ...buckets.map((b) => Math.max(Math.abs(b.income), Math.abs(b.expense), Math.abs(b.balance)))
  )

  const metricsCards = [
    {
      label: 'Margem bruta',
      value: `${metrics.margin.toFixed(1)}%`,
      hint: 'Receitas − custos / receitas',
      tone: metrics.margin >= 20 ? colors.income : metrics.margin >= 0 ? colors.warning : colors.expense,
    },
    {
      label: 'Custo fixo',
      value: formatBRL(metrics.fixedCost),
      hint: 'Aluguel, folha, utilidades…',
      tone: colors.expense,
    },
    {
      label: 'Ponto de equilíbrio',
      value: metrics.breakEven > 0 ? formatBRL(metrics.breakEven) : '—',
      hint: 'Receita mínima p/ cobrir custos',
      tone: colors.primary,
    },
    {
      label: 'A pagar',
      value: formatBRL(metrics.pendingToPay),
      hint: 'Custos pendentes no mês',
      tone: colors.warning,
    },
  ]

  return (
    <ScrollView
      style={globalLayout.flex1}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Heading size="2xl" weight="800">
          Relatórios
        </Heading>
        <Text size="sm" color="mutedForeground">
          {establishment?.name ?? 'Indicadores'} · mês corrente
        </Text>
      </View>

      {/* Evolução 6 meses — balanço real */}
      <Card variant="elevated" style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <Heading size="lg" weight="800">
            Evolução (6 meses)
          </Heading>
          <Ionicons name="stats-chart-outline" size={18} color={colors.mutedForeground} />
        </View>

        <View style={styles.legendRow}>
          <LegendDot color={colors.income} label="Receitas" />
          <LegendDot color={colors.expense} label="Custos" />
          <LegendDot color={colors.primary} label="Saldo" />
        </View>

        <View style={styles.chartArea}>
          {buckets.map((b) => (
            <View key={b.key} style={styles.bucketCol}>
              <View style={styles.barsRow}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: Math.max(4, (b.income / maxAbs) * 90),
                      backgroundColor: withAlpha(colors.income, 0.85),
                    },
                  ]}
                />
                <View
                  style={[
                    styles.bar,
                    {
                      height: Math.max(4, (b.expense / maxAbs) * 90),
                      backgroundColor: withAlpha(colors.expense, 0.85),
                    },
                  ]}
                />
                <View
                  style={[
                    styles.bar,
                    {
                      height: Math.max(
                        4,
                        (Math.abs(b.balance) / maxAbs) * 90
                      ),
                      backgroundColor: withAlpha(
                        b.balance >= 0 ? colors.primary : colors.warning,
                        0.9
                      ),
                    },
                  ]}
                />
              </View>
              <Text size="xs" color="mutedForeground" style={styles.bucketLabel}>
                {b.label}
              </Text>
            </View>
          ))}
        </View>
        <Text size="xs" color="mutedForeground">
          Valores reais dos seus lançamentos (cancelados ignorados).
        </Text>
      </Card>

      {/* Saldo dos 6 meses */}
      <Card style={styles.sectionCard}>
        <Heading size="lg" weight="800">
          Saldo por mês
        </Heading>
        {buckets.map((b) => {
          const positive = b.balance >= 0
          return (
            <View key={b.key} style={styles.balanceRow}>
              <Text size="sm" weight="600" style={{ width: 48 }}>
                {b.label}
              </Text>
              <View style={styles.balanceBarTrack}>
                <View
                  style={[
                    styles.balanceBarFill,
                    {
                      width: `${Math.min(100, (Math.abs(b.balance) / maxAbs) * 100)}%`,
                      backgroundColor: positive ? colors.income : colors.expense,
                    },
                  ]}
                />
              </View>
              <Text
                size="xs"
                weight="700"
                style={{
                  color: positive ? colors.income : colors.expense,
                  width: 90,
                  textAlign: 'right',
                }}
              >
                {formatBRL(b.balance)}
              </Text>
            </View>
          )
        })}
      </Card>

      {/* Métricas */}
      <View style={styles.metricsGrid}>
        {metricsCards.map((metric) => (
          <Card key={metric.label} style={styles.metricCard}>
            <Text size="xs" color="mutedForeground" weight="600">
              {metric.label}
            </Text>
            <Heading size="lg" weight="800" style={{ color: metric.tone }}>
              {metric.value}
            </Heading>
            <Text size="xs" color="mutedForeground">
              {metric.hint}
            </Text>
          </Card>
        ))}
      </View>

      {/* Composição de custos */}
      <Card style={styles.sectionCard}>
        <Heading size="lg" weight="800">
          Composição de custos
        </Heading>
        <View style={styles.splitRow}>
          <View style={[styles.splitPill, { backgroundColor: withAlpha(colors.expense, 0.12) }]}>
            <Text size="xs" weight="700" style={{ color: colors.expense }}>
              Fixos
            </Text>
            <Heading size="lg" weight="800" style={{ color: colors.expense }}>
              {formatBRL(metrics.fixedCost)}
            </Heading>
          </View>
          <View style={[styles.splitPill, { backgroundColor: withAlpha(colors.info, 0.12) }]}>
            <Text size="xs" weight="700" style={{ color: colors.info }}>
              Variáveis
            </Text>
            <Heading size="lg" weight="800" style={{ color: colors.info }}>
              {formatBRL(metrics.variableCost)}
            </Heading>
          </View>
        </View>

        {metrics.topFixed.length > 0 ? (
          <>
            <Text size="xs" color="mutedForeground" weight="700" style={styles.subLabel}>
              Maiores custos fixos
            </Text>
            {metrics.topFixed.map(([name, value]) => (
              <View key={name} style={styles.fixedRow}>
                <Ionicons name="home-outline" size={14} color={colors.mutedForeground} />
                <Text size="sm" style={{ flex: 1 }}>
                  {name}
                </Text>
                <Text size="sm" weight="700" style={{ color: colors.expense }}>
                  {formatBRL(value)}
                </Text>
              </View>
            ))}
          </>
        ) : (
          <Text size="xs" color="mutedForeground">
            Classifique custos em categorias fixas (Aluguel, Energia…) para ver o detalhe.
          </Text>
        )}
      </Card>

      {entries.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Ionicons name="bar-chart-outline" size={28} color={colors.mutedForeground} />
          <Text size="sm" color="mutedForeground" style={{ textAlign: 'center' }}>
            Registre lançamentos para ver margem, ponto de equilíbrio e evolução real.
          </Text>
        </Card>
      ) : null}
    </ScrollView>
  )
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text size="xs" color="mutedForeground">
        {label}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 120,
    gap: 14,
  },
  header: {
    gap: 4,
    marginTop: 4,
  },
  chartCard: {
    gap: 12,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  legendRow: {
    flexDirection: 'row',
    gap: 14,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 120,
    paddingHorizontal: 4,
  },
  bucketCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    height: 96,
  },
  bar: {
    width: 7,
    borderRadius: 3,
    minHeight: 4,
  },
  bucketLabel: {
    fontSize: 10,
  },
  sectionCard: {
    gap: 10,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  balanceBarTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(120,120,120,0.12)',
    overflow: 'hidden',
  },
  balanceBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metricCard: {
    width: '47.5%',
    gap: 6,
  },
  splitRow: {
    flexDirection: 'row',
    gap: 10,
  },
  splitPill: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  subLabel: {
    marginTop: 4,
  },
  fixedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  emptyCard: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 24,
  },
})
