// ─── Tipos espelhando a migration 001_cifra_core.sql ────────
// Repositório em memória — trocar por Supabase/Postgres depois.

import { AppError } from './AppError'

export interface Establishment {
  id: string
  owner_id: string
  name: string
  business_type: 'restaurante' | 'bar' | 'loja' | 'servicos' | 'outro'
  document?: string | null
  currency: string
  timezone: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Category {
  id: string
  establishment_id: string
  name: string
  type: 'custo' | 'receita'
  color: string
  icon: string
  is_default: boolean
  is_active: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export interface Entry {
  id: string
  establishment_id: string
  category_id: string | null
  type: 'custo' | 'receita'
  description: string
  amount: number
  entry_date: string
  recurrence: 'unica' | 'diaria' | 'semanal' | 'mensal'
  status: 'pendente' | 'pago' | 'cancelado'
  payment_method?:
    | 'dinheiro'
    | 'pix'
    | 'cartao'
    | 'boleto'
    | 'transferencia'
    | 'outro'
    | null
  notes?: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

function nowIso(): string {
  return new Date().toISOString()
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

// ═══════════════════════════════════════════════════════════
// In-memory stores (swap por Supabase depois)
// ═══════════════════════════════════════════════════════════
const establishments = new Map<string, Establishment>()
const categories = new Map<string, Category>()
const entries = new Map<string, Entry>()

// ═══════════════════════════════════════════════════════════
// Establishments
// ═══════════════════════════════════════════════════════════
export const establishmentsRepo = {
  listByOwner(ownerId: string): Establishment[] {
    return [...establishments.values()].filter((e) => e.owner_id === ownerId)
  },

  getById(id: string): Establishment | null {
    return establishments.get(id) ?? null
  },

  assertOwner(id: string, ownerId: string): Establishment {
    const est = establishments.get(id)
    if (!est) {
      throw new AppError('Estabelecimento não encontrado', 404, 'NOT_FOUND')
    }
    if (est.owner_id !== ownerId) {
      throw new AppError('Sem acesso a este estabelecimento', 403, 'FORBIDDEN')
    }
    return est
  },

  create(
    ownerId: string,
    data: { name: string; business_type?: Establishment['business_type']; document?: string }
  ): Establishment {
    const ts = nowIso()
    const est: Establishment = {
      id: makeId('est'),
      owner_id: ownerId,
      name: data.name.trim(),
      business_type: data.business_type ?? 'outro',
      document: data.document ?? null,
      currency: 'BRL',
      timezone: 'America/Sao_Paulo',
      is_active: true,
      created_at: ts,
      updated_at: ts,
    }
    establishments.set(est.id, est)
    return est
  },

  update(
    id: string,
    ownerId: string,
    patch: Partial<Pick<Establishment, 'name' | 'business_type' | 'document' | 'is_active'>>
  ): Establishment {
    const est = this.assertOwner(id, ownerId)
    const updated: Establishment = {
      ...est,
      ...patch,
      name: patch.name?.trim() ?? est.name,
      updated_at: nowIso(),
    }
    establishments.set(id, updated)
    return updated
  },

  remove(id: string, ownerId: string): void {
    this.assertOwner(id, ownerId)
    establishments.delete(id)
    for (const [cid, c] of categories) {
      if (c.establishment_id === id) categories.delete(cid)
    }
    for (const [eid, e] of entries) {
      if (e.establishment_id === id) entries.delete(eid)
    }
  },
}

// ═══════════════════════════════════════════════════════════
// Categories
// ═══════════════════════════════════════════════════════════
export const categoriesRepo = {
  listByEstablishment(establishmentId: string): Category[] {
    return [...categories.values()]
      .filter((c) => c.establishment_id === establishmentId && c.is_active)
      .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))
  },

  getById(id: string): Category | null {
    return categories.get(id) ?? null
  },

  create(
    establishmentId: string,
    data: {
      name: string
      type: Category['type']
      color?: string
      icon?: string
      is_default?: boolean
    }
  ): Category {
    const ts = nowIso()
    const cat: Category = {
      id: makeId('cat'),
      establishment_id: establishmentId,
      name: data.name.trim(),
      type: data.type,
      color: data.color ?? '#059669',
      icon: data.icon ?? 'pricetag-outline',
      is_default: data.is_default ?? false,
      is_active: true,
      sort_order: [...categories.values()].filter(
        (c) => c.establishment_id === establishmentId
      ).length,
      created_at: ts,
      updated_at: ts,
    }
    categories.set(cat.id, cat)
    return cat
  },

  update(
    id: string,
    patch: Partial<Pick<Category, 'name' | 'color' | 'icon' | 'is_active' | 'sort_order'>>
  ): Category {
    const cat = categories.get(id)
    if (!cat) {
      throw new AppError('Categoria não encontrada', 404, 'NOT_FOUND')
    }
    const updated: Category = {
      ...cat,
      ...patch,
      name: patch.name?.trim() ?? cat.name,
      updated_at: nowIso(),
    }
    categories.set(id, updated)
    return updated
  },

  softRemove(id: string): void {
    this.update(id, { is_active: false })
  },
}

// ═══════════════════════════════════════════════════════════
// Entries
// ═══════════════════════════════════════════════════════════
export interface EntryListFilters {
  type?: Entry['type'] | 'todos'
  month?: string
  status?: Entry['status'] | 'todos'
}

export const entriesRepo = {
  list(establishmentId: string, filters: EntryListFilters = {}): Entry[] {
    let items = [...entries.values()].filter((e) => e.establishment_id === establishmentId)

    if (filters.type && filters.type !== 'todos') {
      items = items.filter((e) => e.type === filters.type)
    }
    if (filters.month) {
      items = items.filter((e) => e.entry_date.startsWith(filters.month!))
    }
    if (filters.status && filters.status !== 'todos') {
      items = items.filter((e) => e.status === filters.status)
    }

    return items.sort((a, b) => {
      if (a.entry_date !== b.entry_date) return b.entry_date.localeCompare(a.entry_date)
      return b.created_at.localeCompare(a.created_at)
    })
  },

  getById(id: string): Entry | null {
    return entries.get(id) ?? null
  },

  create(
    establishmentId: string,
    createdBy: string,
    data: {
      type: Entry['type']
      description: string
      amount: number
      entry_date: string
      category_id?: string | null
      recurrence?: Entry['recurrence']
      status?: Entry['status']
      payment_method?: Entry['payment_method']
      notes?: string | null
    }
  ): Entry {
    if (!(data.amount > 0)) {
      throw new AppError('Valor deve ser maior que zero', 400, 'VALIDATION')
    }
    if (!data.description?.trim()) {
      throw new AppError('Descrição é obrigatória', 400, 'VALIDATION')
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.entry_date)) {
      throw new AppError('Data inválida (use yyyy-MM-dd)', 400, 'VALIDATION')
    }

    const ts = nowIso()
    const entry: Entry = {
      id: makeId('ent'),
      establishment_id: establishmentId,
      category_id: data.category_id ?? null,
      type: data.type,
      description: data.description.trim(),
      amount: Math.abs(data.amount),
      entry_date: data.entry_date,
      recurrence: data.recurrence ?? 'unica',
      status: data.status ?? 'pago',
      payment_method: data.payment_method ?? null,
      notes: data.notes ?? null,
      created_by: createdBy,
      created_at: ts,
      updated_at: ts,
    }
    entries.set(entry.id, entry)
    return entry
  },

  update(
    id: string,
    patch: Partial<
      Pick<
        Entry,
        | 'category_id'
        | 'type'
        | 'description'
        | 'amount'
        | 'entry_date'
        | 'recurrence'
        | 'status'
        | 'payment_method'
        | 'notes'
      >
    >
  ): Entry {
    const entry = entries.get(id)
    if (!entry) {
      throw new AppError('Lançamento não encontrado', 404, 'NOT_FOUND')
    }
    if (patch.amount !== undefined && !(patch.amount > 0)) {
      throw new AppError('Valor deve ser maior que zero', 400, 'VALIDATION')
    }

    const updated: Entry = {
      ...entry,
      ...patch,
      description: patch.description?.trim() ?? entry.description,
      amount: patch.amount !== undefined ? Math.abs(patch.amount) : entry.amount,
      updated_at: nowIso(),
    }
    entries.set(id, updated)
    return updated
  },

  remove(id: string): void {
    entries.delete(id)
  },
}

/** Test helper — limpa todos os stores. */
export function resetMemoryStores(): void {
  establishments.clear()
  categories.clear()
  entries.clear()
}
