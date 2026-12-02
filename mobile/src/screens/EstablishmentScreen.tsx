import React, { useEffect, useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { Heading, Text } from '../components/ui/Typography'
import { useTheme } from '../hooks/useTheme'
import { useAppDispatch, useAppSelector } from '../store'
import {
  createEstablishmentThunk,
  fetchEstablishmentsThunk,
  selectEstablishments,
  setActiveEstablishmentThunk,
  updateEstablishmentThunk,
} from '../store/slices/establishmentsSlice'
import { showToast } from '../store/slices/uiSlice'
import { Establishment } from '../repositories/establishmentsRepo'
import { globalLayout } from '../theme/globalStyles'

const BUSINESS_TYPES: Array<{ value: Establishment['businessType']; label: string }> = [
  { value: 'restaurante', label: 'Restaurante' },
  { value: 'bar', label: 'Bar' },
  { value: 'loja', label: 'Loja' },
  { value: 'servicos', label: 'Serviços' },
  { value: 'outro', label: 'Outro' },
]

export default function EstablishmentScreen() {
  const dispatch = useAppDispatch()
  const { colors, withAlpha } = useTheme()
  const items = useAppSelector(selectEstablishments)
  const activeId = useAppSelector((s: any) => s.establishments.activeId as string | null)

  const [name, setName] = useState('')
  const [businessType, setBusinessType] = useState<Establishment['businessType']>('outro')
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  useEffect(() => {
    dispatch(fetchEstablishmentsThunk())
  }, [dispatch])

  const resetForm = () => {
    setName('')
    setBusinessType('outro')
    setEditingId(null)
  }

  const handleSave = async () => {
    if (!name.trim()) return
    setSaving(true)
    try {
      if (editingId) {
        await dispatch(
          updateEstablishmentThunk({
            id: editingId,
            name: name.trim(),
            businessType,
          })
        ).unwrap()
        dispatch(
          showToast({
            type: 'success',
            title: 'Atualizado',
            message: 'Estabelecimento salvo.',
          })
        )
      } else {
        await dispatch(
          createEstablishmentThunk({
            name: name.trim(),
            businessType,
            ownerId: 'local_user',
          })
        ).unwrap()
        dispatch(
          showToast({
            type: 'success',
            title: 'Criado',
            message: 'Estabelecimento adicionado.',
          })
        )
      }
      resetForm()
    } catch (err: any) {
      dispatch(
        showToast({
          type: 'error',
          title: 'Erro',
          message: err?.message ?? 'Não foi possível salvar.',
        })
      )
    } finally {
      setSaving(false)
    }
  }

  const startEdit = (est: Establishment) => {
    setEditingId(est.id)
    setName(est.name)
    setBusinessType(est.businessType)
  }

  const handleSetActive = async (id: string) => {
    await dispatch(setActiveEstablishmentThunk(id)).unwrap()
    dispatch(
      showToast({ type: 'success', title: 'Selecionado', message: 'Estabelecimento ativo.' })
    )
  }

  return (
    <KeyboardAvoidingView
      style={globalLayout.flex1}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={globalLayout.flex1}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text size="sm" color="mutedForeground">
          {editingId ? 'Editando estabelecimento' : 'Adicionar novo negócio'}
        </Text>

        <Card style={styles.formCard}>
          <Input
            label="Nome"
            value={name}
            onChangeText={setName}
            placeholder="Ex.: Café da Esquina"
            leftIcon={
              <Ionicons name="storefront-outline" size={18} color={colors.mutedForeground} />
            }
          />
          <View style={styles.typeGrid}>
            {BUSINESS_TYPES.map((t) => {
              const active = businessType === t.value
              return (
                <Pressable
                  key={t.value}
                  onPress={() => setBusinessType(t.value)}
                  style={[
                    styles.typeChip,
                    {
                      backgroundColor: active ? withAlpha(colors.primary, 0.15) : colors.card,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    size="xs"
                    weight="700"
                    style={{ color: active ? colors.primary : colors.mutedForeground }}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              )
            })}
          </View>
          <View style={styles.formActions}>
            {editingId ? (
              <Button label="Cancelar" variant="ghost" size="sm" onPress={resetForm} />
            ) : null}
            <Button
              label={editingId ? 'Salvar' : 'Criar estabelecimento'}
              onPress={handleSave}
              loading={saving}
              disabled={!name.trim()}
              style={{ flex: editingId ? 1 : undefined }}
            />
          </View>
        </Card>

        <Heading size="lg" weight="800">
          Seus estabelecimentos
        </Heading>

        {items.length === 0 ? (
          <Card>
            <Text size="sm" color="mutedForeground">
              Nenhum estabelecimento ainda.
            </Text>
          </Card>
        ) : (
          items.map((est) => {
            const isActive = est.id === activeId
            return (
              <Card
                key={est.id}
                style={[
                  styles.estCard,
                  isActive && {
                    borderColor: colors.primary,
                    borderWidth: 1.5,
                  },
                ]}
              >
                <View style={styles.estRow}>
                  <View
                    style={[
                      styles.estIcon,
                      {
                        backgroundColor: isActive
                          ? withAlpha(colors.primary, 0.15)
                          : withAlpha(colors.muted, 0.8),
                      },
                    ]}
                  >
                    <Ionicons
                      name="storefront"
                      size={20}
                      color={isActive ? colors.primary : colors.mutedForeground}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text size="sm" weight="700">
                      {est.name}
                    </Text>
                    <Text size="xs" color="mutedForeground">
                      {BUSINESS_TYPES.find((b) => b.value === est.businessType)?.label ??
                        est.businessType}
                      {isActive ? ' · ativo' : ''}
                    </Text>
                  </View>
                  {!isActive ? (
                    <Button
                      label="Ativar"
                      variant="outline"
                      size="sm"
                      onPress={() => handleSetActive(est.id)}
                    />
                  ) : null}
                  <Pressable
                    hitSlop={8}
                    onPress={() => startEdit(est)}
                    style={[styles.iconBtn, { backgroundColor: withAlpha(colors.primary, 0.1) }]}
                  >
                    <Ionicons name="pencil" size={16} color={colors.primary} />
                  </Pressable>
                </View>
              </Card>
            )
          })
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 120,
    gap: 12,
  },
  formCard: {
    gap: 12,
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  formActions: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'flex-end',
  },
  estCard: {
    gap: 0,
  },
  estRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  estIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
