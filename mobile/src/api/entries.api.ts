import { api, apiErrorMessage } from './axios'

export type EntryDto = {
  id: string
  establishment_id: string
  category_id: string | null
  type: 'custo' | 'receita'
  description: string
  amount: number
  entry_date: string
  recurrence: 'unica' | 'diaria' | 'semanal' | 'mensal'
  status: 'pendente' | 'pago' | 'cancelado'
  payment_method?:
    | 'dinheiro'
    | 'pix'
    | 'cartao'
    | 'boleto'
    | 'transferencia'
    | 'outro'
    | null
  notes?: string | null
  recurrence_id?: string | null
  is_generated?: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export type EntryListQuery = {
  establishment_id: string
  type?: 'custo' | 'receita' | 'todos'
  month?: string
  status?: 'pendente' | 'pago' | 'cancelado' | 'todos'
}

export async function listEntriesApi(query: EntryListQuery): Promise<EntryDto[]> {
  try {
    const params: Record<string, string> = { establishment_id: query.establishment_id }
    if (query.type && query.type !== 'todos') params.type = query.type
    if (query.month) params.month = query.month
    if (query.status && query.status !== 'todos') params.status = query.status

    const { data } = await api.get<{ items: EntryDto[] }>('/entries', { params })
    return data.items
  } catch (err: any) {
    throw new Error(apiErrorMessage(err, 'Erro ao carregar lançamentos'))
  }
}

export async function createEntryApi(payload: {
  establishment_id: string
  type: 'custo' | 'receita'
  description: string
  amount: number
  entry_date: string
  category_id?: string | null
  recurrence?: EntryDto['recurrence']
  status?: EntryDto['status']
  payment_method?: EntryDto['payment_method']
  notes?: string | null
}): Promise<EntryDto> {
  try {
    const { data } = await api.post<{ item: EntryDto }>('/entries', payload)
    return data.item
  } catch (err: any) {
    throw new Error(apiErrorMessage(err, 'Erro ao salvar lançamento'))
  }
}

export async function updateEntryApi(
  id: string,
  payload: Partial<
    Pick<
      EntryDto,
      | 'category_id'
      | 'type'
      | 'description'
      | 'amount'
      | 'entry_date'
      | 'recurrence'
      | 'status'
      | 'payment_method'
      | 'notes'
    >
  >
): Promise<EntryDto> {
  try {
    const { data } = await api.patch<{ item: EntryDto }>(`/entries/${id}`, payload)
    return data.item
  } catch (err: any) {
    throw new Error(apiErrorMessage(err, 'Erro ao atualizar lançamento'))
  }
}

export async function removeEntryApi(id: string): Promise<void> {
  try {
    await api.delete(`/entries/${id}`)
  } catch (err: any) {
    throw new Error(apiErrorMessage(err, 'Erro ao excluir lançamento'))
  }
}
