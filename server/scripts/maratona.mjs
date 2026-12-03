/**
 * Maratona de testes manuais da API CIFRA (server vivo em :3000).
 * Rodar: node maratona.mjs
 */
const BASE = process.env.BASE_URL || 'http://localhost:3000'
const results = []
let pass = 0
let fail = 0
let warn = 0

function log(ok, name, detail = '') {
  const status = ok === true ? 'PASS' : ok === 'warn' ? 'WARN' : 'FAIL'
  if (ok === true) pass++
  else if (ok === 'warn') warn++
  else fail++
  results.push({ status, name, detail })
  const mark = status === 'PASS' ? '✓' : status === 'WARN' ? '△' : '✗'
  console.log(`${mark} [${status}] ${name}${detail ? ` — ${detail}` : ''}`)
}

async function api(method, path, { token, body, query } = {}) {
  let url = BASE + path
  if (query) {
    const qs = new URLSearchParams(query).toString()
    if (qs) url += `?${qs}`
  }
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  let data = null
  const text = await res.text()
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { raw: text }
  }
  return { status: res.status, body: data }
}

function expect(cond, name, detail = '') {
  log(cond, name, detail)
}

function expectStatus(res, code, name) {
  expect(res.status === code, name, `got ${res.status} ${JSON.stringify(res.body)?.slice(0, 120)}`)
}

async function main() {
  const runId = Date.now()
  const emailA = `maratona_a_${runId}@cifra.dev`
  const emailB = `maratona_b_${runId}@cifra.dev`
  const password = 'SenhaForte123'

  // ── 1. HEALTH ──────────────────────────────────────────
  console.log('\n═══ 1. HEALTH ═══')
  const health = await api('GET', '/health')
  expectStatus(health, 200, 'GET /health → 200')
  expect(health.body?.ok === true, 'health.ok === true')
  expect(health.body?.supabaseConfigured === true, 'health.supabaseConfigured === true')

  // ── 2. AUTH ═══
  console.log('\n═══ 2. AUTH ═══')
  const regA = await api('POST', '/auth/register', {
    body: { name: 'Usuário A', email: emailA, password },
  })
  expectStatus(regA, 201, 'POST /auth/register A → 201')
  if (regA.body?.needsEmailConfirmation) {
    log(
      false,
      'register A retorna accessToken',
      'Confirm email ON no Supabase — desligar (Dashboard → Auth → Email) para maratona E2E ou usar NODE_ENV=test'
    )
  } else {
    expect(!!regA.body?.accessToken, 'register A retorna accessToken')
  }
  expect(regA.body?.user?.email === emailA, 'register A email correto')
  const tokenA = regA.body?.accessToken

  const regB = await api('POST', '/auth/register', {
    body: { name: 'Usuário B', email: emailB, password },
  })
  expectStatus(regB, 201, 'POST /auth/register B → 201')
  const tokenB = regB.body?.accessToken

  if (!tokenA || !tokenB) {
    console.log(
      '\n⚠️  Abortando resto da maratona: sem tokens (Confirm email ON).'
    )
    console.log(
      '    Opções: (1) Dashboard → Auth → Email → desligar Confirm email (grátis, sem SMTP); (2) rodar com NODE_ENV=test; (3) usar contas já confirmadas.\n'
    )
    console.log('\n══════════════════════════════')
    console.log(
      `RESULTADO: ${pass} PASS · ${fail} FAIL · ${warn} WARN · total ${pass + fail + warn}`
    )
    console.log('══════════════════════════════')
    process.exit(fail > 0 ? 1 : 0)
  }

  const regDup = await api('POST', '/auth/register', {
    body: { name: 'Dup', email: emailA, password },
  })
  expectStatus(regDup, 409, 'register email duplicado → 409')

  const regWeak = await api('POST', '/auth/register', {
    body: { name: 'Fraca', email: `weak_${runId}@cifra.dev`, password: '123' },
  })
  expectStatus(regWeak, 400, 'register senha < 6 → 400')

  const regMissing = await api('POST', '/auth/register', { body: { name: 'X' } })
  expectStatus(regMissing, 400, 'register campos faltando → 400')

  const loginOk = await api('POST', '/auth/login', {
    body: { email: emailA, password },
  })
  expectStatus(loginOk, 200, 'POST /auth/login OK → 200')
  expect(!!loginOk.body?.accessToken, 'login retorna accessToken')
  let tokenA2 = loginOk.body?.accessToken || tokenA

  const loginBad = await api('POST', '/auth/login', {
    body: { email: emailA, password: 'senhaErrada' },
  })
  expectStatus(loginBad, 401, 'login senha errada → 401')

  const loginMissing = await api('POST', '/auth/login', { body: { email: emailA } })
  expectStatus(loginMissing, 400, 'login sem senha → 400')

  const meOk = await api('GET', '/auth/me', { token: tokenA2 })
  expectStatus(meOk, 200, 'GET /auth/me → 200')
  expect(meOk.body?.user?.email === emailA, 'me.email correto')

  const meNoToken = await api('GET', '/auth/me')
  expectStatus(meNoToken, 401, 'GET /auth/me sem token → 401')

  const meBadToken = await api('GET', '/auth/me', { token: 'token.invalido' })
  expectStatus(meBadToken, 401, 'GET /auth/me token inválido → 401')

  const protectedOk = await api('GET', '/me/protected', { token: tokenA2 })
  expectStatus(protectedOk, 200, 'GET /me/protected → 200')
  expect(protectedOk.body?.auth?.userId === regA.body?.user?.id, 'protected.userId coerente')

  const refreshTokenA = regA.body?.refreshToken
  const logout = await api('POST', '/auth/logout', { token: tokenA2 })
  expectStatus(logout, 200, 'POST /auth/logout → 200')

  // Refresh revogado após logout (sessão derrubada no Supabase)
  if (refreshTokenA) {
    const refreshAfter = await api('POST', '/auth/refresh', {
      body: { refreshToken: refreshTokenA },
    })
    expect(
      refreshAfter.status === 401,
      'refresh do token A → 401 após logout (sessão revogada)',
      `got ${refreshAfter.status}`
    )
  }

  // Access JWT: Supabase derruba a sessão — getUser passa a rejeitar
  const meAfterLogout = await api('GET', '/auth/me', { token: tokenA2 })
  expect(
    meAfterLogout.status !== 200,
    'access antigo rejeitado após logout (sessão revogada)',
    `got ${meAfterLogout.status}`
  )

  // Re-login p/ resto da maratona (token anterior foi revogado)
  const reloginA = await api('POST', '/auth/login', {
    body: { email: emailA, password },
  })
  expectStatus(reloginA, 200, 're-login A após logout → 200')
  if (!reloginA.body?.accessToken) {
    console.log('\n⚠️  Abortando: re-login A falhou após logout.\n')
    return
  }
  tokenA2 = reloginA.body.accessToken

  // ── 3. ESTABLISHMENTS ═══
  console.log('\n═══ 3. ESTABLISHMENTS ═══')
  const estNoAuth = await api('GET', '/establishments')
  expectStatus(estNoAuth, 401, 'GET /establishments sem token → 401')

  const estA = await api('POST', '/establishments', {
    token: tokenA2,
    body: { name: 'Café Maratona', business_type: 'restaurante' },
  })
  expectStatus(estA, 201, 'POST /establishments A → 201')
  expect(estA.body?.item?.name === 'Café Maratona', 'est A name')
  expect(estA.body?.item?.owner_id === regA.body?.user?.id, 'est A owner_id')
  expect(estA.body?.item?.currency === 'BRL', 'est A currency BRL')
  const estAId = estA.body?.item?.id

  const estB = await api('POST', '/establishments', {
    token: tokenB,
    body: { name: 'Bar do B', business_type: 'bar' },
  })
  expectStatus(estB, 201, 'POST /establishments B → 201')
  const estBId = estB.body?.item?.id

  const estInvalid = await api('POST', '/establishments', {
    token: tokenA2,
    body: { name: '', business_type: 'invalido' },
  })
  expectStatus(estInvalid, 400, 'POST est name vazio → 400')

  const listA = await api('GET', '/establishments', { token: tokenA2 })
  expectStatus(listA, 200, 'GET /establishments A → 200')
  expect(
    Array.isArray(listA.body?.items) && listA.body.items.some((e) => e.id === estAId),
    'list A contém Café Maratona'
  )
  expect(
    !listA.body.items.some((e) => e.id === estBId),
    'list A NÃO contém estabelecimento de B'
  )

  const getA = await api('GET', `/establishments/${estAId}`, { token: tokenA2 })
  expectStatus(getA, 200, 'GET /establishments/:id (dono) → 200')

  const getCross = await api('GET', `/establishments/${estAId}`, { token: tokenB })
  expectStatus(getCross, 403, 'GET est de A com token B → 403')

  const get404 = await api('GET', '/establishments/est_nao_existe', { token: tokenA2 })
  expectStatus(get404, 404, 'GET est inexistente → 404')

  const patchA = await api('PATCH', `/establishments/${estAId}`, {
    token: tokenA2,
    body: { name: 'Café Maratona Premium', is_active: false },
  })
  expectStatus(patchA, 200, 'PATCH est A → 200')
  expect(patchA.body?.item?.name === 'Café Maratona Premium', 'patch name aplicado')
  expect(patchA.body?.item?.is_active === false, 'patch is_active=false')

  const patchCross = await api('PATCH', `/establishments/${estAId}`, {
    token: tokenB,
    body: { name: 'Hackeado' },
  })
  expectStatus(patchCross, 403, 'PATCH est A por B → 403')

  // ── 4. CATEGORIES ═══
  console.log('\n═══ 4. CATEGORIES ═══')
  const catNoEst = await api('GET', '/categories', { token: tokenA2 })
  expectStatus(catNoEst, 400, 'GET /categories sem establishment_id → 400')

  const catAluguel = await api('POST', '/categories', {
    token: tokenA2,
    body: {
      establishment_id: estAId,
      name: 'Aluguel',
      type: 'custo',
      color: '#E11D48',
      icon: 'home-outline',
    },
  })
  expectStatus(catAluguel, 201, 'POST category Aluguel → 201')
  const catAluguelId = catAluguel.body?.item?.id
  expect(catAluguel.body?.item?.type === 'custo', 'cat type custo')

  const catVendas = await api('POST', '/categories', {
    token: tokenA2,
    body: { establishment_id: estAId, name: 'Vendas', type: 'receita', color: '#059669' },
  })
  expectStatus(catVendas, 201, 'POST category Vendas → 201')
  const catVendasId = catVendas.body?.item?.id

  const catInval = await api('POST', '/categories', {
    token: tokenA2,
    body: { establishment_id: estAId, name: 'X', type: 'investimento' },
  })
  expectStatus(catInval, 400, 'POST category type inválido → 400')

  const catCross = await api('POST', '/categories', {
    token: tokenB,
    body: { establishment_id: estAId, name: 'Intruso', type: 'custo' },
  })
  expectStatus(catCross, 403, 'POST category em est de A por B → 403')

  const listCats = await api('GET', '/categories', {
    token: tokenA2,
    query: { establishment_id: estAId },
  })
  expectStatus(listCats, 200, 'GET /categories → 200')
  expect(
    (listCats.body?.items?.length ?? 0) >= 2,
    'list categories ≥ 2',
    `count=${listCats.body?.items?.length}`
  )

  const patchCat = await api('PATCH', `/categories/${catAluguelId}`, {
    token: tokenA2,
    body: { name: 'Aluguel do Ponto', sort_order: 1 },
  })
  expectStatus(patchCat, 200, 'PATCH category → 200')
  expect(patchCat.body?.item?.name === 'Aluguel do Ponto', 'patch cat name')

  // ownership em categories update — se 200 p/ B, é bug de autorização
  const patchCatCross = await api('PATCH', `/categories/${catAluguelId}`, {
    token: tokenB,
    body: { name: 'CAT_HACK' },
  })
  if (patchCatCross.status === 200) {
    log(
      false,
      'PATCH category por usuário B deve ser 403',
      `got 200 — BUG: categories.update não valida dono do establishment`
    )
    // restaurar
    await api('PATCH', `/categories/${catAluguelId}`, {
      token: tokenA2,
      body: { name: 'Aluguel do Ponto' },
    })
  } else {
    expectStatus(patchCatCross, 403, 'PATCH category por B → 403')
  }

  const delCatCross = await api('DELETE', `/categories/${catVendasId}`, { token: tokenB })
  if (delCatCross.status === 204 || delCatCross.status === 200) {
    log(
      false,
      'DELETE category por usuário B deve ser 403/404',
      `got ${delCatCross.status} — BUG: categories.remove não valida dono`
    )
  } else {
    expect(
      delCatCross.status === 403 || delCatCross.status === 404,
      'DELETE category por B → 403/404',
      `got ${delCatCross.status}`
    )
  }

  // ── 5. ENTRIES — CRUD + filtros ┐══
  console.log('\n═══ 5. ENTRIES — CRUD + filtros ═══')
  const entNoEst = await api('GET', '/entries', { token: tokenA2 })
  expectStatus(entNoEst, 400, 'GET /entries sem establishment_id → 400')

  const entAluguel = await api('POST', '/entries', {
    token: tokenA2,
    body: {
      establishment_id: estAId,
      type: 'custo',
      description: 'Aluguel dezembro',
      amount: 2500,
      entry_date: '2026-12-01',
      category_id: catAluguelId,
      status: 'pago',
      payment_method: 'pix',
      notes: 'Fixo mensal',
    },
  })
  expectStatus(entAluguel, 201, 'POST entry custo → 201')
  const entAluguelId = entAluguel.body?.item?.id
  expect(entAluguel.body?.item?.amount === 2500, 'entry amount 2500')
  expect(entAluguel.body?.item?.recurrence === 'unica', 'default recurrence unica')
  expect(entAluguel.body?.item?.status === 'pago', 'default status pago')

  const entReceita = await api('POST', '/entries', {
    token: tokenA2,
    body: {
      establishment_id: estAId,
      type: 'receita',
      description: 'Venda balcão',
      amount: 480.5,
      entry_date: '2026-12-02',
      category_id: catVendasId,
      status: 'pago',
      payment_method: 'dinheiro',
    },
  })
  expectStatus(entReceita, 201, 'POST entry receita → 201')
  const entReceitaId = entReceita.body?.item?.id

  const entZero = await api('POST', '/entries', {
    token: tokenA2,
    body: {
      establishment_id: estAId,
      type: 'custo',
      description: 'Zero',
      amount: 0,
      entry_date: '2026-12-01',
    },
  })
  expectStatus(entZero, 400, 'POST entry amount=0 → 400')

  const entBadDate = await api('POST', '/entries', {
    token: tokenA2,
    body: {
      establishment_id: estAId,
      type: 'custo',
      description: 'Data',
      amount: 10,
      entry_date: '01/12/2026',
    },
  })
  expectStatus(entBadDate, 400, 'POST entry data inválida → 400')

  const entBadCat = await api('POST', '/entries', {
    token: tokenA2,
    body: {
      establishment_id: estAId,
      type: 'custo',
      description: 'Cat errada',
      amount: 10,
      entry_date: '2026-12-01',
      category_id: 'cat_inexistente',
    },
  })
  expectStatus(entBadCat, 400, 'POST entry category_id inválida → 400')

  const entCross = await api('POST', '/entries', {
    token: tokenB,
    body: {
      establishment_id: estAId,
      type: 'custo',
      description: 'Intruso',
      amount: 99,
      entry_date: '2026-12-01',
    },
  })
  expectStatus(entCross, 403, 'POST entry em est de A por B → 403')

  const listEntries = await api('GET', '/entries', {
    token: tokenA2,
    query: { establishment_id: estAId },
  })
  expectStatus(listEntries, 200, 'GET /entries → 200')
  expect((listEntries.body?.items?.length ?? 0) >= 2, 'entries ≥ 2')

  const listTipoCusto = await api('GET', '/entries', {
    token: tokenA2,
    query: { establishment_id: estAId, type: 'custo' },
  })
  expectStatus(listTipoCusto, 200, 'filter type=custo → 200')
  expect(
    (listTipoCusto.body?.items ?? []).every((e) => e.type === 'custo'),
    'filter custo só retorna custos'
  )

  const listTipoReceita = await api('GET', '/entries', {
    token: tokenA2,
    query: { establishment_id: estAId, type: 'receita' },
  })
  expect(
    (listTipoReceita.body?.items ?? []).length >= 1 &&
      (listTipoReceita.body.items ?? []).every((e) => e.type === 'receita'),
    'filter receita só retorna receitas'
  )

  const listMes = await api('GET', '/entries', {
    token: tokenA2,
    query: { establishment_id: estAId, month: '2026-12' },
  })
  expect(
    (listMes.body?.items ?? []).every((e) => e.entry_date.startsWith('2026-12')),
    'filter month=2026-12'
  )

  const listMesErrado = await api('GET', '/entries', {
    token: tokenA2,
    query: { establishment_id: estAId, month: '2026-11' },
  })
  expect(
    (listMesErrado.body?.items ?? []).length === 0,
    'filter month=2026-11 → vazio (só dez)'
  )

  const getEnt = await api('GET', `/entries/${entAluguelId}`, { token: tokenA2 })
  expectStatus(getEnt, 200, 'GET entry by id → 200')
  expect(getEnt.body?.item?.description === 'Aluguel dezembro', 'get entry description')

  const getEntCross = await api('GET', `/entries/${entAluguelId}`, { token: tokenB })
  expectStatus(getEntCross, 403, 'GET entry de A por B → 403')

  const patchEnt = await api('PATCH', `/entries/${entAluguelId}`, {
    token: tokenA2,
    body: { amount: 2750, status: 'pendente', notes: 'reajuste' },
  })
  expectStatus(patchEnt, 200, 'PATCH entry → 200')
  expect(patchEnt.body?.item?.amount === 2750, 'patch amount 2750')
  expect(patchEnt.body?.item?.status === 'pendente', 'patch status pendente')

  const patchEntZero = await api('PATCH', `/entries/${entAluguelId}`, {
    token: tokenA2,
    body: { amount: -5 },
  })
  // update aceita abs → vira 5; se 400 também ok
  expect(
    patchEntZero.status === 200 || patchEntZero.status === 400,
    'PATCH amount negativo tratado (abs ou 400)',
    `got ${patchEntZero.status}`
  )
  if (patchEntZero.status === 200) {
    expect(patchEntZero.body?.item?.amount === 5, 'amount negativo → abs 5')
  }

  const patchEntCross = await api('PATCH', `/entries/${entReceitaId}`, {
    token: tokenB,
    body: { amount: 1 },
  })
  expectStatus(patchEntCross, 403, 'PATCH entry por B → 403')

  // ── 6. RECORRÊNCIA ═══
  console.log('\n═══ 6. RECORRÊNCIA ═══')
  // root no passado para materializar várias ocorrências até hoje
  const entMensal = await api('POST', '/entries', {
    token: tokenA2,
    body: {
      establishment_id: estAId,
      type: 'custo',
      description: 'Assinatura software',
      amount: 99.9,
      entry_date: '2026-01-15',
      recurrence: 'mensal',
      status: 'pago',
      payment_method: 'cartao',
    },
  })
  expectStatus(entMensal, 201, 'POST entry mensal → 201')
  expect(entMensal.body?.item?.recurrence === 'mensal', 'recurrence mensal')
  expect(entMensal.body?.item?.recurrence_id === entMensal.body?.item?.id, 'recurrence_id = self')
  const entMensalId = entMensal.body?.item?.id

  const listAfterMensal = await api('GET', '/entries', {
    token: tokenA2,
    query: { establishment_id: estAId, type: 'custo' },
  })
  const mensalSeries = (listAfterMensal.body?.items ?? []).filter(
    (e) => e.recurrence_id === entMensalId
  )
  // jan → dez 2026 = 12 ocorrências (root + 11 geradas) até hoje (dez)
  expect(
    mensalSeries.length >= 11,
    'recorrência mensal materializou ≥ 11 ocorrências',
    `count=${mensalSeries.length}`
  )
  expect(
    mensalSeries.some((e) => e.is_generated === true),
    'alguma ocorrência is_generated=true'
  )
  expect(
    mensalSeries.every((e) => e.recurrence === 'mensal'),
    'série toda recurrence=mensal'
  )

  // idempotência: list de novo não duplica
  const listAgain = await api('GET', '/entries', {
    token: tokenA2,
    query: { establishment_id: estAId, type: 'custo' },
  })
  const mensalSeries2 = (listAgain.body?.items ?? []).filter(
    (e) => e.recurrence_id === entMensalId
  )
  expect(
    mensalSeries2.length === mensalSeries.length,
    'generateRecurring idempotente (sem duplicar)',
    `antes=${mensalSeries.length} depois=${mensalSeries2.length}`
  )

  // datas únicas na série
  const dates = mensalSeries.map((e) => e.entry_date)
  expect(new Set(dates).size === dates.length, 'série mensal sem datas duplicadas')

  // semanal
  const entSemanal = await api('POST', '/entries', {
    token: tokenA2,
    body: {
      establishment_id: estAId,
      type: 'receita',
      description: 'Feira semanal',
      amount: 300,
      entry_date: '2026-11-01',
      recurrence: 'semanal',
    },
  })
  expectStatus(entSemanal, 201, 'POST entry semanal → 201')
  const listSem = await api('GET', '/entries', {
    token: tokenA2,
    query: { establishment_id: estAId, type: 'receita' },
  })
  const semSeries = (listSem.body?.items ?? []).filter(
    (e) => e.recurrence_id === entSemanal.body?.item?.id
  )
  expect(semSeries.length >= 5, 'série semanal ≥ 5', `count=${semSeries.length}`)

  // diária (curto para não estourar)
  const entDiaria = await api('POST', '/entries', {
    token: tokenA2,
    body: {
      establishment_id: estAId,
      type: 'custo',
      description: 'Café diário',
      amount: 12,
      entry_date: '2026-12-01',
      recurrence: 'diaria',
    },
  })
  expectStatus(entDiaria, 201, 'POST entry diária → 201')
  const listDia = await api('GET', '/entries', {
    token: tokenA2,
    query: { establishment_id: estAId, type: 'custo', month: '2026-12' },
  })
  const diaSeries = (listDia.body?.items ?? []).filter(
    (e) => e.recurrence_id === entDiaria.body?.item?.id
  )
  expect(diaSeries.length >= 2, 'série diária dez ≥ 2', `count=${diaSeries.length}`)

  // parar série: root → unica (não gera mais a partir do patch; antigas permanecem)
  const stopSerie = await api('PATCH', `/entries/${entMensalId}`, {
    token: tokenA2,
    body: { recurrence: 'unica' },
  })
  expectStatus(stopSerie, 200, 'PATCH recurrence→unica (parar série) → 200')
  expect(stopSerie.body?.item?.recurrence === 'unica', 'root agora unica')

  // ── 7. CASCADE / DELETE ═══
  console.log('\n═══ 7. DELETE + CASCADE ═══')
  const delEntry = await api('DELETE', `/entries/${entReceitaId}`, { token: tokenA2 })
  expectStatus(delEntry, 204, 'DELETE entry → 204')
  const getDel = await api('GET', `/entries/${entReceitaId}`, { token: tokenA2 })
  expectStatus(getDel, 404, 'GET entry deletada → 404')

  const delEntryCross = await api('DELETE', `/entries/${entAluguelId}`, { token: tokenB })
  expectStatus(delEntryCross, 403, 'DELETE entry por B → 403')

  // soft delete categoria
  const delCat = await api('DELETE', `/categories/${catAluguelId}`, { token: tokenA2 })
  expectStatus(delCat, 204, 'DELETE category (soft) → 204')
  const listCatsAfter = await api('GET', '/categories', {
    token: tokenA2,
    query: { establishment_id: estAId },
  })
  expect(
    !(listCatsAfter.body?.items ?? []).some((c) => c.id === catAluguelId),
    'categoria soft-removida some do list'
  )

  // cascade: apagar est B e sumir com dados
  const catB = await api('POST', '/categories', {
    token: tokenB,
    body: { establishment_id: estBId, name: 'Cerveja', type: 'custo' },
  })
  const entB = await api('POST', '/entries', {
    token: tokenB,
    body: {
      establishment_id: estBId,
      type: 'custo',
      description: 'Estoque',
      amount: 100,
      entry_date: '2026-12-01',
      category_id: catB.body?.item?.id,
    },
  })
  expectStatus(catB, 201, 'setup cat em est B')
  expectStatus(entB, 201, 'setup entry em est B')

  const delEstB = await api('DELETE', `/establishments/${estBId}`, { token: tokenB })
  expectStatus(delEstB, 204, 'DELETE establishment B → 204')
  const listBAfter = await api('GET', '/establishments', { token: tokenB })
  expect(
    !(listBAfter.body?.items ?? []).some((e) => e.id === estBId),
    'est B removido do list'
  )
  const listCatsB = await api('GET', '/categories', {
    token: tokenB,
    query: { establishment_id: estBId },
  })
  // após cascade, est não existe → 404 no assertOwner
  expect(
    listCatsB.status === 404 || (listCatsB.body?.items ?? []).length === 0,
    'categorias do est B cascade/404',
    `got ${listCatsB.status}`
  )

  const delEstCross = await api('DELETE', `/establishments/${estAId}`, { token: tokenB })
  expectStatus(delEstCross, 403, 'DELETE est A por B → 403')

  // ── 8. CASOS-LIMITE / EDGE ═══
  console.log('\n═══ 8. EDGE CASES ═══')
  const pathTrav = await api('GET', '/establishments/../../etc/passwd', { token: tokenA2 })
  expect(
    pathTrav.status >= 200 && pathTrav.status < 500,
    'path traversal não derruba server',
    `got ${pathTrav.status}`
  )

  const methodBad = await api('PUT', '/establishments', { token: tokenA2, body: {} })
  expect(
    methodBad.status === 404 || methodBad.status === 405,
    'PUT /establishments → 404/405',
    `got ${methodBad.status}`
  )

  const badJson = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{ invalid json',
  })
  expect(
    badJson.status === 400 || badJson.status === 500,
    'JSON inválido não crasha (400/500)',
    `got ${badJson.status}`
  )

  const hugeAmount = await api('POST', '/entries', {
    token: tokenA2,
    body: {
      establishment_id: estAId,
      type: 'custo',
      description: 'Teto',
      amount: 999999999999.99,
      entry_date: '2026-12-03',
    },
  })
  expect(
    hugeAmount.status === 201 || hugeAmount.status === 400,
    'amount gigante tratado',
    `got ${hugeAmount.status}`
  )

  const unicode = await api('POST', '/establishments', {
    token: tokenA2,
    body: { name: 'Padaria São João ☕ 🥐', business_type: 'loja' },
  })
  expectStatus(unicode, 201, 'nome com unicode/emoji → 201')
  expect(
    unicode.body?.item?.name.includes('☕'),
    'unicode preservado no name'
  )

  const spaces = await api('POST', '/establishments', {
    token: tokenA2,
    body: { name: '   Margem com espaços   ', business_type: 'outro' },
  })
  expectStatus(spaces, 201, 'name com espaços → 201 (trim)')
  expect(
    spaces.body?.item?.name === 'Margem com espaços',
    'name trim aplicado',
    JSON.stringify(spaces.body?.item?.name)
  )

  const invalidType = await api('POST', '/establishments', {
    token: tokenA2,
    body: { name: 'X', business_type: 'pirataria' },
  })
  expectStatus(invalidType, 400, 'business_type inválido → 400')

  const crossListCats = await api('GET', '/categories', {
    token: tokenB,
    query: { establishment_id: estAId },
  })
  expectStatus(crossListCats, 403, 'list cats de A por B → 403')

  const crossListEntries = await api('GET', '/entries', {
    token: tokenB,
    query: { establishment_id: estAId },
  })
  expectStatus(crossListEntries, 403, 'list entries de A por B → 403')

  // ── 9. RESUMO FINANCEIRO (via entries list) ┐══
  console.log('\n═══ 9. SANITY SALDO (derivado de entries) ═══')
  const allDec = await api('GET', '/entries', {
    token: tokenA2,
    query: { establishment_id: estAId, month: '2026-12', status: 'pago' },
  })
  const items = allDec.body?.items ?? []
  const receitas = items.filter((e) => e.type === 'receita').reduce((s, e) => s + e.amount, 0)
  const custos = items.filter((e) => e.type === 'custo').reduce((s, e) => s + e.amount, 0)
  const saldo = receitas - custos
  expect(items.length > 0, 'há entries pagos em dez', `n=${items.length}`)
  console.log(`   → dez/2026 pago: receitas=${receitas.toFixed(2)} custos=${custos.toFixed(2)} saldo=${saldo.toFixed(2)}`)
  expect(Number.isFinite(saldo), 'saldo numérico')

  // ── RESUMO ─────────────────────────────────────────────
  console.log('\n══════════════════════════════')
  console.log(`RESULTADO: ${pass} PASS · ${fail} FAIL · ${warn} WARN · total ${pass + fail + warn}`)
  console.log('══════════════════════════════')
  if (fail > 0) {
    console.log('\nFalhas:')
    for (const r of results.filter((x) => x.status === 'FAIL')) {
      console.log(`  ✗ ${r.name}${r.detail ? ` — ${r.detail}` : ''}`)
    }
  }
  if (warn > 0) {
    console.log('\nWarnings:')
    for (const r of results.filter((x) => x.status === 'WARN')) {
      console.log(`  △ ${r.name}${r.detail ? ` — ${r.detail}` : ''}`)
    }
  }
  process.exit(fail > 0 ? 1 : 0)
}

main().catch((err) => {
  console.error('ERRO FATAL na maratona:', err)
  process.exit(2)
})
