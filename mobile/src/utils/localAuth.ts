import * as SecureStore from 'expo-secure-store'

const ACCOUNTS_KEY = 'cifra_local_accounts'
const SESSION_KEY = 'cifra_local_session'

export interface LocalAccount {
  id: string
  name: string
  email: string
  password: string
  createdAt: string
}

export interface LocalSession {
  accessToken: string
  refreshToken: string
  user: {
    id: string
    name: string
    email: string
  }
}

function parseAccounts(raw: string | null): LocalAccount[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export async function readAccounts(): Promise<LocalAccount[]> {
  try {
    const raw = await SecureStore.getItemAsync(ACCOUNTS_KEY)
    return parseAccounts(raw)
  } catch {
    return []
  }
}

export async function writeAccounts(accounts: LocalAccount[]): Promise<void> {
  try {
    await SecureStore.setItemAsync(ACCOUNTS_KEY, JSON.stringify(accounts))
  } catch {
    // ignore
  }
}

export async function readSession(): Promise<LocalSession | null> {
  try {
    const raw = await SecureStore.getItemAsync(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed?.accessToken && parsed?.user?.id) return parsed
    return null
  } catch {
    return null
  }
}

export async function writeSession(session: LocalSession): Promise<void> {
  try {
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session))
  } catch {
    // ignore
  }
}

export async function clearSession(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(SESSION_KEY)
  } catch {
    // ignore
  }
}

function makeId(): string {
  return `local_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

function makeTokens(userId: string): { accessToken: string; refreshToken: string } {
  const stamp = Date.now()
  return {
    accessToken: `local_at_${userId}_${stamp}`,
    refreshToken: `local_rt_${userId}_${stamp}`,
  }
}

export async function localRegister(
  name: string,
  email: string,
  password: string
): Promise<LocalSession> {
  const accounts = await readAccounts()
  const normalized = email.trim().toLowerCase()

  if (accounts.some((a) => a.email === normalized)) {
    throw new Error('Ja existe uma conta com este email neste aparelho.')
  }

  const account: LocalAccount = {
    id: makeId(),
    name: name.trim(),
    email: normalized,
    password,
    createdAt: new Date().toISOString(),
  }

  await writeAccounts([...accounts, account])

  const tokens = makeTokens(account.id)
  const session: LocalSession = {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    user: { id: account.id, name: account.name, email: account.email },
  }
  await writeSession(session)
  return session
}

export async function localLogin(email: string, password: string): Promise<LocalSession> {
  const accounts = await readAccounts()
  const normalized = email.trim().toLowerCase()
  const account = accounts.find((a) => a.email === normalized)

  if (!account || account.password !== password) {
    throw new Error('Email ou senha invalidos.')
  }

  const tokens = makeTokens(account.id)
  const session: LocalSession = {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    user: { id: account.id, name: account.name, email: account.email },
  }
  await writeSession(session)
  return session
}

export async function localLogout(): Promise<void> {
  await clearSession()
}

export async function localHydrate(): Promise<LocalSession | null> {
  return readSession()
}
