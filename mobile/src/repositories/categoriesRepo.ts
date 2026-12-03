import { readAuthTokens } from '../api/axios'
import {
  createCategoryApi,
  listCategoriesApi,
  removeCategoryApi,
  updateCategoryApi,
  CategoryDto,
} from '../api/categories.api'
import { makeId, readJson, STORAGE_KEYS, writeJson } from '../utils/storage'

export type CategoryType = 'custo' | 'receita'

export interface Category {
  id: string
  establishmentId: string
  name: string
  type: CategoryType
  color: string
  icon: string
  isDefault: boolean
  isActive: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

/** Seed padrão — 8 categorias iniciais (custo + receita). */
export const DEFAULT_CATEGORIES: Array<{
  name: string
  type: CategoryType
  color: string
  icon: string
  sortOrder: number
}> = [
  { name: 'Aluguel', type: 'custo', color: '#E11D48', icon: 'home-outline', sortOrder: 0 },
  { name: 'Energia', type: 'custo', color: '#F59E0B', icon: 'flash-outline', sortOrder: 1 },
  { name: 'Folha de pagamento', type: 'custo', color: '#8B5CF6', icon: 'people-outline', sortOrder: 2 },
  { name: 'Insumos', type: 'custo', color: '#0EA5E9', icon: 'cube-outline', sortOrder: 3 },
  { name: 'Vendas', type: 'receita', color: '#059669', icon: 'cart-outline', sortOrder: 4 },
  { name: 'Serviços', type: 'receita', color: '#14B8A6', icon: 'briefcase-outline', sortOrder: 5 },
  { name: 'Marketing', type: 'custo', color: '#EC4899', icon: 'megaphone-outline', sortOrder: 6 },
  { name: 'Outras receitas', type: 'receita', color: '#22C55E', icon: 'add-circle-outline', sortOrder: 7 },
]

function nowIso(): string {
  return new Date().toISOString()
}

function fromDto(dto: CategoryDto): Category {
  return {
    id: dto.id,
    establishmentId: dto.establishment_id,
    name: dto.name,
    type: dto.type,
    color: dto.color,
    icon: dto.icon,
    isDefault: dto.is_default,
    isActive: dto.is_active,
    sortOrder: dto.sort_order,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at,
  }
}

function isNetworkError(err: any): boolean {
  return Boolean(err?.isOffline || err?._isNetworkError || err?.code === 'ECONNABORTED')
}

async function hasSession(): Promise<boolean> {
  const tokens = await readAuthTokens()
  return Boolean(tokens?.accessToken)
}

async function readAll(): Promise<Category[]> {
  return readJson<Category[]>(STORAGE_KEYS.categories, [])
}

async function writeAll(items: Category[]): Promise<void> {
  await writeJson(STORAGE_KEYS.categories, items)
}

async function localActiveByEstablishment(establishmentId: string): Promise<Category[]> {
  const all = await readAll()
  return all
    .filter((c) => c.establishmentId === establishmentId && c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
}

export const categoriesRepo = {
  async getAll(): Promise<Category[]> {
    return readAll()
  },

  async getActiveByEstablishment(establishmentId: string): Promise<Category[]> {
    if (await hasSession()) {
      try {
        const items = (await listCategoriesApi(establishmentId)).map(fromDto)
        // cache só as ativas deste estab. (mescla com local p/ offline)
        const all = await readAll()
        const others = all.filter((c) => c.establishmentId !== establishmentId)
        await writeAll([...others, ...items])
        return items
          .filter((c) => c.isActive)
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      } catch (err) {
        if (!isNetworkError(err)) throw err
      }
    }
    return localActiveByEstablishment(establishmentId)
  },

  async getById(id: string): Promise<Category | null> {
    const all = await readAll()
    return all.find((c) => c.id === id) ?? null
  },

  async create(
    data: Pick<Category, 'establishmentId' | 'name' | 'type'> &
      Partial<Pick<Category, 'color' | 'icon' | 'sortOrder' | 'isDefault'>>
  ): Promise<Category> {
    if (await hasSession()) {
      try {
        const dto = await createCategoryApi({
          establishment_id: data.establishmentId,
          name: data.name,
          type: data.type,
          color: data.color,
          icon: data.icon,
          is_default: data.isDefault,
        })
        const cat = fromDto(dto)
        const all = await readAll()
        await writeAll([...all, cat])
        return cat
      } catch (err) {
        if (!isNetworkError(err)) throw err
      }
    }

    const all = await readAll()
    const ts = nowIso()
    const cat: Category = {
      id: makeId('cat'),
      establishmentId: data.establishmentId,
      name: data.name.trim(),
      type: data.type,
      color: data.color ?? '#059669',
      icon: data.icon ?? 'pricetag-outline',
      isDefault: data.isDefault ?? false,
      isActive: true,
      sortOrder: data.sortOrder ?? all.length,
      createdAt: ts,
      updatedAt: ts,
    }
    await writeAll([...all, cat])
    return cat
  },

  async update(
    id: string,
    patch: Partial<Pick<Category, 'name' | 'color' | 'icon' | 'isActive' | 'sortOrder'>>
  ): Promise<Category | null> {
    if (await hasSession()) {
      try {
        const dto = await updateCategoryApi(id, {
          name: patch.name,
          color: patch.color,
          icon: patch.icon,
          is_active: patch.isActive,
          sort_order: patch.sortOrder,
        })
        const updated = fromDto(dto)
        const all = await readAll()
        const idx = all.findIndex((c) => c.id === id)
        if (idx >= 0) {
          all[idx] = updated
          await writeAll(all)
        }
        return updated
      } catch (err) {
        if (!isNetworkError(err)) throw err
      }
    }

    const all = await readAll()
    const idx = all.findIndex((c) => c.id === id)
    if (idx < 0) return null
    const updated: Category = {
      ...all[idx],
      ...patch,
      name: patch.name?.trim() ?? all[idx].name,
      updatedAt: nowIso(),
    }
    all[idx] = updated
    await writeAll(all)
    return updated
  },

  /** Soft delete — marca inativa (p/ não quebrar FK de lançamentos). */
  async remove(id: string): Promise<void> {
    if (await hasSession()) {
      try {
        await removeCategoryApi(id)
        const all = await readAll()
        const idx = all.findIndex((c) => c.id === id)
        if (idx >= 0) {
          all[idx] = { ...all[idx], isActive: false, updatedAt: nowIso() }
          await writeAll(all)
        }
        return
      } catch (err) {
        if (!isNetworkError(err)) throw err
      }
    }
    await this.update(id, { isActive: false })
  },

  /** Insere as categorias padrão se o establishment ainda não tiver nenhuma. */
  async seedDefaults(establishmentId: string): Promise<Category[]> {
    const existing = await this.getActiveByEstablishment(establishmentId)
    if (existing.length > 0) return existing

    const ts = nowIso()
    const seeded: Category[] = DEFAULT_CATEGORIES.map((d) => ({
      id: makeId('cat'),
      establishmentId,
      name: d.name,
      type: d.type,
      color: d.color,
      icon: d.icon,
      isDefault: true,
      isActive: true,
      sortOrder: d.sortOrder,
      createdAt: ts,
      updatedAt: ts,
    }))

    if (await hasSession()) {
      try {
        const created: Category[] = []
        for (const d of DEFAULT_CATEGORIES) {
          const dto = await createCategoryApi({
            establishment_id: establishmentId,
            name: d.name,
            type: d.type,
            color: d.color,
            icon: d.icon,
            is_default: true,
          })
          created.push(fromDto(dto))
        }
        const all = await readAll()
        await writeAll([...all, ...created])
        return created
      } catch (err) {
        if (!isNetworkError(err)) throw err
        // offline → grava local
      }
    }

    const all = await readAll()
    await writeAll([...all, ...seeded])
    return seeded
  },
}
