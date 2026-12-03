import {
  clearAuthTokens,
  readAuthTokens,
} from '../api/axios'
import * as SecureStore from 'expo-secure-store'
import * as LocalAuthentication from 'expo-local-authentication'

const BIOMETRIC_ENABLED_KEY = 'cifra_biometric_enabled'
const BIOMETRIC_SESSION_LOCKED_KEY = 'cifra_biometric_session_locked'

export type BiometricKind = 'face' | 'fingerprint' | 'iris' | 'none'

export async function isBiometricAvailable(): Promise<boolean> {
  try {
    const compatible = await LocalAuthentication.hasHardwareAsync()
    const enrolled = await LocalAuthentication.isEnrolledAsync()
    return compatible && enrolled
  } catch {
    return false
  }
}

/** Rótulo amigável conforme o hardware (Face ID / Touch ID / digital). */
export async function getBiometricLabel(): Promise<string> {
  try {
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync()
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
      return 'Face ID'
    }
    if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      return 'Touch ID'
    }
    if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) {
      return 'íris'
    }
  } catch {
    // fallback genérico
  }
  return 'biometria'
}

export async function getBiometricKind(): Promise<BiometricKind> {
  try {
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync()
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return 'face'
    if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return 'fingerprint'
    if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) return 'iris'
  } catch {
    // ignore
  }
  return 'none'
}

/**
 * Prompt do sistema (Face ID / Touch ID / PIN do aparelho).
 * disableDeviceFallback: false → permite código do dispositivo se biometria falhar.
 */
export async function authenticateBiometric(
  promptMessage?: string
): Promise<boolean> {
  try {
    const label = await getBiometricLabel()
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: promptMessage ?? `Entrar com ${label}`,
      cancelLabel: 'Cancelar',
      disableDeviceFallback: false,
      requireConfirmation: false,
    })
    return Boolean(result.success)
  } catch {
    return false
  }
}

export async function setBiometricEnabled(enabled: boolean): Promise<void> {
  try {
    await SecureStore.setItemAsync(BIOMETRIC_ENABLED_KEY, enabled ? '1' : '0')
  } catch {
    // ignore
  }
}

export async function isBiometricEnabled(): Promise<boolean> {
  try {
    const value = await SecureStore.getItemAsync(BIOMETRIC_ENABLED_KEY)
    return value === '1'
  } catch {
    return false
  }
}

/** Ativado no app + hardware com biometria enrolada. */
export async function canUseBiometricLogin(): Promise<boolean> {
  const [enabled, available] = await Promise.all([
    isBiometricEnabled(),
    isBiometricAvailable(),
  ])
  return enabled && available
}

/** Hardware pronto (mostrar opção para ativar). */
export async function canOfferBiometricLogin(): Promise<boolean> {
  return isBiometricAvailable()
}

/** Existe sessão (tokens) que o Face ID pode destravar. */
export async function hasStoredAuthSession(): Promise<boolean> {
  const tokens = await readAuthTokens()
  return Boolean(tokens?.accessToken)
}

export async function setBiometricSessionLocked(locked: boolean): Promise<void> {
  try {
    await SecureStore.setItemAsync(
      BIOMETRIC_SESSION_LOCKED_KEY,
      locked ? '1' : '0'
    )
  } catch {
    // ignore
  }
}

export async function isBiometricSessionLocked(): Promise<boolean> {
  try {
    const value = await SecureStore.getItemAsync(BIOMETRIC_SESSION_LOCKED_KEY)
    return value === '1'
  } catch {
    return false
  }
}

/** Desativa biometria e destrava a sessão (usado no logout real / desligar toggle). */
export async function disableBiometricCompletely(): Promise<void> {
  await setBiometricEnabled(false)
  await setBiometricSessionLocked(false)
  await clearAuthTokens()
}
