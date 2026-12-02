import React, { useEffect, useState } from 'react'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ConfirmModal } from '../components/ui/ConfirmModal'
import { Input } from '../components/ui/Input'
import { Heading, Text } from '../components/ui/Typography'
import { useTheme } from '../hooks/useTheme'
import { useAppDispatch, useAppSelector } from '../store'
import {
  createCategoryThunk,
  fetchCategoriesThunk,
  removeCategoryThunk,
  selectCategories,
} from '../store/slices/categoriesSlice'
import { selectActiveEstablishment } from '../store/slices/establishmentsSlice'
import { showToast } from '../store/slices/uiSlice'
import { CategoryType } from '../repositories/categoriesRepo'
import { globalLayout } from '../theme/globalStyles'

const SWATCHES = ['#059669', '#E11D48', '#F59E0B', '#0EA5E9', '#8B5CF6', '#EC4899']

export default function CategoriesScreen() {
  const dispatch = useAppDispatch()
  const { colors, withAlpha } = useTheme()
  const establishment = useAppSelector(selectActiveEstablishment)
  const categories = useAppSelector(selectCategories)

  const [name, setName] = useState('')
  const [type, setType] = useState<CategoryType>('custo')
  const [color, setColor] = useState(SWATCHES[0])
  const [saving, setSaving] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const [targetDelete, setTargetDelete] = useState<string | null>(null)

  useEffect(() => {
    if (establishment?.id) {
      dispatch(fetchCategoriesThunk(establishment.id))
    }
  }, [dispatch, establishment?.id])

  const handleCreate = async () => {
    if (!establishment?.id) return
    if (!name.trim()) return
    setSaving(true)
    try {
      await dispatch(
        createCategoryThunk({
          establishmentId: establishment.id,
          name: name.trim(),
          type,
          color,
        })
      ).unwrap()
      setName('')
      dispatch(
        showToast({ type: 'success', title: 'Criada', message: 'Categoria adicionada.' })
      )
    } catch (err: any) {
      dispatch(
        showToast({
          type: 'error',
          title: 'Erro',
          message: err?.message ?? 'Não foi possível criar.',
        })
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!targetDelete || !establishment?.id) return
    setShowDelete(false)
    try {
      await dispatch(
        removeCategoryThunk({ id: targetDelete, establishmentId: establishment.id })
      ).unwrap()
      dispatch(
        showToast({ type: 'success', title: 'Removida', message: 'Categoria desativada.' })
      )
    } catch (err: any) {
      dispatch(
        showToast({
          type: 'error',
          title: 'Erro',
          message: err?.message ?? 'Não foi possível remover.',
        })
      )
    } finally {
      setTargetDelete(null)
    }
  }

  const custos = categories.filter((c) => c.type === 'custo')
  const receitas = categories.filter((c) => c.type === 'receita')

  return (
    <ScrollView
      style={globalLayout.flex1}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <Text size="sm" color="mutedForeground">
        {establishment?.name ?? 'Estabelecimento'}
      </Text>

      <Card style={styles.formCard}>
        <Heading size="lg" weight="800">
          Nova categoria
        </Heading>
        <Input
          label="Nome"
          value={name}
          onChangeText={setName}
          placeholder="Ex.: Água e esgoto"
        />
        <View style={styles.typeRow}>
          {(['custo', 'receita'] as CategoryType[]).map((t) => {
            const active = type === t
            const tone = t === 'receita' ? colors.income : colors.expense
            return (
              <Pressable
                key={t}
                onPress={() => setType(t)}
                style={[
                  styles.typeChip,
                  {
                    backgroundColor: active ? withAlpha(tone, 0.15) : colors.card,
                    borderColor: active ? tone : colors.border,
                  },
                ]}
              >
                <Text
                  size="xs"
                  weight="700"
                  style={{ color: active ? tone : colors.mutedForeground }}
                >
                  {t === 'custo' ? 'Custo' : 'Receita'}
                </Text>
              </Pressable>
            )
          })}
        </View>
        <View style={styles.swatchRow}>
          {SWATCHES.map((c) => (
            <Pressable
              key={c}
              onPress={() => setColor(c)}
              style={[
                styles.swatch,
                {
                  backgroundColor: c,
                  borderColor: color === c ? colors.foreground : 'transparent',
                  borderWidth: color === c ? 2 : 0,
                },
              ]}
            />
          ))}
        </View>
        <Button
          label="Adicionar categoria"
          onPress={handleCreate}
          loading={saving}
          disabled={!name.trim() || !establishment?.id}
        />
      </Card>

      <Section
        title="Custos"
        icon="arrow-up-circle"
        tone={colors.expense}
        items={custos}
        onDelete={(id) => {
          setTargetDelete(id)
          setShowDelete(true)
        }}
      />

      <Section
        title="Receitas"
        icon="arrow-down-circle"
        tone={colors.income}
        items={receitas}
        onDelete={(id) => {
          setTargetDelete(id)
          setShowDelete(true)
        }}
      />

      <ConfirmModal
        visible={showDelete}
        title="Remover categoria?"
        message="Lançamentos existentes manterão a referência, mas a categoria não aparecerá mais."
        confirmLabel="Remover"
        cancelLabel="Cancelar"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setShowDelete(false)}
      />
    </ScrollView>
  )
}

function Section({
  title,
  icon,
  tone,
  items,
  onDelete,
}: {
  title: string
  icon: string
  tone: string
  items: Array<{ id: string; name: string; color: string; isDefault: boolean }>
  onDelete: (id: string) => void
}) {
  const { colors, withAlpha } = useTheme()
  return (
    <Card style={styles.sectionCard}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <Ionicons name={icon as any} size={18} color={tone} />
          <Heading size="lg" weight="800">
            {title}
          </Heading>
        </View>
        <Text size="xs" color="mutedForeground">
          {items.length}
        </Text>
      </View>
      {items.length === 0 ? (
        <Text size="sm" color="mutedForeground">
          Nenhuma categoria.
        </Text>
      ) : (
        items.map((cat) => (
          <View key={cat.id} style={styles.catRow}>
            <View style={[styles.catDot, { backgroundColor: cat.color }]} />
            <Text size="sm" weight="600" style={{ flex: 1 }}>
              {cat.name}
            </Text>
            {cat.isDefault ? (
              <Text size="xs" color="mutedForeground">
                padrão
              </Text>
            ) : null}
            <Pressable
              hitSlop={8}
              onPress={() => onDelete(cat.id)}
              style={[styles.deleteBtn, { backgroundColor: withAlpha(colors.destructive, 0.1) }]}
            >
              <Ionicons name="trash-outline" size={16} color={colors.destructive} />
            </Pressable>
          </View>
        ))
      )}
    </Card>
  )
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 120,
    gap: 14,
  },
  formCard: {
    gap: 12,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  typeChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 10,
  },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  sectionCard: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  catDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
