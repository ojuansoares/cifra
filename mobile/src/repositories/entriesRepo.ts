import { makeId, readJson, STORAGE_KEYS, writeJson } from '../utils/storage'

export type EntryType = 'custo' | 'receita'
export type EntryStatus = 'pendente' | 'pago' | 'cancelado'
export type EntryRecurrence = 'unica' | 'diaria' | 'semanal' | 'mensal'
export type PaymentMethod =
  | 'dinheiro'
  | 'pix'
  | 'cartao'
  | 'boleto'
  | 'transferencia'
  | 'outro'

export interface Entry {
  id: string
  establishmentId: string
  categoryId: string | null
  type: EntryType
  description: string
  /** Sempre positivo; o sinal é dado por `type`. */
  amount: number
  /** ISO date (yyyy-MM-dd) ou full ISO — armazenamos yyyy-MM-dd */
  entryDate: string
  recurrence: EntryRecurrence
  status: EntryStatus
  paymentMethod?: PaymentMethod | null
  notes?: string | null
  /** Série de recorrência — id do lançamento raiz (ou do próprio). */
  recurrenceId?: string | null
  /** true quando gerado automaticamente pela recorrência. */
  isGenerated?: boolean
  createdBy: string
  createdAt: string
  updatedAt: string
}

export interface EntryFilters {
  establishmentId?: string
  type?: EntryType | 'todos'
  /** yyyy-MM — filtra o mês corrente */
  month?: string
  status?: EntryStatus | 'todos'
}

function nowIso(): string {
  return new Date().toISOString()
}

function toDayKey(iso: string): string {
  // aceita 'yyyy-MM-dd' ou ISO completo → retorna 'yyyy-MM-dd'
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function clampDay(year: number, month0: number, day: number): Date {
  // month0: 0–11
  const last = new Date(year, month0 + 1, 0).getDate()
  return new Date(year, month0, Math.min(day, last))
}

function addDays(d: Date, days: number): Date {
  const out = new Date(d)
  out.setDate(out.getDate() + days)
  return out
}

function toIsoDay(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Máximo de instâncias geradas por série (evita loop infinito). */
const MAX_GENERATED = 120

export const entriesRepo = {
  async getAll(): Promise<Entry[]> {
    return readJson<Entry[]>(STORAGE_KEYS.entries, [])
  },

  async list(filters: EntryFilters = {}): Promise<Entry[]> {
    let items = await this.getAll()

    if (filters.establishmentId) {
      items = items.filter((e) => e.establishmentId === filters.establishmentId)
    }
    if (filters.type && filters.type !== 'todos') {
      items = items.filter((e) => e.type === filters.type)
    }
    if (filters.month) {
      items = items.filter((e) => toDayKey(e.entryDate).startsWith(filters.month!))
    }
    if (filters.status && filters.status !== 'todos') {
      items = items.filter((e) => e.status === filters.status)
    }

    return items.sort((a, b) => {
      const da = toDayKey(a.entryDate)
      const db = toDayKey(b.entryDate)
      if (da !== db) return db.localeCompare(da)
      return b.createdAt.localeCompare(a.createdAt)
    })
  },

  async getById(id: string): Promise<Entry | null> {
    const all = await this.getAll()
    return all.find((e) => e.id === id) ?? null
  },

  async create(
    data: Pick<
      Entry,
      | 'establishmentId'
      | 'type'
      | 'description'
      | 'amount'
      | 'entryDate'
      | 'createdBy'
    > &
      Partial<
        Pick<
          Entry,
          'categoryId' | 'recurrence' | 'status' | 'paymentMethod' | 'notes'
        >
      >
  ): Promise<Entry> {
    if (!(data.amount > 0)) {
      throw new Error('Valor deve ser maior que zero')
    }
    if (!data.description.trim()) {
      throw new Error('Descrição é obrigatória')
    }

    const all = await this.getAll()
    const ts = nowIso()
    const entry: Entry = {
      id: makeId('ent'),
      establishmentId: data.establishmentId,
      categoryId: data.categoryId ?? null,
      type: data.type,
      description: data.description.trim(),
      amount: Math.abs(data.amount),
      entryDate: toDayKey(data.entryDate),
      recurrence: data.recurrence ?? 'unica',
      status: data.status ?? 'pago',
      paymentMethod: data.paymentMethod ?? null,
      notes: data.notes ?? null,
      recurrenceId: null,
      isGenerated: false,
      createdBy: data.createdBy,
      createdAt: ts,
      updatedAt: ts,
    }
    // série de recorrência: raiz aponta para si mesma
    if (entry.recurrence !== 'unica') {
      entry.recurrenceId = entry.id
    }
    await writeJson(STORAGE_KEYS.entries, [...all, entry])
    return entry
  },

  async update(
    id: string,
    patch: Partial<
      Pick<
        Entry,
        | 'categoryId'
        | 'type'
        | 'description'
        | 'amount'
        | 'entryDate'
        | 'recurrence'
        | 'status'
        | 'paymentMethod'
        | 'notes'
      >
    >
  ): Promise<Entry | null> {
    const all = await this.getAll()
    const idx = all.findIndex((e) => e.id === id)
    if (idx < 0) return null

    const prev = all[idx]
    if (patch.amount !== undefined && !(patch.amount > 0)) {
      throw new Error('Valor deve ser maior que zero')
    }

    const updated: Entry = {
      ...prev,
      ...patch,
      description: patch.description?.trim() ?? prev.description,
      amount: patch.amount !== undefined ? Math.abs(patch.amount) : prev.amount,
      entryDate: patch.entryDate ? toDayKey(patch.entryDate) : prev.entryDate,
      updatedAt: nowIso(),
    }
    all[idx] = updated
    await writeJson(STORAGE_KEYS.entries, all)
    return updated
  },

  async remove(id: string): Promise<void> {
    const all = await this.getAll()
    await writeJson(
      STORAGE_KEYS.entries,
      all.filter((e) => e.id !== id)
    )
  },

  /**
   * Materializa ocorrências futuras (e do mês corrente) de séries recorrentes.
   * - mensal: do mês de início até o mês atual
   * - semanal / diaria: da data de início até hoje (limitado)
   * Idempotente: não duplica mês/dia já existente na série.
   */
  async generateRecurring(establishmentId: string): Promise<number> {
    const all = await this.getAll()
    const mine = all.filter((e) => e.establishmentId === establishmentId)

    // agrupa por série
    const seriesMap = new Map<string, Entry[]>()
    for (const e of mine) {
      if (e.recurrence === 'unica') continue
      const seriesId = e.recurrenceId ?? e.id
      const list = seriesMap.get(seriesId) ?? []
      list.push(e)
      seriesMap.set(seriesId, list)
    }

    const created: Entry[] = []
    const now = new Date()
    const todayKey = toIsoDay(now)

    for (const [seriesId, list] of seriesMap) {
      // raiz = entrada mais antiga da série ainda recorrente
      const roots = list
        .filter((e) => e.recurrence !== 'unica')
        .sort((a, b) => a.entryDate.localeCompare(b.entryDate))
      const root = roots[0]
      if (!root) continue

      const existingDays = new Set(list.map((e) => toDayKey(e.entryDate)))
      const start = new Date(`${toDayKey(root.entryDate)}T12:00:00`)
      const dayOfMonth = start.getDate()

      const nextDates: string[] = []

      if (root.recurrence === 'mensal') {
        let y = start.getFullYear()
        let m = start.getMonth()
        const endY = now.getFullYear()
        const endM = now.getMonth()
        while (y < endY || (y === endY && m <= endM)) {
          const d = clampDay(y, m, dayOfMonth)
          const key = toIsoDay(d)
          if (key >= toDayKey(root.entryDate)) {
            nextDates.push(key)
          }
          m += 1
          if (m > 11) {
            m = 0
            y += 1
          }
          if (nextDates.length >= MAX_GENERATED) break
        }
      } else if (root.recurrence === 'semanal' || root.recurrence === 'diaria') {
        const step = root.recurrence === 'semanal' ? 7 : 1
        let cursor = start
        let guard = 0
        while (cursor <= now && guard < MAX_GENERATED) {
          const key = toIsoDay(cursor)
          if (key >= toDayKey(root.entryDate)) {
            nextDates.push(key)
          }
          cursor = addDays(cursor, step)
          guard += 1
        }
      }

      for (const dateKey of nextDates) {
        if (existingDays.has(dateKey)) continue
        // só gera a partir da raiz (não "reenche" o passado antes do início)
        if (dateKey < toDayKey(root.entryDate)) continue

        const isFuture = dateKey > todayKey
        const ts = nowIso()
        const gen: Entry = {
          id: makeId('ent'),
          establishmentId: root.establishmentId,
          categoryId: root.categoryId,
          type: root.type,
          description: root.description,
          amount: root.amount,
          entryDate: dateKey,
          recurrence: root.recurrence,
          // ocorrências passadas/hoje nascem pagas; futuras ficam pendentes
          status: isFuture ? 'pendente' : root.status === 'cancelado' ? 'pago' : root.status,
          paymentMethod: root.paymentMethod,
          notes: root.notes,
          recurrenceId: seriesId,
          isGenerated: true,
          createdBy: root.createdBy,
          createdAt: ts,
          updatedAt: ts,
        }
        created.push(gen)
        existingDays.add(dateKey)
      }
    }

    if (created.length > 0) {
      await writeJson(STORAGE_KEYS.entries, [...all, ...created])
    }
    return created.length
  },
}
