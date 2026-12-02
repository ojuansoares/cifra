import React, { useEffect, useMemo, useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { Ionicons } from '@expo/vector-icons'
import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ConfirmModal } from '../components/ui/ConfirmModal'
import { Input } from '../components/ui/Input'
import { Heading, Text } from '../components/ui/Typography'
import { useTheme } from '../hooks/useTheme'
import { useAppDispatch, useAppSelector } from '../store'
import { selectUser } from '../store/slices/authSlice'
import {
  createEntryThunk,
  removeEntryThunk,
  updateEntryThunk,
} from '../store/slices/entriesSlice'
import { selectActiveEstablishment } from '../store/slices/establishmentsSlice'
import {
  selectCategories,
  fetchCategoriesThunk,
} from '../store/slices/categoriesSlice'
import { showToast } from '../store/slices/uiSlice'
import { EntryStatus, EntryRecurrence, EntryType, PaymentMethod } from '../repositories/entriesRepo'
import { entriesRepo } from '../repositories/entriesRepo'
import { globalLayout } from '../theme/globalStyles'
import { AppStackParamList } from '../navigation/types'

type Route = RouteProp<AppStackParamList, 'EntryForm'>

const TYPE_OPTIONS: Array<{ value: EntryType; label: string; icon: string }> = [
  { value: 'custo', label: 'Custo', icon: 'arrow-up-circle' },
  { value: 'receita', label: 'Receita', icon: 'arrow-down-circle' },
]

const STATUS_OPTIONS: Array<{ value: EntryStatus; label: string }> = [
  { value: 'pago', label: 'Pago' },
  { value: 'pendente', label: 'Pendente' },
]

const RECURRENCE_OPTIONS: Array<{ value: EntryRecurrence; label: string }> = [
  { value: 'unica', label: 'Única' },
  { value: 'mensal', label: 'Mensal' },
  { value: 'semanal', label: 'Semanal' },
  { value: 'diaria', label: 'Diária' },
]

const PAYMENT_OPTIONS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'pix', label: 'Pix' },
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'cartao', label: 'Cartão' },
  { value: 'boleto', label: 'Boleto' },
  { value: 'transferencia', label: 'Transferência' },
  { value: 'outro', label: 'Outro' },
]

function parseAmount(text: string): number {
  const normalized = text.replace(/\./g, '').replace(',', '.')
  const n = Number(normalized)
  return Number.isFinite(n) ? n : 0
}

function formatAmountInput(text: string): string {
  const digits = text.replace(/[^\d]/g, '')
  if (!digits) return ''
  const n = Number(digits) / 100
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function toDayKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default function EntryFormScreen() {
  const navigation = useNavigation<any>()
  const route = useRoute<Route>()
  const entryId = route.params?.entryId
  const isEdit = Boolean(entryId)

  const dispatch = useAppDispatch()
  const { colors, withAlpha } = useTheme()
  const user = useAppSelector(selectUser)
  const establishment = useAppSelector(selectActiveEstablishment)
  const categories = useAppSelector(selectCategories)

  const [type, setType] = useState<EntryType>('custo')
  const [amountText, setAmountText] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [entryDate, setEntryDate] = useState<Date>(new Date())
  const [status, setStatus] = useState<EntryStatus>('pago')
  const [recurrence, setRecurrence] = useState<EntryRecurrence>('unica')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null)
  const [notes, setNotes] = useState('')
  const [showDatePicker, setShowDatePicker] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  )

  useEffect(() => {
    if (establishment?.id) {
      dispatch(fetchCategoriesThunk(establishment.id))
    }
  }, [dispatch, establishment?.id])

  useEffect(() => {
    if (!entryId) return
    let cancelled = false
    ;(async () => {
      const existing = await entriesRepo.getById(entryId)
      if (cancelled || !existing) return
      setType(existing.type)
      setAmountText(formatAmountInput(String(Math.round(existing.amount * 100))))
      setDescription(existing.description)
      setCategoryId(existing.categoryId)
      setEntryDate(parseISO(existing.entryDate))
      setStatus(existing.status)
      setRecurrence(existing.recurrence)
      setPaymentMethod(existing.paymentMethod ?? null)
      setNotes(existing.notes ?? '')
    })()
    return () => {
      cancelled = true
    }
  }, [entryId])

  useEffect(() => {
    // garante que a categoria continue válida ao trocar tipo
    if (categoryId && !filteredCategories.some((c) => c.id === categoryId)) {
      setCategoryId(null)
    }
  }, [type, filteredCategories, categoryId])

  const handleSave = async () => {
    setError(null)
    const amount = parseAmount(amountText)

    if (!establishment?.id) {
      setError('Nenhum estabelecimento ativo.')
      return
    }
    if (!description.trim()) {
      setError('Informe a descrição.')
      return
    }
    if (!(amount > 0)) {
      setError('Informe um valor maior que zero.')
      return
    }
    if (!categoryId) {
      setError('Selecione uma categoria.')
      return
    }

    setSaving(true)
    try {
      if (isEdit && entryId) {
        await dispatch(
          updateEntryThunk({
            id: entryId,
            establishmentId: establishment.id,
            patch: {
              type,
              description: description.trim(),
              amount,
              entryDate: toDayKey(entryDate),
              categoryId,
              status,
              recurrence,
              paymentMethod,
              notes: notes.trim() || null,
            },
          })
        ).unwrap()
        dispatch(
          showToast({
            type: 'success',
            title: 'Atualizado',
            message: 'Lançamento atualizado.',
          })
        )
      } else {
        await dispatch(
          createEntryThunk({
            establishmentId: establishment.id,
            createdBy: user?.id ?? 'local_user',
            type,
            description: description.trim(),
            amount,
            entryDate: toDayKey(entryDate),
            categoryId,
            status,
            recurrence,
            paymentMethod,
            notes: notes.trim() || null,
          })
        ).unwrap()
        dispatch(
          showToast({
            type: 'success',
            title: 'Salvo',
            message: type === 'custo' ? 'Custo registrado.' : 'Receita registrada.',
          })
        )
      }
      navigation.goBack()
    } catch (err: any) {
      setError(err?.message ?? 'Erro ao salvar lançamento')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!entryId || !establishment?.id) return
    setShowDelete(false)
    try {
      await dispatch(
        removeEntryThunk({ id: entryId, establishmentId: establishment.id })
      ).unwrap()
      dispatch(
        showToast({ type: 'success', title: 'Excluído', message: 'Lançamento removido.' })
      )
      navigation.goBack()
    } catch (err: any) {
      setError(err?.message ?? 'Erro ao excluir')
    }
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
        <Heading size="xl" weight="800">
          {isEdit ? 'Editar lançamento' : 'Novo lançamento'}
        </Heading>
        <Text size="sm" color="mutedForeground">
          {establishment?.name ?? 'Estabelecimento'}
        </Text>

        {/* Tipo */}
        <View style={styles.typeRow}>
          {TYPE_OPTIONS.map((opt) => {
            const active = type === opt.value
            const tone =
              opt.value === 'receita' ? colors.income : colors.expense
            return (
              <Pressable
                key={opt.value}
                onPress={() => setType(opt.value)}
                style={[
                  styles.typeChip,
                  {
                    backgroundColor: active ? withAlpha(tone, 0.15) : colors.card,
                    borderColor: active ? tone : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name={opt.icon as any}
                  size={18}
                  color={active ? tone : colors.mutedForeground}
                />
                <Text
                  size="sm"
                  weight="700"
                  style={{ color: active ? tone : colors.mutedForeground }}
                >
                  {opt.label}
                </Text>
              </Pressable>
            )
          })}
        </View>

        <Card style={styles.formCard}>
          <Input
            label="Valor (R$)"
            value={amountText}
            onChangeText={(t) => setAmountText(formatAmountInput(t))}
            keyboardType="numeric"
            placeholder="0,00"
            leftIcon={
              <Ionicons name="cash-outline" size={18} color={colors.mutedForeground} />
            }
          />

          <Input
            label="Descrição"
            value={description}
            onChangeText={setDescription}
            placeholder={
              type === 'custo' ? 'Ex.: Aluguel do ponto' : 'Ex.: Vendas do dia'
            }
            leftIcon={
              <Ionicons name="text-outline" size={18} color={colors.mutedForeground} />
            }
          />

          {/* Categoria */}
          <View style={styles.field}>
            <Text size="xs" weight="700" color="mutedForeground" style={styles.fieldLabel}>
              Categoria
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.catRow}
            >
              {filteredCategories.length === 0 ? (
                <Text size="xs" color="mutedForeground">
                  Nenhuma categoria disponível.
                </Text>
              ) : (
                filteredCategories.map((cat) => {
                  const active = categoryId === cat.id
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setCategoryId(cat.id)}
                      style={[
                        styles.catChip,
                        {
                          backgroundColor: active ? withAlpha(cat.color, 0.18) : colors.card,
                          borderColor: active ? cat.color : colors.border,
                        },
                      ]}
                    >
                      <View style={[styles.catDot, { backgroundColor: cat.color }]} />
                      <Text
                        size="xs"
                        weight="700"
                        style={{ color: active ? cat.color : colors.mutedForeground }}
                      >
                        {cat.name}
                      </Text>
                    </Pressable>
                  )
                })
              )}
            </ScrollView>
          </View>

          {/* Data */}
          <View style={styles.field}>
            <Text size="xs" weight="700" color="mutedForeground" style={styles.fieldLabel}>
              Data
            </Text>
            <Pressable
              onPress={() => setShowDatePicker(true)}
              style={[
                styles.dateButton,
                { backgroundColor: withAlpha(colors.card, 0.85), borderColor: colors.border },
              ]}
            >
              <Ionicons name="calendar-outline" size={18} color={colors.primary} />
              <Text size="sm" weight="700">
                {format(entryDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
              </Text>
              <Ionicons name="chevron-down" size={16} color={colors.mutedForeground} />
            </Pressable>
            {showDatePicker && (
              <DateTimePicker
                value={entryDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                maximumDate={new Date(2100, 11, 31)}
                onChange={(event, date) => {
                  setShowDatePicker(Platform.OS === 'ios')
                  if (event.type === 'set' && date) setEntryDate(date)
                  if (Platform.OS !== 'ios') setShowDatePicker(false)
                }}
              />
            )}
            {Platform.OS === 'ios' && showDatePicker && (
              <Button
                label="OK"
                variant="ghost"
                size="sm"
                onPress={() => setShowDatePicker(false)}
                style={styles.dateOk}
              />
            )}
          </View>

          {/* Recorrência */}
          <View style={styles.field}>
            <Text size="xs" weight="700" color="mutedForeground" style={styles.fieldLabel}>
              Recorrência
            </Text>
            <View style={styles.chipRow}>
              {RECURRENCE_OPTIONS.map((opt) => {
                const active = recurrence === opt.value
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => setRecurrence(opt.value)}
                    style={[
                      styles.smallChip,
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
                      {opt.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
            {recurrence !== 'unica' ? (
              <Text size="xs" color="mutedForeground" style={{ marginLeft: 4 }}>
                Ocorrências serão geradas automaticamente a cada {recurrence === 'mensal' ? 'mês' : recurrence === 'semanal' ? 'semana' : 'dia'}.
              </Text>
            ) : null}
          </View>

          {/* Status */}
          <View style={styles.field}>
            <Text size="xs" weight="700" color="mutedForeground" style={styles.fieldLabel}>
              Status
            </Text>
            <View style={styles.chipRow}>
              {STATUS_OPTIONS.map((opt) => {
                const active = status === opt.value
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => setStatus(opt.value)}
                    style={[
                      styles.smallChip,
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
                      {opt.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

          {/* Forma de pagamento */}
          <View style={styles.field}>
            <Text size="xs" weight="700" color="mutedForeground" style={styles.fieldLabel}>
              Forma de pagamento
            </Text>
            <View style={styles.chipRow}>
              {PAYMENT_OPTIONS.map((opt) => {
                const active = paymentMethod === opt.value
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => setPaymentMethod(active ? null : opt.value)}
                    style={[
                      styles.smallChip,
                      {
                        backgroundColor: active ? withAlpha(colors.secondary, 0.15) : colors.card,
                        borderColor: active ? colors.secondary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      size="xs"
                      weight="700"
                      style={{ color: active ? colors.secondary : colors.mutedForeground }}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

          <Input
            label="Notas (opcional)"
            value={notes}
            onChangeText={setNotes}
            placeholder="Observações..."
            multiline
            numberOfLines={2}
            style={styles.notesInput}
          />
        </Card>

        {error ? (
          <View style={[styles.errorBox, { backgroundColor: withAlpha(colors.destructive, 0.12) }]}>
            <Ionicons name="alert-circle" size={16} color={colors.destructive} />
            <Text size="xs" weight="600" style={{ color: colors.destructive, flex: 1 }}>
              {error}
            </Text>
          </View>
        ) : null}

        <Button
          label={isEdit ? 'Salvar alterações' : 'Salvar lançamento'}
          onPress={handleSave}
          loading={saving}
          disabled={!establishment?.id}
        />

        {isEdit ? (
          <Button
            label="Excluir lançamento"
            variant="destructive"
            onPress={() => setShowDelete(true)}
          />
        ) : null}
      </ScrollView>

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
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 120,
    gap: 12,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  typeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  formCard: {
    gap: 14,
  },
  field: {
    gap: 8,
  },
  fieldLabel: {
    marginLeft: 4,
  },
  catRow: {
    gap: 8,
    paddingRight: 8,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  catDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 999,
    borderWidth: 1,
  },
  dateOk: {
    alignSelf: 'flex-end',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  smallChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  notesInput: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
})
