# CIFRA — Plano de Desenvolvimento

> App financeiro para gestão de custos e receitas de um estabelecimento.
> Base de código: **PetLink** (mesmo padrão de pastas e estilo front).
> Plataforma alvo: **iOS** (Expo). Cor padrão: **Emerald Finance**.

---

## 1. Visão geral

O **CIFRA** ajuda o dono de um estabelecimento a responder:

- Quanto **gasto** por mês (custos fixos e variáveis)?
- Quanto **recebo** (vendas, serviços)?
- **Quanto sobra** e quanto **preciso pagar** (fornecedores, impostos, aluguel)?
- Estou com **margem saudável** ou no vermelho?

### Pilares

| Pilar | Descrição |
|---|---|
| **Custos** | Registrar tudo que o estabelecimento paga |
| **Receitas** | Registrar vendas e entradas |
| **Saldo** | Resultado do mês (receita − custo) |
| **Pagamentos** | O que está a pagar / a receber |
| **Relatórios** | Margem, ponto de equilíbrio, evolução |
| **Offline** | Funcionar sem internet (SQLite/AsyncStorage) |

---

## 2. Identidade

| Item | Valor |
|---|---|
| Nome | **CIFRA** |
| Bundle ID | `com.cifra.app` |
| Scheme | `cifra` |
| Tema | Emerald Finance |
| Primary light | `#059669` (emerald-600) |
| Primary dark | `#10B981` (emerald-500) |
| Background light | `#F0FDF4` |
| Background dark | `#022C22` |
| Income | verde emerald |
| Expense | rose/red |
| Visual iOS | BlurView (tab bar glass), gradientes emerald |

---

## 3. Stack

### Mobile (`mobile/`)

| Tecnologia | Uso |
|---|---|
| Expo SDK 55 + RN 0.83 | App iOS |
| React Navigation 7 | AuthStack + Tabs + Stack |
| Redux Toolkit | auth, ui |
| expo-secure-store | Tokens e contas offline |
| expo-blur / linear-gradient | Visual glass iOS |
| Nunito | Tipografia (igual PetLink) |
| Jest + jest-expo | Testes |

### Server (`server/`)

| Tecnologia | Uso |
|---|---|
| Express 5 + TypeScript | API |
| Zod | Validação de env |
| Supabase JS | Preparado (auth + Postgres) |
| JWT | Middleware de auth |
| Jest + ts-jest | Testes |

---

## 4. Status por fase

| Fase | Escopo | Status |
|---|---|---|
| **1** | Scaffold monorepo (raiz, mobile, server) | ✅ Concluída |
| **2** | Tema Emerald Finance + UI components | ✅ Concluída |
| **3** | Auth offline (Login/Register/Forgot + SecureStore) | ✅ Concluída |
| **4** | App shell — tabs glass (Home, Lançamentos, Relatórios, Perfil) | ✅ Concluída |
| **5** | Env preparado + server scaffold + docs | ✅ Concluída |
| **6** | Verificação (tsc + testes) | ✅ Concluída |
| **7** | Offline-first: migration SQL + repositories AsyncStorage + CRs (estabelecimento, categorias, lançamentos) + Home com saldo real + bugfixes auth server | ✅ Concluída |
| **7b** | Relatórios reais (margem, custo fixo, ponto de equilíbrio, evolução 6 meses) + estrutura CRs no server (memória) | ✅ Concluída |
| **7c** | Recorrências — materialização automática (mensal/semanal/diária) offline + server | ✅ Concluída |
| **7d** | Biometria iOS — Face ID/Touch ID no login (expo-local-authentication) + lock de sessão + toggle no Perfil | ✅ Concluída |
| **8** | Vincular Supabase (migration ✅ · envs ✅ · auth Supabase + repos API/BFF ✅ · fallback offline ✅) | ✅ Concluída |
| **9** | Server CRs ligados ao Postgres | ⬜ Pendente |

### 7.2 Testes

- Catálogo de casos: [`CIFRA-TESTS.md`](./CIFRA-TESTS.md)
- Jest automático: `cd server && npm test` (inclui suíte `maratona.test.ts`)
- Maratona E2E (server vivo): `npm run test:maratona` (requer `npm run dev` em :3000)
- Resultado 2026-12-03: maratona **116 PASS · 0 FAIL · 0 WARN** (Confirm email OFF + logout revoga sessão)

### 7.1 Supabase — status

1. ~~Criar projeto~~ ✅ `https://jheuonefpyacqneashus.supabase.co`
2. ~~Copiar URL + anon key para `server/.env` e `mobile/.env`~~ ✅
3. ~~Executar `server/src/migrations/001_cifra_core.sql` no SQL Editor~~ ✅ (2026-12-03)
4. ~~Validar conexão~~ ✅ `/health` → `supabaseConfigured: true`; PostgREST `establishments`/`categories`/`entries` → 200
5. ~~Trocar repositories mobile por chamadas à API do BFF~~ ✅ (axios + fallback offline AsyncStorage)
6. ~~Trocar auth local do server por Supabase Auth~~ ✅ (fallback local em `NODE_ENV=test`)
7. ~~Executar `002_entries_recurrence.sql`~~ ✅ via MCP Supabase (2026-12-03)
8. ~~Política de confirmação de email~~ ✅ **Confirm email OFF** (sem SMTP; cadastro loga na hora)
9. Server CRs → Postgres (Fase 9; hoje `memoryStore`)

> Auth: mobile → `POST /auth/register|login` → Supabase Auth → JWT no SecureStore. Repos tentam API e caem no cache local offline.
> **Confirm email OFF** (`mailer_autoconfirm: true`) — sem SMTP/pagamento; register devolve session e o app loga na hora. APIs `POST /auth/forgot-password` e `POST /auth/resend-confirmation` permanecem (reutilizáveis se ligar confirmação no futuro). Templates HTML em `supabase/email-templates/` só se precisar editar o conteúdo (exige SMTP custom).
> **Refresh:** `POST /auth/refresh` + interceptor axios em 401 (estilo PetLink); `onAuthFailure` → `logout` no store.
> **Logout:** `POST /auth/logout` revoga a sessão no Supabase (refresh + access passam a falhar) com o JWT do usuário — sem service role. Mobile chama a API no `logoutThunk` (fora do soft-lock de biometria).
> **Maratona E2E:** register devolve token com Confirm email OFF. Se alguém ligar ON, o script aborta com aviso (`needsEmailConfirmation`).
> Service role (`SUPABASE_SERVICE_ROLE_KEY`) opcional — só para admin/bypass RLS no server.

---

## 5. Escopo financeiro (detalhamento — para evoluir)

### 5.1 Entidades (próximas fases)

```
Estabelecimento
  ├── id, nome, tipo_negocio, moeda, timezone
  ├── usuarios[] (owner, manager, staff)
  └── configuracoes (alertas, categorias padrão)

Categoria
  ├── id, estabelecimento_id
  ├── nome, tipo (custo | receita | investimento)
  └── cor, icone

Lançamento (Entry)
  ├── id, estabelecimento_id, categoria_id
  ├── tipo: custo | receita
  ├── descricao, valor, data
  ├── recorrencia: unica | diaria | semanal | mensal
  ├── status: pendente | pago | cancelado
  └── anexo (nota fiscal, foto)

Pagamento / Conta a pagar
  ├── lancamento_id, vencimento
  ├── forma_pagamento (dinheiro, pix, cartao, boleto)
  └── status: aberto | liquidado | atrasado

Meta / Orçamento
  ├── categoria_id, limite_mensal
  └── alertas (80%, 100%)

Relatório
  ├── margem bruta
  ├── custo fixo mensal
  ├── ponto de equilíbrio
  └── evolução do saldo (mensal)
```

### 5.2 Telas previstas

| Tela | Aba | Descrição |
|---|---|---|
| Visão geral | Home | Saldo do mês, receitas, custos, próximos pagamentos |
| Lançamentos | Entries | Lista + filtros + criação de custo/receita |
| Novo lançamento | modal | Formulário com categoria, valor, data, recorrência |
| Relatórios | Reports | Gráficos, margem, ponto de equilíbrio |
| Perfil | Profile | Dados, tema, sair |
| Configurações | stack | Tema, notificações, dados, sobre |
| Estabelecimento | stack | Cadastro do negócio |
| Categorias | stack | CRUD de categorias |

### 5.3 Fluxos offline ↔ nuvem (fase futura)

1. **Agora:** tudo local (SecureStore) — auth e caches.
2. **Depois:** API + Supabase — thunks passam a chamar `api/*.ts`.
3. **Sync:** filas offline (estilo PetLink `WalkQueueRepository`) para lançamentos criados sem rede.
4. **Resolução de conflitos:** last-write-wins por `updatedAt`.

---

## 6. Preparação de env

### Mobile (`.env`)

```
EXPO_PUBLIC_API_URL=
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
EXPO_PUBLIC_ENABLE_NATIVE_DB=false
```

### Server (`.env`)

```
PORT=3000
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
JWT_SECRET=
CORS_ORIGIN=*
```

---

## 7. Próximos passos (backlog ordenado)

1. ~~**Vincular Supabase**~~ ✅ (fase 8) — migrations, auth Supabase (Confirm email OFF), refresh + logout com revogação, repos via BFF.
2. ~~**CRUD de Lançamentos**~~ ✅ (fase 7)
3. ~~**Categorias padrão**~~ ✅ (fase 7)
4. ~~**Recorrências**~~ ✅ (fase 7c) — materialização automática no fetch/list.
5. ~~**Relatórios reais**~~ ✅ (fase 7b) — métricas reais; gráficos avançados (svg) ainda no futuro.
6. **Notificações** — vencimento de contas a pagar.
7. ~~**Multi-estabelecimento**~~ ✅ (fase 7)
8. **Export CSV/PDF** — fechamento do mês.
9. **Build EAS** — `eas build --platform ios` (Face ID precisa de **dev build**, não Expo Go).
10. ~~**Biometria**~~ ✅ (fase 7d) — Face ID/Touch ID com `expo-local-authentication`.

---

## 8. Comandos

```bash
# Mobile
cd cifra/mobile
npm install
npm start          # Expo
npm run ios        # build local iOS
npm test           # jest
npm run typecheck  # tsc --noEmit

# Server
cd cifra/server
npm install
npm run dev        # API em :3000
npm test
npm run typecheck
```

---

## 9. Decisões registradas

| Data | Decisão |
|---|---|
| 2026-12-01 | Monorepo completo desde o início (mobile + server) |
| 2026-12-01 | Só iOS no app.json (bundle `com.cifra.app`) |
| 2026-12-01 | Login offline primeiro (SecureStore), API depois |
| 2026-12-01 | Tema Emerald Finance; visual glass iOS (BlurView) |
| 2026-12-01 | Estilo de código herdado do PetLink (makeStyles, tokens, UI kit) |
| 2026-12-02 | Recorrência materializada no fetch/list (offline + memória server) — sem job/cron por ora |
| 2026-12-02 | Biometria iOS via expo-local-authentication (mesmo padrão PetLink); labels dinâmicos Face ID/Touch ID; logout com biometria = soft-lock da sessão |
| 2026-12-03 | Supabase criado e migration 001 aplicada; service role vazio por ora (anon + RLS); secret key só no server se precisar bypassar RLS |
| 2026-12-03 | Maratona E2E da API; casos portados p/ Jest; fix ownership categories; Confirm email OFF; refresh + logout com revogação de sessão — **116 PASS / 0 FAIL / 0 WARN** |

---

*Documento vivo — atualizar conforme novas decisões e features.*
