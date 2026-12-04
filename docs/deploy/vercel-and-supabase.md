# Deploy the web app on Vercel and Supabase

This repository ships no project links: it was cloned from a template, so the
Supabase project and the Vercel site have to be created for this owner. The
`eas.json` profiles used to carry the template author's project URL, anon key and
site URL; they are now empty, and the values live in the environments below
(this is also a Git hygiene fix — a clone must never read the template author's
database).

The only file that pins deployment is `web/vercel.json` (the daily `/api/cron`
schedule). Everything else is configuration.

## 1. Supabase project

1. Create a project at https://supabase.com/dashboard (choose the region closest
   to Qatar, e.g. Frankfurt or Mumbai). Save the database password: `db push`
   needs it once.
2. Copy the project ref from Project Settings -> General.
3. Link and apply the schema locally:

   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```

   The migrations in `supabase/migrations/` are numbered and must run in order;
   `db push` does that. Node 22 is the tested version (`web/package.json`
   pins `22.x`; CI uses 22).
4. Copy the required values from Project Settings -> API:
   - Project URL -> `NEXT_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_URL`
   - Publishable (anon) key -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
     `EXPO_PUBLIC_SUPABASE_ANON_KEY`
   - Secret key -> `SUPABASE_SERVICE_ROLE_KEY` (server only)
5. Set the Edge Function secrets and deploy them (README "Deploy Edge
   Functions" has the full list). Until a secret is set the matching feature
   degrades cleanly: wallet passes say "not configured", email queues in the
   outbox, card checkout is off.

## 2. Vercel project

The Next.js app is in `web/`, not at the repository root. Import the
repository, then:

1. **Root Directory: `web`** — Project Settings -> General -> Root Directory.
   Without this, Vercel builds from the repository root, which has no Next.js
   app, and the deployment fails. This is the single most common way a clone of
   this repo fails to deploy.
2. Framework Preset: Next.js (auto-detected once the root is correct). Node 22 is
   read from `web/package.json` `engines`.
3. Environment Variables — copy the names from `web/.env.example`. Required:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (Production and Preview, never Development
     if that environment is shared)
   - `NEXT_PUBLIC_SITE_URL`, `APP_PUBLIC_URL` (the production domain)
   Recommended: `CRON_SECRET` (generate `openssl rand -hex 32`). Optional:
   MyFatoorah, Resend and maintenance variables.
4. Deploy, then add the custom domain. Set `NEXT_PUBLIC_SITE_URL` and
   `APP_PUBLIC_URL` to that final domain and redeploy: payment callbacks,
   claim links and email links are built from them.
5. Verify on the deployed origin:
   - `/en` and `/ar` (the public site is prerendered per locale)
   - `/admin/login` (Supabase auth)
   - `/api/cron` returns 503 without `CRON_SECRET` (expected) and runs with
     `Authorization: Bearer $CRON_SECRET`

Vercel's daily cron from `web/vercel.json` runs on the Hobby plan; other
schedules need Pro.

## 3. Point the mobile app at the same project

Local development:

```bash
cp .env.example .env
# fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY
npm install
npx expo start
```

EAS builds read the `EXPO_PUBLIC_*` values from EAS environment variables
(`eas.json` no longer hardcodes them). After `eas init` links the EAS project:

```bash
npx eas-cli env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value https://<ref>.supabase.co --visibility plaintext
npx eas-cli env:create --environment production --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <anon-key> --visibility plaintext
npx eas-cli env:create --environment production --name EXPO_PUBLIC_SITE_URL --value https://<your-domain> --visibility plaintext
# repeat for --environment preview and --environment development
```

Until those exist a build starts in demo mode (local sample data), which is why
a store build must be made only after the variables are set.

## 4. Still naming the template author's deployment

These are documentation and SDK defaults, not live configuration, and are left
as they are until this owner's domain exists:

- `docs/**` (audits, handover, WordPress install notes) name
  `https://giftcards-jade.vercel.app` and Supabase ref `rxrrbznwnsgzpinirzme`.
- `packages/mobile/**` (the embeddable SDK) defaults its redeem modal to
  `https://giftcards-jade.vercel.app/redeem`. The published SDK must keep
  working for its consumers; once the new domain is live, decide whether the
  default changes or whether consumers must pass `baseUrl`.

Nothing in this list reads the template author's Supabase project at runtime
unless the app is built with their values, which `eas.json` no longer supplies.
