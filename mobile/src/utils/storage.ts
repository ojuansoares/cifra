import AsyncStorage from '@react-native-async-storage/async-storage'

export const STORAGE_KEYS = {
  establishments: 'cifra_establishments',
  categories: 'cifra_categories',
  entries: 'cifra_entries',
  activeEstablishmentId: 'cifra_active_establishment_id',
} as const

export async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export async function writeJson<T>(key: string, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value))
  } catch {
    // ignore — persistência best-effort
  }
}

export async function removeKey(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key)
  } catch {
    // ignore
  }
}

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}
