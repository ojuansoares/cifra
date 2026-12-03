import axios from 'axios'
import { Platform } from 'react-native'
import * as SecureStore from 'expo-secure-store'

const TOKENS_KEY = 'cifra_auth_tokens'

export type StoredTokens = {
  accessToken: string
  refreshToken?: string | null
}

export async function readAuthTokens(): Promise<StoredTokens | null> {
  try {
    const raw = await SecureStore.getItemAsync(TOKENS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed?.accessToken) {
      return {
        accessToken: String(parsed.accessToken),
        refreshToken: parsed.refreshToken ?? null,
      }
    }
    return null
  } catch {
    return null
  }
}

export async function writeAuthTokens(tokens: StoredTokens): Promise<void> {
  try {
    await SecureStore.setItemAsync(TOKENS_KEY, JSON.stringify(tokens))
  } catch {
    // ignore
  }
}

export async function clearAuthTokens(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKENS_KEY)
  } catch {
    // ignore
  }
}

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000')

type AuthInterceptorHandlers = {
  onAuthFailure?: () => void
}

let authHandlers: AuthInterceptorHandlers = {}

export const setApiAuthHandlers = (handlers: AuthInterceptorHandlers) => {
  authHandlers = handlers
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
})

api.interceptors.request.use(async (config) => {
  const tokens = await readAuthTokens()
  if (tokens?.accessToken) {
    config.headers.Authorization = `Bearer ${tokens.accessToken}`
  }
  if (__DEV__) {
    const method = (config.method ?? 'GET').toUpperCase()
    const url = `${config.baseURL ?? ''}${config.url ?? ''}`
    console.log(`[API] ${method} ${url}`)
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (__DEV__) {
      const status = error.response?.status ?? 'NETWORK'
      const method = error.config?.method?.toUpperCase() ?? '?'
      const url = `${error.config?.baseURL ?? API_BASE_URL}${error.config?.url ?? ''}`
      const body = error.response?.data ? JSON.stringify(error.response.data) : ''
      console.log(`[API][ERROR] ${method} ${url} -> ${status} ${body}`)
    }

    const original = error.config
    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true
      try {
        const tokens = await readAuthTokens()
        if (!tokens?.refreshToken) {
          authHandlers.onAuthFailure?.()
          throw error
        }

        const { data } = await axios.post<{ accessToken: string; refreshToken: string | null }>(
          `${API_BASE_URL}/auth/refresh`,
          { refreshToken: tokens.refreshToken }
        )

        await writeAuthTokens({
          accessToken: data.accessToken,
          refreshToken: data.refreshToken ?? null,
        })

        original.headers.Authorization = `Bearer ${data.accessToken}`
        return api(original)
      } catch (refreshErr) {
        if (refreshErr === error) throw error
        if ((refreshErr as any)?.response?.status === 401) {
          await clearAuthTokens()
          authHandlers.onAuthFailure?.()
        }
        throw error
      }
    }

    if (error.code === 'ECONNABORTED' && error.message?.includes('timeout')) {
      const timeoutError = new Error('Sem resposta do servidor. Verifique sua conexão.')
      ;(timeoutError as any).isOffline = true
      ;(timeoutError as any)._isNetworkError = true
      throw timeoutError
    }

    if (!error.response && error.request) {
      ;(error as any)._isNetworkError = true
      ;(error as any).isOffline = true
    }

    throw error
  }
)

/** Mensagem amigável a partir de erro axios/API. */
export function apiErrorMessage(err: any, fallback: string): string {
  if (err?.isOffline || err?._isNetworkError) {
    return 'Sem conexão. Os dados exibidos podem estar desatualizados.'
  }
  const data = err?.response?.data
  return data?.error ?? data?.message ?? err?.message ?? fallback
}
