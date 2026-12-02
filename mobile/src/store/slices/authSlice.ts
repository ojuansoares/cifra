import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit'
import {
  clearSession,
  localHydrate,
  localLogin,
  localLogout,
  localRegister,
} from '../../utils/localAuth'
import {
  disableBiometricCompletely,
  isBiometricEnabled,
  isBiometricSessionLocked,
  setBiometricSessionLocked,
} from '../../services/BiometricService'

// ─── Types ───────────────────────────────────────────────────
export interface AuthUser {
  id: string
  email: string
  name: string
}

interface AuthState {
  user: AuthUser | null
  accessToken: string | null
  isLoading: boolean
  loadingContext: 'login' | 'logout' | 'register' | 'hydrate' | 'forgotPassword' | null
  error: string | null
  hydrated: boolean
}

const toAuthUser = (user: { id: string; email: string; name?: string }): AuthUser => ({
  id: user.id,
  email: user.email,
  name: user.name ?? user.email.split('@')[0] ?? 'Usuario',
})

// ─── Thunks (offline local — trocar por API depois) ──────────
export const registerThunk = createAsyncThunk(
  'auth/register',
  async (
    payload: { name: string; email: string; password: string },
    { rejectWithValue }
  ) => {
    try {
      const session = await localRegister(payload.name, payload.email, payload.password)
      return {
        accessToken: session.accessToken,
        user: session.user,
      }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao cadastrar')
    }
  }
)

export const loginThunk = createAsyncThunk(
  'auth/login',
  async (payload: { email: string; password: string }, { rejectWithValue }) => {
    try {
      const session = await localLogin(payload.email, payload.password)
      return {
        accessToken: session.accessToken,
        user: session.user,
      }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Falha ao realizar login')
    }
  }
)

export const logoutThunk = createAsyncThunk('auth/logout', async () => {
  const biometricEnabled = await isBiometricEnabled()

  if (biometricEnabled) {
    // soft-lock: mantém a sessão no SecureStore e bloqueia o hydrate
    await setBiometricSessionLocked(true)
    return
  }

  try {
    await localLogout()
  } finally {
    await setBiometricSessionLocked(false)
  }
})

export const hydrateAuthThunk = createAsyncThunk('auth/hydrate', async () => {
  const locked = await isBiometricSessionLocked()
  if (locked) {
    // força a tela de Login com botão Face ID
    return null
  }

  const session = await localHydrate()
  if (!session) return null
  return {
    accessToken: session.accessToken,
    user: session.user,
  }
})

/**
 * Desbloqueia a sessão local após Face ID/Touch ID com sucesso.
 * Usado no Login quando a sessão está lockada.
 */
export const unlockWithBiometricThunk = createAsyncThunk(
  'auth/unlockBiometric',
  async (_, { rejectWithValue }) => {
    try {
      const locked = await isBiometricSessionLocked()
      if (!locked) {
        // já destravado — só reidrata
        const session = await localHydrate()
        if (!session) return null
        return { accessToken: session.accessToken, user: session.user }
      }

      const session = await localHydrate()
      if (!session) {
        return rejectWithValue(
          'Sessão não encontrada. Entre com email e senha para ativar o Face ID.'
        )
      }

      await setBiometricSessionLocked(false)
      return { accessToken: session.accessToken, user: session.user }
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Não foi possível desbloquear')
    }
  }
)

// ─── Slice ───────────────────────────────────────────────────
const initialState: AuthState = {
  user: null,
  accessToken: null,
  isLoading: false,
  loadingContext: null,
  error: null,
  hydrated: false,
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null
    },

    logout: (state) => {
      state.user = null
      state.accessToken = null
      state.error = null
      void clearSession()
      void disableBiometricCompletely()
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(registerThunk.pending, (s) => {
        s.isLoading = true
        s.loadingContext = 'register'
        s.error = null
      })
      .addCase(registerThunk.fulfilled, (s, a) => {
        s.isLoading = false
        s.loadingContext = null
        s.accessToken = a.payload.accessToken
        s.user = toAuthUser(a.payload.user)
        void setBiometricSessionLocked(false)
      })
      .addCase(registerThunk.rejected, (s, a) => {
        s.isLoading = false
        s.loadingContext = null
        s.error = a.payload as string
      })

    builder
      .addCase(loginThunk.pending, (s) => {
        s.isLoading = true
        s.loadingContext = 'login'
        s.error = null
      })
      .addCase(loginThunk.fulfilled, (s, a) => {
        s.isLoading = false
        s.loadingContext = null
        s.accessToken = a.payload.accessToken
        s.user = toAuthUser(a.payload.user)
        // login com senha sempre destrava o soft-lock do Face ID
        void setBiometricSessionLocked(false)
      })
      .addCase(loginThunk.rejected, (s, a) => {
        s.isLoading = false
        s.loadingContext = null
        s.error = a.payload as string
      })

    builder
      .addCase(logoutThunk.pending, (s) => {
        s.isLoading = true
        s.loadingContext = 'logout'
      })
      .addCase(logoutThunk.fulfilled, (s) => {
        s.isLoading = false
        s.loadingContext = null
        s.user = null
        s.accessToken = null
      })
      .addCase(logoutThunk.rejected, (s) => {
        s.isLoading = false
        s.loadingContext = null
      })

    builder
      .addCase(hydrateAuthThunk.pending, (s) => {
        s.isLoading = true
        s.loadingContext = 'hydrate'
      })
      .addCase(hydrateAuthThunk.fulfilled, (s, a) => {
        s.isLoading = false
        s.loadingContext = null
        s.hydrated = true
        if (a.payload) {
          s.accessToken = a.payload.accessToken
          s.user = toAuthUser(a.payload.user)
        }
      })
      .addCase(hydrateAuthThunk.rejected, (s) => {
        s.isLoading = false
        s.loadingContext = null
        s.hydrated = true
      })

    builder
      .addCase(unlockWithBiometricThunk.pending, (s) => {
        s.isLoading = true
        s.loadingContext = 'login'
        s.error = null
      })
      .addCase(unlockWithBiometricThunk.fulfilled, (s, a) => {
        s.isLoading = false
        s.loadingContext = null
        s.hydrated = true
        if (a.payload) {
          s.accessToken = a.payload.accessToken
          s.user = toAuthUser(a.payload.user)
        }
      })
      .addCase(unlockWithBiometricThunk.rejected, (s, a) => {
        s.isLoading = false
        s.loadingContext = null
        s.hydrated = true
        s.error = a.payload as string
      })
  },
})

export const { clearError, logout } = authSlice.actions
export default authSlice.reducer

// ─── Selectors ───────────────────────────────────────────────
export const selectUser = (s: any) => s.auth.user
export const selectIsAuth = (s: any) => !!s.auth.user
export const selectAuthLoading = (s: any) => s.auth.isLoading
export const selectAuthLoadingContext = (s: any) => s.auth.loadingContext
export const selectAuthError = (s: any) => s.auth.error
export const selectAuthHydrated = (s: any) => s.auth.hydrated
