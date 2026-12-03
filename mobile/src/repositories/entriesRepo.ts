import { readAuthTokens } from '../api/axios'
import {
  createEntryApi,
  listEntriesApi,
  removeEntryApi,
  updateEntryApi,
  EntryDto,
} from '../api/entries.api'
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
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function fromDto(dto: EntryDto): Entry {
  return {
    id: dto.id,
    establishmentId: dto.establishment_id,
    categoryId: dto.category_id,
    type: dto.type,
    description: dto.description,
    amount: Number(dto.amount),
    entryDate: toDayKey(dto.entry_date),
    recurrence: dto.recurrence,
    status: dto.status,
    paymentMethod: dto.payment_method ?? null,
    notes: dto.notes ?? null,
    recurrenceId: dto.recurrence_id ?? null,
    isGenerated: dto.is_generated ?? false,
    createdBy: dto.created_by ?? '',
    createdAt: dto.created_at,
    updatedAt: dto.updated_at,
  }
}

function isNetworkError(err: any): boolean {
  return Boolean(err?.isOffline || err?._isNetworkError || err?.code === 'ECONNABORTED')
}

async function hasSession(): Promise<boolean> {
  const tokens = await readAuthTokens()
  return Boolean(tokens?.accessToken)
}

async function localGetAll(): Promise<Entry[]> {
  return readJson<Entry[]>(STORAGE_KEYS.entries, [])
}

async function localWriteAll(items: Entry[]): Promise<void> {
  await writeJson(STORAGE_KEYS.entries, items)
}

function localFilter(items: Entry[], filters: EntryFilters): Entry[] {
  let list = items
  if (filters.establishmentId) {
    list = list.filter((e) => e.establishmentId === filters.establishmentId)
  }
  if (filters.type && filters.type !== 'todos') {
    list = list.filter((e) => e.type === filters.type)
  }
  if (filters.month) {
    list = list.filter((e) => toDayKey(e.entryDate).startsWith(filters.month!))
  }
  if (filters.status && filters.status !== 'todos') {
    list = list.filter((e) => e.status === filters.status)
  }
  return list.sort((a, b) => {
    const da = toDayKey(a.entryDate)
    const db = toDayKey(b.entryDate)
    if (da !== db) return db.localeCompare(da)
    return b.createdAt.localeCompare(a.createdAt)
  })
}

function clampDay(year: number, month0: number, day: number): Date {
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
    return localGetAll()
  },

  async list(filters: EntryFilters = {}): Promise<Entry[]> {
    if (await hasSession() && filters.establishmentId) {
      try {
        const dtos = await listEntriesApi({
          establishment_id: filters.establishmentId,
          type: filters.type,
          month: filters.month,
          status: filters.status,
        })
        const items = dtos.map(fromDto)
        // atualiza cache local com o resultado do mês/filtros
        const all = await localGetAll()
        const others = all.filter((e) => e.establishmentId !== filters.establishmentId)
        // merge por id
        const byId = new Map(others.map((e) => [e.id, e]))
        for (const item of items) byId.set(item.id, item)
        await localWriteAll([...byId.values()])
        return items
      } catch (err) {
        if (!isNetworkError(err)) throw err
      }
    }

    const all = await localGetAll()
    return localFilter(all, filters)
  },

  async getById(id: string): Promise<Entry | null> {
    const all = await localGetAll()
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

    if (await hasSession()) {
      try {
        const dto = await createEntryApi({
          establishment_id: data.establishmentId,
          type: data.type,
          description: data.description,
          amount: Math.abs(data.amount),
          entry_date: toDayKey(data.entryDate),
          category_id: data.categoryId ?? null,
          recurrence: data.recurrence ?? 'unica',
          status: data.status ?? 'pago',
          payment_method: data.paymentMethod ?? null,
          notes: data.notes ?? null,
        })
        const entry = fromDto(dto)
        const all = await localGetAll()
        await localWriteAll([...all, entry])
        return entry
      } catch (err) {
        if (!isNetworkError(err)) throw err
      }
    }

    const all = await localGetAll()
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
    if (entry.recurrence !== 'unica') {
      entry.recurrenceId = entry.id
    }
    await localWriteAll([...all, entry])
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
    if (patch.amount !== undefined && !(patch.amount > 0)) {
      throw new Error('Valor deve ser maior que zero')
    }

    if (await hasSession()) {
      try {
        const dto = await updateEntryApi(id, {
          category_id: patch.categoryId,
          type: patch.type,
          description: patch.description,
          amount: patch.amount,
          entry_date: patch.entryDate ? toDayKey(patch.entryDate) : undefined,
          recurrence: patch.recurrence,
          status: patch.status,
          payment_method: patch.paymentMethod,
          notes: patch.notes,
        })
        const updated = fromDto(dto)
        const all = await localGetAll()
        const idx = all.findIndex((e) => e.id === id)
        if (idx >= 0) {
          all[idx] = updated
          await localWriteAll(all)
        }
        return updated
      } catch (err) {
        if (!isNetworkError(err)) throw err
      }
    }

    const all = await localGetAll()
    const idx = all.findIndex((e) => e.id === id)
    if (idx < 0) return null

    const prev = all[idx]
    const updated: Entry = {
      ...prev,
      ...patch,
      description: patch.description?.trim() ?? prev.description,
      amount: patch.amount !== undefined ? Math.abs(patch.amount) : prev.amount,
      entryDate: patch.entryDate ? toDayKey(patch.entryDate) : prev.entryDate,
      updatedAt: nowIso(),
    }
    all[idx] = updated
    await localWriteAll(all)
    return updated
  },

  async remove(id: string): Promise<void> {
    if (await hasSession()) {
      try {
        await removeEntryApi(id)
        const all = await localGetAll()
        await localWriteAll(all.filter((e) => e.id !== id))
        return
      } catch (err) {
        if (!isNetworkError(err)) throw err
      }
    }
    const all = await localGetAll()
    await localWriteAll(all.filter((e) => e.id !== id))
  },

  /**
   * Materializa ocorrências futuras (e do mês corrente) de séries recorrentes.
   * Só roda no modo offline/local — com API o server materializa no list/create.
   */
  async generateRecurring(establishmentId: string): Promise<number> {
    if (await hasSession()) {
      // API: materialização acontece no servidor (list/create)
      return 0
    }

    const all = await localGetAll()
    const mine = all.filter((e) => e.establishmentId === establishmentId)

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
      await localWriteAll([...all, ...created])
    }
    return created.length
  },
}
