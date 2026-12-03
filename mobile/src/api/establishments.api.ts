import { api, apiErrorMessage } from './axios'

export type EstablishmentDto = {
  id: string
  owner_id: string
  name: string
  business_type: 'restaurante' | 'bar' | 'loja' | 'servicos' | 'outro'
  document?: string | null
  currency: string
  timezone: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export async function listEstablishmentsApi(): Promise<EstablishmentDto[]> {
  try {
    const { data } = await api.get<{ items: EstablishmentDto[] }>('/establishments')
    return data.items
  } catch (err: any) {
    throw new Error(apiErrorMessage(err, 'Erro ao carregar estabelecimentos'))
  }
}

export async function createEstablishmentApi(payload: {
  name: string
  business_type?: EstablishmentDto['business_type']
  document?: string
}): Promise<EstablishmentDto> {
  try {
    const { data } = await api.post<{ item: EstablishmentDto }>('/establishments', payload)
    return data.item
  } catch (err: any) {
    throw new Error(apiErrorMessage(err, 'Erro ao criar estabelecimento'))
  }
}

export async function updateEstablishmentApi(
  id: string,
  payload: Partial<Pick<EstablishmentDto, 'name' | 'business_type' | 'document' | 'is_active'>>
): Promise<EstablishmentDto> {
  try {
    const { data } = await api.patch<{ item: EstablishmentDto }>(
      `/establishments/${id}`,
      payload
    )
    return data.item
  } catch (err: any) {
    throw new Error(apiErrorMessage(err, 'Erro ao atualizar estabelecimento'))
  }
}
