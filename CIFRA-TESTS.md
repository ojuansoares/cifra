# CIFRA — Catálogo de casos de teste

> Maratona manual (server vivo) + suítes Jest automáticas (`server/tests/`).
> Última maratona: **2026-12-03** — **116 PASS · 0 FAIL · 0 WARN** (logout revoga sessão Supabase).
> Jest: **67** server · **23** mobile.

---

## Como rodar

```bash
# Automático (CI + local) — casos principais portados para Jest
cd server && npm test

# Maratona E2E (~114 asserções) contra server vivo em :3000
cd server
npm run dev              # terminal 1
npm run test:maratona    # terminal 2 — scripts/maratona.mjs
```

**Principais automizados em** `server/tests/maratona.test.ts` (+ suites `auth`, `crs`, `AppError`).
Resto da maratona (edges, unicode, cascade detalhado) coberto pelo script E2E.

---

## 1. Health

| # | Caso | Esperado | Jest |
|---|---|---|---|
| 1.1 | `GET /health` | 200, `ok:true`, `supabaseConfigured:true` | ✅ `auth.test.ts` |

## 2. Auth

| # | Caso | Esperado | Jest |
|---|---|---|---|
| 2.1 | Register completo | 201 + `accessToken` + `user` | ✅ |
| 2.2 | Register email duplicado | 409 CONFLICT | ✅ |
| 2.3 | Register senha &lt; 6 | 400 VALIDATION | ✅ |
| 2.4 | Register campos faltando | 400 VALIDATION | ✅ |
| 2.5 | Login OK | 200 + token | ✅ |
| 2.6 | Login senha errada | 401 UNAUTHORIZED | ✅ |
| 2.7 | Login sem senha | 400 | ✅ |
| 2.8 | `GET /auth/me` com token | 200 + user | ✅ |
| 2.9 | `GET /auth/me` sem token | 401 | ✅ |
| 2.10 | `GET /auth/me` token inválido | 401 | ✅ |
| 2.11 | `GET /me/protected` | 200 + payload JWT | ✅ |
| 2.12 | `POST /auth/logout` | 200 + revoga sessão Supabase | ✅ |
| 2.13 | Refresh/access após logout | 401 (sessão revogada). Re-login funciona | ✅ E2E |
| 2.14 | `POST /auth/forgot-password` | 200 + message uniforme | ✅ novo |
| 2.15 | `POST /auth/resend-confirmation` | 200 + message uniforme | ✅ novo |
| 2.16 | Register com Confirm email ON | 201 + `needsEmailConfirmation` + `accessToken:null` | ⚠️ só se ON (hoje OFF) |
| 2.17 | `POST /auth/refresh` | 200 + nova sessão; `/auth/me` aceita access novo | ✅ |
| 2.18 | `POST /auth/refresh` sem token | 400 | ✅ |
| 2.19 | `POST /auth/refresh` token inválido | 401 | ✅ |

## 3. Establishments (multi-tenant)

| # | Caso | Esperado | Jest |
|---|---|---|---|
| 3.1 | List sem token | 401 | ✅ |
| 3.2 | Create | 201, `owner_id`, `currency=BRL`, `is_active` | ✅ |
| 3.3 | Create name vazio / type inválido | 400 | ✅ |
| 3.4 | List isolado por usuário | A não vê est de B | ✅ |
| 3.5 | GET by id (dono) | 200 | ✅ |
| 3.6 | GET cross-user | 403 FORBIDDEN | ✅ |
| 3.7 | GET inexistente | 404 | ✅ |
| 3.8 | PATCH (dono) | 200 + campos | ✅ |
| 3.9 | PATCH cross-user | 403 | ✅ |
| 3.10 | DELETE cross-user | 403 | ✅ |
| 3.11 | DELETE (dono) + cascade cats/entries | 204; sumiram | ✅ |
| 3.12 | Nome unicode/emoji | 201 preservado | ✅ |
| 3.13 | Nome com espaços | trim | ✅ |
| 3.14 | `PUT /establishments` | 404/405 | ✅ |

## 4. Categories

| # | Caso | Esperado | Jest |
|---|---|---|---|
| 4.1 | List sem `establishment_id` | 400 | ✅ |
| 4.2 | Create custo/receita | 201 | ✅ |
| 4.3 | Create type inválido | 400 | ✅ |
| 4.4 | Create em est de outro user | 403 | ✅ |
| 4.5 | List em est de outro | 403 | ✅ |
| 4.6 | PATCH (dono) | 200 | ✅ |
| 4.7 | **PATCH cross-user** | **403** — *bug encontrado 2026-12-03, corrigido* | ✅ |
| 4.8 | **DELETE cross-user** | **403/404** — *bug encontrado, corrigido* | ✅ |
| 4.9 | DELETE soft (dono) | 204; some do list | ✅ |
| 4.10 | DELETE category inexistente | 404 | ✅ |

## 5. Entries — CRUD + filtros

| # | Caso | Esperado | Jest |
|---|---|---|---|
| 5.1 | List sem `establishment_id` | 400 | ✅ |
| 5.2 | Create custo/receita | 201; defaults `unica`/`pago` | ✅ |
| 5.3 | Create `amount=0` | 400 | ✅ |
| 5.4 | Create data `dd/mm/yyyy` | 400 | ✅ |
| 5.5 | Create `category_id` inválida | 400 | ✅ |
| 5.6 | Create em est de outro | 403 | ✅ |
| 5.7 | List | 200 + itens | ✅ |
| 5.8 | Filter `type=custo` / `receita` | só aquele tipo | ✅ |
| 5.9 | Filter `month=YYYY-MM` | só mês; mês vazio → `[]` | ✅ |
| 5.10 | GET by id (dono) | 200 | ✅ |
| 5.11 | GET cross-user | 403 | ✅ |
| 5.12 | PATCH amount/status | 200 | ✅ |
| 5.13 | PATCH amount ≤ 0 | 400 | ✅ |
| 5.14 | PATCH/DELETE cross-user | 403 | ✅ |
| 5.15 | DELETE (dono) | 204; GET → 404 | ✅ |

## 6. Recorrência (extraordinário)

| # | Caso | Esperado | Jest |
|---|---|---|---|
| 6.1 | Create mensal no passado | 201; `recurrence_id = id` | ✅ |
| 6.2 | List materializa ≥ 11 ocorrências (jan→dez) | `is_generated=true` | ✅ |
| 6.3 | Idempotência (2º list) | mesma contagem, sem duplicar | ✅ |
| 6.4 | Datas únicas na série | sem duplicatas | ✅ |
| 6.5 | Série semanal | ≥ 5 ocorrências | ✅ |
| 6.6 | Série diária (dez) | ≥ 2 no mês | ✅ |
| 6.7 | PATCH root → `unica` (parar série) | 200; root `unica` | ✅ |

## 7. Edge cases

| # | Caso | Esperado | Jest |
|---|---|---|---|
| 7.1 | Path traversal `/../etc/passwd` | 404, sem crash | ✅ |
| 7.2 | JSON inválido no body | 400/500, sem crash | ✅ |
| 7.3 | Amount gigante | 201/400 | ✅ |
| 7.4 | Validação `business_type` inválido | 400 | ✅ |

---

## Bugs encontrados na maratona

| Data | Bug | Status |
|---|---|---|
| 2026-12-03 | `categories.update` / `remove` sem `assertOwner` (cross-user 200/204) | ✅ Corrigido — revalidado: maratona **116 PASS · 0 FAIL** |

## Warnings conhecidos

- **Nenhum** — logout revoga sessão Supabase (2026-12-03); Confirm email OFF.
