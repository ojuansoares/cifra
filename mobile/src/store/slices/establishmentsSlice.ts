import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit'
import { Establishment, establishmentsRepo } from '../../repositories/establishmentsRepo'
import { categoriesRepo } from '../../repositories/categoriesRepo'

interface EstablishmentsState {
  items: Establishment[]
  activeId: string | null
  isLoading: boolean
  error: string | null
  bootstrapped: boolean
}

const initialState: EstablishmentsState = {
  items: [],
  activeId: null,
  isLoading: false,
  error: null,
  bootstrapped: false,
}

export const bootstrapEstablishmentsThunk = createAsyncThunk(
  'establishments/bootstrap',
  async (ownerId: string, { rejectWithValue }) => {
    try {
      const active = await establishmentsRepo.ensureDefault(ownerId)
      await categoriesRepo.seedDefaults(active.id)
      const items = await establishmentsRepo.getAll()
      return { items, activeId: active.id }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao carregar estabelecimentos')
    }
  }
)

export const fetchEstablishmentsThunk = createAsyncThunk(
  'establishments/fetch',
  async (_, { rejectWithValue }) => {
    try {
      const items = await establishmentsRepo.getAll()
      const active = await establishmentsRepo.getActive()
      return { items, activeId: active?.id ?? null }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao carregar estabelecimentos')
    }
  }
)

export const createEstablishmentThunk = createAsyncThunk(
  'establishments/create',
  async (
    payload: { name: string; businessType?: Establishment['businessType']; ownerId: string },
    { rejectWithValue }
  ) => {
    try {
      const est = await establishmentsRepo.create(payload)
      await establishmentsRepo.setActive(est.id)
      await categoriesRepo.seedDefaults(est.id)
      const items = await establishmentsRepo.getAll()
      return { items, activeId: est.id }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao criar estabelecimento')
    }
  }
)

export const updateEstablishmentThunk = createAsyncThunk(
  'establishments/update',
  async (
    payload: { id: string; name?: string; businessType?: Establishment['businessType'] },
    { rejectWithValue }
  ) => {
    try {
      const { id, ...patch } = payload
      await establishmentsRepo.update(id, patch)
      const items = await establishmentsRepo.getAll()
      const active = await establishmentsRepo.getActive()
      return { items, activeId: active?.id ?? null }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao atualizar estabelecimento')
    }
  }
)

export const setActiveEstablishmentThunk = createAsyncThunk(
  'establishments/setActive',
  async (id: string, { rejectWithValue }) => {
    try {
      await establishmentsRepo.setActive(id)
      return id
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao selecionar estabelecimento')
    }
  }
)

const establishmentsSlice = createSlice({
  name: 'establishments',
  initialState,
  reducers: {
    clearEstablishmentsError: (state) => {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapEstablishmentsThunk.pending, (s) => {
        s.isLoading = true
        s.error = null
      })
      .addCase(bootstrapEstablishmentsThunk.fulfilled, (s, a) => {
        s.isLoading = false
        s.bootstrapped = true
        s.items = a.payload.items
        s.activeId = a.payload.activeId
      })
      .addCase(bootstrapEstablishmentsThunk.rejected, (s, a) => {
        s.isLoading = false
        s.bootstrapped = true
        s.error = a.payload as string
      })

    builder
      .addCase(fetchEstablishmentsThunk.fulfilled, (s, a) => {
        s.items = a.payload.items
        s.activeId = a.payload.activeId
      })

    builder
      .addCase(createEstablishmentThunk.fulfilled, (s, a) => {
        s.items = a.payload.items
        s.activeId = a.payload.activeId
      })
      .addCase(createEstablishmentThunk.rejected, (s, a) => {
        s.error = a.payload as string
      })

    builder
      .addCase(updateEstablishmentThunk.fulfilled, (s, a) => {
        s.items = a.payload.items
        s.activeId = a.payload.activeId
      })

    builder
      .addCase(setActiveEstablishmentThunk.fulfilled, (s, a) => {
        s.activeId = a.payload
      })
  },
})

export const { clearEstablishmentsError } = establishmentsSlice.actions
export default establishmentsSlice.reducer

// ─── Selectors ───────────────────────────────────────────────
export const selectEstablishments = (s: any) => s.establishments.items as Establishment[]
export const selectActiveEstablishmentId = (s: any) =>
  s.establishments.activeId as string | null
export const selectActiveEstablishment = (s: any): Establishment | null => {
  const items = s.establishments.items as Establishment[]
  const activeId = s.establishments.activeId as string | null
  return items.find((e) => e.id === activeId) ?? items.find((e) => e.isActive) ?? null
}
export const selectEstablishmentsLoading = (s: any) => s.establishments.isLoading as boolean
export const selectEstablishmentsBootstrapped = (s: any) =>
  s.establishments.bootstrapped as boolean
