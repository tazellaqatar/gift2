# Pre-Launch Bug Audit

**Date:** 2026-12-01  
**Scope:** Fresh, full-depth, read-only audit across the entire repo (mobile, web, Supabase, packages, scripts, config).  
**Target context:** Mobile app store deployment (iOS/Android). Findings are tagged with mobile store impact where relevant.  
**Requested extras:** mock/demo data leakage, duplicate code, dead code/unreachable flows, bug report; wallet pass given light coverage only (user is actively working on it).  
**Note:** This is a fresh audit. `docs/LAUNCH-READINESS-AUDIT.md` was not used as baseline, though some issues may overlap.

## Status

- [x] Audit subagents launched (8 areas)
- [x] Read-only checks run (partial - see below)
- [x] Audit reports merged (all 8 areas)
- [x] Mock/demo data deletion performed (requested by user)
- [ ] Final verification after deletions (typecheck/tests/build should be rerun)

## Read-only Check Results

| Check | Result | Notes |
|---|---|---|
| `npm test` (root, Vitest) | **PASS** | 21 files passed, 3 skipped; 140 tests passed, 26 skipped (166). |
| `npx tsc --noEmit` (root/mobile) | **PASS** | No output / exit 0. |
| `npx expo lint` | **INCONCLUSIVE** | Command timed out in harness before final output; rerun manually. |
| `npm run build` (`web/`) | **PASS** | Next.js 16.4.6 (Turbopack) built successfully; 187 static pages generated. Build emitted experimental `serverActions` notice. |
| `npm run test:db` | **SKIPPED** | `TEST_DATABASE_URL` not set. |
| `expo-doctor` | **NOT RUN** | Not executed in this pass. |

## Executive Summary (preliminary)

**Confirmed deploy blockers / critical risks already identified:**

1. **Demo payment RPCs are executable by any authenticated user** — `create_demo_order` and `create_demo_basket_payment` are granted to `authenticated` in the latest migration (`0197`), and no later migration revokes them. Any logged-in user can mint paid demo cards without payment/ledger. **Mobile store impact: critical** (free entitlements/fraud/data integrity).
2. **MyFatoorah defaults to test gateway** — `supabase/functions/_shared/myfatoorah.ts` defaults to `https://apitest.myfatoorah.com`; web fallbacks also default to test. Misconfigured production can charge/create sandbox invoices. **Mobile store impact: critical**.
3. **Production EAS config points to preview site URL / no env separation** — `eas.json` production uses `https://giftcards-jade.vercel.app` and same Supabase project values across profiles. **Mobile store impact: critical**.
4. **EAS project ID is placeholder** — `app.json` `extra.eas.projectId` is all zeros. **Mobile store impact: critical** (EAS build/submit association).
5. **Claim signup false success** — claim signup can navigate to success when email confirmation is required and the gift was never claimed. **Mobile store impact: critical/high trust failure**.
6. **Claim/admin token leakage paths** — manual voucher issuance puts raw claim token in URL; gift drafts persist recipient PII in plaintext AsyncStorage. **Mobile store impact: high** (bearer token / PII leakage).
7. **Public web lead forms fail for signed-out users due RLS** — corporate/download/support-adjacent public inserts fail because anon cannot read inserted row. **Mobile store impact: medium** (store-facing/support/lead flows), but real bug.

**Mock/demo leakage:** mobile mock module is mostly dev-gated, but demo RPCs, seed files, and some hardcoded/fabricated UI data remain risky. Full deletion requested and pending.

---

## Mock / Demo Data Findings

### Previously identified in this session (re-verified by code read)

| Severity | File:line | Issue | Why it matters / mobile store impact | Repro or reachability | Suggested fix | Status |
|---|---|---|---|---|---|---|
| CRITICAL | `supabase/migrations/0197_demo_orders_use_platform_pricing_settings.sql:205-208,360-361` | `create_demo_order` and `create_demo_basket_payment` are granted to `authenticated`; functions only require `auth.uid()`. No later migration revokes. | Any logged-in user can mint paid demo gift cards/basket contributions with no MyFatoorah payment, no ledger/payment row. Direct fraud/entitlement creation; app-store backend integrity risk. | Authenticated user calls Supabase RPC directly. Reachable in production unless revoked. | Add migration revoking EXECUTE from `authenticated/anon/public`; remove demo RPCs or gate behind admin-only/dev-only role; delete client wrappers/buttons. | **Fixed in repo** (migration `0198_revoke_demo_payment_rpcs.sql` added; deploy required) |
| CRITICAL | `supabase/functions/_shared/myfatoorah.ts:18,65` (also web fallbacks in `web/lib/myfatoorah.ts:21`, `web/lib/actions/admin-payments.ts:21`, `web/lib/actions/advertising.ts:747`) | Payment gateway defaults to MyFatoorah test base URL. | Misconfig can route real users to test gateway/sandbox invoices. | Missing/empty `base_url` setting/env. | Fail closed in production; require explicit live Qatar base URL; startup/admin health check. | Open |
| HIGH | `eas.json:14,23,32` | All EAS profiles, including production, set `EXPO_PUBLIC_SITE_URL=https://giftcards-jade.vercel.app`. | Claim links, payment return/callback allowlist, and web handoff may point at preview domain. | Production mobile build uses embedded env. | Set canonical production domain in all profiles before store build; verify deep links/callbacks. | Open |
| HIGH | `src/lib/baskets.tsx:274` | Mock baskets loaded when `!hasSupabaseConfig`; should be `demoMode` like other fallbacks. | Misconfigured release build could show fake baskets/messages/participants. | Release build missing Supabase env; `demoMode` is false in release but `hasSupabaseConfig` also false. | Gate on `demoMode` only; in non-demo missing-config state return empty/error. | **Fixed in repo** (mock fallback removed) |
| HIGH | `src/lib/data.ts:675-724`, `app/(customer)/checkout/payment.tsx:151-188,288-295`, `app/(customer)/basket/contribute.tsx:167-192,328-330` | Demo order/basket payment client wrappers exist; UI is dev-gated but wrappers callable from code. | Latent misuse; encourages keeping dangerous backend RPCs. | Dev UI hidden in release; wrappers still present. | Delete wrappers and dev buttons as part of mock-data removal; revoke backend RPCs. | **Fixed in repo** |
| MEDIUM | `supabase/seed.sql`, `supabase/seed-demo-data.sql` | Demo/seed datasets contain demo users, DEMO orders, seeded ads/cards/businesses. | If applied to production DB, pollutes real data and confuses operations/support. | Manual SQL run / reset misuse. | Remove/relocate to clearly non-prod fixtures; add loud warnings and CI guard; verify prod DB has no DEMO rows. | **Fixed in repo** (seed files deleted) |
| MEDIUM | `src/lib/mock-data.ts` | Large mock dataset (2,273 lines) used by demo mode. | Dev-only by default, but increases risk of accidental fallback/regression; requested for deletion. | Imported by data/baskets paths. | Delete after removing/failing-safe all consumers. | **Fixed in repo** |
| LOW | `supabase/sandbox/seed.sql`, `packages/wordpress/tazella-gift-cards/tests/sandbox/**` | Sandbox/mock gateway fixtures and credentials. | Should never be applied to production; mock platform should stay draft. | Manual misuse. | Keep isolated under tests/sandbox; ensure not deployed/applied; verify no sandbox creds in prod. | Open |

---

## Audit Findings

### A. Mobile Auth & Session

| Severity | File:line | Issue | Why it matters / mobile store impact | Repro or reachability | Suggested fix |
|---|---|---|---|---|---|
| CRITICAL | `app/claim/[token]/signup.tsx:35-44` | Claim signup navigates to success even when account is not confirmed and gift was never claimed. | False-success; gift not bound; trust/support/store-review risk. | Email confirmation enabled; sign up from claim flow; `signUp()` returns no session but UI goes to success. | Only show success after confirmed claim; persist claim intent and resume after verification/sign-in. |
| HIGH | `src/lib/auth.tsx:185-194`, `src/lib/push.ts:109-134` | Sign-out does not unregister/deactivate push token; no unregister API. | Shared-device notification leakage/privacy risk. | User A signs in, registers push, signs out; user B signs in on same device. | Add push token unregister/deactivate on sign-out and account deletion. |
| HIGH | `src/lib/auth.tsx:185-194`, `src/lib/cache.ts:75-94`, `app/(customer)/profile/delete.tsx:31-43` | Local cleanup on sign-out/account deletion incomplete; cache only invalidates `profile:` prefix. | Stale user data can persist on device; deletion flow can leave residue. | Sign out/delete after browsing cached data. | Central `clearLocalUserState()` wiping user-scoped cache, drafts, push token, secure session artifacts. |
| HIGH | `app/(auth)/notifications-permission.tsx:17-40` | "Enable notifications" only navigates; does not request permission/register token. | Broken onboarding permission flow; missed notifications. | Fresh install; tap Enable notifications - no OS prompt/token registration. | Call `enablePushNotifications()` and handle states; separate explicit skip. |
| HIGH | `app/(auth)/verify-email.tsx:41-79` | Email verification uses wrong OTP type and resend no-ops without session while ignoring email param. | Users can be blocked from confirming account. | Email-confirm signup flow; resend with no session; verify OTP type mismatch. | Use correct signup confirmation type; resend using email param; show feedback. |
| HIGH | `src/lib/auth.tsx:20,67-76,205-212`, `src/lib/auth-link.ts:60-68`, `app/(auth)/reset-password.tsx:20-31` | Recovery gating depends on `PASSWORD_RECOVERY` event; implicit recovery links may set session but not recovery flag. | Valid recovery links can fail, locking users out. | Implicit recovery link sets session without recovery state. | Make recovery intent explicit in auth-link handler; prefer PKCE-only; add tests. |
| MEDIUM | `app/(auth)/sign-up-phone.tsx:45-49`, `app/(auth)/verify-email.tsx:22-27,49`, `app/(auth)/profile-setup.tsx:23-27` | PII passed through route params during signup. | PII can leak into nav/history/logs/crash reports. | Complete email-confirm signup flow and inspect route params. | Keep PII in SignupDraft/secure state only. |
| MEDIUM | `app/claim/[token]/login.tsx:55-77`, `app/claim/[token]/signup.tsx:50-86` | Claim auth screens lack Apple/Google sign-in. | Social-only users cannot complete claim. | Open claim link with Apple/Google-only account. | Add `SocialSignInButtons` and post-auth claim handling. |
| MEDIUM | `app/claim/[token]/details.tsx:92-97`, `app/claim/[token]/instructions.tsx:32-36`, `app/claim/[token]/add.tsx:25-70` | Add-to-wallet/re-claim path can reattempt claim after already claimed. | Confusing errors/post-claim UX. | Open details/instructions after claim and tap Add to wallet. | Make add flow idempotent; hide/repurpose CTA when already claimed. |
| MEDIUM | `app/claim/[token]/qr.tsx:37-46` | QR renders before gift loaded; can encode empty voucher. | Invalid QR at redemption point. | Fetch failure/slow load on QR screen. | Gate rendering on loaded gift/voucherId; show loading/error. |
| LOW | `app/(auth)/verify-email.tsx:22` | Placeholder `you@example.com` used when email param missing. | Minor polish/unfinished feel. | Route without email param. | Require email from draft/state; remove placeholder default. |
| LOW | `src/lib/auth.tsx:95-98,185-194` | No centralized local-user-state cleanup lifecycle. | Cross-account residue/regression risk. | Code inspection. | Add `clearLocalUserState()` and use in sign-out/delete/invalidation. |

### B. Mobile Purchase / Gift / Basket / Claim

| Severity | File:line | Issue | Why it matters / mobile store impact | Repro or reachability | Suggested fix |
|---|---|---|---|---|---|
| HIGH | `app/(customer)/basket/send.tsx:98-156`, `src/lib/baskets.tsx:790-820` | Basket delivery contact info collected but not persisted/sent. | Email/SMS basket delivery cannot be fulfilled; users think sent. | Choose Email/SMS, enter contact, send; only name/message/status persisted. | Persist delivery method + destination; create delivery record before completion. |
| HIGH | `app/(customer)/basket/send.tsx:116-156` | Basket marked completed before claim link mint/delivery succeeds for link/WhatsApp. | Completed basket may have no usable recipient link. | `sendBasket` succeeds then link mint/WhatsApp fails. | Mint/create delivery before finalizing; make atomic server-side or add resend state. |
| HIGH | `app/(customer)/checkout/summary.tsx:73-137`, `app/(customer)/checkout/payment.tsx:107-125` | Promo code UI is cosmetic; discount not stored/sent/applied. | Misleading pricing/charge amount; complaint/refund risk. | Apply promo, continue to payment; full amount charged. | Remove promo UI or implement end-to-end server-authoritative promo. |
| HIGH | `app/claim/[token]/signup.tsx:35-46` | Claim signup false success when no session created. | Gift not claimed but user sees success. | Email confirmation signup from claim. | Only success after claim; pending verification flow otherwise. |
| HIGH | `app/claim/[token]/login.tsx:34-44`, `app/claim/[token]/signup.tsx:38-40`, `app/claim/[token]/add.tsx:31-57` | Login/signup claim screens gift-only; basket tokens fail. | Basket recipients blocked from claiming. | Open basket token, auth via claim login/signup. | Unified token-type-aware claim handler. |
| MEDIUM | `app/claim/[token]/index.tsx:30-55` | Gift-first/basket-fallback has loading race; can show invalid link briefly. | False error on valid basket deep links. | Basket token where gift lookup resolves null before basket resolves. | Single pending state across both lookups. |
| MEDIUM | `src/lib/gift-draft.tsx:73,103-151` | Draft persists recipient PII/message in plaintext AsyncStorage, no user scoping/TTL. | PII residue/shared-device leak. | Enter recipient details, abandon/restart; data persists under same key. | Minimize/encrypt sensitive draft, scope by user, TTL, clear on sign-out/switch. |
| MEDIUM | `app/claim/[token]/add.tsx:25-66`, `app/claim/[token]/basket.tsx:25-45` | Auto-claim effects can double-fire on remount; no in-flight guard. | Duplicate RPCs/noisy edge-case failures. | Strict/dev remount or remount scenarios. | Ref-based once/in-flight guard; idempotent same-user success. |
| MEDIUM | `app/claim/[token]/details.tsx:26-100`, `app/claim/[token]/qr.tsx:20-45`, `app/claim/[token]/instructions.tsx:23-37` | Missing robust loading/not-found/error states; QR can encode empty voucher. | Broken redemption UX. | Failed/slow gift fetch. | Add loading/error/not-found guards; disable QR until valid. |
| MEDIUM | `app/(customer)/checkout/payment.tsx:80-106,121` | Payment can proceed when gift media upload missing/null. | Paid gift loses selected media. | Upload fails/returns null; payment still submits. | Block payment until required media uploaded; per-item retry/status. |
| MEDIUM | `app/(customer)/checkout/payment.tsx:44-52,107-125` | No revalidation of draft amount/variant against current offer before payment. | Stale/invalid draft can cause bad payment attempts. | Stale draft or tampered storage. | Re-fetch offer and validate amount/variant/active/min/max before payment. |
| MEDIUM | `app/(customer)/checkout/processing.tsx:29-100` | Polling/routing effect depends on mutable draft; can restart/misroute. | Checkout completion race/inconsistency. | Draft changes while processing screen mounted. | Capture routing flags once; separate polling from mutable draft deps. |
| MEDIUM | `app/(customer)/basket/contribute.tsx:102-157` | New basket created before real payment confirmed. | Orphan empty baskets on abandoned payments. | Start new basket contribution, cancel/fail before webhook settlement. | Pending basket/payment intent; hide until settled or cleanup expired. |
| LOW | `app/(customer)/checkout/summary.tsx:105-118` | Misleading summary row label/value (`Gift card` / `checkout.amount`). | Confusing checkout UI. | Open summary screen. | Show actual formatted amount. |
| LOW | `app/claim/[token]/index.tsx:110-112` | Basket total formatted manually as `QAR ...toFixed(0)`. | Locale/currency inconsistency. | Basket claim landing. | Use `formatMoney`. |
| LOW | `app/claim/[token]/login.tsx:34-44`, `app/claim/[token]/signup.tsx:35-46` | No token-present guard before claim/navigation. | Bad deep-link/malformed route gives confusing error. | Open claim login/signup without token. | Early invalid-link guard. |

### C. Mobile Remaining Screens / Components / Config

| Severity | File:line | Issue | Why it matters / mobile store impact | Repro or reachability | Suggested fix |
|---|---|---|---|---|---|
| HIGH | `app/(customer)/support/chat.tsx:35-60` | Every chat send creates a new support request/ticket. | Support spam, duplicate tickets, poor UX. | Send 2+ messages in support chat. | Create one ticket/thread, append messages; or gate/remove until ready. |
| HIGH | `app.json:89-93`, `src/lib/push.ts:72-83,109-133` | EAS project ID placeholder all-zero; push token registration exits. | Push notifications won't work in real builds. | Any build using current config; `easProjectId()` returns undefined. | Set real EAS project ID and rebuild. |
| HIGH | `app/(customer)/businesses/index.tsx:100`, `app/(customer)/business/[id].tsx:156`, `app/(customer)/gift/[id]/index.tsx:154`, `app/(customer)/basket/pick.tsx:302`, `src/components/OfferCard.tsx:82`, `src/components/DiscoveryCards.tsx:151,210,276` | UI fabricates `4.8` rating when missing. | Deceptive social proof; trust/policy risk. | Any business/offer with null rating. | Show "New"/no rating unless real rating exists. |
| MEDIUM | `app/(customer)/support/refund-status.tsx:18-30` | Refund status screen is stub/always empty. | Dead-end support feature. | Open refund status. | Implement real status or hide until ready. |
| MEDIUM | `app/(customer)/support/report-gift.tsx:32` | Wrong label (`common.search`) and hardcoded `card-1` placeholder. | Unfinished/confusing UI. | Open report gift screen. | Use proper i18n label/placeholder. |
| MEDIUM | `app/(admin)/admin.tsx:14-47` | Mobile admin placeholder/stub shipped; misleading "loading" body. | Dead route/unpolished surface. | Direct route/deep link. | Remove, dev-gate, or explicit unavailable screen. |
| MEDIUM | `app/(customer)/(tabs)/profile.tsx:176-179` | App version hardcoded to `1.0.0`. | Version drift/confusing support. | Open profile. | Read from `expo-constants`/`expo-application`. |
| LOW | `app/(customer)/support/index.tsx:63-65`, `app/(customer)/support/chat.tsx` | Hidden but routable live-chat stub. | Reachable dead-ish feature; can create ticket spam. | Direct route/deep link. | Remove/gate until implemented. |
| LOW | `app/(customer)/notifications/preferences.tsx:55-75,141` | Push toggle initial/loading state can flicker. | Minor UX confusion. | Open notification preferences before async load completes. | Initialize from loaded state or show loading. |

### D. Web Public + Auth

| Severity | File:line | Issue | Why it matters / mobile store impact | Repro or reachability | Suggested fix |
|---|---|---|---|---|---|
| HIGH | `web/lib/actions/public.ts:40-74,95-111` | Public corporate enquiry and launch-list inserts fail for signed-out users due RLS (anon can insert but not select returned row). | Broken public forms on store-facing pages; lead capture fails. | Submit `/en/corporate#enquiry` or `/en/download` while signed out. | Use SECURITY DEFINER RPCs like contact/deletion flows. |
| HIGH | `web/lib/email.ts:177-184` | `siteUrl()` falls back to `http://localhost:3000`; claim links built from it. | Misconfigured prod can email localhost claim links to mobile users. | Missing `NEXT_PUBLIC_SITE_URL` in env and claim email path. | Centralize canonical origin; fail fast or use production fallback; require env in prod. |
| MEDIUM | `web/app/[locale]/layout.tsx:30-40` | Locale layout sets canonical to locale root for all child pages; most pages don't override. | SEO/discoverability issues for privacy/terms/support/account-deletion pages used in store review. | Inspect metadata on child pages. | Per-page canonical/alternates helper. |
| MEDIUM | `web/app/[locale]/layout.tsx:33-36`, `web/app/(app)/layout.tsx:20`, `web/app/(app)/sitemap.ts:4`, `web/app/(app)/robots.ts:3` | Inconsistent site-origin fallbacks (`localhost` vs `tazella.com.qa`). | Wrong OG/canonical/sitemap signals in misconfig. | Missing env. | One canonical site URL resolver. |
| MEDIUM | `web/proxy.ts:8-18` | Session-refresh proxy matcher omits `/reset-password`. | Password recovery cookie/session edge cases. | Recovery flow routes to `/reset-password` outside matcher. | Include `/reset-password` in matcher. |
| LOW | `web/app/(app)/claim/[token]/page.tsx:99-108,118-151` | Claim page renders media URLs from DB without scheme/host validation. | Untrusted external content load on public claim page. | Malformed/compromised media URL in DB. | Allow only expected https/Supabase origins. |
| LOW | `web/lib/actions/public.ts:40-74,95-111` | Minimal validation on enterprise enquiry/launch-list before insert attempt. | Noisy failures/inconsistent behavior. | Submit malformed email. | Validate email/length; move to RPC. |

### E. Web Dashboards / Actions

| Severity | File:line | Issue | Why it matters / mobile store impact | Repro or reachability | Suggested fix |
|---|---|---|---|---|---|
| HIGH | `web/lib/actions/admin.ts:251-255` | Manual voucher issuance redirects with raw claim token in URL query string. | Claim tokens are bearer secrets; URL leakage via history/logs/referrers/analytics can allow unauthorized gift claim. Affects shared backend issuance. | Admin issues manual voucher; redirect includes `?claim=<token>`. | Return token once in POST-rendered state/short-lived flash; never put claim token in URL/query logs. |
| MEDIUM | `web/lib/actions/vendor.ts:186-197` | `removeVendorLocation` missing redemption-staff role guard present on `addVendorLocation`. | Redemption staff can delete vendor locations, breaking storefront/discovery data shared with mobile. | Redemption staff submits `removeVendorLocation` for own vendor. | Add same role guard as add/location-edit actions. |
| MEDIUM | `web/lib/actions/vendor.ts:462-502,504-528` | `addProductVariant` and `toggleProductVariant` do not block `redemption_staff`. | Staff can mutate sellable catalog/package configuration. | Redemption staff calls variant add/toggle actions. | Block redemption staff consistently with other product mutation actions. |
| MEDIUM | `web/lib/actions/partner.ts:15-71,73-109` | Enterprise partner logo/banner upload/remove uses session storage client; codebase indicates RLS blocks enterprise partner `vendor-media` writes. | Enterprise branding uploads/removals may fail. | Enterprise owner/manager uploads/removes partner image. | Use `createAdminClient()` for authorized partner media operations or add explicit storage RLS. |
| MEDIUM | `web/lib/actions/public.ts:40-74,95-111` | `submitEnterpriseEnquiry` and `joinLaunchList` do direct inserts into `support_requests`; adjacent public flows use RPCs because anon RLS blocks returned row. | Public lead-capture forms can fail for signed-out users. Mobile store impact indirect but breaks store-facing pages. | Signed-out visitor submits corporate enquiry or download launch list. | Move to narrow SECURITY DEFINER RPCs with validation/rate limiting. |
| LOW | `web/app/(app)/api/merchant-payment/callback/route.ts:18-41,55-67` | Callback redirect falls back to request origin when `NEXT_PUBLIC_SITE_URL` missing and skips confirmation in that misconfigured state. | Misconfigured deploy can create confusing/broken return flow; Host-header-influenced redirect risk. | Missing `NEXT_PUBLIC_SITE_URL`; request with attacker-controlled Host. | Require trusted configured app URL; fail closed on missing config. |

### F. Supabase Schema / RLS / Data

| Severity | File:line | Issue | Why it matters / mobile store impact | Repro or reachability | Suggested fix |
|---|---|---|---|---|---|
| CRITICAL | `supabase/migrations/0197_demo_orders_use_platform_pricing_settings.sql:6-209,205-209` (and `0188/0189`) | `create_demo_order` is SECURITY DEFINER, creates paid demo orders, bypasses exposure caps via `mf.internal`, fulfills vouchers, granted to `authenticated` with no admin/dev gate. | Any signed-in user can mint free paid gift cards/vouchers without payment. Direct fraud/monetization bypass. | Authenticated RPC call to `create_demo_order` for any published active product. | Revoke execute in prod, drop/restrict to service_role, reject `demo-*` invoices in fulfilment in prod. |
| CRITICAL | `supabase/migrations/0197_demo_orders_use_platform_pricing_settings.sql:210-361` (and `0190`) | `create_demo_basket_payment` same class: SECURITY DEFINER paid demo fulfillment, granted to `authenticated`, participant-only guard. | Authenticated basket participant can fabricate paid basket contributions/cards without payment. | Authenticated basket participant calls RPC. | Revoke/drop/restrict; reject demo basket invoice prefixes in prod. |
| HIGH | `supabase/seed.sql:1+`, `supabase/seed-demo-data.sql:1+`, `supabase/sandbox/seed.sql:1+` | Destructive/demo seeds include truncation/deletes, trigger/audit bypass, known test credentials, fixed demo users/roles/admins, sandbox keys. | Accidental seed/reset against prod can wipe data, create backdoor-like accounts, pollute catalog. | Operational misuse (`db reset`/manual seed on wrong project). | Isolate non-prod seeds, remove known passwords, add strong guards/docs, never run in prod. |
| MEDIUM | `supabase/migrations/0002_functions_and_triggers.sql:106-158,302-303` (grants preserved through `0012`) | `claim_card` is SECURITY DEFINER callable by `anon,authenticated`; anonymous call can mark claimed with `claimed_by = null` and clear token hash. | Token burn/confused claim state; wider attack surface than intended `claim_voucher`. | Direct RPC as anon/authenticated with valid token hash context. | Revoke anon/authenticated; make internal or require `auth.uid() IS NOT NULL`. |
| MEDIUM | `supabase/migrations/0010_core_platform.sql:425-464`, `0017_rls_policies.sql:200-207` | `write_audit` is SECURITY DEFINER granted to `authenticated`; any user can insert arbitrary audit rows. | Audit log poisoning/integrity loss. | Authenticated RPC to `write_audit`. | Revoke from authenticated/anon; restrict to service_role/trusted definer functions. |
| LOW | `supabase/migrations/0010_core_platform.sql:455-464` | `is_admin()` granted to `authenticated, anon`. | Minor role-introspection disclosure. | Anonymous RPC call. | Revoke from anon unless required. |
| LOW | `supabase/migrations/0028/0140/0142/0155_claim_preview*.sql` | `claim_preview` had risky historical exposure (anon, voucher_code) before hardening. | Mis-deploy with old schema could expose claim data. | Only on outdated migration state. | Ensure prod is at head; keep service-role-only + rate limiting. |

### G. Supabase Edge Functions

| Severity | File:line | Issue | Why it matters / mobile store impact | Repro or reachability | Suggested fix |
|---|---|---|---|---|---|
| HIGH | `supabase/config.toml:40-43`, `supabase/functions/claim-preview/index.ts:1-63`, `supabase/functions/basket-claim-preview/index.ts:1-47`, `supabase/functions/auth-gate/index.ts:1-115` | Public/pre-auth functions omitted from config; comment says omitted functions keep default JWT verification. `claim-preview`/`basket-claim-preview` have no Supabase JWT auth; `auth-gate` is pre-auth. | If gateway JWT verification is enabled on deploy, mobile claim previews and pre-login auth-gate calls can 401 before function code runs. | Deploy with default verify_jwt on; call endpoints without Supabase JWT. | Explicitly set `verify_jwt=false` for intended public/pre-auth endpoints and add deployment smoke tests. |
| HIGH | `supabase/functions/mcp/tools.ts:1484-1544,1643-1652` | MCP payment-link creation uses `SITE_URL` defaulting to `https://giftcards-jade.vercel.app`, not canonical app public URL used by other payment flows. | Wrong callback/domain after payment; stranded users/support/reconciliation issues. | `TAZELLA_SITE_URL` unset or mismatched. | Use `mfConfig().appPublicUrl`/single canonical origin helper; fail fast when missing. |
| MEDIUM | `supabase/functions/payment-webhook/index.ts:92-111,113-182` | Webhook dedup checked before processing but no atomic claim/lock; concurrent same-event deliveries can both process. | Duplicate confirmation/refund/status side effects possible. | Concurrent MyFatoorah retries with same signed event. | Atomically claim event before processing; keep downstream handlers idempotent. |
| MEDIUM | `supabase/functions/create-payment/index.ts:240-324`, `supabase/functions/create-basket-payment/index.ts:112-180` | Idempotency read-then-insert; duplicate-key race not handled on order insert. | Concurrent retries can 500 or create inconsistent state on flaky mobile networks. | Same idempotency key sent concurrently. | Unique DB constraint + handle unique violation by re-read/return existing payment; consider atomic RPC. |
| MEDIUM | `supabase/functions/_shared/cors.ts:2-14` | CORS allows all origins (`*`) for browser-callable endpoints. | Broadens abuse surface for public endpoints. | Any browser origin can call endpoints. | Restrict to known app/web origins where possible; per-function CORS policy. |
| MEDIUM | `supabase/functions/wallet-pass/index.ts:157-286`, `supabase/functions/_shared/wallet/apple.ts:56-67` | Wallet-pass is broad `verify_jwt=false` by design but root GET exposes provider config booleans anonymously; raw error strings logged. | Minor config probing/log leakage; future route regression risk. | Anonymous GET `/wallet-pass`; provider failures log raw errors. | Split Apple web service endpoints from app actions or lock down root/status; log structured error codes. |
| LOW | `supabase/functions/basket-claim-preview/index.ts:35-46` | `too_many_requests` not mapped to 429 like `claim-preview`. | Clients get 500 semantics; may retry aggressively. | RPC raises `too_many_requests`. | Mirror `claim-preview` 429 handling. |
| LOW | `supabase/functions/upload-supplier-document/index.ts:38-47`, `supplier-onboard/index.ts:18-24`, `sync-myfatoorah-suppliers/index.ts:11-15` | Internal-key checks use plain string equality. | Low timing-side-channel hardening gap. | Remote timing attack unlikely but possible. | Use constant-time comparison. |
| LOW | `supabase/functions/mcp/tools.ts:1614-1626,1505-1544` | `get_payment_link` can report provider paid/local link paid before local confirmation/finalization completes. | Premature "paid/issued" state in AI/MCP flows. | Call after provider paid but before webhook confirm. | Separate provider status from local confirmed status; do not mark final paid until local confirmation complete. |
| LOW | `supabase/functions/_shared/invoice-allocation.ts:32-37` | `supplierCode` converted via `Number(...)` without safe integer validation. | Malformed supplier data could produce invalid provider payloads. | Bad supplier code reaches allocation. | Validate finite positive safe integer. |

### H. Packages / Build / Release / Config

| Severity | File:line | Issue | Why it matters / mobile store impact | Repro or reachability | Suggested fix |
|---|---|---|---|---|---|
| CRITICAL | `app.json:89-93` | EAS project ID is all-zero placeholder. | EAS builds/submissions/updates cannot associate with a real Expo project. | `extra.eas.projectId` is `00000000-0000-0000-0000-000000000000`. | Run `eas init`/`eas project:init`, commit real project ID. |
| HIGH | `app.json:33-85`, `package.json:24`, `src/components/GifSheet.tsx:13` | `expo-media-library` used/imported but missing config plugin entry in `app.json`. | Native permission/module config may be incomplete; GIF/media-library flow may fail or trigger store review issues. | Dependency and import exist; no plugin in `app.json`. | Add `expo-media-library` plugin with accurate permission strings, or remove unused path. |
| HIGH | `eas.json:10-34` | All EAS profiles hardcode same Supabase URL/anon key and preview `SITE_URL`. | No prod/staging separation; production build may hit wrong backend/config. | Identical env across dev/preview/production; production site URL is preview. | Use EAS env vars/secrets per profile; set canonical production site URL and prod Supabase project. |
| HIGH | `.github/workflows/web.yml:12-30` | Web CI runs lint/typecheck only; no web tests. | Web regressions can merge undetected; web claim/payment/admin flows affect mobile launch. | `vitest.config.mts` includes web tests but web workflow has no test step. | Add web test step/job in CI. |
| MEDIUM | `.github/workflows/mobile.yml:12-39` | Mobile CI lacks build/config validation (`expo-doctor`, EAS/prebuild smoke). | Store build/config issues discovered late. | No doctor/prebuild/build smoke step. | Add `npx expo-doctor` and lightweight build smoke check. |
| MEDIUM | `scripts/generate-seed.cjs:5-8,1071-1073`, `scripts/generate-demo-seed.cjs:5-6,234-235` | Seed generators hardcode absolute Windows path and write fixed output files. | Not portable; easy to misuse/overwrite; demo/mock artifact generation risk. | Hardcoded `C:/Users/User/Desktop/gift-card-marketplace`. | Use repo-relative paths, `--output`/`--dry-run`, guardrails. |
| MEDIUM | `scripts/run-integration-db-tests.mjs:1-122` | Can apply migrations to real DB via `--apply-migrations` with weak guardrails. | Accidental schema mutation on shared/prod DB if mispointed. | Script applies migrations before tests. | Require explicit confirmation/target ref, refuse prod by default, dry-run default. |
| MEDIUM | `packages/mobile/react-native/src/index.tsx:76-153` | Redeem WebView defaults to `giftcards-jade.vercel.app`, allows `https://*` and `http://*`, and trusts message event names without strict origin validation. | Misconfigured/tampered host in payment/redeem flow; http origin allowed. | Default base URL + permissive originWhitelist. | Restrict to expected https origins, validate `event.origin`, require explicit baseUrl in prod. |
| LOW | `README.md:89-90` | README says `npm test` is "Vitest money-rule tests" but config runs broader suite. | Operator confusion. | Compare README with `vitest.config.mts`. | Update docs to reflect actual test scope. |
| LOW | `docs/architecture/supabase-setup.md:189` | Doc includes `npx supabase db reset --linked`. | Dangerous command can destroy linked/live data if copied blindly. | Command present in docs. | Remove or quarantine with prominent never-on-live warning. |

---

## Duplicate Code

| Area | File:line | Duplication | Risk | Suggested fix |
|---|---|---|---|---|
| Mobile claim flows | `app/claim/[token]/login.tsx`, `signup.tsx`, `add.tsx`, `index.tsx`, `basket.tsx` | Multiple claim implementations with inconsistent token-type handling and post-claim routing. | Bugs already present: basket claim fails on login/signup; false success on signup. | Extract shared `resolveClaimToken`/`performClaim`/`routeAfterClaim` helper. |
| Mobile claim data loading | `app/claim/[token]/index.tsx`, `details.tsx`, `qr.tsx`, `reveal.tsx`, `open-envelope.tsx` | Repeated fetch/loading/error pattern. | Inconsistent loading/error behavior. | Shared hook `useClaimGift/useClaimBasket`. |
| Rating fallback fabrication | `app/(customer)/businesses/index.tsx:100`, `business/[id].tsx:156`, `gift/[id]/index.tsx:154`, `basket/pick.tsx:302`, `src/components/OfferCard.tsx:82`, `src/components/DiscoveryCards.tsx:151,210,276` | Same `?? 4.8` magic fallback repeated. | Deceptive UI; hard to remove consistently. | Central rating formatter returning null/"New". |
| Demo payment flows | `src/lib/data.ts:675-724`, `checkout/payment.tsx:151-188`, `basket/contribute.tsx:167-192` | Separate demo wrappers/UI paths. | Drift and latent production misuse. | Delete demo paths; if ever needed, isolate behind dev-only server flag. |
| Site origin resolution | `web/lib/email.ts:177-184`, `web/lib/actions/auth.ts:24-31`, `web/app/(app)/sitemap.ts:4`, `web/app/(app)/robots.ts:3`, `web/app/[locale]/layout.tsx:33`, `web/app/(app)/layout.tsx:20` | Multiple origin resolvers with different fallbacks. | Localhost/preview/canonical leaks. | Single server-only canonical site URL helper. |

## Dead / Unreachable Code

| Area | File:line | Evidence | Risk | Suggested fix |
|---|---|---|---|---|
| Claim routes | `app/claim/[token]/open.tsx`, `reveal.tsx`, `basket.tsx` | No in-app navigation refs found by subagent; basket/add/index handle current flows. | Legacy behavior drift; extra attack/UX surface. | Remove or wire intentionally with tests. |
| Claim index branch | `app/claim/[token]/index.tsx:83-119,165` | Basket path returns early; later basket conditional unreachable. | Dead branch/confusion. | Simplify. |
| Checkout summary | `app/(customer)/checkout/summary.tsx` | No in-app route refs found; has broken promo/row behavior. | Stale checkout path. | Remove or reintegrate and fix. |
| Send confirm | `app/(customer)/send/confirm.tsx` | No in-app route refs found. | Legacy duplicate flow. | Remove or reintegrate. |
| Gift amount redirect shim | `app/(customer)/gift/[id]/amount.tsx` | Immediate redirect; legacy. | Minor maintenance. | Keep only if external deep-link compatibility needed. |
| Basket join redirect shim | `app/(customer)/send/join.tsx` | Redirects to basket join. | Minor maintenance. | Keep briefly with telemetry, then remove. |
| Mobile admin placeholder | `app/(admin)/admin.tsx` | Placeholder screen, no customer nav. | Unfinished surface. | Remove/dev-gate. |
| Support chat hidden but routable | `app/(customer)/support/chat.tsx`, `support/index.tsx:63-65` | Menu hidden, route exists and creates tickets per message. | Hidden broken feature reachable by direct route. | Remove/gate until fixed. |
| Refund status stub | `app/(customer)/support/refund-status.tsx` | Always-empty static UI. | Dead-end feature. | Hide or implement. |

## Leak / Security Findings (initial)

| Severity | File:line | Leak / Risk | Impact | Suggested fix |
|---|---|---|---|---|
| CRITICAL | `supabase/migrations/0197_demo_orders_use_platform_pricing_settings.sql:205-208,360-361` | Demo entitlement minting RPCs granted to authenticated users. | Unpaid card issuance. | Revoke grants in new migration; remove functions/wrappers. |
| HIGH | `web/lib/actions/admin.ts:251-255` | Raw claim token placed in admin redirect URL query string. | Bearer claim token can leak via browser history, logs, referrer, analytics; unauthorized gift claim. | Never put claim token in URL; return once via POST state/flash. |
| HIGH | `src/lib/gift-draft.tsx:73,103-151` | Recipient PII/message persisted plaintext in AsyncStorage without scoping/TTL. | Shared-device/local data leak. | Scope/encrypt/minimize/clear. |
| HIGH | `src/lib/auth.tsx:185-194` + `src/lib/push.ts` | Push token not unregistered on sign-out. | Cross-account notification leakage. | Unregister/deactivate token. |
| MEDIUM | `app/(auth)/sign-up-phone.tsx:45-49`, `verify-email.tsx:22-27,49`, `profile-setup.tsx:23-27` | PII in route params. | Nav/log/crash surface leakage. | Use draft/secure in-memory state. |
| MEDIUM | `supabase/functions/_shared/cors.ts:2-14` | CORS allows all origins (`*`) on browser-callable endpoints. | Broadens abuse surface. | Restrict to known origins; per-function policy. |
| LOW | `web/app/(app)/claim/[token]/page.tsx:99-108,118-151` | Unvalidated media URL rendering from DB. | External content load/untrusted media. | Allowlist origins/schemes. |

## Mock / Demo Data Deletion Log

_Requested by user: "delete it". Executed in this pass (2026-12-01). Verify with typecheck/tests before release._

### Completed deletions/changes

| Item | Action |
|---|---|
| `src/lib/mock-data.ts` | Deleted (2,273-line mock dataset). |
| `src/lib/data.ts` | Removed mock-data imports, `demoMode` mock branches, `createDemoOrder`/`createDemoBasketPayment` wrappers and demo interfaces; added safe `hasSupabaseConfig` guards where needed. |
| `src/lib/baskets.tsx` | Removed `MOCK_BASKETS` fallback; baskets initialize empty. |
| `src/lib/cards.tsx` | Removed `demoMode` demo-scope behavior; cards keyed by real user only. |
| `src/lib/env.ts` | Set `demoMode = false` (inert constant retained for compatibility; no mock behavior). |
| `src/lib/auth.tsx` | Removed `DEMO_USER` and demo sign-in/profile/update branches; `isDemo` now always `false`. |
| `src/lib/social-auth.ts` | Removed demoMode early returns. |
| `src/lib/wallet-pass.ts` | Removed demoMode gating. |
| `app/(customer)/checkout/payment.tsx` | Removed dev Pay (demo) button/handler/import. |
| `app/(customer)/basket/contribute.tsx` | Removed dev Pay (demo) button/handler/import and local no-Supabase mock contribution branch. |
| `app/(auth)/login.tsx`, `app/(customer)/(tabs)/profile.tsx` | Removed demo hint UI. |
| `supabase/migrations/0198_revoke_demo_payment_rpcs.sql` | **Added** migration revoking execute from public/anon/authenticated and dropping `create_demo_order` and `create_demo_basket_payment`. |
| `supabase/seed.sql`, `supabase/seed-demo-data.sql`, `supabase/sandbox/seed.sql` | Deleted demo/sandbox seed files. |

### Remaining follow-up

- Run `npx tsc --noEmit`, `npm test`, `npx expo lint`, web build/typecheck after deletion.
- Verify production DB has no `DEMO-*` orders/payment references and no demo RPCs granted.
- Consider deleting the now-inert `demoMode` export and `isDemo` context field in a follow-up cleanup (small type churn).

## Notes

- Secrets were not printed. A desktop credential file appears to exist at `C:\Users\User\Desktop\supabase-credentials-partner.txt`; contents were not read.
- Subagents reported read-only findings; I have not yet consolidated the remaining 4 areas.
- Some findings may overlap between areas; final pass should dedupe and assign canonical IDs.
