const mockAsyncStorage = new Map<string, string>()

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (key: string) => mockAsyncStorage.get(key) ?? null),
  setItem: jest.fn(async (key: string, value: string) => {
    mockAsyncStorage.set(key, value)
  }),
  removeItem: jest.fn(async (key: string) => {
    mockAsyncStorage.delete(key)
  }),
}))

import {
  selectMonthSummary,
  selectEntriesTypeFilter,
} from '../src/store/slices/entriesSlice'

function makeState(items: any[], typeFilter: any = 'todos') {
  return {
    entries: {
      items,
      isLoading: false,
      error: null,
      filters: { type: typeFilter, month: '2026-12' },
    },
  }
}

describe('entries selectors', () => {
  it('selectMonthSummary soma receitas e custos, ignora cancelado', () => {
    const state = makeState([
      {
        id: '1',
        type: 'receita',
        amount: 1000,
        status: 'pago',
        description: 'Vendas',
        entryDate: '2026-12-01',
        categoryId: null,
        establishmentId: 'e1',
        recurrence: 'unica',
        createdBy: 'u1',
        createdAt: '',
        updatedAt: '',
      },
      {
        id: '2',
        type: 'custo',
        amount: 400,
        status: 'pago',
        description: 'Energia',
        entryDate: '2026-12-02',
        categoryId: null,
        establishmentId: 'e1',
        recurrence: 'unica',
        createdBy: 'u1',
        createdAt: '',
        updatedAt: '',
      },
      {
        id: '3',
        type: 'custo',
        amount: 999,
        status: 'cancelado',
        description: 'Cancelado',
        entryDate: '2026-12-03',
        categoryId: null,
        establishmentId: 'e1',
        recurrence: 'unica',
        createdBy: 'u1',
        createdAt: '',
        updatedAt: '',
      },
      {
        id: '4',
        type: 'custo',
        amount: 100,
        status: 'pendente',
        description: 'Pendente',
        entryDate: '2026-12-04',
        categoryId: null,
        establishmentId: 'e1',
        recurrence: 'unica',
        createdBy: 'u1',
        createdAt: '',
        updatedAt: '',
      },
    ])

    const summary = selectMonthSummary(state)
    expect(summary.income).toBe(1000)
    expect(summary.expense).toBe(500) // 400 + 100 (cancelado 999 fora)
    expect(summary.balance).toBe(500)
    expect(summary.pendingCount).toBe(1)
  })

  it('selectMonthSummary com lista vazia retorna zeros', () => {
    const summary = selectMonthSummary(makeState([]))
    expect(summary).toEqual({
      income: 0,
      expense: 0,
      balance: 0,
      pendingCount: 0,
    })
  })

  it('selectEntriesTypeFilter retorna o filtro atual', () => {
    expect(selectEntriesTypeFilter(makeState([], 'custo'))).toBe('custo')
    expect(selectEntriesTypeFilter(makeState([], 'todos'))).toBe('todos')
  })
})
