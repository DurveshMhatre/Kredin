# CreditCompass

> Understand your credit. Navigate towards better credit health.

India-first credit health, financial literacy, and credit planning platform — **Web (Next.js)** + **Android (Expo React Native)** + **Modular NestJS API** + **Supabase Auth & PostgreSQL (RLS)**.

## Architecture & Current Status

- **Web App (`apps/web`)**: Next.js 15, Tailwind CSS, Ocean Glass UI, Auth, Dashboard, Credit Health, Accounts, Actions, Reminders, Credit Academy, AI Coach, Security & Privacy (2FA + synced sessions).
- **Android App (`apps/mobile`)**: Expo React Native (SDK 53), Ocean Glass UI, native Google Sign-In, TOTP 2FA, biometric lock, synced active sessions, stale-while-revalidate caching.
- **API (`apps/api`)**: NestJS + Fastify, Drizzle ORM, PostgreSQL RLS (`app.current_user_id`), Supabase JWT verification (`jose`), daily credit-score deduplication, end-to-end account deletion, synced `/api/v1/sessions`, AI provider routing (Groq / OpenRouter).
- **Shared Packages**: `@creditcompass/contracts`, `@creditcompass/domain`, `@creditcompass/api-client`, `@creditcompass/design-tokens`.
- **Database**: Migrations in `db/migrations/` (`0000`–`0012`) and RLS policies in `db/policies/` (`000`–`013`).

## Local Development

```powershell
# Terminal 1 — API (http://127.0.0.1:4000)
pnpm.cmd --filter @creditcompass/api run start

# Terminal 2 — Web (http://localhost:3000)
pnpm.cmd --filter @creditcompass/web run dev

# Terminal 3 — Android Emulator
pnpm.cmd --filter @creditcompass/mobile run android
```

## Safe Git Commit & Push Workflow

Run these from `M:\Durvesh Developments\CreditCompass\creditcompass`:

```powershell
# 1. Verify status — confirm no .env files, secrets, or .tmp-* files are staged
git status -s

# 2. Run quick typechecks & build before committing
pnpm.cmd --filter @creditcompass/contracts --filter @creditcompass/api-client --filter @creditcompass/api run build
pnpm.cmd --filter @creditcompass/web run typecheck
pnpm.cmd --filter @creditcompass/mobile run typecheck

# 3. Stage & commit (let pre-commit guardrails run)
git add .
git commit -m "feat: ocean glass redesign, synced sessions, account deletion, perf"

# 4. Push safely to GitHub
git push origin main
```

> Avoid `--no-verify` unless you intentionally need to bypass a broken local hook after verifying `git status -s` and typechecks manually.

## Production Deployment

- **Backend API (Render — Singapore region):**
  - Build: `corepack enable && pnpm install --frozen-lockfile && pnpm --filter @creditcompass/domain --filter @creditcompass/design-tokens --filter @creditcompass/contracts --filter @creditcompass/api-client --filter @creditcompass/api build`
  - Start: `node apps/api/dist/main.js`
- **Web (Vercel):** Root Directory `apps/web`, set `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_ANDROID_APK_URL`.
- **Android APK (Expo EAS):** Run `npx eas-cli build -p android --profile preview` inside `apps/mobile`, upload the `.apk` to a GitHub Release, and point `NEXT_PUBLIC_ANDROID_APK_URL` at its direct download URL.

## Data Transparency

CreditCompass is an educational platform and does not connect to live credit bureau APIs (CIBIL, Experian, Equifax, CRIF). Every score and report state explicitly identifies its source: `user_provided`, `illustrative`, `app_calculated`, or future `bureau_provided`.
