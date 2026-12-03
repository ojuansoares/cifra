import { api, apiErrorMessage } from './axios'

export type CategoryDto = {
  id: string
  establishment_id: string
  name: string
  type: 'custo' | 'receita'
  color: string
  icon: string
  is_default: boolean
  is_active: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export async function listCategoriesApi(establishmentId: string): Promise<CategoryDto[]> {
  try {
    const { data } = await api.get<{ items: CategoryDto[] }>('/categories', {
      params: { establishment_id: establishmentId },
    })
    return data.items
  } catch (err: any) {
    throw new Error(apiErrorMessage(err, 'Erro ao carregar categorias'))
  }
}

export async function createCategoryApi(payload: {
  establishment_id: string
  name: string
  type: 'custo' | 'receita'
  color?: string
  icon?: string
  is_default?: boolean
}): Promise<CategoryDto> {
  try {
    const { data } = await api.post<{ item: CategoryDto }>('/categories', payload)
    return data.item
  } catch (err: any) {
    throw new Error(apiErrorMessage(err, 'Erro ao criar categoria'))
  }
}

export async function updateCategoryApi(
  id: string,
  payload: Partial<
    Pick<CategoryDto, 'name' | 'color' | 'icon' | 'is_active' | 'sort_order'>
  >
): Promise<CategoryDto> {
  try {
    const { data } = await api.patch<{ item: CategoryDto }>(`/categories/${id}`, payload)
    return data.item
  } catch (err: any) {
    throw new Error(apiErrorMessage(err, 'Erro ao atualizar categoria'))
  }
}

export async function removeCategoryApi(id: string): Promise<void> {
  try {
    await api.delete(`/categories/${id}`)
  } catch (err: any) {
    throw new Error(apiErrorMessage(err, 'Erro ao excluir categoria'))
  }
}
