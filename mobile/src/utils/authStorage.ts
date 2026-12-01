import * as SecureStore from 'expo-secure-store'

type StoredTokens = {
  accessToken: string
  refreshToken: string
}

const AUTH_TOKENS_KEY = 'cifra_auth_tokens'

function parseTokens(raw: string | null): StoredTokens | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    if (parsed?.accessToken && parsed?.refreshToken) {
      return {
        accessToken: String(parsed.accessToken),
        refreshToken: String(parsed.refreshToken),
      }
    }
  } catch {
    return null
  }

  return null
}

export async function readAuthTokens(): Promise<StoredTokens | null> {
  try {
    const raw = await SecureStore.getItemAsync(AUTH_TOKENS_KEY)
    return parseTokens(raw)
  } catch {
    return null
  }
}

export async function writeAuthTokens(tokens: StoredTokens): Promise<void> {
  try {
    await SecureStore.setItemAsync(AUTH_TOKENS_KEY, JSON.stringify(tokens))
  } catch {
    // ignore — SecureStore pode falhar em ambientes sem keychain
  }
}

export async function clearAuthTokens(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(AUTH_TOKENS_KEY)
  } catch {
    // ignore
  }
}
