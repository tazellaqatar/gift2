# Missing SDK Requirements / WordPress

**Status:** gap analysis + verified end-to-end results
**Date:** 2026-12-01
**Production host in use:** `https://giftcards-jade.vercel.app`
**Scope:** the four mobile wrappers in `packages/mobile/` and the WooCommerce plugin in `packages/wordpress/tazella-gift-cards/`.
**Last updated:** 2026-12-01, after the first batch of blocking fixes landed on `main` (`ef7de02`, `4e4deaf`, `9329675`, `88ae01b`). Items marked ✅ are done in the repository; **nothing has been published to a registry yet**.

This document states, per package, everything that must exist before a stranger can install it and take a real payment: publishing accounts, build systems, code fixes, tests, metadata, and the exact commands. It ends with an ordered plan and the credentials only the account owner can supply.

Nothing described here is hypothetical. Every "verified" claim was executed against the live deployment on 2026-12-01 and the evidence is in section 1.

---

## 0. Verdict

| Package | Installable by a customer today? | Works when wired by hand? | Blocking gap |
|---|---|---|---|
| Hosted modal (`/redeem`) | n/a (web page) | **Yes** — full reserve/capture/refund cycle verified | Reserve latency ≈ 3 s; no publishable key shown after issue |
| WordPress plugin `0.2.4` | **Yes** — ZIP download works, WP.org packaging files present | **Yes** — all 8 gateway endpoints verified against production | Not on WordPress.org; Plugin Check/`phpcs` never run; no WP.org listing assets |
| React Native `@tazella/giftcard-sdk@0.1.0` | **No** — npm 404 | **Yes** — builds to `lib/commonjs`, `lib/module`, `lib/typescript`; still no argument validation | No tests, no SDK CI job, no tag, no publish |
| Flutter `tazella_giftcard_sdk@0.1.0` | **No** — pub.dev 404 | **Yes** — `baseUrl` configurable and validated as `https` | No publish, no tests, no `CHANGELOG.md`, pubspec still declares "not published" |
| iOS `TazellaGiftCardSDK@0.1.0` | **No** — CocoaPods trunk 404, 0 git tags | **Yes, by inspection** — dismissal settles, arguments validated, load failures settle | No tag/release, no `PrivacyInfo.xcprivacy`, no tests, never compiled |
| Android `com.tazella:giftcard-sdk@0.1.0` | **No** — Maven Central 0 results | **Yes, by inspection** — wrapper, `maven-publish`, `api` deps, results via `FragmentResultListener` | No tag/publish, no tests, no example, Gradle never run |

Registry state checked today: `npm view @tazella/giftcard-sdk` → 404, `https://pub.dev/api/packages/tazella_giftcard_sdk` → 404, `https://trunk.cocoapods.org/api/v1/pods/TazellaGiftCardSDK` → 404, Maven Central search `g:com.tazella a:giftcard-sdk` → 0 results, `git tag -l` → 0 tags.

The ✅ fixes changed code, build config and packaging inside this repository only — they do not alter any of the registry results above. Every package is still unpublished, and the publish steps in section 3 cannot start until a `v0.1.0` tag exists (section 7 holds the accounts that are still needed).

---

## 1. What was verified on 2026-12-01 (evidence)

All calls below hit the live deployment, not a local server.

### 1.1 Public surface

| Request | Result |
|---|---|
| `GET /` | 200, `<title>Tazella — Gift cards, experiences and corporate rewards in Qatar</title>` |
| `GET /plug-in-integrations` | 200, `<title>Plug in integrations \| Tazella</title>` |
| `GET /en/redeem?key=pk_…` | 200, `<title>Pay with a Tazella gift card · Tazella</title>` |
| `GET /downloads/tazella-gift-cards.zip` | 200, plugin `Version: 0.2.3` (0.2.4 since `88ae01b`) |
| `POST /v1/cards/check` with `pk_sandbox_076b…` | 404 `CARD_NOT_FOUND` in 0.9 s (key accepted, mapping resolved) |
| `POST /v1/cards/confirm` with a `pk_` | 403 `FORBIDDEN_SCOPE` |
| `POST /v1/cards/redeem` with a `pk_` | 403 `FORBIDDEN_SCOPE` |
| Unknown `pk_sandbox_…` | 401 `UNAUTHORIZED` |
| `GET /favicon.ico` | 404 (cosmetic) |

### 1.2 Mobile SDK bridge contract (all three transports, live)

The hosted modal was loaded with a publishable key, each bridge was stubbed in the page, a card code was submitted, and the posted payload captured:

- **React Native** → `ReactNativeWebView.postMessage(...)` — string JSON: `{"event":"GIFT_CARD_FAILED","data":{"code":"CARD_NOT_FOUND","message":"This gift card cannot be used here.","retryable":false}}`
- **iOS** → `window.webkit.messageHandlers.tazella.postMessage(...)` — **object**, not a string
- **Android / Flutter** → `window.TazellaBridge.postMessage(...)` — string JSON

Only the first bridge that exists is used (`src/components/redeem/RedeemModal.tsx` → `postToNative` returns after the first match), which is correct in a real WebView where the others are absent.

### 1.3 Real card, real hold, real release (SDK path)

Card `GFT-WPB2F09D48CA` — vendor "The Coffee House", 500.00 QAR, active.

| Step | Result |
|---|---|
| Modal, `cart_total=150.00`, order `ORD-E2E-001` | `GIFT_CARD_APPLIED` → `RSV-BAD564C23A`, applied 150.00, remaining to pay 0.00, available 350.00 |
| Row in `integration_reservations` | `active`, `amount_minor=15000`, `currency=QAR`, correct vendor |
| Same order re-posted | same reference returned, **no second hold** |
| `POST /v1/cards/release` | `CANCELLED`, `released_at` set, `release_reason=e2e_test` |
| After release | status `released`, active holds on that card = 0, ledger still 50000 |

### 1.4 Real money cycle through the WordPress gateway

A throwaway `wordpress` credential was issued through the audited RPC (owner scope), used with HMAC signing exactly as `Tazella\GiftCards\Client` signs, then revoked. Audit rows: `integration_vendor_credential_created` and `integration_vendor_credential_revoked`.

| Endpoint | Result |
|---|---|
| `GET /health` | 200, platform `wordpress`/`active`, capabilities listed (`order_api` unsupported, `reservation` + `refund_events` supported) |
| `POST /gift-cards/validate` | 200, `valid: true`, masked `GFT-••••9D48CA`, "The Coffee House", 50000 available |
| `POST /gift-cards/preview` | 200, applied 1000, remaining 0 |
| `POST /reservations` (10.00) | 201, `RSV-57788B49BB`, available 49000 |
| Same reserve, same idempotency key | replay, same reference |
| `GET /reservations/{ref}` | 200, status `active` |
| `POST /reservations/{ref}/release` | 200, `released`, reason recorded |
| `POST /reservations` (order 2) | 201, `RSV-9EEDEEC56A` |
| `POST /reservations/{ref}/capture` | 200, `captured`, redemption `RDM-099A4E8299` |
| `POST /redemptions/{id}/refund` (10.00) | 200, `fully_refunded: true`, `new_balance_minor: 50000`, `new_status: active` |
| `POST /orders/events` (`order.paid`) | 200, `order_status: paid`, `reservation_status: captured` |
| Same event id again | 200, `duplicate: true` |
| `POST /orders/events` with a bad body | 400 `INVALID_REQUEST` |

Post-cycle database state: ledger 50000, voucher `active`, `remaining_value_minor` 50000, active holds 0, redemption `reversed` with 1000 refunded. **The card was left exactly as it started.**

Two behaviours worth knowing: `/orders/events` deduplicates on `(platform, event_id)` **before** validating currency, so a replayed event id returns 200 `duplicate` regardless of the rest of the payload; and reserve costs ≈ 3 s round-trip through Vercel → Supabase, which the modal user experiences as "Applying…".

### 1.5 What could not be verified here

- No Flutter/Dart, Swift/Xcode, JDK, Gradle or PHP toolchain exists in this environment: `flutter analyze`, `pod lib lint`, `gradle assembleRelease` and `phpunit` **could not be run**. All Android/iOS/Flutter statements below are code-level analysis, not build results.
- No native app run on a device/emulator, so no SDK wrapper has ever executed inside real UIKit, Android or a Flutter embedder.
- WordPress itself was not run here (no PHP/MySQL), so the plugin's rendering, order flow and admin screens were not exercised; only its HTTP contract was.

---

## 2. Mobile SDKs — shared requirements

### R1. Version tags and a single version source
`git tag -l` returns nothing. Every CocoaPods spec points at `:tag => '0.1.0'` which does not exist. Nothing else can be published before this.

Required: tag `v<version>` on the commit that ships, keep `0.1.0` in `package.json`, `pubspec.yaml`, `Package.swift` (add `version:` via a `Version.swift` constant), the podspec and `build.gradle.kts` in sync, and add a release workflow that refuses to publish when they disagree. The WordPress packaging script already enforces this pattern for the plugin header vs `composer.json`; reuse that idea.

### R2. Configurable base URL everywhere
React Native (`baseUrl`), iOS (`baseURL`) and Android (`baseUrl`) allow it. **Flutter hardcodes `_redeemUrl`** in `packages/mobile/flutter/lib/tazella_giftcard_sdk.dart`. Add `String baseUrl = 'https://giftcards-jade.vercel.app'` to `openRedeemModal` and validate it starts with `https://`.

Also add a documented environment split (`pk_sandbox_` vs `pk_live_`) and refuse a `pk_live_` key when `baseUrl` is not the production host.

### R3. Error handling parity
| Behaviour | RN | Flutter | iOS | Android |
|---|---|---|---|---|
| Rejects non-`pk_` key | **no** | yes | yes ✅ | yes ✅ |
| Rejects empty order id | **no** | yes | yes ✅ | yes ✅ |
| Main-frame load failure settles the call | **no** | yes (`NETWORK_ERROR`) | yes ✅ (`PLATFORM_UNAVAILABLE`) | yes ✅ (`PLATFORM_UNAVAILABLE`) |
| User dismissal settles the call | yes (Android back) | yes | yes ✅ (`presentationControllerDidDismiss`) | yes (`onDestroy`) |
| Concurrent call collision | settles first with `BUSY` | modal per call | n/a | n/a |

iOS and Android now match Flutter on validation and load-failure settlement. **React Native is the last one out**: `packages/mobile/react-native/src/index.tsx` performs no argument validation at all, so a non-`pk_` key or an empty order id reaches the WebView, and it exports `BUSY`/`CANCELLED` but never `PLATFORM_UNAVAILABLE` — a failed main-frame load leaves the caller waiting. Close those two gaps there and keep the single-settlement guarantee.

### R4. `RedeemResult` parity
RN and Flutter carry `cancelled`; iOS and Android model cancellation as `errorCode: "CANCELLED"`. Pick one contract — `cancelled: boolean` plus `errorCode` — and document it in the shared README and on `/plug-in-integrations`.

### R5. Tests (currently zero in all four)
Minimum per platform:
- **RN:** Jest + `react-test-renderer` testing URL construction, each bridge event, `BUSY` collision, and missing-key rejection.
- **Flutter:** `flutter_test` widget tests for `showModalBottomSheet` flow plus unit tests for `RedeemResult.fromApplied` / `fromFailure` / JSON edge cases.
- **iOS:** XCTest for `RedeemResult` decoding and a `WKScriptMessageHandler` harness that feeds the three events; UI test for dismissal.
- **Android:** Robolectric/JUnit for `TazellaBridge.postMessage` parsing all three events and for `finish()` idempotency.

### R6. CI that builds and publishes
No workflow in `.github/` mentions `packages/mobile`. Add a `mobile-sdks.yml` matrix that runs on PR + tag:
`tsc --noEmit` (RN) · `flutter analyze` + `flutter test` (Flutter) · `swift build` + `pod lib lint --allow-warnings` (iOS) · `./gradlew assembleRelease test` (Android), and a publish job gated on the tag that runs the commands in sections 3.2–3.5.

### R7. Example apps that actually run
`packages/mobile/react-native/example/` has `App.tsx` and **no** `package.json`, `app.json`, `babel.config.js`, `metro.config.js` — it cannot be installed or started. `flutter/example/` is complete. iOS and Android have no example at all. Each registry page needs a runnable sample.

### R8. Documentation
`packages/mobile/README.md` is good but incomplete for launch: no per-platform install line, no note that `react-native-webview` must be installed, no note that the key must come from the vendor dashboard, no error-code table, no "what to do on `GIFT_CARD_APPLIED`" beyond a curl. Add per-platform quick starts and a shared error-code table (`INVALID_REQUEST`, `CARD_NOT_FOUND`, `CARD_EXPIRED`, `INSUFFICIENT_BALANCE`, `CURRENCY_MISMATCH`, `RATE_LIMITED`, `PLATFORM_UNAVAILABLE`, `RECONCILIATION_REQUIRED`, `UNAUTHORIZED`, `FORBIDDEN_SCOPE`).

### R9. Security posture to state explicitly
The `pk_` key is public. It can `check` and `reserve` **only**; `confirm`, `redeem` are rejected with `FORBIDDEN_SCOPE` (verified). Never ship a `sk_` key in an app. Holds expire in 10 minutes and cost the customer nothing but blocked balance. Each SDK must document that confirming is a server-side call with the secret key.

### R10. Analytics/telemetry decision
Decide explicitly whether the SDKs report anything. If yes, it must be opt-in, documented, and never include the card code. Today they report nothing — that is fine, but say so.

### R11. Support policy
State min OS versions (iOS 15, Android 24, RN 0.73/react 18, Flutter 3.19/Dart 3.4), deprecation policy, and a security contact. All four currently only imply their minimums inside build files.

### R12. Demo asset
One short screen recording per platform showing the modal opening, a card applying, and the app displaying the returned reservation. This is the only artefact a merchant actually evaluates.

---

## 3. Per-platform requirements

### 3.1 React Native — `@tazella/giftcard-sdk`

**Buildable today:** source typechecks clean under strict TS 5 with `react-native@0.79.2`, `react-native-webview@13.12.5`, `@types/react@19` (verified in a scratch project; the package itself ships no deps).

**Status:** items 1–2 below shipped. `main`/`module`/`types`/`exports` now point at `lib/commonjs`, `lib/module` and `lib/typescript` (three `tsc` projects; `prepack` runs the build), and `repository`/`homepage`/`bugs`/`keywords`/`engines`/`peerDependenciesMeta` are in place. Still open: item 3 (`let resolver` is still module-level, so a second host hijacks the first), item 4 (`settled.current = false` still runs during render), item 5, and the argument validation that section 2 R3 lists.

**Must change before publish**
1. Add a build. `main`/`types` point at `src/index.tsx`; a consumer with webpack/Vite will fail on TSX in `node_modules`. Add `react-native-builder-bob` (or plain `tsc`) producing `lib/commonjs`, `lib/module`, `lib/typescript`, then set:
   ```json
   "main": "lib/commonjs/index.js",
   "module": "lib/module/index.js",
   "types": "lib/typescript/src/index.d.ts",
   "react-native": "src/index.tsx",
   "exports": { ".": { "types": "./lib/typescript/src/index.d.ts", "import": "./lib/module/index.js", "require": "./lib/commonjs/index.js" } },
   "files": ["src", "lib", "android", "ios", "README.md", "LICENSE"],
   "scripts": { "build": "bob build", "typecheck": "tsc --noEmit", "test": "jest" }
   ```
2. Add `repository`, `homepage`, `bugs`, `keywords`, `engines.node >= 18`, and `peerDependenciesMeta` marking `react-native-webview` as required-at-runtime.
3. Fix the module-level singleton: `let resolver` and `controllerSetState` are shared across hosts, so a second `<TazellaRedeemHost>` or a second concurrent call hijacks the first. Move state into a ref/context and keep one resolver per host.
4. `settled.current = false` is assigned during render; move it into an effect keyed on the open state (`react-hooks` lint will otherwise flag it).
5. Add the runnable example (R7) and tests (R5).

**Publish**
```bash
npm run build
npm pack --dry-run            # inspect the tarball contents
npm publish --access public   # NPM_TOKEN with publish rights on @tazella, 2FA on the account
```
Optional but recommended: `--provenance` from GitHub Actions, and a `@tazella` npm org with the publisher account as owner.

### 3.2 Flutter — `tazella_giftcard_sdk`

`pubspec.yaml` literally says *"Source-only inside the Tazella monorepo; not published to pub.dev."* — that line must be deleted (pub.dev ignores comments, but the intent must change).

**Status:** `baseUrl` shipped — it defaults to the Vercel host, is normalised, and is rejected unless it is an `https` origin. The pubspec comment above is **still there**, and `analysis_options.yaml`, `CHANGELOG.md` and the tests are still missing.

**Must change**
1. Add `baseUrl` (R2) and `screenshots:`/`topics:` metadata.
2. Add tests (R5) and `analysis_options.yaml` with `package:flutter_lints`.
3. Add a `CHANGELOG.md` — `dart pub publish` **requires** one.
4. Document `webview_flutter` as a transitive dependency and the Android/iOS platform requirements it brings.

**Publish**
```bash
cd packages/mobile/flutter
flutter analyze && flutter test
dart pub publish --dry-run     # must be warning-free
dart pub publish               # needs a verified publisher on pub.dev
```
A verified publisher (`pub.dev/publishers/tazella.com.qa`) requires DNS TXT verification of the domain — an owner action.

### 3.3 iOS — `TazellaGiftCardSDK`

**Blocking code bug.** `openRedeemModal` uses `withCheckedContinuation` and only resumes from `finish(...)`. The sheet is presented with `sheet.prefersGrabberVisible = true`, so the user can drag it away; when they do, `RedeemViewController` is dismissed without `finish` and **the caller's `await` never returns**. Fix:
```swift
final class RedeemViewController: UIViewController, ..., UIAdaptivePresentationControllerDelegate {
    override func viewDidLoad() {
        ...
        navigationController?.presentationController?.delegate = self
    }
    func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
        finish(.init(applied: false, /* … */ errorCode: "CANCELLED", errorMessage: "Cancelled."))
    }
}
```
**Status:** the dismiss bug above is fixed with `presentationControllerDidDismiss`, and items 1–4 are done. **Open: items 5–6** — the privacy manifest, the example app and the XCTest target.

**Other required changes** — 1–4 done ✅, 5–6 open:
1. ✅ Argument validation: a non-`pk_` key, empty `orderId`, non-finite/negative `cartTotal` and a non-`https` `baseURL` each throw a typed `TazellaGiftCardError`.
2. ✅ `WKNavigationDelegate.didFailProvisionalNavigation` settles with `PLATFORM_UNAVAILABLE`.
3. ✅ `RedeemResult`'s initializer is `public` (the synthesized memberwise init was `internal`, so consumers could not construct one).
4. ✅ The script message handler is removed in `viewDidDisappear`/`deinit`; `WKUserContentController` holds its handlers strongly.
5. **Open** — add `PrivacyInfo.xcprivacy` (no tracking, no data collection, no required-reason APIs used) and ship it as a resource in both `Package.swift` and the podspec.
6. **Open** — add an example app and XCTest target.

**Publish**
```bash
git tag 0.1.0 && git push --tags        # podspec source points at this tag
pod lib lint TazellaGiftCardSDK.podspec --allow-warnings
pod trunk push TazellaGiftCardSDK.podspec   # needs a CocoaPods trunk session (pod trunk register)
```
Swift Package Manager needs nothing beyond the public repo + tag; add `.spi.yml` if you want the Swift Package Index to build it.

### 3.4 Android — `com.tazella:giftcard-sdk`

**Buildability.** This gap is closed: the module now ships `gradlew`/`gradlew.bat`, `gradle/wrapper/`, `gradle.properties` and a `settings.gradle.kts` with `pluginManagement` repositories and pinned plugin versions, so `com.android.library` can resolve. No JDK or Gradle exists in the environment where this document was written, so **`./gradlew assembleRelease` has still never run** — buildability is a code-level claim, not a build result.

**Must add** — 1–5 done ✅, 6 partly open:
1. ✅ `gradle/wrapper/gradle-wrapper.properties` + `gradlew`/`gradlew.bat` (Gradle 8.7+, AGP 8.5+, Kotlin 1.9+) and the `pluginManagement` block:
   ```kotlin
   pluginManagement {
       repositories { google(); mavenCentral(); gradlePluginPortal() }
       plugins {
           id("com.android.library") version "8.5.2"
           id("org.jetbrains.kotlin.android") version "1.9.24"
       }
   }
   dependencyResolutionManagement { repositories { google(); mavenCentral() } }
   ```
2. ✅ `maven-publish` with a `release` `MavenPublication` (groupId `com.tazella`, artifactId `giftcard-sdk`, version from `0.1.0`), sources + javadoc jars, POM metadata (name/description/url/license/developer/scm) and GPG signing. The three UI dependencies are `api(...)` rather than `implementation(...)`: `openRedeemModal` takes an `AppCompatActivity` and `RedeemSheet` extends `BottomSheetDialogFragment`, so consumers must see those types on their compile classpath.
3. ✅ Callback loss fixed: `RedeemSheet.newInstance` no longer carries the lambda in a fragment field; results come back through `setFragmentResultListener` keyed on a per-call request id.
4. ✅ `onReceivedError` settles with `PLATFORM_UNAVAILABLE`, and the JavaScript interfaces are removed in `onDestroyView` (`removeJavascriptInterface`).
5. ✅ Arguments validated — non-`pk_` key, blank order id, non-finite/negative total, non-`https` base URL.
6. **Partly open** — `consumer-rules.pro` now keeps the `@JavascriptInterface` methods and the bridge class name; the example app and the Robolectric/JUnit tests are still missing.

**Publish** (Central Portal replaced OSSRH)
```bash
./gradlew :assembleRelease :publishToMavenLocal
./gradlew publishAllPublicationsToCentralPortal
```
Requires a Sonatype account, a verified namespace for `com.tazella`, and a signing key whose public half is published.

---

## 4. WordPress / WooCommerce plugin

**Version today:** `0.2.4` (see 4.2). **Distribution today:** ZIP at `web/public/downloads/tazella-gift-cards.zip`, built by `node scripts/package-wordpress-plugin.mjs`, which refuses a header/composer version mismatch. The HTTP contract is now verified against production (section 1.4).

### 4.1 Files the plugin needed (all but the WP.org listing assets shipped)

| File | Why it is required | Status |
|---|---|---|
| `readme.txt` | WordPress.org listing format: `=== Tazella Gift Cards ===`, `Requires at least`, `Tested up to`, `Requires PHP`, `Stable tag`, `License`, `== Description ==`, `== Installation ==`, `== Frequently Asked Questions ==`, `== Changelog ==`, `== Upgrade Notice ==`, plus `== Screenshots ==` | ✅ shipped — `Stable tag: 0.2.4`; `== Screenshots ==` is omitted because no screenshots ship |
| `uninstall.php` | Deletes gateway options only if the store opted in; WordPress.org requires a clean uninstall path | ✅ shipped — opt-in via the `TAZELLA_WC_REMOVE_DATA_ON_UNINSTALL` constant or the `tazella_gift_cards_remove_data_on_uninstall` option; the hold-sweep cron is cleared unconditionally; multisite loop |
| `LICENSE.txt` | GPL-2.0-or-later (WordPress.org rejects non-GPL-compatible plugins) | ✅ shipped — notice plus the full GPLv2 text; `composer.json` relicensed from `proprietary`, and the plugin header gained `License`/`License URI`/`Domain Path` |
| `languages/tazella-gift-cards.pot` | Generated with `wp i18n make-pot . languages/tazella-gift-cards.pot`; every string is already wrapped in `__()`/`esc_html__()` with the `tazella-gift-cards` domain, but nothing extracts it | ✅ shipped — 61 msgids, regenerable with `npm run pot:wordpress` → `scripts/make-pot.mjs`. `wp i18n make-pot` is unavailable in this environment, so the extractor is a dependency-free stand-in |
| `.distignore` | Excludes `tests/`, `composer.json`, `phpunit.xml`, `.github/` from the ZIP | ✅ shipped — and `scripts/package-wordpress-plugin.mjs` now skips the same files, so both archiving paths agree |
| `CHANGELOG.md` | Human-readable history; `readme.txt` changelog mirrors it | ✅ shipped |
| `assets/` (WP.org) | `icon-128x128.png`, `icon-256x256.png`, `banner-772x250.png`, optional `screenshot-1.png…` | **Open** — these are WP.org SVN listing assets and do not exist yet; the plugin's own `assets/` (css/images/js) is unrelated |

### 4.2 Distribution decision
Two mutually exclusive paths; pick one before touching versions.
1. **WordPress.org** — free, gets updates for free, needs the files above, an SVN account, `Stable tag` matching a git tag, and passing Plugin Check. Review can take weeks.
2. **Self-hosted** — keep the ZIP link and add an update mechanism (`Update URI` header + a JSON endpoint, or a service such as a private update server). Without one, every merchant is stuck on the version they downloaded.

Either way: bump to `0.2.4`, rebuild the ZIP, commit the regenerated `web/public/downloads/tazella-gift-cards.zip`, and confirm the version shown on the download page matches.

**Status:** the release half is done. `0.2.4` is in the plugin header, `TAZELLA_WC_PLUGIN_VERSION`, `composer.json`, the plugin `README.md` and `PLUGIN_VERSION` on the public page; the versioned ZIP and `web/public/downloads/tazella-gift-cards.zip` are rebuilt and committed (15 entries, no `tests/`, no `.distignore`). **The distribution decision itself is still open** — nothing has been submitted to WordPress.org and the self-hosted path has no update endpoint.

### 4.3 WordPress standards compliance to add
- `phpcs` with `WordPress-Extra` + `WordPress-Docs` + `PHPCompatibilityWP` (`Requires PHP: 7.4` is declared — prove it).
- Plugin Check (PCP) clean run.
- `wp-env` or the existing sandbox harness wired into CI, including the PHP client PHPUnit suite (it needs `composer install`; the repo has no vendor dir).
- Escape/sanitise audit of the settings fields (`API key`, `Signing secret`, `Site URL`, `External vendor ID`): confirm `sanitize_text_field`, `esc_url_raw` and never echo a secret back into the form (mask it, reveal on request with a capability check).
- Ensure the signing secret is not written to `debug.log` — the README claims log hygiene; the checklist asserts it, but nothing enforces it at runtime beyond manual grep.

### 4.4 Functional gaps (from the plugin's own README, confirmed in code)
1. **WP-Cron hold sweep is unreliable on low-traffic stores.** `wp_schedule_event(..., 'hourly', ...)` only fires on page views; a store with no traffic keeps abandoned holds until they expire server-side (10 minutes) — which is acceptable, but the documented promise ("an abandoned tab does not leave the balance reserved until the reservation lapses") is weaker than it reads. Prefer Action Scheduler or document the server-cron requirement.
2. **Split tender collects the remainder outside WooCommerce.** Order stays `on-hold`; no second payment method. Fine as a v1 decision — must be stated on the public page, not just in the README.
3. **No per-card attempt limit.** The throttle is per client address, so a distributed botnet can still guess codes. The gateway's own per-code throttle (10/min) is the real guard; document that.
4. **No activation-time capability check** against the platform registry — a store that installs with a revoked key only finds out at checkout.
5. **No subscriptions, no multi-currency, no block-theme editor preview** of the payment method.
6. **Blocks `blocks.js` validation has never run in a real browser** (README's own gap list).
7. **HPOS-off path has not been re-run since 0.2.2.**
8. **The gateway credential flow is manual.** A vendor must be told to open Vendor → Settings → WordPress payment keys, issue a key, and copy both the API key and signing secret; the panel reveals the publishable key but never the secret again if the page is closed.

### 4.5 Go-live test matrix for the plugin
| # | Scenario | Owner | Pass criteria |
|---|---|---|---|
| 1 | Install ZIP on WordPress 6.4+ / WooCommerce 8+ / PHP 7.4 and 8.3 | dev | Activates, no notices |
| 2 | Settings → health with a real sandbox key | dev | "Connection verified" |
| 3 | Wrong currency | dev | Method hidden, order cannot select it |
| 4 | Classic checkout, full balance | dev | Capture, `payment_complete`, code removed from order meta |
| 5 | Blocks checkout, full balance | dev | Same via Store API |
| 6 | Insufficient balance, split tender off/on | dev | Fails cleanly / partial capture with remainder recorded |
| 7 | Abandoned checkout → hold sweep | dev | Hold released, order cancelled |
| 8 | Refund full and partial, twice with same amounts | dev | Two distinct refunds, retries replay |
| 9 | Capture timeout → reconciliation | dev | Order left `on-hold`, status `reconciliation`, never `failed` |
| 10 | HPOS on and off | dev | Same results |
| 11 | Real card, real money, production gateway | **owner** | One purchase, one refund, ledger returns to start |

Items 1–10 run against the sandbox harness; item 11 against production with a low-value card (the flow proven in section 1.4).

### 4.6 Credentials a vendor needs before any of this works
- An **active** `wordpress` platform credential bound to a **verified** vendor mapping (`mapping_id` non-null). Today two active credentials (`wordpress-demo-90e900`, `sandbox-e2e`) have `mapping_id = null` and can never authenticate — they should be revoked.
- No active **production** credential exists; every `pk_live_`/`sk_live_` in the wild is revoked. A live launch needs a fresh production key pair.
- The publishable key must be visible after issue (see the dashboard gap in section 5).

---

## 5. Gaps outside the packages that block "fully functional"

1. **Publishable keys are not shown after issue.** The vendor panel reveals `sk_`, signing secret and `pk_` once; the credential list then shows only the secret key prefix. A vendor who closes the tab cannot recover the `pk_`. Add a "Publishable key" column showing `publishable_key_prefix` and a rotate action.
2. **Two active credentials are unbound to any mapping** (`wordpress-demo-90e900`, `sandbox-e2e`) — every `/v1/cards/*` call with them returns 403 `MAPPING_NOT_ACTIVE`. Revoke or bind.
3. **The public page's Registry column implies published packages** (`pub.dev`, `npm`, `Swift Package Manager / CocoaPods`, `Maven Central`). Either publish (sections 3.2–3.5) or change the column to "Source (on request)".
4. **`tazella.com.qa` does not resolve** and is hardcoded as `API_BASE` in `web/app/[locale]/(site)/plug-in-integrations/page.tsx`. Every sample on that page points at a host that answers nothing. Point it at the live deployment until the domain is attached.
5. **Reserve latency ≈ 3 s.** Acceptable, but the modal should show a progress state that survives it (it does say "Applying…") and the SDK docs should mention the 10-minute hold window explicitly.
6. **No `favicon.ico`** (404) on the deployment.

---

## 6. Ordered plan

| Phase | Work | Done when | Status |
|---|---|---|---|
| 0 (today) | Revoke unbound credentials, publish keys visible in dashboard, fix `API_BASE` on the public page, publish the doc | Vendor can copy a `pk_` any time | **Open** — the doc is published; the other three are untouched |
| 1 | Version tags + CI matrix + tests (R1, R5, R6) | CI green on all four, tag exists | **Open** — still 0 tags and 0 SDK tests; `mobile.yml` covers only the Expo app |
| 2 | RN build output + npm publish | `npm i @tazella/giftcard-sdk` works | Build output ✅; publish blocked on a tag and an `NPM_TOKEN` |
| 3 | Flutter `baseUrl` + CHANGELOG + tests + pub.dev publish | `flutter pub add tazella_giftcard_sdk` works | `baseUrl` ✅; CHANGELOG, tests and publish open |
| 4 | iOS dismiss/error fixes + privacy manifest + tag + pod trunk push | `pod install` and SPM resolve | Code fixes ✅; privacy manifest, tag and publish open |
| 5 | Android wrapper + publishing + callback fix + Maven Central | `implementation("com.tazella:giftcard-sdk:0.1.0")` resolves | Build config ✅ (never compiled); tag and publish open |
| 6 | WordPress: `readme.txt`, `uninstall.php`, `LICENSE.txt`, POT, `.distignore`, Plugin Check, 0.2.4 ZIP | Plugin Check clean, ZIP rebuilt | Files and ZIP ✅; **Plugin Check has still not run** |
| 7 | WordPress: distribution choice + update path | Merchant can update without re-downloading | **Open** |
| 8 | Production credentials, real purchase + refund per SDK | Ledger balances after each test | **Open** — owner action |

---

## 7. Credentials and accounts only the owner can provide

| Item | Needed for |
|---|---|
| npm account + `NPM_TOKEN` with publish rights on the `@tazella` scope | RN publish |
| pub.dev verified publisher for `tazella.com.qa` (DNS TXT) | Flutter publish |
| CocoaPods trunk session (`pod trunk register`) | iOS publish |
| Sonatype account + verified `com.tazella` namespace + GPG key | Android publish |
| WordPress.org SVN account (if path 1 chosen) | WP.org release |
| Production `wordpress` credential issued from Vendor → Settings (needs `sk_`, signing secret, `pk_`) | Live store |
| Access to the host that serves `tazella.com.qa` (or a decision to keep the Vercel host) | Public docs, plugin defaults |

No secret should be pasted into chat or committed. Put publish tokens in the repository/CI secret store and gateway credentials in the vendor dashboard.

---

## 8. Appendix — reproducible commands used

```bash
# public surface
curl -so /dev/null -w '%{http_code}\n' https://giftcards-jade.vercel.app/plug-in-integrations
curl -s https://giftcards-jade.vercel.app/v1/cards/check \
  -H "Authorization: Bearer pk_sandbox_..." -H 'Content-Type: application/json' \
  -d '{"code":"GIFT-0000"}'

# hold + release (publishable key is enough for both)
curl -s https://giftcards-jade.vercel.app/v1/cards/reserve \
  -H "Authorization: Bearer pk_sandbox_..." -H 'Content-Type: application/json' \
  -d '{"code":"GFT-WPB2F09D48CA","order_id":"ORD-E2E-001","cart_total":150.00,"currency":"QAR"}'
curl -s https://giftcards-jade.vercel.app/v1/cards/release \
  -H "Authorization: Bearer pk_sandbox_..." -H 'Content-Type: application/json' \
  -d '{"reservation_id":"RSV-...","reason":"e2e_test"}'

# WordPress gateway calls are HMAC signed:
#   X-Timestamp: <unix seconds>
#   X-Signature: hex(hmac_sha256(signing_secret, timestamp + "." + raw_json_body))
# plus Authorization: Bearer sk_..., X-Platform-Code: wordpress, X-Environment: sandbox
# and X-Idempotency-Key on POSTs.

# registry checks
npm view @tazella/giftcard-sdk version
curl -s -o /dev/null -w '%{http_code}\n' https://pub.dev/api/packages/tazella_giftcard_sdk
curl -s -o /dev/null -w '%{http_code}\n' https://trunk.cocoapods.org/api/v1/pods/TazellaGiftCardSDK
git tag -l
```
