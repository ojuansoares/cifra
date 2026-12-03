# Templates de email (Supabase Auth) — opcionais

**Confirm email está OFF** (`mailer_autoconfirm: true`) — cadastro não manda email e **não precisa de SMTP**.

Os HTMLs abaixo só são úteis se você:
- ligar **Confirm email** de novo, ou
- quiser personalizar o email de **Reset password**.

> Editar o fonte dos templates no Dashboard exige **custom SMTP** (pago). Com o toggle OFF, nada disso é necessário.

## Onde colar (só se ligar confirmação / quiser customizar reset)

1. Abra: https://supabase.com/dashboard/project/jheuonefpyacqneashus/auth/templates
2. Em **Confirm sign up** → cole o conteúdo de [`confirm-signup.html`](./confirm-signup.html)
3. Em **Reset password** → cole o conteúdo de [`reset-password.html`](./reset-password.html)
4. Save

**Assuntos sugeridos:**
- Confirm sign up: `Confirme seu email no CIFRA`
- Reset password: `Redefina sua senha no CIFRA`

## URL Configuration (recomendado p/ links de reset)

Dashboard → Authentication → URL Configuration:

| Campo | Valor |
|---|---|
| Site URL | `http://localhost:3000/health` (dev) ou URL pública do app/web |
| Redirect URLs | adicionar: `http://localhost:3000/*`, `cifra://**`, e o domínio de produção |

## Status atual do projeto

| Item | Status |
|---|---|
| Confirm email (mailer_autoconfirm) | **true** = OFF ✅ (sem SMTP) |
| Templates Confirm sign up | ⏸️ não necessários com OFF |
| Templates Reset password | ⏸️ opcionais (default Supabase funciona) |
| Site URL / Redirect URLs | ⏳ configurar p/ links de reset |
| Migration 002 (recorrência) | ✅ aplicada via MCP (2026-12-03) |
| API `POST /auth/forgot-password` | ✅ implementada |
| API `POST /auth/resend-confirmation` | ✅ implementada (no-op útil se ON) |

## SMTP (só produção / editar templates)

Free tier sem SMTP usa o email padrão do Supabase (rate limit baixo).
Para editar HTML dos templates ou volume maior: Dashboard → Authentication → SMTP Settings (Resend, SES, etc.).
