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
      createdBy: data.createdBy,
      createdAt: ts,
      updatedAt: ts,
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
}
