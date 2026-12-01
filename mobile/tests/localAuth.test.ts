const mockSecureStoreMap = new Map<string, string>()

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => mockSecureStoreMap.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockSecureStoreMap.set(key, value)
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockSecureStoreMap.delete(key)
  }),
}))

import {
  clearSession,
  localLogin,
  localRegister,
  readAccounts,
  writeAccounts,
} from '../src/utils/localAuth'

describe('localAuth (offline)', () => {
  beforeEach(async () => {
    mockSecureStoreMap.clear()
    await writeAccounts([])
    await clearSession()
  })

  it('deve registrar e logar localmente', async () => {
    const session = await localRegister('Ana Silva', 'ana@cifra.dev', 'Senha123')
    expect(session.user.email).toBe('ana@cifra.dev')
    expect(session.accessToken).toBeTruthy()

    const logged = await localLogin('ana@cifra.dev', 'Senha123')
    expect(logged.user.name).toBe('Ana Silva')
  })

  it('deve rejeitar login com senha errada', async () => {
    await localRegister('Ana', 'ana@cifra.dev', 'Senha123')
    await expect(localLogin('ana@cifra.dev', 'errada')).rejects.toThrow()
  })

  it('deve rejeitar email duplicado', async () => {
    await localRegister('Ana', 'ana@cifra.dev', 'Senha123')
    await expect(localRegister('Outra', 'ana@cifra.dev', 'Senha123')).rejects.toThrow()
  })

  it('deve listar contas salvas', async () => {
    await localRegister('Ana', 'ana@cifra.dev', 'Senha123')
    const accounts = await readAccounts()
    expect(accounts).toHaveLength(1)
  })
})
