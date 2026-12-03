import { readAuthTokens } from '../api/axios'
import {
  createEstablishmentApi,
  listEstablishmentsApi,
  updateEstablishmentApi,
  EstablishmentDto,
} from '../api/establishments.api'
import { makeId, readJson, STORAGE_KEYS, writeJson } from '../utils/storage'

export interface Establishment {
  id: string
  ownerId: string
  name: string
  businessType: 'restaurante' | 'bar' | 'loja' | 'servicos' | 'outro'
  document?: string
  currency: string
  timezone: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

const DEFAULT_NAME = 'Meu negócio'

function nowIso(): string {
  return new Date().toISOString()
}

function fromDto(dto: EstablishmentDto): Establishment {
  return {
    id: dto.id,
    ownerId: dto.owner_id,
    name: dto.name,
    businessType: dto.business_type,
    document: dto.document ?? undefined,
    currency: dto.currency,
    timezone: dto.timezone,
    isActive: dto.is_active,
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

async function cacheAll(items: Establishment[]): Promise<void> {
  await writeJson(STORAGE_KEYS.establishments, items)
}

async function localGetAll(): Promise<Establishment[]> {
  return readJson<Establishment[]>(STORAGE_KEYS.establishments, [])
}

export const establishmentsRepo = {
  async getAll(): Promise<Establishment[]> {
    if (await hasSession()) {
      try {
        const items = (await listEstablishmentsApi()).map(fromDto)
        await cacheAll(items)
        return items
      } catch (err) {
        if (!isNetworkError(err)) throw err
        // offline → cache
      }
    }
    return localGetAll()
  },

  async getById(id: string): Promise<Establishment | null> {
    const all = await this.getAll()
    return all.find((e) => e.id === id) ?? null
  },

  async getActive(): Promise<Establishment | null> {
    const activeId = await readJson<string | null>(
      STORAGE_KEYS.activeEstablishmentId,
      null
    )
    const all = await this.getAll()
    if (activeId) {
      const found = all.find((e) => e.id === activeId && e.isActive)
      if (found) return found
    }
    return all.find((e) => e.isActive) ?? null
  },

  async setActive(id: string): Promise<void> {
    await writeJson(STORAGE_KEYS.activeEstablishmentId, id)
  },

  async create(
    data: Pick<Establishment, 'name'> &
      Partial<Pick<Establishment, 'businessType' | 'document' | 'ownerId'>>
  ): Promise<Establishment> {
    if (await hasSession()) {
      try {
        const dto = await createEstablishmentApi({
          name: data.name,
          business_type: data.businessType,
          document: data.document,
        })
        const est = fromDto(dto)
        const all = await localGetAll()
        await cacheAll([...all, est])
        if (all.length === 0) await this.setActive(est.id)
        return est
      } catch (err) {
        if (!isNetworkError(err)) throw err
      }
    }

    const all = await localGetAll()
    const ts = nowIso()
    const est: Establishment = {
      id: makeId('est'),
      ownerId: data.ownerId ?? 'local_user',
      name: data.name.trim(),
      businessType: data.businessType ?? 'outro',
      document: data.document,
      currency: 'BRL',
      timezone: 'America/Sao_Paulo',
      isActive: true,
      createdAt: ts,
      updatedAt: ts,
    }
    await writeJson(STORAGE_KEYS.establishments, [...all, est])
    if (all.length === 0) {
      await this.setActive(est.id)
    }
    return est
  },

  async update(
    id: string,
    patch: Partial<Pick<Establishment, 'name' | 'businessType' | 'document' | 'isActive'>>
  ): Promise<Establishment | null> {
    if (await hasSession()) {
      try {
        const dto = await updateEstablishmentApi(id, {
          name: patch.name,
          business_type: patch.businessType,
          document: patch.document,
          is_active: patch.isActive,
        })
        const updated = fromDto(dto)
        const all = await localGetAll()
        const idx = all.findIndex((e) => e.id === id)
        if (idx >= 0) {
          all[idx] = updated
          await cacheAll(all)
        }
        return updated
      } catch (err) {
        if (!isNetworkError(err)) throw err
      }
    }

    const all = await localGetAll()
    const idx = all.findIndex((e) => e.id === id)
    if (idx < 0) return null
    const updated: Establishment = {
      ...all[idx],
      ...patch,
      name: patch.name?.trim() ?? all[idx].name,
      updatedAt: nowIso(),
    }
    all[idx] = updated
    await writeJson(STORAGE_KEYS.establishments, all)
    return updated
  },

  async remove(id: string): Promise<void> {
    const all = await localGetAll()
    await writeJson(
      STORAGE_KEYS.establishments,
      all.filter((e) => e.id !== id)
    )
    const activeId = await readJson<string | null>(
      STORAGE_KEYS.activeEstablishmentId,
      null
    )
    if (activeId === id) {
      const remaining = all.filter((e) => e.id !== id)
      await writeJson(
        STORAGE_KEYS.activeEstablishmentId,
        remaining[0]?.id ?? null
      )
    }
  },

  /** Garante que exista ao menos 1 estabelecimento ativo. Retorna o ativo. */
  async ensureDefault(ownerId: string): Promise<Establishment> {
    const active = await this.getActive()
    if (active) return active
    const all = await this.getAll()
    if (all.length > 0) {
      await this.setActive(all[0].id)
      return all[0]
    }
    return this.create({ name: DEFAULT_NAME, ownerId })
  },
}
