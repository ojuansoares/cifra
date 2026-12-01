import React from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { Card } from '../components/ui/Card'
import { Heading, Text } from '../components/ui/Typography'
import { useTheme } from '../hooks/useTheme'
import { useAppSelector } from '../store'
import { selectUser } from '../store/slices/authSlice'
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
  const user = useAppSelector(selectUser)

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
          Acompanhe o saldo do seu estabelecimento em tempo real.
        </Text>
      </View>

      <Card variant="elevated" style={styles.balanceCard}>
        <View style={styles.balanceHeader}>
          <Text size="xs" color="mutedForeground" weight="700">
            SALDO DO MÊS
          </Text>
          <View style={[styles.badge, { backgroundColor: withAlpha(colors.primary, 0.12) }]}>
            <Ionicons name="trending-up" size={14} color={colors.primary} />
            <Text size="xs" weight="700" style={{ color: colors.primary }}>
              Em dia
            </Text>
          </View>
        </View>
        <Heading size="4xl" weight="900" style={{ color: colors.primary }}>
          {formatBRL(0)}
        </Heading>
        <Text size="xs" color="mutedForeground">
          Receitas − Custos do mês corrente
        </Text>
      </Card>

      <View style={styles.statsRow}>
        <StatCard
          title="Receitas"
          value={formatBRL(0)}
          icon="arrow-down-circle"
          tone="income"
        />
        <StatCard
          title="Custos"
          value={formatBRL(0)}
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
        <View style={styles.emptyBox}>
          <Ionicons name="receipt-outline" size={32} color={colors.mutedForeground} />
          <Text size="sm" color="mutedForeground" style={styles.emptyText}>
            Nenhum pagamento agendado. Adicione custos em Lançamentos para começar.
          </Text>
        </View>
      </Card>

      <Card style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Heading size="lg" weight="800">
            Resumo rápido
          </Heading>
          <Ionicons name="pie-chart-outline" size={18} color={colors.mutedForeground} />
        </View>
        <View style={styles.emptyBox}>
          <Ionicons name="bar-chart-outline" size={32} color={colors.mutedForeground} />
          <Text size="sm" color="mutedForeground" style={styles.emptyText}>
            Os relatórios aparecerão aqui conforme você registrar entradas e saídas.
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
    marginTop: 2,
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
})
