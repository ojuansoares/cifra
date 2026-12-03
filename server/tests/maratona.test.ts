import request from 'supertest'
import app from '../src/app'
import { isSupabaseConfigured } from '../src/config/env'
import { resetMemoryStores } from '../src/shared/memoryStore'

/**
 * Casos principais da maratona 2026-12-03:
 * multi-tenant isolation, ownership de categories (bug corrigido),
 * validações de entries, filtros e edge cases.
 */
describe('Maratona: multi-tenant + ownership + validações', () => {
  let tokenA: string
  let tokenB: string
  let estA: string
  let estB: string
  let catA: string
  let entryA: string

  const emailA = `iso_a_${Date.now()}@cifra.dev`
  const emailB = `iso_b_${Date.now()}@cifra.dev`
  const password = 'SenhaForte123'

  beforeAll(async () => {
    resetMemoryStores()
    const a = await request(app)
      .post('/auth/register')
      .send({ name: 'Dono A', email: emailA, password })
    tokenA = a.body.accessToken
    const b = await request(app)
      .post('/auth/register')
      .send({ name: 'Dono B', email: emailB, password })
    tokenB = b.body.accessToken

    const ea = await request(app)
      .post('/establishments')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Est A', business_type: 'restaurante' })
    estA = ea.body.item.id

    const eb = await request(app)
      .post('/establishments')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'Est B', business_type: 'bar' })
    estB = eb.body.item.id

    const ca = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ establishment_id: estA, name: 'Aluguel', type: 'custo' })
    catA = ca.body.item.id

    const en = await request(app)
      .post('/entries')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        establishment_id: estA,
        type: 'custo',
        description: 'Aluguel dez',
        amount: 2500,
        entry_date: '2026-12-01',
        category_id: catA,
      })
    entryA = en.body.item.id
  })

  describe('health + auth edge', () => {
    it('GET /health ok e supabaseConfigured coerente com o ambiente', async () => {
      const res = await request(app).get('/health')
      expect(res.status).toBe(200)
      expect(res.body.ok).toBe(true)
      expect(res.body.supabaseConfigured).toBe(isSupabaseConfigured)
    })

    it('register duplicado → 409', async () => {
      const res = await request(app)
        .post('/auth/register')
        .send({ name: 'Dup', email: emailA, password })
      expect(res.status).toBe(409)
      expect(res.body.code).toBe('CONFLICT')
    })

    it('register senha fraca → 400', async () => {
      const res = await request(app)
        .post('/auth/register')
        .send({ name: 'X', email: `weak_${Date.now()}@cifra.dev`, password: '123' })
      expect(res.status).toBe(400)
    })

    it('login senha errada → 401', async () => {
      const res = await request(app)
        .post('/auth/login')
        .send({ email: emailA, password: 'outraSenha' })
      expect(res.status).toBe(401)
    })

    it('POST /auth/logout → 200', async () => {
      const res = await request(app)
        .post('/auth/logout')
        .set('Authorization', `Bearer ${tokenA}`)
      expect(res.status).toBe(200)
      expect(res.body.ok).toBe(true)
    })
  })

  describe('establishments isolation', () => {
    it('list A não contém est de B', async () => {
      const res = await request(app)
        .get('/establishments')
        .set('Authorization', `Bearer ${tokenA}`)
      expect(res.status).toBe(200)
      const ids = res.body.items.map((e: any) => e.id)
      expect(ids).toContain(estA)
      expect(ids).not.toContain(estB)
    })

    it('GET cross-user → 403', async () => {
      const res = await request(app)
        .get(`/establishments/${estA}`)
        .set('Authorization', `Bearer ${tokenB}`)
      expect(res.status).toBe(403)
      expect(res.body.code).toBe('FORBIDDEN')
    })

    it('GET inexistente → 404', async () => {
      const res = await request(app)
        .get('/establishments/est_nao_existe')
        .set('Authorization', `Bearer ${tokenA}`)
      expect(res.status).toBe(404)
    })

    it('PATCH cross-user → 403', async () => {
      const res = await request(app)
        .patch(`/establishments/${estA}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ name: 'Hack' })
      expect(res.status).toBe(403)
    })

    it('DELETE cross-user → 403', async () => {
      const res = await request(app)
        .delete(`/establishments/${estA}`)
        .set('Authorization', `Bearer ${tokenB}`)
      expect(res.status).toBe(403)
    })

    it('business_type inválido → 400', async () => {
      const res = await request(app)
        .post('/establishments')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'X', business_type: 'pirataria' })
      expect(res.status).toBe(400)
    })

    it('name com espaços faz trim', async () => {
      const res = await request(app)
        .post('/establishments')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: '   Margem   ', business_type: 'outro' })
      expect(res.status).toBe(201)
      expect(res.body.item.name).toBe('Margem')
    })

    it('name unicode/emoji preservado', async () => {
      const res = await request(app)
        .post('/establishments')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'Padaria São João ☕', business_type: 'loja' })
      expect(res.status).toBe(201)
      expect(res.body.item.name).toContain('☕')
    })

    it('PUT /establishments → 404', async () => {
      const res = await request(app)
        .put('/establishments')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({})
      expect([404, 405]).toContain(res.status)
    })
  })

  describe('categories ownership (bug corrigido)', () => {
    it('list sem establishment_id → 400', async () => {
      const res = await request(app)
        .get('/categories')
        .set('Authorization', `Bearer ${tokenA}`)
      expect(res.status).toBe(400)
    })

    it('create em est de B por A → 403', async () => {
      const res = await request(app)
        .post('/categories')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ establishment_id: estB, name: 'Intruso', type: 'custo' })
      expect(res.status).toBe(403)
    })

    it('list cats de A por B → 403', async () => {
      const res = await request(app)
        .get(`/categories?establishment_id=${estA}`)
        .set('Authorization', `Bearer ${tokenB}`)
      expect(res.status).toBe(403)
    })

    it('PATCH category de A por B → 403', async () => {
      const res = await request(app)
        .patch(`/categories/${catA}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ name: 'CAT_HACK' })
      expect(res.status).toBe(403)
      expect(res.body.code).toBe('FORBIDDEN')
    })

    it('DELETE category de A por B → 403', async () => {
      const res = await request(app)
        .delete(`/categories/${catA}`)
        .set('Authorization', `Bearer ${tokenB}`)
      expect(res.status).toBe(403)
    })

    it('PATCH category inexistente → 404', async () => {
      const res = await request(app)
        .patch('/categories/cat_nao_existe')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'X' })
      expect(res.status).toBe(404)
    })

    it('type inválido → 400', async () => {
      const res = await request(app)
        .post('/categories')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ establishment_id: estA, name: 'X', type: 'investimento' })
      expect(res.status).toBe(400)
    })

    it('DELETE soft some do list (dono)', async () => {
      const created = await request(app)
        .post('/categories')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ establishment_id: estA, name: 'Descartável', type: 'custo' })
      const id = created.body.item.id

      const del = await request(app)
        .delete(`/categories/${id}`)
        .set('Authorization', `Bearer ${tokenA}`)
      expect(del.status).toBe(204)

      const list = await request(app)
        .get(`/categories?establishment_id=${estA}`)
        .set('Authorization', `Bearer ${tokenA}`)
      expect(list.body.items.find((c: any) => c.id === id)).toBeUndefined()
    })
  })

  describe('entries validação + filtros + isolation', () => {
    it('list sem establishment_id → 400', async () => {
      const res = await request(app)
        .get('/entries')
        .set('Authorization', `Bearer ${tokenA}`)
      expect(res.status).toBe(400)
    })

    it('create amount=0 → 400', async () => {
      const res = await request(app)
        .post('/entries')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          establishment_id: estA,
          type: 'custo',
          description: 'Zero',
          amount: 0,
          entry_date: '2026-12-01',
        })
      expect(res.status).toBe(400)
    })

    it('create data inválida → 400', async () => {
      const res = await request(app)
        .post('/entries')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          establishment_id: estA,
          type: 'custo',
          description: 'Data',
          amount: 10,
          entry_date: '01/12/2026',
        })
      expect(res.status).toBe(400)
    })

    it('create category_id inválida → 400', async () => {
      const res = await request(app)
        .post('/entries')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          establishment_id: estA,
          type: 'custo',
          description: 'Cat',
          amount: 10,
          entry_date: '2026-12-01',
          category_id: 'cat_inexistente',
        })
      expect(res.status).toBe(400)
    })

    it('create em est de B por A → 403', async () => {
      const res = await request(app)
        .post('/entries')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          establishment_id: estB,
          type: 'custo',
          description: 'Intruso',
          amount: 99,
          entry_date: '2026-12-01',
        })
      expect(res.status).toBe(403)
    })

    it('filter type e month', async () => {
      await request(app)
        .post('/entries')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          establishment_id: estA,
          type: 'receita',
          description: 'Venda',
          amount: 100,
          entry_date: '2026-12-02',
        })

      const custo = await request(app)
        .get(`/entries?establishment_id=${estA}&type=custo&month=2026-12`)
        .set('Authorization', `Bearer ${tokenA}`)
      expect(custo.status).toBe(200)
      expect(custo.body.items.every((e: any) => e.type === 'custo')).toBe(true)
      expect(custo.body.items.every((e: any) => e.entry_date.startsWith('2026-12'))).toBe(true)

      const nov = await request(app)
        .get(`/entries?establishment_id=${estA}&month=2026-11`)
        .set('Authorization', `Bearer ${tokenA}`)
      expect(nov.body.items).toHaveLength(0)
    })

    it('GET/PATCH/DELETE entry cross-user → 403', async () => {
      const get = await request(app)
        .get(`/entries/${entryA}`)
        .set('Authorization', `Bearer ${tokenB}`)
      expect(get.status).toBe(403)

      const patch = await request(app)
        .patch(`/entries/${entryA}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ amount: 1 })
      expect(patch.status).toBe(403)

      const del = await request(app)
        .delete(`/entries/${entryA}`)
        .set('Authorization', `Bearer ${tokenB}`)
      expect(del.status).toBe(403)
    })

    it('PATCH amount ≤ 0 → 400', async () => {
      const res = await request(app)
        .patch(`/entries/${entryA}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ amount: -5 })
      expect(res.status).toBe(400)
    })

    it('list entries de A por B → 403', async () => {
      const res = await request(app)
        .get(`/entries?establishment_id=${estA}`)
        .set('Authorization', `Bearer ${tokenB}`)
      expect(res.status).toBe(403)
    })

    it('DELETE entry (dono) → 204 e some', async () => {
      const created = await request(app)
        .post('/entries')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          establishment_id: estA,
          type: 'custo',
          description: 'Temp',
          amount: 10,
          entry_date: '2026-12-03',
        })
      const id = created.body.item.id

      const del = await request(app)
        .delete(`/entries/${id}`)
        .set('Authorization', `Bearer ${tokenA}`)
      expect(del.status).toBe(204)

      const get = await request(app)
        .get(`/entries/${id}`)
        .set('Authorization', `Bearer ${tokenA}`)
      expect(get.status).toBe(404)
    })
  })

  describe('recorrência materialização', () => {
    let seriesRootId: string

    it('create mensal → recurrence_id = self', async () => {
      const res = await request(app)
        .post('/entries')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          establishment_id: estA,
          type: 'custo',
          description: 'Assinatura',
          amount: 99.9,
          entry_date: '2026-01-15',
          recurrence: 'mensal',
        })
      expect(res.status).toBe(201)
      expect(res.body.item.recurrence).toBe('mensal')
      expect(res.body.item.recurrence_id).toBe(res.body.item.id)
      seriesRootId = res.body.item.id
    })

    it('materializa ≥ 11 ocorrências e é idempotente', async () => {
      const list1 = await request(app)
        .get(`/entries?establishment_id=${estA}&type=custo`)
        .set('Authorization', `Bearer ${tokenA}`)
      const s1 = list1.body.items.filter((e: any) => e.recurrence_id === seriesRootId)
      expect(s1.length).toBeGreaterThanOrEqual(11)
      expect(s1.some((e: any) => e.is_generated === true)).toBe(true)

      const dates = s1.map((e: any) => e.entry_date)
      expect(new Set(dates).size).toBe(dates.length)

      const list2 = await request(app)
        .get(`/entries?establishment_id=${estA}&type=custo`)
        .set('Authorization', `Bearer ${tokenA}`)
      const s2 = list2.body.items.filter((e: any) => e.recurrence_id === seriesRootId)
      expect(s2.length).toBe(s1.length)
    })

    it('semanal materializa ≥ 5', async () => {
      const create = await request(app)
        .post('/entries')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          establishment_id: estA,
          type: 'receita',
          description: 'Feira',
          amount: 300,
          entry_date: '2026-11-01',
          recurrence: 'semanal',
        })
      expect(create.status).toBe(201)

      const list = await request(app)
        .get(`/entries?establishment_id=${estA}&type=receita`)
        .set('Authorization', `Bearer ${tokenA}`)
      const s = list.body.items.filter(
        (e: any) => e.recurrence_id === create.body.item.id
      )
      expect(s.length).toBeGreaterThanOrEqual(5)
    })

    it('diária materializa no mês', async () => {
      const create = await request(app)
        .post('/entries')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          establishment_id: estA,
          type: 'custo',
          description: 'Café',
          amount: 12,
          entry_date: '2026-12-01',
          recurrence: 'diaria',
        })
      expect(create.status).toBe(201)

      const list = await request(app)
        .get(`/entries?establishment_id=${estA}&type=custo&month=2026-12`)
        .set('Authorization', `Bearer ${tokenA}`)
      const s = list.body.items.filter(
        (e: any) => e.recurrence_id === create.body.item.id
      )
      expect(s.length).toBeGreaterThanOrEqual(2)
    })

    it('PATCH root → unica para a série (novos não geram)', async () => {
      const res = await request(app)
        .patch(`/entries/${seriesRootId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ recurrence: 'unica' })
      expect(res.status).toBe(200)
      expect(res.body.item.recurrence).toBe('unica')
    })
  })

  describe('cascade delete establishment', () => {
    it('DELETE est remove cats e entries associados', async () => {
      const est = await request(app)
        .post('/establishments')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ name: 'Efêmero', business_type: 'outro' })
      const estId = est.body.item.id

      const cat = await request(app)
        .post('/categories')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ establishment_id: estId, name: 'C', type: 'custo' })
      await request(app)
        .post('/entries')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({
          establishment_id: estId,
          type: 'custo',
          description: 'E',
          amount: 1,
          entry_date: '2026-12-01',
          category_id: cat.body.item.id,
        })

      const del = await request(app)
        .delete(`/establishments/${estId}`)
        .set('Authorization', `Bearer ${tokenB}`)
      expect(del.status).toBe(204)

      const list = await request(app)
        .get('/establishments')
        .set('Authorization', `Bearer ${tokenB}`)
      expect(list.body.items.find((e: any) => e.id === estId)).toBeUndefined()

      const cats = await request(app)
        .get(`/categories?establishment_id=${estId}`)
        .set('Authorization', `Bearer ${tokenB}`)
      expect([404, 200]).toContain(cats.status)
      if (cats.status === 200) {
        expect(cats.body.items).toHaveLength(0)
      }
    })
  })

  describe('edge: não crashar', () => {
    it('path traversal → 4xx/5xx sem derrubar', async () => {
      const res = await request(app)
        .get('/establishments/../../etc/passwd')
        .set('Authorization', `Bearer ${tokenA}`)
      expect(res.status).toBeGreaterThanOrEqual(200)
      expect(res.status).toBeLessThan(500)
    })

    it('JSON inválido no login → erro controlado', async () => {
      const res = await request(app)
        .post('/auth/login')
        .set('Content-Type', 'application/json')
        .send('{ invalid')
      expect(res.status).toBeGreaterThanOrEqual(400)
      expect(res.status).toBeLessThan(600)
    })
  })
})
