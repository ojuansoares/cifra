import request from 'supertest'
import app from '../src/app'
import { authService } from '../src/modules/auth/auth.service'

describe('auth + requireAuth (JWT)', () => {
  const email = `test_${Date.now()}@cifra.dev`
  const password = 'Senha123'

  it('POST /health responde ok', async () => {
    const res = await request(app).get('/health')
    expect(res.status).toBe(200)
    expect(res.body.ok).toBe(true)
  })

  it('POST /auth/register cria conta e retorna JWT', async () => {
    const res = await request(app).post('/auth/register').send({
      name: 'Ana Teste',
      email,
      password,
    })
    expect(res.status).toBe(201)
    expect(res.body.accessToken).toBeTruthy()
    expect(res.body.user.email).toBe(email)
  })

  it('POST /auth/login retorna JWT válido', async () => {
    const res = await request(app).post('/auth/login').send({ email, password })
    expect(res.status).toBe(200)
    expect(res.body.accessToken).toBeTruthy()
  })

  it('GET /auth/me com token válido retorna usuário', async () => {
    const login = await request(app).post('/auth/login').send({ email, password })
    const token = login.body.accessToken as string

    const res = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(200)
    expect(res.body.user.email).toBe(email)
  })

  it('GET /auth/me sem token retorna 401', async () => {
    const res = await request(app).get('/auth/me')
    expect(res.status).toBe(401)
  })

  it('GET /auth/me com token inválido retorna 401', async () => {
    const res = await request(app)
      .get('/auth/me')
      .set('Authorization', 'Bearer token_inventado')
    expect(res.status).toBe(401)
  })

  it('authService.me lança 404 para usuário inexistente', async () => {
    await expect(authService.me('nao_existe')).rejects.toMatchObject({
      statusCode: 404,
    })
  })

  it('POST /auth/forgot-password responde 200 com message uniforme', async () => {
    const res = await request(app)
      .post('/auth/forgot-password')
      .send({ email })
    expect(res.status).toBe(200)
    expect(typeof res.body.message).toBe('string')
    expect(res.body.message.length).toBeGreaterThan(0)
  })

  it('POST /auth/forgot-password sem email → 400', async () => {
    const res = await request(app).post('/auth/forgot-password').send({})
    expect(res.status).toBe(400)
  })

  it('POST /auth/resend-confirmation responde 200 com message uniforme', async () => {
    const res = await request(app)
      .post('/auth/resend-confirmation')
      .send({ email })
    expect(res.status).toBe(200)
    expect(typeof res.body.message).toBe('string')
  })

  it('POST /auth/resend-confirmation sem email → 400', async () => {
    const res = await request(app).post('/auth/resend-confirmation').send({})
    expect(res.status).toBe(400)
  })

  it('POST /auth/refresh troca refreshToken por nova sessão', async () => {
    const login = await request(app).post('/auth/login').send({ email, password })
    const refreshToken = login.body.refreshToken as string
    expect(refreshToken).toBeTruthy()

    const res = await request(app).post('/auth/refresh').send({ refreshToken })
    expect(res.status).toBe(200)
    expect(res.body.accessToken).toBeTruthy()
    expect(res.body.refreshToken).toBeTruthy()
    expect(res.body.user.email).toBe(email)

    const me = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${res.body.accessToken}`)
    expect(me.status).toBe(200)
  })

  it('POST /auth/refresh sem refreshToken → 400', async () => {
    const res = await request(app).post('/auth/refresh').send({})
    expect(res.status).toBe(400)
  })

  it('POST /auth/refresh com token inválido → 401', async () => {
    const res = await request(app)
      .post('/auth/refresh')
      .send({ refreshToken: 'refresh_inventado' })
    expect(res.status).toBe(401)
  })
})
