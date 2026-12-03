import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import {
  forgotPasswordApi,
  loginApi,
  meApi,
  registerApi,
  resendConfirmationApi,
  AuthUserDto,
} from '../../api/auth.api'
import {
  api,
  clearAuthTokens,
  readAuthTokens,
  writeAuthTokens,
} from '../../api/axios'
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
  loadingContext:
    | 'login'
    | 'logout'
    | 'register'
    | 'hydrate'
    | 'forgotPassword'
    | 'resendConfirmation'
    | null
  error: string | null
  hydrated: boolean
  /** Cadastro criado, aguardando confirmação de email (opção B). */
  pendingEmailConfirmation: boolean
  pendingConfirmationEmail: string | null
}

const toAuthUser = (user: AuthUserDto): AuthUser => ({
  id: user.id,
  email: user.email,
  name: user.name ?? user.email.split('@')[0] ?? 'Usuario',
})

type SessionPayload = {
  accessToken: string
  user: AuthUserDto
}

type RegisterResult =
  | ({ needsEmailConfirmation?: false } & SessionPayload)
  | {
      needsEmailConfirmation: true
      message: string
      email: string
      accessToken?: null
      user?: AuthUserDto
    }

async function persistSession(data: {
  accessToken: string | null
  refreshToken?: string | null
  user: AuthUserDto
}): Promise<SessionPayload | null> {
  if (!data.accessToken) return null
  await writeAuthTokens({
    accessToken: data.accessToken,
    refreshToken: data.refreshToken ?? null,
  })
  // cache do usuário p/ hydrate rápido
  try {
    const SecureStore = await import('expo-secure-store')
    await SecureStore.setItemAsync('cifra_cached_user', JSON.stringify(data.user))
  } catch {
    // ignore
  }
  return { accessToken: data.accessToken, user: data.user }
}

async function readCachedUser(): Promise<AuthUserDto | null> {
  try {
    const SecureStore = await import('expo-secure-store')
    const raw = await SecureStore.getItemAsync('cifra_cached_user')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

async function clearCachedUser(): Promise<void> {
  try {
    const SecureStore = await import('expo-secure-store')
    await SecureStore.deleteItemAsync('cifra_cached_user')
  } catch {
    // ignore
  }
}

// ─── Thunks (API do BFF → Supabase Auth) ────────────────────
export const registerThunk = createAsyncThunk(
  'auth/register',
  async (
    payload: { name: string; email: string; password: string },
    { rejectWithValue }
  ) => {
    try {
      const data = await registerApi(payload)
      if (data.needsEmailConfirmation || !data.accessToken) {
        const result: RegisterResult = {
          needsEmailConfirmation: true,
          message: data.message ?? 'Confirme seu email para ativar a conta.',
          email: data.user?.email ?? payload.email,
        }
        return result
      }
      const session = await persistSession(data)
      if (!session) {
        return rejectWithValue(data.message ?? 'Cadastro criado. Faça login.')
      }
      const ok: RegisterResult = session
      return ok
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Erro ao cadastrar')
    }
  }
)

export const loginThunk = createAsyncThunk(
  'auth/login',
  async (payload: { email: string; password: string }, { rejectWithValue }) => {
    try {
      const data = await loginApi(payload)
      const session = await persistSession(data)
      if (!session) {
        return rejectWithValue('Resposta de login inválida')
      }
      return session
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Falha ao realizar login')
    }
  }
)

export const forgotPasswordThunk = createAsyncThunk(
  'auth/forgotPassword',
  async (email: string, { rejectWithValue }) => {
    try {
      return await forgotPasswordApi(email)
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Não foi possível enviar o email')
    }
  }
)

export const resendConfirmationThunk = createAsyncThunk(
  'auth/resendConfirmation',
  async (email: string, { rejectWithValue }) => {
    try {
      return await resendConfirmationApi(email)
    } catch (err: any) {
      return rejectWithValue(err?.message ?? 'Não foi possível reenviar o email')
    }
  }
)

export const logoutThunk = createAsyncThunk('auth/logout', async () => {
  const biometricEnabled = await isBiometricEnabled()

  if (biometricEnabled) {
    // soft-lock: mantém tokens no SecureStore e bloqueia o hydrate
    await setBiometricSessionLocked(true)
    return
  }

  try {
    // Revoga sessão no Supabase (best-effort — falha de rede não impede logout local)
    try {
      await api.post('/auth/logout')
    } catch {
      // ignore
    }
    await clearAuthTokens()
    await clearCachedUser()
  } finally {
    await setBiometricSessionLocked(false)
  }
})

export const hydrateAuthThunk = createAsyncThunk('auth/hydrate', async () => {
  const locked = await isBiometricSessionLocked()
  if (locked) {
    return null
  }

  const tokens = await readAuthTokens()
  if (!tokens?.accessToken) return null

  // tenta validar/obter user na API; offline → cache local
  try {
    const user = await meApi()
    try {
      const SecureStore = await import('expo-secure-store')
      await SecureStore.setItemAsync('cifra_cached_user', JSON.stringify(user))
    } catch {
      // ignore
    }
    return { accessToken: tokens.accessToken, user }
  } catch {
    const cached = await readCachedUser()
    if (cached) {
      return { accessToken: tokens.accessToken, user: cached }
    }
    return null
  }
})

/**
 * Desbloqueia a sessão após Face ID/Touch ID com sucesso.
 */
export const unlockWithBiometricThunk = createAsyncThunk(
  'auth/unlockBiometric',
  async (_, { rejectWithValue }) => {
    try {
      const locked = await isBiometricSessionLocked()
      const tokens = await readAuthTokens()
      if (!tokens?.accessToken) {
        return rejectWithValue(
          'Sessão não encontrada. Entre com email e senha para ativar o Face ID.'
        )
      }

      if (locked) {
        await setBiometricSessionLocked(false)
      }

      try {
        const user = await meApi()
        return { accessToken: tokens.accessToken, user }
      } catch {
        const cached = await readCachedUser()
        if (cached) {
          return { accessToken: tokens.accessToken, user: cached }
        }
        return rejectWithValue('Não foi possível restaurar a sessão.')
      }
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
  pendingEmailConfirmation: false,
  pendingConfirmationEmail: null,
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null
    },

    clearPendingEmailConfirmation: (state) => {
      state.pendingEmailConfirmation = false
      state.pendingConfirmationEmail = null
    },

    logout: (state) => {
      state.user = null
      state.accessToken = null
      state.error = null
      state.pendingEmailConfirmation = false
      state.pendingConfirmationEmail = null
      void clearAuthTokens()
      void clearCachedUser()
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
        if (a.payload.needsEmailConfirmation) {
          s.pendingEmailConfirmation = true
          s.pendingConfirmationEmail = a.payload.email
          s.accessToken = null
          s.user = null
          return
        }
        s.pendingEmailConfirmation = false
        s.pendingConfirmationEmail = null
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
        s.pendingEmailConfirmation = false
        s.pendingConfirmationEmail = null
        void setBiometricSessionLocked(false)
      })
      .addCase(loginThunk.rejected, (s, a) => {
        s.isLoading = false
        s.loadingContext = null
        s.error = a.payload as string
      })

    builder
      .addCase(forgotPasswordThunk.pending, (s) => {
        s.isLoading = true
        s.loadingContext = 'forgotPassword'
        s.error = null
      })
      .addCase(forgotPasswordThunk.fulfilled, (s) => {
        s.isLoading = false
        s.loadingContext = null
      })
      .addCase(forgotPasswordThunk.rejected, (s, a) => {
        s.isLoading = false
        s.loadingContext = null
        s.error = a.payload as string
      })

    builder
      .addCase(resendConfirmationThunk.pending, (s) => {
        s.isLoading = true
        s.loadingContext = 'resendConfirmation'
        s.error = null
      })
      .addCase(resendConfirmationThunk.fulfilled, (s) => {
        s.isLoading = false
        s.loadingContext = null
      })
      .addCase(resendConfirmationThunk.rejected, (s, a) => {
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

export const { clearError, clearPendingEmailConfirmation, logout } = authSlice.actions
export default authSlice.reducer

// ─── Selectors ───────────────────────────────────────────────
export const selectUser = (s: any) => s.auth.user
export const selectIsAuth = (s: any) => !!s.auth.user
export const selectAuthLoading = (s: any) => s.auth.isLoading
export const selectAuthLoadingContext = (s: any) => s.auth.loadingContext
export const selectAuthError = (s: any) => s.auth.error
export const selectAuthHydrated = (s: any) => s.auth.hydrated
export const selectPendingEmailConfirmation = (s: any) =>
  s.auth.pendingEmailConfirmation
export const selectPendingConfirmationEmail = (s: any) =>
  s.auth.pendingConfirmationEmail
