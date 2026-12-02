import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import {
  Entry,
  EntryFilters,
  EntryStatus,
  EntryType,
  entriesRepo,
} from '../../repositories/entriesRepo'

interface EntriesState {
  items: Entry[]
  isLoading: boolean
  error: string | null
  filters: {
    type: EntryType | 'todos'
    month: string | null
  }
}

function currentMonthKey(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

const initialState: EntriesState = {
  items: [],
  isLoading: false,
  error: null,
  filters: {
    type: 'todos',
    month: currentMonthKey(),
  },
}

async function loadFiltered(
  establishmentId: string | null,
  filters: EntriesState['filters']
): Promise<Entry[]> {
  const f: EntryFilters = {
    type: filters.type,
    month: filters.month ?? undefined,
  }
  if (establishmentId) f.establishmentId = establishmentId
  return entriesRepo.list(f)
}

export const fetchEntriesThunk = createAsyncThunk(
  'entries/fetch',
  async (
    payload: { establishmentId: string | null; type?: EntryType | 'todos'; month?: string | null },
    { getState, rejectWithValue }
  ) => {
    try {
      const state = getState() as any
      const filters: EntriesState['filters'] = {
        type: payload.type ?? state.entries.filters.type,
        month: payload.month !== undefined ? payload.month : state.entries.filters.month,
      }
      // materializa recorrentes antes de listar
      if (payload.establishmentId) {
        await entriesRepo.generateRecurring(payload.establishmentId)
      }
      const items = await loadFiltered(payload.establishmentId, filters)
      return { items, filters }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao carregar lançamentos')
    }
  }
)

export const createEntryThunk = createAsyncThunk(
  'entries/create',
  async (
    payload: {
      establishmentId: string
      createdBy: string
      type: EntryType
      description: string
      amount: number
      entryDate: string
      categoryId?: string | null
      status?: EntryStatus
      paymentMethod?: Entry['paymentMethod']
      notes?: string | null
      recurrence?: Entry['recurrence']
    },
    { getState, rejectWithValue }
  ) => {
    try {
      const entry = await entriesRepo.create(payload)
      if (payload.establishmentId && entry.recurrence !== 'unica') {
        await entriesRepo.generateRecurring(payload.establishmentId)
      }
      const state = getState() as any
      const items = await loadFiltered(payload.establishmentId, state.entries.filters)
      return { items }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao salvar lançamento')
    }
  }
)

export const updateEntryThunk = createAsyncThunk(
  'entries/update',
  async (
    payload: {
      id: string
      establishmentId: string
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
    },
    { getState, rejectWithValue }
  ) => {
    try {
      await entriesRepo.update(payload.id, payload.patch)
      const state = getState() as any
      const items = await loadFiltered(payload.establishmentId, state.entries.filters)
      return { items }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao atualizar lançamento')
    }
  }
)

export const removeEntryThunk = createAsyncThunk(
  'entries/remove',
  async (
    payload: { id: string; establishmentId: string },
    { getState, rejectWithValue }
  ) => {
    try {
      await entriesRepo.remove(payload.id)
      const state = getState() as any
      const items = await loadFiltered(payload.establishmentId, state.entries.filters)
      return { items }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao excluir lançamento')
    }
  }
)

export const setEntriesTypeFilter = createAsyncThunk(
  'entries/setTypeFilter',
  async (
    payload: { establishmentId: string | null; type: EntryType | 'todos' },
    { getState, rejectWithValue }
  ) => {
    try {
      const state = getState() as any
      const filters: EntriesState['filters'] = {
        type: payload.type,
        month: state.entries.filters.month,
      }
      const items = await loadFiltered(payload.establishmentId, filters)
      return { items, filters }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao filtrar lançamentos')
    }
  }
)

const entriesSlice = createSlice({
  name: 'entries',
  initialState,
  reducers: {
    clearEntriesError: (state) => {
      state.error = null
    },
    resetEntries: (state) => {
      state.items = []
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchEntriesThunk.pending, (s) => {
        s.isLoading = true
        s.error = null
      })
      .addCase(fetchEntriesThunk.fulfilled, (s, a) => {
        s.isLoading = false
        s.items = a.payload.items
        if (a.payload.filters) s.filters = a.payload.filters
      })
      .addCase(fetchEntriesThunk.rejected, (s, a) => {
        s.isLoading = false
        s.error = a.payload as string
      })

    builder
      .addCase(createEntryThunk.fulfilled, (s, a) => {
        s.items = a.payload.items
        s.error = null
      })
      .addCase(createEntryThunk.rejected, (s, a) => {
        s.error = a.payload as string
      })

    builder
      .addCase(updateEntryThunk.fulfilled, (s, a) => {
        s.items = a.payload.items
      })
      .addCase(updateEntryThunk.rejected, (s, a) => {
        s.error = a.payload as string
      })

    builder
      .addCase(removeEntryThunk.fulfilled, (s, a) => {
        s.items = a.payload.items
      })

    builder
      .addCase(setEntriesTypeFilter.fulfilled, (s, a) => {
        s.items = a.payload.items
        s.filters = a.payload.filters
      })
  },
})

export const { clearEntriesError, resetEntries } = entriesSlice.actions
export default entriesSlice.reducer

// ─── Selectors ───────────────────────────────────────────────
export const selectEntries = (s: any) => s.entries.items as Entry[]
export const selectEntriesLoading = (s: any) => s.entries.isLoading as boolean
export const selectEntriesFilters = (s: any) => s.entries.filters as EntriesState['filters']

export const selectEntriesTypeFilter = (s: any) =>
  s.entries.filters.type as EntryType | 'todos'

/** Resumo do mês corrente: receitas, custos e saldo (ignora cancelado). */
export const selectMonthSummary = (s: any): {
  income: number
  expense: number
  balance: number
  pendingCount: number
} => {
  const items = s.entries.items as Entry[]
  let income = 0
  let expense = 0
  let pendingCount = 0

  for (const e of items) {
    if (e.status === 'cancelado') continue
    if (e.status === 'pendente') pendingCount += 1
    if (e.type === 'receita') income += e.amount
    else expense += e.amount
  }

  return { income, expense, balance: income - expense, pendingCount }
}
