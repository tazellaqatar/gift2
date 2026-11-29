# Tazella launch-readiness audit — 28 November 2026

**Scope:** Expo mobile app (`app/`, `src/`), Next.js web app (`web/`), Supabase backend
(`supabase/`), store/launch operations, CI, dependencies and documentation.
**Method:** read-only source review of four parallel section audits, plus directly
re-run checks and direct verification of the highest-risk claims. No source files
were modified by this audit.

> **Note on the GitHub merge:** after the audits were requested, `origin/main` was
> fetched again. Local `HEAD` and `origin/main` are both `ef24bab`
> (28 Nov 2026 19:56 +0300) and both `freebuff/*` branches are already ancestors
> of `main`. **No new code arrived; nothing in this report was fixed by that merge.**
> If a different repo/fork or PR was merged, re-check against that SHA.

---

## 0. Verification actually performed

| Check | Command | Result |
|---|---|---|
| Unit tests | `npm test` | **PASS** — 20 files passed, 3 skipped; 138 tests passed, 25 skipped |
| Mobile typecheck | `npx tsc --noEmit` | **PASS** (no output) |
| Mobile lint | `npx expo lint` | **PASS with 2 warnings** (`GifSheet.tsx:79`, `VoiceNoteSheet.tsx:55` — exhaustive-deps) |
| Web build | `npm run build` in `web/` | **PASS** — Next 16.4.6, 183/183 static pages |
| Web typecheck | `npx tsc --noEmit --incremental false` in `web/` | **PASS** |
| DB money-path tests | `npm run test:db` | Exists (7 tests) but **skips without `TEST_DATABASE_URL`**; CI runs it in `.github/workflows/db.yml` |
| Expo dependency health | `npx expo-doctor` | **FAIL — 3 of 20 checks** (see DEP-01/02/03) |
| Git/merge state | `git fetch origin --prune`, `git log`, ancestry checks | No changes; see note above |

Security scan of tracked source found **no hard-coded service-role keys, API keys or
private keys**. `.env`, `.env.local`, `web/.env.local` exist locally and are gitignored
(only `.env.example` is tracked). Secrets values were never read or printed.

**Bottom line: the code compiles and the existing tests pass, but the project is NOT
ready for store submission or a custom-domain cutover.** The gaps are configuration,
money-path correctness, broken user flows, missing store assets/declarations and
domain inconsistency — not general code quality.

---

## 1. Mobile app (`app/`, `src/`)

### 1.1 Blockers

| ID | Finding | Evidence | Fix |
|---|---|---|---|
| MOB-01 | EAS project id is a zero placeholder, so push tokens are never obtained. Review notes advertise push. | `app.json:91`; `src/lib/push.ts:72-83` | Run `npx eas-cli init`, commit the real UUID, rebuild all profiles |
| MOB-02 | Review notes contain `[[…]]` placeholders and no working demo account with a card. Social sign-ins are not mentioned. | `docs/app-store/notes-for-review.md:26-28,37,54`; `social-sign-in-setup.md:204-206` | Create reviewer accounts in production Supabase with a card, fill notes, add the Apple/Google paragraph |
| MOB-03 | Basket "send by email/SMS" collects recipient email/phone but never delivers anything; token-mint failures are swallowed and the basket is marked sent. | `app/(customer)/basket/send.tsx:40-42,55-61,82-86,227-253`; `src/lib/baskets.tsx:784-820` | Wire delivery (email link/outbox) or remove the channel UI; surface mint failures |
| MOB-04 | Play data-safety draft says there is no media picker, but the app uses photo library and microphone. Legal copy also says analytics are collected while the form says no analytics. | `google-play-readiness.md:32,50`; `app.json:65-77`; `app/(customer)/send/decorate.tsx:56-74,99-106`; `src/legal/en.json:260,282` | Correct both declarations; reconcile legal text with actual SDKs |
| MOB-05 | Claim signup shows a success screen without confirming the claim when email confirmation is enabled. | `app/claim/[token]/signup.tsx:36-41`; `success.tsx:12-24` | Only navigate on successful `claimGift()`; otherwise show error |

### 1.2 Functional / UX defects

- **Deep links lose their destination after login.** `GuestGate.tsx:39-49` pushes login; `login.tsx:45-48` always replaces with tabs. Affects checkout, cards, baskets, invites, notifications, support. *Fix: pass a `redirect` param and honour it after sign-in.*
- **Claim login has no Apple/Google option**, so social-only accounts cannot claim. `app/claim/[token]/login.tsx:55-77`.
- **Password-reset form gating is suspect.** `auth.tsx:67-73` sets `recovery` only on `PASSWORD_RECOVERY`; the link handler installs the session directly (`auth-link.ts:53-68`). Needs a real-device recovery test.
- **Email verification OTP type mismatch** (`type: 'email'` vs `type: 'signup'`) and a silent no-op "Resend" when there is no session. `verify-email.tsx:42-46,69-74`.
- **Promo codes are cosmetic** — "Promo applied" is shown but the total and payment payload are unchanged. `checkout/summary.tsx:71-82,121-125`; `payment.tsx:103-121`.
- **Checkout success can say "Paid" when the status check errored** (`confirmed` stays null), and a dismissed payment browser still enters 5-minute polling. `checkout/success.tsx:34-56,113`; `payment.tsx:128-133`.
- **Wrong summary row** — `label="Gift card"` with `value={t('checkout.amount')}` and hard-coded `QAR 0.00`. `checkout/summary.tsx:103-104`.
- **Onboarding "Enable notifications" only navigates**, never enables push. `notifications-permission.tsx:39`.
- **Tapping a delivered push has no route handling** — no notification-response listener exists anywhere.
- **Four missing i18n keys render raw keys**: `gift.packagesAvailable`, `sessions.sessionCount` (two places), `gifts.transactionsCount`. Add an i18n completeness test.
- **RTL value columns hard-coded `textAlign:'right'`** in six screens; language flip needs an app restart (hint exists in `profile/language.tsx:41-43`).
- **Support screens partly stubs**: refund status always empty, "chat" just inserts a ticket, placeholder `card-1`. `support/refund-status.tsx:18-30`, `chat.tsx:29-33`, `report-gift.tsx:32`.
- **Recipient row navigation drops the id** and nested remove can double-fire. `profile/recipients.tsx:71-91`.
- **Dead toggles**: Biometrics does nothing; analytics toggle mislabelled "Notification preferences". `profile/preferences.tsx:51-61`, `profile/privacy.tsx:54-63`.
- **Fabricated ratings and hard-coded EN/QAR strings** in business/basket/gift/claim screens. `(offer.rating ?? 4.8)` at `business/[id].tsx:156` etc.
- **Claim reveal screens have no loading/error state** and auto-navigate even on failure.
- **Mobile admin is an acknowledged placeholder** (`app/(admin)/admin.tsx:14-24`) — dead route, not customer-facing.

### 1.3 Config / debug / hygiene

- Non-`__DEV__`-gated `console.error` in payment and media paths: `checkout/payment.tsx:135`, `processing.tsx:63`, `basket/contribute.tsx:164`, `send/decorate.tsx:77,109`, `BasketBook.tsx:389,419,449`, `GifSheet.tsx:66`, `VoiceNoteSheet.tsx:51`, `auth-link.ts:74,77`.
- Hard-coded placeholders in production UI: `you@example.com` (`verify-email.tsx:22`), `card-1`, `2026-12-24`, `QAR 0.00`, profile version `1.0.0` that will drift from `app.json`.
- `baskets.tsx:268-270` uses `!hasSupabaseConfig` rather than `!demoMode`, so a misconfigured release could load `MOCK_BASKETS` (all other mock fallbacks are correctly `__DEV__`-gated via `env.ts:26`).
- `auth-gate` is effectively inactive: `EXPO_PUBLIC_AUTH_GATE_URL` is not set in `eas.json`, and the client fails open even when set (`auth.tsx:118-155`). Either configure it or remove the claim that it protects logins.

### 1.4 Security / privacy

- **Gift drafts containing recipient PII persist in plaintext AsyncStorage and survive sign-out/account deletion** (`gift-draft.tsx:71,104-126`; `auth.tsx:185-194`; `data.ts:1061-1065`). A second user on the same device can rehydrate the previous user's recipient data. Clear on sign-out/deletion.
- **PII passed in navigation params/deep links** (`sign-up-phone.tsx:46-49` → `verify-email.tsx:49` → `profile-setup.tsx:23-27`), contradicting `signup-draft.tsx:2-4`.
- **Push token is never unregistered on sign-out** (`auth.tsx:95-98` registers; no delete in `push.ts`/`signOut()`).
- **Recovery deep link accepts implicit tokens from an exact, craftable path** (`auth-link.ts:60-68`); test covers host confusion but not login-CSRF. Prefer PKCE code exchange only.
- Positive: refresh tokens are chunked into Keychain/Keystore (`secure-storage.ts`), cache excludes voucher/payment data, no PAN/CVC form remains, universal test login is disabled by migration 0164, in-app account deletion is wired.

### 1.5 Test gaps

Existing mobile tests cover money/tone/sessions/claim/auth-link/push/catalog (7 files). Not covered: checkout end-to-end, basket delivery, `social-auth.ts` nonce/cancel/callback validation, auth verification/recovery/sign-out clearing, i18n key completeness, draft PII purging, app-config/maintenance gate, and **zero component/route/E2E tests**. Nothing has been run on Android.

---

## 2. Web app (`web/`)

### 2.1 Blockers

| ID | Finding | Evidence | Fix |
|---|---|---|---|
| WEB-01 | `/robots.txt` is not emitted in the build. `robots.ts` lives inside the `(app)` group; Next 16 metadata files must be at the app root (unlike sitemap, which supports nesting). Crawlers get 404 and no disallow/sitemap directive. | `web/app/(app)/robots.ts:8-28`; `.next/routes-manifest.json` has no robots route | Move to `web/app/robots.ts`, verify `/robots.txt` in build output |
| WEB-02 | Two public lead forms fail for signed-out visitors because the INSERT policy allows `NULL customer_id` but the SELECT policy hides the returned row → RLS violation. `/corporate` and `/download` capture forms are dead. | `web/lib/actions/public.ts:52-71,100-108`; `0162_submit_contact_request.sql:1-14` | Add SECURITY DEFINER RPCs like `submit_contact_request`/`submit_account_deletion_request` |
| WEB-03 | `/download` shows App Store / Play badges as `aria-disabled="true"` "Coming soon"; no install path, and its only other CTA is the broken launch-list form. | `web/app/[locale]/(site)/download/page.tsx:40-53` | Add real store URLs after approval |
| WEB-04 | Cron 503s without `CRON_SECRET`; local `web/.env.local` has no such key. Production Vercel env is unverifiable from the repo. | `web/app/(app)/api/cron/route.ts:42-48`; `vercel.json:2-6` | Set `CRON_SECRET` in Vercel Production and verify a manual run |
| WEB-05 | Domain/canonical state is inconsistent: some files fall back to `tazella.com.qa` (not resolving), others to `http://localhost:3000`; local env sets localhost. | `sitemap.ts:4`, `robots.ts:3`, two marketing pages vs `(app)/layout.tsx:20`, `[locale]/layout.tsx:33`, `lib/email.ts:178`, `merchant-payment-delivery.ts:34` | Set `NEXT_PUBLIC_SITE_URL` to the canonical origin in Vercel Production; align fallbacks |

### 2.2 Functional

- **Every public page except two emits a canonical pointing at the homepage.** `[locale]/layout.tsx:37-40` sets `canonical='/${locale}'`; only `ai-gift-cards` and `plug-in-integrations` override it. Verified in built HTML (`en/faq.html`, `en/vendors.html`).
- Header active-page state compares localized pathname with neutral href (`SiteHeader.tsx:41,56`).
- `"Packages coming soon"` fallback appears on public vendor pages when no variants exist (`lib/catalog.ts:13-20`).
- Protected layouts and API routes reviewed: no unguarded admin page or service-role client in a client component.

### 2.3 Security

- Anonymous RLS failure on the two forms (WEB-02).
- `SUPABASE_SERVICE_ROLE_KEY` is reused as an internal bearer secret by the confirm route and callback (`confirm/route.ts:22-35`, `callback/route.ts:41,55-58`). Server-only, but prefer the dedicated `INTERNAL_API_KEY` already supported.
- Claim-preview rate-limit source comes from `x-forwarded-for`/`x-real-ip` (`claim/[token]/page.tsx:25-36`) — trusted behind Vercel, spoofable behind a proxy that does not overwrite them.
- Positive: constant-time cron auth, server-only admin client, partner webhook HMAC/scope checks, integration gateway HMAC+idempotency+rate limits, storage path checks, escaped signed-out input.

### 2.4 SEO / metadata

No default OG image/URL/site name or Twitter card outside two rich pages; no favicon/app icon under `web/app/`; OG locale `en_US` vs `en_QA` inconsistency; stale docs still name the Vercel preview URL. None of these blocks submission, but they hurt the launch on a new domain.

### 2.5 Build status

`npm run build` PASS (183/183 pages, ~11 min), `npx tsc --noEmit --incremental false` PASS. Only notice: `experimental.serverActions` (matches installed Next 16 docs).

---

## 3. Supabase backend

### 3.1 Blockers / security

| ID | Finding | Evidence | Fix |
|---|---|---|---|
| BE-01 | `claim-preview`, `basket-claim-preview` and `auth-gate` are missing `verify_jwt = false` in `config.toml`. Their mobile callers send no JWT/API key and treat any non-OK as "not found"/"not denied". If deployed with documented defaults, every mobile claim lookup 401s and login throttling fails open. | `config.toml:16-43`; `config.toml:40-43` comment is wrong; `claim-preview/index.ts:32-58`; `basket-claim-preview/index.ts:19-46`; `src/lib/claim.ts:44-48,176-180`; `auth.tsx:120-126,144-151` | Add `[functions.*] verify_jwt = false` entries, deploy with `--no-verify-jwt`, and verify deployed settings in the dashboard |
| BE-02 | Webhook marks an event processed even when the confirm route returns `200 {confirmed:false}` (`payment_not_paid`, `amount_mismatch`). The event is then deduped forever and the order stays unpaid unless the browser return path saves it. | `payment-webhook/index.ts:138-143`; `confirm/route.ts:59-69` | Only `markProcessed()` when `result.confirmed === true`; otherwise throw so MyFatoorah retries; add a regression test |
| BE-03 | One order can get two live invoices: `createInvoiceForOrder()` never checks for an existing invoice and `myfatoorah_payment_recorded` upserts unconditionally, overwriting `invoice_id`/`invoice_url`. MCP with a new idempotency key after expiry is the concrete trigger. | `_shared/invoices.ts:99-138`; `0120_...sql:216-233`; `mcp/tools.ts:1485-1533` | Refuse a second active invoice; never overwrite a recorded/paid invoice; test replay |
| BE-04 | MyFatoorah silently defaults to the **test** API (`apitest.myfatoorah.com`), and stored `system_settings` override env secrets. A missing/live row creates sandbox invoices. | `_shared/myfatoorah.ts:18,56-73`; `admin-payments.ts:21,41-55` | Set live `base_url`, `api_key`, `webhook_secret`, `app_public_url` in Admin → Payment management; verify a real test-mode purchase end to end |
| BE-05 | Currency inconsistency: invoice allocation divides by 100 and `DisplayCurrencyIso` is hard-coded `QAR`, while ledger migration 0145 takes currency from the order with a **KWD** fallback and the docs say the marketplace sells in KWD. | `invoice-allocation.ts:16-17`; `invoices.ts:107`; `0120_...sql:227`; `0145_...sql:47,87` | Decide the single currency before launch, make all sites consistent (KWD uses 1000 fils) |
| BE-06 | `system_settings.is_public` is not DB-enforced; flipping it would expose provider secrets through the anon-readable policy. | `0010_core_platform.sql:243-250`; `0017_rls_policies.sql:193-195` | Add a constraint/trigger forbidding public rows for secret keys |
| BE-07 | Basket claim preview has no rate limiting; `p_source` is passed but never used, unlike `claim_preview` (0140-0142/0155). | `basket-claim-preview/index.ts:19-46`; `0173_basket_claim_preview.sql:6-42` | Add per-token and per-IP buckets |
| BE-08 | Basket SQL calls unqualified `digest()` under `search_path = public`; hosted Supabase keeps pgcrypto in `extensions`, so `claim_basket`/`basket_claim_preview` can fail at runtime. | `0172_basket_claim.sql:31,50`; `0173_...sql:21,26` | Qualify as `extensions.digest`; test against the hosted DB |
| BE-09 | Internal-key checks in three functions use plain `===` rather than constant-time comparison. | `supplier-onboard/index.ts:21-23`, `upload-supplier-document/index.ts:39-41`, `sync-myfatoorah-suppliers/index.ts:12-14` | Align with the hashed `timingSafeEqual` used by the web confirm route |
| BE-10 | Unauthenticated wallet log endpoint accepts arbitrary body up to 500 chars with no rate limit. | `wallet-pass/index.ts:170-174` | Authenticate/validate and rate-limit |

### 3.2 Functional / ops

- MCP tool copy contradicts live tools ("does not create a payment link", "payment is not connected to MCP in this phase") — AI clients will give customers wrong answers (`mcp/tools.ts:285,721,1102`; README `:27,137`).
- `CustomerReference` inconsistency: Expo checkout and basket hash a `payment_reference` but send `order.id` to the provider, so `GetPaymentStatus` by `CustomerReference` works only for MCP/bulk orders (`create-payment/index.ts:205-207,308`; `create-basket-payment/index.ts:103-105,188`; `mcp/tools.ts:1615`).
- Handover deploy list omits `claim-preview`, `basket-claim-preview`, `auth-gate`, `wallet-pass`; `config.toml` comment claims an omitted function keeps its deployed setting, but a plain CLI deploy applies defaults.
- MCP README hard-codes the Supabase project ref in 6 places; `mcp/tools.ts:149-151` falls back to the Vercel preview URL.
- Wallet pass content hard-codes `https://tazella.com.qa` as the support link (`_shared/wallet/content.ts:89`).
- MCP computes `commission_minor`/`vendor_share_minor` while the handover says never deduct a commission and sellers are credited the full `total_minor` — reconcile before trusting finance reports.
- CORS preflight contract in `payment-webhook` lists `x-signature` but the function reads `myfatoorah-signature`; harmless server-to-server, incomplete contract.
- Positive: no hard-coded API/service-role keys in tracked functions; `system_settings` secrets use `is_public:false`; audit/webhook tables have RLS with no anon policies.

### 3.3 Test gaps

Only pure helpers are tested (5 files under `supabase/functions/`). No HTTP-level tests for JWT enforcement, webhook HMAC/dedup/`confirmed:false`, invoice creation, MCP tools/idempotency, supplier onboarding, auth-gate/claim rate limits or wallet HTTP routes. DB money-path tests (7) are strong but skip without `TEST_DATABASE_URL`.

Minimum pre-launch additions: webhook "no processed_at when unconfirmed", deploy-config assertion for the three `verify_jwt=false` functions, "refuse second invoice for one order", and a hosted-DB basket-claim test (catches BE-08).

---

## 4. Store and domain launch operations

### 4.1 Hard blockers

| ID | Finding | Fix |
|---|---|---|
| OPS-01 | `submit.production` is empty in `eas.json:36-38`; no Apple team id / ASC app id / Play service account anywhere. | Register explicit App ID + Play package `qa.tazella.app`, enable Sign in with Apple, fill submit profile, store Play JSON outside Git |
| OPS-02 | No screenshots, feature graphic or store listing copy exists. `assets/` has icons/splash only. | Capture real screenshots (EN+AR, phone+tablet, 6.9" iPhone), write descriptions, 1024×500 feature graphic; use in-person-redemption wording |
| OPS-03 | No configured privacy policy/support/account-deletion URLs in ASC/Play; live URLs are on the Vercel preview domain and `tazella.com.qa` does not resolve. | Attach domain, then enter `https://<domain>/{en,ar}/privacy`, `/contact`, `/account-deletion` |
| OPS-04 | APNs key and FCM V1 credentials absent from EAS. | Create in Apple/Firebase portals, register with `eas-cli credentials`, verify on device |
| OPS-05 | Android has never been run. Target API 36 and 16 KB page support unverified. | Build AAB, inspect manifest/native libs, dry-run full review script on a real device |
| OPS-06 | Payments default to test mode (BE-04); live `system_settings` value cannot be verified from the repo. | Verify live key/base URL/webhook/APP_PUBLIC_URL; one real test-mode purchase per flow |
| OPS-07 | No reviewer demo account exists; `appreview@tazella.com.qa` / `demo-review@tazella.com.qa` passwords are placeholders. | Create accounts with a card in wallet; fill notes and Play App access |
| OPS-08 | Brand-use authorization for Sephora/H&M/Lulu names/logos not found in repo. | Obtain written authorization before using them in listing/screenshots |

### 4.2 Apple

Explicit App ID (not wildcard), Sign in with Apple capability, Supabase Apple Client IDs (`qa.tazella.app`, plus dev/Expo Go variants removed before launch), App Privacy labels (including Photos + Audio), export-compliance consistency with `ITSAppUsesNonExemptEncryption: false`, privacy manifest `PrivacyInfo.xcprivacy`, associated domains only if universal links are required, unify `hello@`/`privacy@`/`legal@`/`support@` mailboxes, TestFlight dry run.

### 4.3 Google Play

Organisation account preferred (avoids 12-testers/14-days rule; D-U-N-S can take 30 days); service account with release permissions; corrected Data Safety; Financial features "Other" declaration verbatim from `google-play-readiness.md:22-26`; account-deletion URL; App access credentials; content rating/audience; no "free"/"#1"/price in name/icon; staged rollout.

### 4.4 Domain cutover

1. Attach `tazella.com.qa` (+ `www`) to the Vercel project `giftcards`; verify `/en/privacy`, `/en/terms`, `/en/account-deletion`, `/en/contact`, `/claim/[token]`.
2. Change `EXPO_PUBLIC_SITE_URL` in **all three** EAS profiles (`eas.json:14,23,32`) and root `.env`; rebuild all profiles. This drives claim links and the payment callback allowlist.
3. Set `NEXT_PUBLIC_SITE_URL` in Vercel Production; align fallback URLs (WEB-05).
4. Set Supabase `APP_PUBLIC_URL` and `TAZELLA_SITE_URL` secrets (`mcp/tools.ts:149-151` still falls back to the Vercel preview URL).
5. Re-register the MyFatoorah webhook on the new origin; confirm browser return closes back into `tazella://`.
6. Supabase Auth redirect URLs: allow `tazella://auth-callback`, remove `exp://**` and Expo Go Client ID. Note the typo in `social-sign-in-setup.md:123` (`rxrrbwnsgzpinirzme`); use the real ref from the dashboard.
7. Email DNS: verify sending domain in Resend, publish SPF/DKIM/DMARC/return-path, register the domain for Apple private relay, ensure `support@` is monitored.
8. `WALLET_PUBLIC_BASE_URL` must be set **before issuing any pass** (changing it later invalidates installed passes).

### 4.5 Go-live hardening

Wallet credentials (9 secrets) or keep "not available yet" and make no Wallet claims; monitoring/alerting (none exists, free tier has no paid alerting — add uptime, crash and payment-failure alerts or assign a named owner with daily checks); backups/retention (append-only tables have no retention, 500 MB DB); legal entity review with counsel; download page store links; version strings aligned with ASC/Play.

---

## 5. Dependencies and repo health

| ID | Finding | Fix |
|---|---|---|
| DEP-01 | `expo-doctor`: missing required peer dependencies `expo-asset` (needed by `expo-audio`) and `react-native-worklets` (needed by `react-native-reanimated`). **The app may crash outside Expo Go** — i.e. in the store builds. | `npx expo install expo-asset react-native-worklets` |
| DEP-02 | `expo-doctor`: 8 packages behind SDK 58 expectations (`expo` 58.0.26 vs ~58.1.0, plus crypto/dev-client/file-system/image/notifications/router/splash-screen). | `npx expo install --fix`, then re-run doctor and all checks |
| DEP-03 | Config schema check failed due to a TLS/network error (not a code defect). | Re-run `npx expo-doctor` on a stable network |

Existing CI (`.github/workflows/{mobile,web,db}.yml`) runs lint, typecheck, tests and the Postgres money-path suite on every push/PR — good baseline, but it does not catch the issues above. Historical docs (`HANDOVER-REVIEW.md`, `payment-processing-architecture.md`, `ADVERTISING_SYSTEM_PLAN.md`) are explicitly stale; do not treat them as current.

---

## 6. Master fix plan — ordered, with exit gates

### Phase A — Make it buildable and submittable (do first; ~1-2 days)

1. DEP-01/02: install peer deps, align Expo versions, re-run `expo-doctor` until clean.
2. MOB-01: `eas-cli init`, commit real project id.
3. OPS-01: register App ID + Play package, enable Sign in with Apple, fill `eas.json` submit, add `ios.appleTeamId`.
4. OPS-04: create APNs key + FCM V1 credentials in EAS.
5. Build a development build and an internal production build for **both platforms** and install on real devices. **Gate: app launches and stays up on iOS and Android.**

### Phase B — Money and security correctness (do before ANY real payment; ~3-5 days)

1. BE-02 webhook confirmed:false fix + regression test.
2. BE-03 single-active-invoice guard + replay test.
3. BE-01 add `verify_jwt=false` for the three functions; deploy with flags; verify deployed settings and mobile claim + login-throttle paths.
4. BE-04/BE-05: confirm live MyFatoorah settings and decide the single currency; make all four sites consistent.
5. BE-06→BE-10 hardening; BE-08 hosted-DB verification.
6. Add the four minimum tests listed in §3.3; run `npm test`, `npm run test:db` against a real database.
7. **Gate: one test-mode purchase completes on iOS, Android and web; webhook alone (browser closed) issues the card; duplicate webhook does not double-fulfil; refund works.**

### Phase C — Core flows and privacy (~3-5 days)

1. MOB-03 basket delivery, MOB-05 claim success, deep-link redirect, claim social sign-in, promo codes, checkout success state, notification permission and tap routing, i18n keys, support stubs, dead toggles.
2. Clear gift-draft PII on sign-out/deletion; stop passing PII in navigation params; unregister push token on sign-out.
3. WEB-02 lead-capture RPCs; WEB-04 cron secret; WEB-01 robots file.
4. Gate: full review script passes signed-out and signed-in in EN and AR on both platforms; account deletion verified on device.

### Phase D — Domain and declarations (can run in parallel with C once accounts exist; ~2-4 days + DNS/account waits)

1. OPS-03/D1-D8 domain cutover in the order listed in §4.4; rebuild all EAS profiles; redeploy web.
2. OPS-02 screenshots/listing; WEB-03 real store links; WEB-05 canonicals/OG/favicon.
3. MOB-02/OPS-07 reviewer accounts + notes; OPS-08 brand authorization.
4. MOB-04/OPS-08 corrected Data Safety, App Privacy and legal copy; financial-features declaration.
5. Gate: every public URL returns 200 on the custom domain, signed out, in both locales.

### Phase E — Submission and staged rollout

1. Apple: fill App Privacy, export compliance, privacy manifest, review notes; upload and TestFlight dry run; submit.
2. Google: organisation account checks, App content forms, screenshots, App access, internal AAB test on device, then closed test if required, then staged rollout.
3. Verify the actual installed store build (not just local) completes checkout, claim, push and deletion.

### Phase F — Post-launch hardening (within the first week)

Wallet credentials or explicit "unavailable" copy; monitoring/alerting; backups and retention; legal review; remove Expo Go/dev redirects from Supabase; archive the audit result and update `docs/handover/01-setup-and-deployment.md` with the real domain, project id and deployed-function list.

---

## 7. Inputs I need from you before the final go-live steps

1. Apple Developer account + App Store Connect access (team id, explicit App ID, app record).
2. Google Play Console access (organisation vs personal, service-account JSON).
3. The exact custom domain and DNS access (currently `tazella.com.qa` does not resolve).
4. Supabase dashboard access to verify deployed function JWT settings and `system_settings` live/test values (cannot be read from the repo).
5. Vercel Production env values (site URL, cron secret) and MyFatoorah portal access for webhook/callback registration.
6. Decisions: single currency (QAR or KWD), wallet-pass launch or "not available yet", universal links or custom scheme only, and whether to keep auth-gate.
7. Reviewer account credentials you want used, plus real support contact email/phone.

---

## 8. What cannot be verified from this repository

- Whether the Apple/Google accounts and ASC/Play app records exist, and their exact ids.
- Deployed Edge Function `verify_jwt` settings and deployed code version.
- Live values in `system_settings`, Supabase secrets and Vercel Production env.
- DNS records for `tazella.com.qa`, Resend domain verification, and mailbox monitoring.
- Brand-use authorizations.
- Real-device behaviour: iOS/Android push receipt, Keychain chunk round-trip, camera/mic prompts, 16 KB page compatibility, and the full purchase/refund/claim path.

These are verification items in the plan, not assumptions of correctness. No gitignored secret values were read or printed during this audit.
