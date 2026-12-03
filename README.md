<div align="center">

<h1 align="center"><img src="mobile/src/assets/icon.png" width="48" align="absmiddle" /> CIFRA</h1>

**App financeiro iOS para gestão de custos e receitas de estabelecimentos**

[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/) [![React Native](https://img.shields.io/badge/React_Native-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://reactnative.dev/) [![Expo](https://img.shields.io/badge/Expo-000020?style=flat-square&logo=expo&logoColor=white)](https://expo.dev/) [![Redux](https://img.shields.io/badge/Redux_Toolkit-764ABC?style=flat-square&logo=redux&logoColor=white)](https://redux-toolkit.js.org/) [![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/) [![Express](https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/) [![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/) [![Axios](https://img.shields.io/badge/Axios-5A29E4?style=flat-square&logo=axios&logoColor=white)](https://axios-http.com/)

</div>

---

## Sobre o projeto

**CIFRA** é um aplicativo **iOS** para o dono de um estabelecimento responder, em segundos:

- Quanto **gasto** por mês (custos fixos e variáveis)?
- Quanto **recebo** (vendas, serviços)?
- **Quanto sobra** e quanto **preciso pagar** (fornecedores, impostos, aluguel)?
- Estou com **margem saudável** ou no vermelho?

Herda a arquitetura e o estilo de código do **PetLink** (mesmo padrão de pastas, UI kit e Redux Toolkit), com tema **Emerald Finance** e visual iOS moderno (tab bar glass com blur).

---

## Funcionalidades

| Área | Funcionalidades |
|---|---|
| **Auth** | Registro, login e sessão **offline** (SecureStore) + **Face ID / Touch ID** (biometria) |
| **Home** | Saldo do mês, receitas, custos e próximos pagamentos (reais) |
| **Lançamentos** | CRUD completo offline: criar, editar, excluir, filtros, **recorrência** mensal/semanal/diária |
| **Categorias** | Seed de 8 categorias padrão + CRUD (custo/receita) |
| **Estabelecimento** | Multi-negócio: criar, editar, ativar |
| **Relatórios** | Margem, custo fixo, ponto de equilíbrio, evolução de 6 meses (reais) |
| **Perfil** | Dados da conta, tema claro/escuro/auto, sair |
| **App** | Tema Emerald Finance (light/dark), tab bar glass iOS, gradientes, toasts, ConfirmModal |

---

## Arquitetura

```
cifra/
├── CIFRA-PLAN.md      # Plano vivo do produto (status, entidades, backlog)
├── mobile/            # React Native (Expo) — iOS
│   └── src/
│       ├── api/           # axios + auth/estabs/categorias/lançamentos (BFF)
│       ├── components/ui/ # Button, Card, Input, Typography, AppToast...
│       ├── data/          # repositories offline (futuro sync)
│       ├── hooks/         # useTheme
│       ├── navigation/    # RootNavigator, AuthStack, AppTabs (glass)
│       ├── screens/       # Login, Register, Home, Entries, Reports, Profile...
│       ├── store/         # Redux Toolkit (auth, ui)
│       │   └── slices/
│       ├── theme/         # Tokens Emerald Finance (light/dark)
│       └── utils/         # localAuth (legado/testes), storage helpers
│
└── server/            # Node.js + Express (API)
    └── src/
        ├── config/        # env (Zod), supabase client
        ├── middlewares/   # auth JWT (local + Supabase)
        ├── modules/auth/  # routes → controller → service (Supabase Auth)
        ├── shared/        # AppError, memoryStore
        ├── app.ts
        └── server.ts
```

**Fluxo de dados (atual → futuro):**

```
Auth:    App (Redux) → Axios (JWT) → Node.js BFF → Supabase Auth → SecureStore
Dados:   App → Repositories → API BFF (online) | AsyncStorage (offline)
Fase 9:  Server CRs → Postgres (hoje memoryStore)
```

---

## Banco de dados (Supabase vinculado)

**PostgreSQL no Supabase** já está ativo — migrations `001_cifra_core.sql` ✅ e `002_entries_recurrence.sql` ✅ (2026-12-03):

```
estabelecimentos   → dados do negócio (nome, tipo, moeda) + RLS owner
categories         → categorias de custo/receita (por estabelecimento)
entries            → lançamentos (custo | receita, valor, data, recorrência)
auth.users         → usuários Supabase Auth ( FK das tabelas acima )
```

Env em `server/.env` (`SUPABASE_*`) e `mobile/.env` (`EXPO_PUBLIC_SUPABASE_*`).

**Auth Supabase (Confirm email OFF — sem SMTP):**
- Cadastro → login direto (sem confirmação de email)
- Recuperação de senha: `POST /auth/forgot-password`
- Reenvio de confirmação: `POST /auth/resend-confirmation` (fica pronto se ligar ON depois)
- Refresh automático: `POST /auth/refresh` (interceptor axios em 401)
- Logout revoga a sessão no Supabase: `POST /auth/logout`
- Templates HTML opcionais em [`supabase/email-templates/`](./supabase/email-templates/README.md) (editar exige SMTP custom)

> Schema detalhado e modelo de entidades: ver [`CIFRA-PLAN.md`](./CIFRA-PLAN.md).

---

## Stack técnica

### Mobile
- **React Native** com Expo SDK 55 (alvo: **iOS**)
- **TypeScript** em todo o projeto
- **Redux Toolkit** — auth e UI global
- **React Navigation** — AuthStack + bottom tabs + stack
- **expo-secure-store** — sessão e contas offline
- **expo-local-authentication** — Face ID / Touch ID
- **expo-blur / expo-linear-gradient** — visual glass iOS
- **Nunito** — tipografia
- **Jest** — testes (tema + auth local + biometria)

### Backend
- **Node.js + Express** — API REST (BFF)
- **TypeScript** + **Zod** — env validado
- **Supabase** — preparado (auth + PostgreSQL)
- **JWT** — middleware de autenticação
- **Jest** — testes

---

## Status atual

### ✅ Concluído (Fases 1–7d + Supabase up)
- [x] Monorepo `mobile/` + `server/`
- [x] Tema Emerald Finance (light/dark + tokens income/expense)
- [x] UI kit herdado do PetLink (Button, Card, Input, Typography, Toast, ConfirmModal...)
- [x] Auth offline: registro, login, hidratação de sessão (SecureStore)
- [x] **Biometria:** Face ID / Touch ID (`expo-local-authentication`) + `NSFaceIDUsageDescription`
- [x] Auth server: JWT real + `dotenv` + `/auth/me` protegido
- [x] **Supabase:** projeto + envs + migration 001 + validação `/health` e PostgREST
- [x] Telas: AuthWelcome, Login, Register, ForgotPassword
- [x] Tabs glass: Home, Lançamentos, Relatórios, Perfil
- [x] **CRUD offline** de Lançamentos, Categorias (seed 8) e Estabelecimentos (multi)
- [x] **Home com saldo/receitas/custos reais** do mês
- [x] **Relatórios reais**: margem, custo fixo, ponto de equilíbrio, evolução 6 meses
- [x] **Recorrências** mensal/semanal/diária (geração automática offline + server)
- [x] **Face ID / Touch ID** — login com biometria, soft-lock no logout, toggle no Perfil
- [x] Migration SQL `001_cifra_core.sql` (pronta p/ Supabase)
- [x] Server CRs estruturados (`/establishments`, `/categories`, `/entries`) em memória
- [x] `.env.example` mobile e server
- [x] CI GitHub Actions (tsc + test)
- [x] Testes: **67** server + **23** mobile (Jest) + catálogo [`CIFRA-TESTS.md`](./CIFRA-TESTS.md)
- [x] Maratona E2E API (2026-12-03): **116 PASS · 0 FAIL · 0 WARN**; Confirm email OFF; logout revoga sessão

### ⏳ Próximo
- [ ] Notificações de vencimento
- [ ] Export CSV/PDF
- [ ] Gráficos avançados (svg/victory)
- [ ] Build EAS iOS (necessário para testar Face ID em device)

---

## Instalação

### Pré-requisitos
- Node.js 18+
- [Conta Expo](https://expo.dev) (para EAS Build iOS)
- Conta no [Supabase](https://supabase.com) (quando for vincular o banco)
- Para rodar no iPhone: **Mac** com Xcode (build local) ou **EAS Build** (nuvem)

### 1. Clone o repositório

```bash
git clone https://github.com/SEU_USUARIO/cifra.git
cd cifra
```

### 2. Configure o backend

```bash
cd server
npm install
cp .env.example .env
npm run dev
```

API sobe em `http://localhost:3000/health`.

### 3. Configure o mobile

```bash
cd mobile
npm install
cp .env.example .env
npm start
```

> Enquanto o banco não está vinculado, o login funciona **100% offline** — basta registrar e entrar.

### 4. Build iOS (quando for publicar)

```bash
cd mobile
npx eas build --platform ios --profile production
```

---

## Comandos

| Onde | Comando | O que faz |
|---|---|---|
| mobile | `npm start` | Expo dev server |
| mobile | `npm run ios` | Build local iOS (precisa Mac) |
| mobile | `npm test` | Testes Jest |
| mobile | `npm run typecheck` | Validação TypeScript |
| server | `npm run dev` | API em dev (porta 3000) |
| server | `npm test` | Testes Jest |
| server | `npm run typecheck` | Validação TypeScript |

---

## Variáveis de ambiente

### Mobile (`.env`)

| Variável | Descrição |
|---|---|
| `EXPO_PUBLIC_API_URL` | URL do backend Node.js |
| `EXPO_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Chave anon pública |
| `EXPO_PUBLIC_ENABLE_NATIVE_DB` | Ativa DB offline nativo (futuro) |

### Server (`.env`)

| Variável | Descrição |
|---|---|
| `PORT` | Porta da API (padrão 3000) |
| `SUPABASE_URL` | URL do projeto Supabase |
| `SUPABASE_ANON_KEY` | Chave anon |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave admin (nunca expor no app) |
| `JWT_SECRET` | Secret para assinar tokens |
| `CORS_ORIGIN` | Origens liberadas (`*` em dev) |

---

## Documentação

- [`CIFRA-PLAN.md`](./CIFRA-PLAN.md) — plano vivo: escopo financeiro, entidades, backlog e decisões

---

<div align="center">

Feito por [Juan Soares](https://github.com/ojuansoares) · 2026

</div>
