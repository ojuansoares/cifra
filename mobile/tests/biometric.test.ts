const mockSecureStoreMap = new Map<string, string>()
const mockAuthResult = { success: true }
const mockTypes = [2] // FACIAL_RECOGNITION

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => mockSecureStoreMap.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockSecureStoreMap.set(key, value)
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockSecureStoreMap.delete(key)
  }),
}))

jest.mock('expo-local-authentication', () => ({
  AuthenticationType: {
    FINGERPRINT: 1,
    FACIAL_RECOGNITION: 2,
    IRIS: 3,
  },
  hasHardwareAsync: jest.fn(async () => true),
  isEnrolledAsync: jest.fn(async () => true),
  supportedAuthenticationTypesAsync: jest.fn(async () => mockTypes),
  authenticateAsync: jest.fn(async () => mockAuthResult),
}))

import {
  authenticateBiometric,
  canOfferBiometricLogin,
  canUseBiometricLogin,
  disableBiometricCompletely,
  getBiometricLabel,
  isBiometricEnabled,
  isBiometricSessionLocked,
  setBiometricEnabled,
  setBiometricSessionLocked,
} from '../src/services/BiometricService'

describe('BiometricService (Face ID / Touch ID)', () => {
  beforeEach(() => {
    mockSecureStoreMap.clear()
    mockAuthResult.success = true
    mockTypes.length = 0
    mockTypes.push(2)
  })

  it('detecta Face ID quando o hardware suporta reconhecimento facial', async () => {
    expect(await getBiometricLabel()).toBe('Face ID')
    expect(await canOfferBiometricLogin()).toBe(true)
  })

  it('usa Touch ID quando só há digital', async () => {
    mockTypes.length = 0
    mockTypes.push(1)
    expect(await getBiometricLabel()).toBe('Touch ID')
  })

  it('ativa e desativa a preferência de biometria', async () => {
    expect(await isBiometricEnabled()).toBe(false)
    await setBiometricEnabled(true)
    expect(await isBiometricEnabled()).toBe(true)
    await setBiometricEnabled(false)
    expect(await isBiometricEnabled()).toBe(false)
  })

  it('canUseBiometricLogin exige enabled + hardware', async () => {
    expect(await canUseBiometricLogin()).toBe(false)
    await setBiometricEnabled(true)
    expect(await canUseBiometricLogin()).toBe(true)
  })

  it('lock de sessão soft-logout', async () => {
    expect(await isBiometricSessionLocked()).toBe(false)
    await setBiometricSessionLocked(true)
    expect(await isBiometricSessionLocked()).toBe(true)
    await setBiometricSessionLocked(false)
    expect(await isBiometricSessionLocked()).toBe(false)
  })

  it('authenticateBiometric retorna true no sucesso e false na falha', async () => {
    expect(await authenticateBiometric()).toBe(true)
    mockAuthResult.success = false
    expect(await authenticateBiometric()).toBe(false)
  })

  it('disableBiometricCompletely limpa enabled e lock', async () => {
    await setBiometricEnabled(true)
    await setBiometricSessionLocked(true)
    await disableBiometricCompletely()
    expect(await isBiometricEnabled()).toBe(false)
    expect(await isBiometricSessionLocked()).toBe(false)
  })
})
