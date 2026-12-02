import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import {
  Category,
  CategoryType,
  categoriesRepo,
} from '../../repositories/categoriesRepo'

interface CategoriesState {
  items: Category[]
  isLoading: boolean
  error: string | null
  loadedForEstablishmentId: string | null
}

const initialState: CategoriesState = {
  items: [],
  isLoading: false,
  error: null,
  loadedForEstablishmentId: null,
}

export const fetchCategoriesThunk = createAsyncThunk(
  'categories/fetch',
  async (establishmentId: string, { rejectWithValue }) => {
    try {
      const items = await categoriesRepo.getActiveByEstablishment(establishmentId)
      return { items, establishmentId }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao carregar categorias')
    }
  }
)

export const createCategoryThunk = createAsyncThunk(
  'categories/create',
  async (
    payload: {
      establishmentId: string
      name: string
      type: CategoryType
      color?: string
      icon?: string
    },
    { rejectWithValue }
  ) => {
    try {
      const cat = await categoriesRepo.create(payload)
      const items = await categoriesRepo.getActiveByEstablishment(payload.establishmentId)
      return { items, establishmentId: payload.establishmentId, created: cat }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao criar categoria')
    }
  }
)

export const updateCategoryThunk = createAsyncThunk(
  'categories/update',
  async (
    payload: {
      id: string
      establishmentId: string
      name?: string
      color?: string
      icon?: string
    },
    { rejectWithValue }
  ) => {
    try {
      const { id, establishmentId, ...patch } = payload
      await categoriesRepo.update(id, patch)
      const items = await categoriesRepo.getActiveByEstablishment(establishmentId)
      return { items, establishmentId }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao atualizar categoria')
    }
  }
)

export const removeCategoryThunk = createAsyncThunk(
  'categories/remove',
  async (
    payload: { id: string; establishmentId: string },
    { rejectWithValue }
  ) => {
    try {
      await categoriesRepo.remove(payload.id)
      const items = await categoriesRepo.getActiveByEstablishment(payload.establishmentId)
      return { items, establishmentId: payload.establishmentId }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao excluir categoria')
    }
  }
)

export const seedDefaultCategoriesThunk = createAsyncThunk(
  'categories/seedDefaults',
  async (establishmentId: string, { rejectWithValue }) => {
    try {
      const items = await categoriesRepo.seedDefaults(establishmentId)
      return { items, establishmentId }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao criar categorias padrão')
    }
  }
)

const categoriesSlice = createSlice({
  name: 'categories',
  initialState,
  reducers: {
    clearCategoriesError: (state) => {
      state.error = null
    },
    resetCategories: (state) => {
      state.items = []
      state.loadedForEstablishmentId = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCategoriesThunk.pending, (s) => {
        s.isLoading = true
        s.error = null
      })
      .addCase(fetchCategoriesThunk.fulfilled, (s, a) => {
        s.isLoading = false
        s.items = a.payload.items
        s.loadedForEstablishmentId = a.payload.establishmentId
      })
      .addCase(fetchCategoriesThunk.rejected, (s, a) => {
        s.isLoading = false
        s.error = a.payload as string
      })

    builder
      .addCase(createCategoryThunk.fulfilled, (s, a) => {
        s.items = a.payload.items
        s.loadedForEstablishmentId = a.payload.establishmentId
      })
      .addCase(createCategoryThunk.rejected, (s, a) => {
        s.error = a.payload as string
      })

    builder
      .addCase(updateCategoryThunk.fulfilled, (s, a) => {
        s.items = a.payload.items
      })

    builder
      .addCase(removeCategoryThunk.fulfilled, (s, a) => {
        s.items = a.payload.items
      })

    builder
      .addCase(seedDefaultCategoriesThunk.fulfilled, (s, a) => {
        s.items = a.payload.items
        s.loadedForEstablishmentId = a.payload.establishmentId
      })
  },
})

export const { clearCategoriesError, resetCategories } = categoriesSlice.actions
export default categoriesSlice.reducer

// ─── Selectors ───────────────────────────────────────────────
export const selectCategories = (s: any) => s.categories.items as Category[]
export const selectCategoriesLoading = (s: any) => s.categories.isLoading as boolean
export const selectCategoriesByType = (type: CategoryType) => (s: any) =>
  (s.categories.items as Category[]).filter((c) => c.type === type)
