import React from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Card } from '../components/ui/Card'
import { Heading, Text } from '../components/ui/Typography'
import { useTheme } from '../hooks/useTheme'
import { globalLayout } from '../theme/globalStyles'

const PLACEHOLDER_METRICS = [
  { label: 'Margem bruta', value: '—', hint: 'Receitas − custos variáveis' },
  { label: 'Custo fixo mensal', value: '—', hint: 'Aluguel, folha, utilidades' },
  { label: 'Ponto de equilíbrio', value: '—', hint: 'Quanto vender para cobrir custos' },
  { label: 'A pagar (semana)', value: '—', hint: 'Compromissos próximos' },
]

export default function ReportsScreen() {
  const { colors, withAlpha } = useTheme()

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
          Indicadores para decidir quanto pagar e quanto sobra
        </Text>
      </View>

      <Card variant="elevated" style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <Heading size="lg" weight="800">
            Evolução do saldo
          </Heading>
          <Ionicons name="stats-chart-outline" size={18} color={colors.mutedForeground} />
        </View>
        <View style={styles.chartPlaceholder}>
          {[0.35, 0.55, 0.4, 0.7, 0.5, 0.85, 0.6].map((h, i) => (
            <View
              key={i}
              style={[
                styles.bar,
                {
                  height: `${Math.round(h * 100)}%`,
                  backgroundColor: withAlpha(colors.primary, 0.35 + i * 0.08),
                },
              ]}
            />
          ))}
        </View>
        <Text size="xs" color="mutedForeground">
          Gráfico ilustrativo — será alimentado pelos seus lançamentos.
        </Text>
      </Card>

      <View style={styles.metricsGrid}>
        {PLACEHOLDER_METRICS.map((metric) => (
          <Card key={metric.label} style={styles.metricCard}>
            <Text size="xs" color="mutedForeground" weight="600">
              {metric.label}
            </Text>
            <Heading size="xl" weight="800" style={{ color: colors.primary }}>
              {metric.value}
            </Heading>
            <Text size="xs" color="mutedForeground">
              {metric.hint}
            </Text>
          </Card>
        ))}
      </View>

      <Card style={styles.infoCard}>
        <View style={[styles.infoIcon, { backgroundColor: withAlpha(colors.primary, 0.12) }]}>
          <Ionicons name="flask-outline" size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text size="sm" weight="700">
            Cálculos em breve
          </Text>
          <Text size="xs" color="mutedForeground" style={styles.infoText}>
            Margem, ponto de equilíbrio e projeções serão calculados a partir dos custos e
            receitas reais do estabelecimento.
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
  chartPlaceholder: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 140,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(120,120,120,0.06)',
  },
  bar: {
    flex: 1,
    marginHorizontal: 4,
    borderRadius: 8,
    minHeight: 12,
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
  infoCard: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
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
