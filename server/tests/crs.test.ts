import request from 'supertest'
import app from '../src/app'
import { resetMemoryStores } from '../src/shared/memoryStore'

describe('CRs: establishments, categories, entries', () => {
  let token: string
  let establishmentId: string
  let categoryId: string
  let entryId: string
  const email = `cr_${Date.now()}@cifra.dev`
  const password = 'Senha123'

  beforeAll(async () => {
    resetMemoryStores()
    const res = await request(app).post('/auth/register').send({
      name: 'CR Teste',
      email,
      password,
    })
    token = res.body.accessToken
  })

  it('POST /establishments cria estabelecimento', async () => {
    const res = await request(app)
      .post('/establishments')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Café da Esquina', business_type: 'restaurante' })

    expect(res.status).toBe(201)
    expect(res.body.item.name).toBe('Café da Esquina')
    establishmentId = res.body.item.id
  })

  it('GET /establishments lista os do usuário', async () => {
    const res = await request(app)
      .get('/establishments')
      .set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(200)
    expect(res.body.items.length).toBeGreaterThanOrEqual(1)
  })

  it('POST /categories cria categoria', async () => {
    const res = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({
        establishment_id: establishmentId,
        name: 'Aluguel',
        type: 'custo',
        color: '#E11D48',
      })

    expect(res.status).toBe(201)
    expect(res.body.item.type).toBe('custo')
    categoryId = res.body.item.id
  })

  it('GET /categories lista por establishment', async () => {
    const res = await request(app)
      .get(`/categories?establishment_id=${establishmentId}`)
      .set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(200)
    expect(res.body.items.length).toBeGreaterThanOrEqual(1)
  })

  it('POST /entries cria lançamento válido', async () => {
    const res = await request(app)
      .post('/entries')
      .set('Authorization', `Bearer ${token}`)
      .send({
        establishment_id: establishmentId,
        type: 'custo',
        description: 'Aluguel do ponto',
        amount: 2500,
        entry_date: '2026-12-01',
        category_id: categoryId,
        status: 'pago',
      })

    expect(res.status).toBe(201)
    expect(res.body.item.amount).toBe(2500)
    entryId = res.body.item.id
  })

  it('POST /entries rejeita valor <= 0', async () => {
    const res = await request(app)
      .post('/entries')
      .set('Authorization', `Bearer ${token}`)
      .send({
        establishment_id: establishmentId,
        type: 'receita',
        description: 'Inválido',
        amount: 0,
        entry_date: '2026-12-01',
      })

    expect(res.status).toBe(400)
  })

  it('GET /entries filtra por type e month', async () => {
    const res = await request(app)
      .get(
        `/entries?establishment_id=${establishmentId}&type=custo&month=2026-12`
      )
      .set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(200)
    expect(res.body.items.length).toBeGreaterThanOrEqual(1)
    expect(res.body.items.every((e: any) => e.type === 'custo')).toBe(true)
  })

  it('PATCH /entries atualiza', async () => {
    const res = await request(app)
      .patch(`/entries/${entryId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 2750, status: 'pendente' })

    expect(res.status).toBe(200)
    expect(res.body.item.amount).toBe(2750)
    expect(res.body.item.status).toBe('pendente')
  })

  it('DELETE /entries remove', async () => {
    const res = await request(app)
      .delete(`/entries/${entryId}`)
      .set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(204)

    const list = await request(app)
      .get(`/entries?establishment_id=${establishmentId}`)
      .set('Authorization', `Bearer ${token}`)
    expect(list.body.items.find((e: any) => e.id === entryId)).toBeUndefined()
  })

  it('rotas exigem token', async () => {
    const res = await request(app).get('/establishments')
    expect(res.status).toBe(401)
  })

  it('recorrência mensal materializa o mês atual', async () => {
    const now = new Date()
    const y = now.getFullYear()
    const m = String(now.getMonth() + 1).padStart(2, '0')
    // raiz no mês anterior (dia 15)
    const prev = new Date(y, now.getMonth() - 1, 15)
    const prevKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}-15`

    const createRes = await request(app)
      .post('/entries')
      .set('Authorization', `Bearer ${token}`)
      .send({
        establishment_id: establishmentId,
        type: 'custo',
        description: 'Internet recorrente',
        amount: 120,
        entry_date: prevKey,
        category_id: categoryId,
        recurrence: 'mensal',
        status: 'pago',
      })
    expect(createRes.status).toBe(201)
    expect(createRes.body.item.recurrence_id).toBe(createRes.body.item.id)

    const list = await request(app)
      .get(`/entries?establishment_id=${establishmentId}&month=${y}-${m}`)
      .set('Authorization', `Bearer ${token}`)

    expect(list.status).toBe(200)
    const gens = list.body.items.filter(
      (e: any) => e.description === 'Internet recorrente'
    )
    expect(gens.length).toBeGreaterThanOrEqual(1)
    expect(gens.some((e: any) => e.is_generated === true)).toBe(true)

    // idempotente
    const list2 = await request(app)
      .get(`/entries?establishment_id=${establishmentId}&month=${y}-${m}`)
      .set('Authorization', `Bearer ${token}`)
    const gens2 = list2.body.items.filter(
      (e: any) => e.description === 'Internet recorrente'
    )
    expect(gens2.length).toBe(gens.length)
  })
})
