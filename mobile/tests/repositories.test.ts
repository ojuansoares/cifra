const mockStore = new Map<string, string>()

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setItem: jest.fn(async (key: string, value: string) => {
    mockStore.set(key, value)
  }),
  removeItem: jest.fn(async (key: string) => {
    mockStore.delete(key)
  }),
}))

import { establishmentsRepo } from '../src/repositories/establishmentsRepo'
import { categoriesRepo, DEFAULT_CATEGORIES } from '../src/repositories/categoriesRepo'
import { entriesRepo } from '../src/repositories/entriesRepo'

describe('repositories offline (AsyncStorage)', () => {
  beforeEach(async () => {
    mockStore.clear()
  })

  it('ensureDefault cria 1 estabelecimento ativo', async () => {
    const est = await establishmentsRepo.ensureDefault('user_1')
    expect(est.name).toBe('Meu negócio')
    expect(est.isActive).toBe(true)

    const again = await establishmentsRepo.ensureDefault('user_1')
    expect(again.id).toBe(est.id)

    const all = await establishmentsRepo.getAll()
    expect(all).toHaveLength(1)
  })

  it('seedDefaults insere 8 categorias padrão apenas 1x', async () => {
    const est = await establishmentsRepo.ensureDefault('user_1')
    const first = await categoriesRepo.seedDefaults(est.id)
    expect(first).toHaveLength(DEFAULT_CATEGORIES.length)

    const second = await categoriesRepo.seedDefaults(est.id)
    expect(second).toHaveLength(DEFAULT_CATEGORIES.length)

    const all = await categoriesRepo.getAll()
    expect(all).toHaveLength(DEFAULT_CATEGORIES.length)
    expect(all.filter((c) => c.type === 'custo').length).toBeGreaterThan(0)
    expect(all.filter((c) => c.type === 'receita').length).toBeGreaterThan(0)
  })

  it('createEntry valida valor e descrição', async () => {
    const est = await establishmentsRepo.ensureDefault('user_1')
    await expect(
      entriesRepo.create({
        establishmentId: est.id,
        type: 'custo',
        description: '',
        amount: 10,
        entryDate: '2026-12-01',
        createdBy: 'user_1',
      })
    ).rejects.toThrow()

    await expect(
      entriesRepo.create({
        establishmentId: est.id,
        type: 'custo',
        description: 'Aluguel',
        amount: 0,
        entryDate: '2026-12-01',
        createdBy: 'user_1',
      })
    ).rejects.toThrow()
  })

  it('CRUD de lançamentos com filtros', async () => {
    const est = await establishmentsRepo.ensureDefault('user_1')
    const cats = await categoriesRepo.seedDefaults(est.id)
    const catCusto = cats.find((c) => c.type === 'custo')!
    const catReceita = cats.find((c) => c.type === 'receita')!

    const e1 = await entriesRepo.create({
      establishmentId: est.id,
      type: 'custo',
      description: 'Aluguel',
      amount: 2500,
      entryDate: '2026-12-01',
      categoryId: catCusto.id,
      createdBy: 'user_1',
    })
    expect(e1.amount).toBe(2500)

    const e2 = await entriesRepo.create({
      establishmentId: est.id,
      type: 'receita',
      description: 'Vendas',
      amount: 1840,
      entryDate: '2026-12-02',
      categoryId: catReceita.id,
      createdBy: 'user_1',
      status: 'pendente',
    })

    const all = await entriesRepo.list({ establishmentId: est.id })
    expect(all).toHaveLength(2)

    const onlyCustos = await entriesRepo.list({
      establishmentId: est.id,
      type: 'custo',
    })
    expect(onlyCustos).toHaveLength(1)
    expect(onlyCustos[0].description).toBe('Aluguel')

    const onlyReceitas = await entriesRepo.list({
      establishmentId: est.id,
      type: 'receita',
    })
    expect(onlyReceitas).toHaveLength(1)
    expect(onlyReceitas[0].status).toBe('pendente')

    const dec = await entriesRepo.list({ establishmentId: est.id, month: '2026-12' })
    expect(dec).toHaveLength(2)

    const jan = await entriesRepo.list({ establishmentId: est.id, month: '2026-01' })
    expect(jan).toHaveLength(0)

    await entriesRepo.update(e1.id, { amount: 3000, description: 'Aluguel (ajustado)' })
    const updated = await entriesRepo.getById(e1.id)
    expect(updated?.amount).toBe(3000)
    expect(updated?.description).toBe('Aluguel (ajustado)')

    await entriesRepo.remove(e2.id)
    const afterRemove = await entriesRepo.list({ establishmentId: est.id })
    expect(afterRemove).toHaveLength(1)
    expect(afterRemove[0].id).toBe(e1.id)
  })

  it('categorias soft-delete não aparecem como ativas', async () => {
    const est = await establishmentsRepo.ensureDefault('user_1')
    const cats = await categoriesRepo.seedDefaults(est.id)
    const target = cats[0]

    await categoriesRepo.remove(target.id)
    const active = await categoriesRepo.getActiveByEstablishment(est.id)
    expect(active.find((c) => c.id === target.id)).toBeUndefined()

    const all = await categoriesRepo.getAll()
    expect(all.find((c) => c.id === target.id)?.isActive).toBe(false)
  })

  it('recorrência mensal materializa o mês atual sem duplicar', async () => {
    const est = await establishmentsRepo.ensureDefault('user_1')
    const cats = await categoriesRepo.seedDefaults(est.id)
    const catCusto = cats.find((c) => c.type === 'custo')!

    const now = new Date()
    const y = now.getFullYear()
    const m = String(now.getMonth() + 1).padStart(2, '0')
    const startKey = `${y}-${m}-01`

    const root = await entriesRepo.create({
      establishmentId: est.id,
      type: 'custo',
      description: 'Aluguel recorrente',
      amount: 2000,
      entryDate: startKey,
      categoryId: catCusto.id,
      createdBy: 'user_1',
      recurrence: 'mensal',
    })
    expect(root.recurrenceId).toBe(root.id)

    const created1 = await entriesRepo.generateRecurring(est.id)
    // raiz já ocupa o mês → 0 extras no mesmo mês
    expect(created1).toBe(0)

    // cria raiz em mês anterior para forçar 2 ocorrências (anterior + atual)
    const prev = new Date(y, now.getMonth() - 1, 15)
    const prevKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}-15`
    await entriesRepo.create({
      establishmentId: est.id,
      type: 'custo',
      description: 'Assinatura',
      amount: 99,
      entryDate: prevKey,
      categoryId: catCusto.id,
      createdBy: 'user_1',
      recurrence: 'mensal',
    })
    const created2 = await entriesRepo.generateRecurring(est.id)
    expect(created2).toBe(1)

    // idempotente
    const created3 = await entriesRepo.generateRecurring(est.id)
    expect(created3).toBe(0)

    const list = await entriesRepo.list({
      establishmentId: est.id,
      month: `${y}-${m}`,
    })
    const assinatura = list.filter((e) => e.description === 'Assinatura')
    expect(assinatura.length).toBeGreaterThanOrEqual(1)
    expect(assinatura.some((e) => e.isGenerated)).toBe(true)
  })
})
