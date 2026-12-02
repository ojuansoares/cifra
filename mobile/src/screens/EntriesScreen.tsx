import React, { useCallback, useEffect } from 'react'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { useNavigation, useFocusEffect } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { Card } from '../components/ui/Card'
import { ConfirmModal } from '../components/ui/ConfirmModal'
import { Heading, Text } from '../components/ui/Typography'
import { useTheme } from '../hooks/useTheme'
import { useAppDispatch, useAppSelector } from '../store'
import { selectUser } from '../store/slices/authSlice'
import {
  fetchEntriesThunk,
  removeEntryThunk,
  selectEntries,
  selectEntriesTypeFilter,
  setEntriesTypeFilter,
} from '../store/slices/entriesSlice'
import {
  selectActiveEstablishment,
} from '../store/slices/establishmentsSlice'
import { selectCategories, fetchCategoriesThunk } from '../store/slices/categoriesSlice'
import { showToast } from '../store/slices/uiSlice'
import { Entry, EntryType } from '../repositories/entriesRepo'
import { globalLayout } from '../theme/globalStyles'

type TypeFilter = EntryType | 'todos'

const FILTERS: Array<{ value: TypeFilter; label: string }> = [
  { value: 'todos', label: 'Todos' },
  { value: 'custo', label: 'Custos' },
  { value: 'receita', label: 'Receitas' },
]

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDate(iso: string): string {
  try {
    return format(parseISO(iso), 'dd/MM/yyyy')
  } catch {
    return iso
  }
}

export default function EntriesScreen() {
  const navigation = useNavigation<any>()
  const dispatch = useAppDispatch()
  const { colors, withAlpha } = useTheme()
  const user = useAppSelector(selectUser)
  const establishment = useAppSelector(selectActiveEstablishment)
  const entries = useAppSelector(selectEntries)
  const typeFilter = useAppSelector(selectEntriesTypeFilter)
  const categories = useAppSelector(selectCategories)
  const [showDelete, setShowDelete] = React.useState(false)
  const [targetDelete, setTargetDelete] = React.useState<string | null>(null)

  const load = useCallback(() => {
    if (establishment?.id) {
      dispatch(
        fetchEntriesThunk({
          establishmentId: establishment.id,
          type: typeFilter,
        })
      )
      dispatch(fetchCategoriesThunk(establishment.id))
    }
  }, [dispatch, establishment?.id, typeFilter])

  useFocusEffect(
    useCallback(() => {
      load()
    }, [load])
  )

  useEffect(() => {
    load()
  }, [load])

  const categoryById = React.useMemo(() => {
    const map = new Map<string, { name: string; color: string }>()
    categories.forEach((c) => map.set(c.id, { name: c.name, color: c.color }))
    return map
  }, [categories])

  const handleFilter = (value: TypeFilter) => {
    dispatch(
      setEntriesTypeFilter({
        establishmentId: establishment?.id ?? null,
        type: value,
      })
    )
  }

  const askDelete = (id: string) => {
    setTargetDelete(id)
    setShowDelete(true)
  }

  const handleDelete = async () => {
    if (!targetDelete || !establishment?.id) return
    setShowDelete(false)
    try {
      await dispatch(
        removeEntryThunk({ id: targetDelete, establishmentId: establishment.id })
      ).unwrap()
      dispatch(
        showToast({ type: 'success', title: 'Excluído', message: 'Lançamento removido.' })
      )
    } catch (err: any) {
      dispatch(
        showToast({
          type: 'error',
          title: 'Erro',
          message: err?.message ?? 'Não foi possível excluir.',
        })
      )
    } finally {
      setTargetDelete(null)
    }
  }

  const totals = React.useMemo(() => {
    let income = 0
    let expense = 0
    for (const e of entries) {
      if (e.status === 'cancelado') continue
      if (e.type === 'receita') income += e.amount
      else expense += e.amount
    }
    return { income, expense, balance: income - expense }
  }, [entries])

  return (
    <ScrollView
      style={globalLayout.flex1}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Heading size="2xl" weight="800">
            Lançamentos
          </Heading>
          <Text size="sm" color="mutedForeground">
            {establishment?.name ?? 'Custos e receitas'}
          </Text>
        </View>
        <Pressable
          onPress={() => navigation.navigate('EntryForm')}
          style={[styles.fab, { backgroundColor: colors.primary }]}
          accessibilityRole="button"
          accessibilityLabel="Novo lançamento"
        >
          <Ionicons name="add" size={26} color={colors.primaryForeground} />
        </Pressable>
      </View>

      <View style={styles.summaryRow}>
        <View style={[styles.summaryPill, { backgroundColor: withAlpha(colors.income, 0.12) }]}>
          <Text size="xs" weight="700" style={{ color: colors.income }}>
            Receitas
          </Text>
          <Text size="sm" weight="800" style={{ color: colors.income }}>
            {formatBRL(totals.income)}
          </Text>
        </View>
        <View style={[styles.summaryPill, { backgroundColor: withAlpha(colors.expense, 0.12) }]}>
          <Text size="xs" weight="700" style={{ color: colors.expense }}>
            Custos
          </Text>
          <Text size="sm" weight="800" style={{ color: colors.expense }}>
            {formatBRL(totals.expense)}
          </Text>
        </View>
        <View
          style={[
            styles.summaryPill,
            {
              backgroundColor: withAlpha(
                totals.balance >= 0 ? colors.income : colors.expense,
                0.12
              ),
            },
          ]}
        >
          <Text
            size="xs"
            weight="700"
            style={{ color: totals.balance >= 0 ? colors.income : colors.expense }}
          >
            Saldo
          </Text>
          <Text
            size="sm"
            weight="800"
            style={{ color: totals.balance >= 0 ? colors.income : colors.expense }}
          >
            {formatBRL(totals.balance)}
          </Text>
        </View>
      </View>

      <View style={styles.filtersRow}>
        {FILTERS.map((f) => {
          const active = typeFilter === f.value
          return (
            <Pressable
              key={f.value}
              onPress={() => handleFilter(f.value)}
              style={[
                styles.filterChip,
                active && {
                  backgroundColor: colors.primary,
                  borderColor: colors.primary,
                },
              ]}
            >
              <Text
                size="xs"
                weight="700"
                style={{ color: active ? colors.primaryForeground : colors.mutedForeground }}
              >
                {f.label}
              </Text>
            </Pressable>
          )
        })}
      </View>

      {entries.length === 0 ? (
        <Card style={styles.emptyCard}>
          <View style={[styles.emptyIcon, { backgroundColor: withAlpha(colors.primary, 0.12) }]}>
            <Ionicons name="receipt-outline" size={28} color={colors.primary} />
          </View>
          <Heading size="lg" weight="700">
            Nenhum lançamento
          </Heading>
          <Text size="sm" color="mutedForeground" style={styles.emptyText}>
            Registre seu primeiro custo ou receita para começar a acompanhar o saldo.
          </Text>
          <Pressable
            onPress={() => navigation.navigate('EntryForm')}
            style={[styles.emptyCta, { backgroundColor: colors.primary }]}
          >
            <Ionicons name="add" size={18} color={colors.primaryForeground} />
            <Text size="sm" weight="700" style={{ color: colors.primaryForeground }}>
              Criar lançamento
            </Text>
          </Pressable>
        </Card>
      ) : (
        entries.map((entry) => (
          <Pressable
            key={entry.id}
            onPress={() => navigation.navigate('EntryForm', { entryId: entry.id })}
            onLongPress={() => askDelete(entry.id)}
          >
            <Card style={styles.entryCard}>
              <EntryRow entry={entry} categoryById={categoryById} colors={colors} />
            </Card>
          </Pressable>
        ))
      )}

      <Text size="xs" color="mutedForeground" style={styles.hint}>
        Toque para editar · pressione e segure para excluir
      </Text>

      <ConfirmModal
        visible={showDelete}
        title="Excluir lançamento?"
        message="Esta ação não pode ser desfeita."
        confirmLabel="Excluir"
        cancelLabel="Cancelar"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setShowDelete(false)}
      />
    </ScrollView>
  )
}

function EntryRow({
  entry,
  categoryById,
  colors,
}: {
  entry: Entry
  categoryById: Map<string, { name: string; color: string }>
  colors: any
}) {
  const isIncome = entry.type === 'receita'
  const amountColor = isIncome ? colors.income : colors.expense
  const icon = isIncome ? 'arrow-down-circle' : 'arrow-up-circle'
  const iconBg = isIncome ? colors.incomeContainer : colors.expenseContainer
  const cat = entry.categoryId ? categoryById.get(entry.categoryId) : null

  return (
    <>
      <View style={[styles.entryIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon as any} size={20} color={amountColor} />
      </View>
      <View style={styles.entryInfo}>
        <Text size="sm" weight="700" numberOfLines={1}>
          {entry.description}
        </Text>
        <Text size="xs" color="mutedForeground" numberOfLines={1}>
          {cat?.name ?? 'Sem categoria'} · {formatDate(entry.entryDate)}
          {entry.status === 'pendente' ? ' · pendente' : ''}
          {entry.recurrence && entry.recurrence !== 'unica'
            ? ` · ${entry.recurrence === 'mensal' ? 'mensal' : entry.recurrence === 'semanal' ? 'semanal' : 'diária'}`
            : ''}
        </Text>
      </View>
      <Heading size="sm" weight="800" style={{ color: amountColor }}>
        {isIncome ? '+' : '−'}
        {formatBRL(entry.amount)}
      </Heading>
    </>
  )
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 120,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  fab: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  summaryPill: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 2,
  },
  filtersRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 4,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(120,120,120,0.3)',
    backgroundColor: 'transparent',
  },
  entryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  entryIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryInfo: {
    flex: 1,
    gap: 2,
  },
  emptyCard: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 28,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyText: {
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 8,
  },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
  },
  hint: {
    textAlign: 'center',
    marginTop: 4,
  },
})
