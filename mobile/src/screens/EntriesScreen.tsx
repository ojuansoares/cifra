import React from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Card } from '../components/ui/Card'
import { Heading, Text } from '../components/ui/Typography'
import { useTheme } from '../hooks/useTheme'
import { globalLayout } from '../theme/globalStyles'

const MOCK_ENTRIES = [
  {
    id: '1',
    title: 'Aluguel do ponto',
    category: 'Custo fixo',
    amount: -2500,
    date: '01/12/2026',
  },
  {
    id: '2',
    title: 'Vendas do dia',
    category: 'Receita',
    amount: 1840,
    date: '01/12/2026',
  },
  {
    id: '3',
    title: 'Energia elétrica',
    category: 'Utilidades',
    amount: -420,
    date: '28/11/2026',
  },
]

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export default function EntriesScreen() {
  const { colors, withAlpha } = useTheme()

  return (
    <ScrollView
      style={globalLayout.flex1}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Heading size="2xl" weight="800">
          Lançamentos
        </Heading>
        <Text size="sm" color="mutedForeground">
          Custos e receitas do estabelecimento
        </Text>
      </View>

      <View style={styles.filtersRow}>
        {['Todos', 'Custos', 'Receitas'].map((label, index) => (
          <View
            key={label}
            style={[
              styles.filterChip,
              index === 0 && {
                backgroundColor: colors.primary,
                borderColor: colors.primary,
              },
            ]}
          >
            <Text
              size="xs"
              weight="700"
              style={{
                color: index === 0 ? colors.primaryForeground : colors.mutedForeground,
              }}
            >
              {label}
            </Text>
          </View>
        ))}
      </View>

      {MOCK_ENTRIES.map((entry) => {
        const isIncome = entry.amount > 0
        const amountColor = isIncome ? colors.income : colors.expense
        const icon = isIncome ? 'arrow-down-circle' : 'arrow-up-circle'
        const iconBg = isIncome ? colors.incomeContainer : colors.expenseContainer

        return (
          <Card key={entry.id} style={styles.entryCard}>
            <View style={[styles.entryIcon, { backgroundColor: iconBg }]}>
              <Ionicons name={icon} size={20} color={amountColor} />
            </View>
            <View style={styles.entryInfo}>
              <Text size="sm" weight="700" numberOfLines={1}>
                {entry.title}
              </Text>
              <Text size="xs" color="mutedForeground">
                {entry.category} · {entry.date}
              </Text>
            </View>
            <Heading size="sm" weight="800" style={{ color: amountColor }}>
              {formatBRL(entry.amount)}
            </Heading>
          </Card>
        )
      })}

      <Card style={styles.infoCard}>
        <View style={[styles.infoIcon, { backgroundColor: withAlpha(colors.primary, 0.12) }]}>
          <Ionicons name="information-circle-outline" size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text size="sm" weight="700">
            Dados de exemplo
          </Text>
          <Text size="xs" color="mutedForeground" style={styles.infoText}>
            Estes lançamentos são placeholders. Em breve você poderá registrar custos e
            receitas reais, com categorias, recorrências e anexos.
          </Text>
        </View>
      </Card>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 120,
    gap: 12,
  },
  header: {
    gap: 4,
    marginTop: 4,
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
  infoCard: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
    marginTop: 8,
  },
  infoIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoText: {
    marginTop: 2,
    lineHeight: 18,
  },
})
