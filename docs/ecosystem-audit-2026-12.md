# Tazella — Full Ecosystem Audit & Redesign Plan

Date: 3 December 2026
Status: Audit + plan only. **No implementation has started.** Approval needed before Phase 1.

Goal: Tazella should read as one **prepaid commerce and everyday-savings platform** — buy ahead at businesses you already use, keep the balance in a wallet, spend in parts, send as a gift when you want to.

---

## 1. Method and evidence

I inventoried every route in the three apps, then read the code behind the screens that carry the positioning: mobile home, category/business discovery, product detail, purchase and checkout, wallet, merchant overview, merchant product management and redemption, admin app merchandising, the public homepage and header, the bulk-buyer portal and the enterprise dashboard.

Every claim below is tied to a file. Where I did not read a screen line by line, I say so in §9 instead of guessing.

---

## 2. What is already updated — preserve it

These are real, working parts of the new positioning. Do **not** rebuild them.

| Area | What exists now | Where |
|---|---|---|
| Data model | `product_kind` = `gift_card \| bundle \| experience \| membership \| store_credit`; bundle quantity / bundle price / unit price / savings, with a DB constraint that a bundle must actually be cheaper than buying singly | `supabase/migrations/0200_wallet_bundles.sql` |
| Money model | Integer fils, ledger-based balances, self-purchase orders (`buy_for_self`), service fee, vendor net share | `0184_self_purchase_gift.sql`, `0185_service_fee.sql`, `0187_vendor_ledger_net_share.sql` |
| Merchant product creation | All 5 product kinds are selectable; bundle fields with **live saving preview**; packages editor for experience/membership; session split settings | `web/components/ProductForm.tsx` |
| Merchant overview | Gross sales, vendor share, active vouchers, outstanding liability, redemptions that distinguish session vs monetary, setup checklist that already mentions bundles and store credit | `web/app/(app)/vendor/(dashboard)/page.tsx` |
| Merchant redemption | Shows remaining **value** and remaining **sessions** after a redemption, manual code plus scanner | `web/app/(app)/vendor/(dashboard)/redeem/page.tsx` |
| Public homepage copy | "Your local favourites, ready in your wallet", "gift cards, prepaid bundles and store credit … spend in parts, and save when you prepay", three audience cards, "Get paid upfront" vendor band, bundle pricing rendered via `BundlePrice` | `web/app/[locale]/(site)/page.tsx`, `web/lib/i18n/site.ts` |
| Mobile wallet copy & summary | “My wallet”, available total, saved-so-far from bundles, scheduled vs ready cards, session meters, receipt/envelope books | `app/(customer)/(tabs)/gifts.tsx`, `src/i18n/en.json` |
| Mobile home shelves | Greeting “Pay ahead at places you love”, prepaid wallet hero (“Buy for yourself” / “Send as a gift”), categories, curated collections, **prepaid bundles & savings** shelf, trending, recommended, sponsored placements, admin-orderable sections | `app/(customer)/(tabs)/index.tsx`, `src/lib/app-config.ts` |
| Product detail discount display | Regular total struck through, bundle price, “Save %”, per-use price, sessions remaining | `app/(customer)/gift/[id]/index.tsx` |
| Self-purchase checkout | “Me — goes to My Wallet”, separate self-success and self-processing copy | `src/i18n/en.json` → `checkout`, `app/(customer)/gift/[id]/design.tsx` |

Conclusion: the **merchant product side and the core data model are ahead** of the consumer experience. The consumer app still looks like a gift marketplace with a wallet bolted on.

---

## 3. Ecosystem inventory

### 3.1 Expo consumer app (58 route files)

| Group | Screens |
|---|---|
| Tabs | Explore (home), Gift Basket hub, My Wallet, Profile |
| Discovery | All businesses, Categories (savings + occasions), Category detail, Collection detail, Search, Business profile (hero, bundles note, offers, branches/maps) |
| Product & purchase | Gift detail, Design (For me / Someone else), amount (redirects into design), Terms, Redemption info, checkout summary → payment → processing → success / failed / link, order summary |
| Wallet | My wallet, Card detail (balance/QR/partner code/sessions), Redemption instructions, Transactions |
| Group gifting | Gift basket hub, create, join, contribute, pick, send, invite, recipient picker, preview |
| Claims | 14 public claim screens (open envelope, reveal, account, basket, QR, success) |
| Account | Profile, personal info, addresses, favourites, saved recipients, language, preferences, privacy, security, delete account, support/FAQ/tickets/refunds/reports |
| Auth & onboarding | Login, sign-up (email/phone), verify email, password reset, 4 onboarding slides |

**Routes that do not exist:** a purchase-history / orders screen (`PROJECT_BRIEF.md` lists “Orders” as a tab; the app has Transactions inside the wallet instead), a “Merchants you save at” browse, a store-credit top-up.

### 3.2 Merchant dashboard (Next.js, 26 dashboard pages)

Overview, products list / new / edit, **redeem**, vouchers, orders, financials, reports (+ CSV export), analytics, bulk products & bulk orders, staff, payments application / agreement / review, advertising (5 pages), onboarding, settings, support.

### 3.3 Corporate / partner side

- **Bulk buyer portal** (`/business/*`): dashboard, bulk deals, cart & checkout, orders + recipient CSV upload, order detail/export, support.
- **Enterprise partner dashboard** (`/enterprise/*`): overview, products, inventory, import batches, reports (+ export), team members, financials, payments, advertising, onboarding, settings.
- **Admin** (`/admin/*`): 30 pages — vendors, enterprise partners, merchant onboarding, orders, settlements, payments, bulk products/orders, promotions, products, vouchers, team, audit, support, advertising suite, integrations, settings, and the **Expo app merchandiser** (home sections, categories, collections, featured, covers, controls).

### 3.4 Public website (14 marketing pages + legal + redeem)

Home, vendors directory, vendor storefront, become-a-vendor, become-a-partner, corporate, download, FAQ, contact, how-it-works, AI gift cards, plug-in integrations, legal, privacy, terms, redeem, account deletion.

---

## 4. Gap analysis

Severity: **Critical** = breaks the positioning or confuses money. **High** = visible to most users every visit. **Medium** = consistency/quality. **Optional** = nice to have.

### A. Consumer home & discovery

| # | Finding | Severity |
|---|---|---|
| A1 | Home is still an **“Explore”** tab whose first content after the hero is *featured businesses → categories → collections (birthday, for her, for him, thank you)*. The savings shelves sit below the fold. A returning customer has to scroll past gift occasions to reach the thing they actually do weekly. | High |
| A2 | **“Recommended for you” is not personalised.** It is built as “offers that are not in the first 4 trending” (`app/(customer)/(tabs)/index.tsx`). There is no signal at all: the onboarding “personalize” slide (`app/(onboarding)/personalize.tsx`) shows a mail icon and stores nothing, and no interest/category selection is persisted. | High |
| A3 | **No “businesses you can save at” shelf** and **no “recently added merchants”** shelf. The homepage can show businesses only through paid/featured placeholders. | High |
| A4 | **“Trending” is not popularity.** `listActiveOffers()` sorts by `created_at` (`src/lib/data.ts`), so every collection view is a rating/newest approximation, not what people actually buy or redeem. | Medium |
| A5 | **No wallet access on the home screen** beyond the tab bar: no balance chip, no “you have QAR X ready to spend”, no expiring-soon reminder. The `savedSoFar` pill is the only money signal. | High |
| A6 | **Categories screen is occasion-first.** Two grids — savings categories from the DB and eight hard-coded gift occasions (`OCCASIONS` in `src/lib/catalog.ts`) — both rendered at equal size, with the occasions grid taking the second half of the page. Occasions carry no savings meaning. | Medium |
| A7 | **Legacy collections occupy prime shelves** (`birthday`, `for-her`, `for-him`, `thank-you`, `just-because`, `anniversary`, `congratulations`) while no savings-led collections exist (e.g. “Best value bundles”, “Cheapest per coffee”, “New businesses in Doha”). | High |
| A8 | **Search filters are only All / Bundles / Store credit** (`app/(customer)/search.tsx`); no merchant, category, distance or savings filters, and the sponsored strip sits above the results. | Medium |
| A9 | The **centre tab is “Gift Basket”** — a legacy group-gifting book — in the highest-value tab slot (`app/(customer)/(tabs)/_layout.tsx`), while discover and wallet are secondary. | Medium |
| A10 | Business profile orders products bundle-first but has no “what you save here”, no per-visit price, no “used by N people”. The prepay explainer is a generic teal card. | Medium |

### B. Product detail and purchase

| # | Finding | Severity |
|---|---|---|
| B1 | The screen’s noun is fixed: header and fallback title are **“Gift card”** and the primary button is **“Buy this gift card”** even when the product is a bundle, store credit, membership or experience (`app/(customer)/gift/[id]/index.tsx`, `gift.buyNow`). | Critical (copy/positioning) |
| B2 | **Self-purchase is buried.** “For me / Someone else” only appears inside the design step (`design.tsx`), after the product page and after the amount decision. The site says “Buy for yourself”; the app makes gifting the default path. | High |
| B3 | **The bundle saving disappears at checkout.** `checkout/summary.tsx` labels the line `checkout.giftCard` — “Gift card” — and shows only “Amount”; no quantity, no per-use price, no “you save QAR X”. The strongest number in the funnel is shown twice (detail, home) and then lost at the moment of payment. | High |
| B4 | No bundle/quantity readout on the success receipt either, and receipt lines are gift-only (`checkout.success.tsx`). | Medium |
| B5 | No entry point from a consumer purchase into “buy the same for your team” (business portal is web-only and unlinked from product detail). | Optional |

### C. My Wallet

| # | Finding | Severity |
|---|---|---|
| C1 | **Filters are `all / received / sent / bundles`** (`app/(customer)/(tabs)/gifts.tsx`). Store credit has no home in the filter, and cards are **not grouped by merchant** — three coffee bundles from the same café render as three unrelated cards. | High |
| C2 | **Terminology is mixed inside one screen**: “My wallet” title, then “Your cards”, “Received envelopes & books”, “Past cards”, “Gift scanned”, “This gift was sent”. | High |
| C3 | The summary poster shows available total + savings, but **no “expiring soon” and no per-merchant subtotals** — the two questions a prepaid wallet must answer at a glance. | High |
| C4 | Store credit is not distinguished from a gift card in the wallet UI (it is a money card with `product_kind = 'store_credit'`), so the two product types the positioning rests on look identical. | Medium |
| C5 | No store-credit **top-up** (“add QAR 50 to this balance”). Flagged as a product decision, not a bug: it changes money flow and needs its own design. | Optional (decision) |

### D. Merchant dashboard

| # | Finding | Severity |
|---|---|---|
| D1 | **The products list still filters by `fulfilment_type`** (`monetary` / `experience`) and labels each row with `fulfilmentLabel`. Bundles and store credit are therefore filed under “Gift cards” and a bundle’s price column shows the money range, not quantity + bundle price + saving (`vendor/(dashboard)/products/page.tsx`). The create form knows 5 kinds; the list knows 2. | Critical (merchant sees the wrong product) |
| D2 | **The overview does not state upfront revenue or working capital.** KPIs are gross sales / your share / active vouchers / outstanding liability. “Paid upfront this month” and “unredeemed balance” exist as data but not as the headline story. | High |
| D3 | Overview terminology is gift-first: “New gift”, “Your gifts”, “Top gifts”, “Gift cards” column. A merchant selling 10-coffee bundles and store credit never sees the words that describe their business. | High |
| D4 | **Analytics selects `product_kind` but does not segment by it** (`vendor/(dashboard)/analytics/page.tsx`), so no bundle attach rate, no per-kind revenue, no “sessions used vs sold”. | Medium |
| D5 | No merchant-facing “savings you offered customers” or “repeat visits driven by bundles” metric. | Optional |
| D6 | Setup checklist mentions bundles/store credit (good) but the rest of onboarding still frames products as gifts. | Medium |

### E. Admin

| # | Finding | Severity |
|---|---|---|
| E1 | **Admin products page cannot see `product_kind`.** It selects `fulfilment_type` and filters `type=monetary|experience` (`admin/(dashboard)/products/page.tsx`). Admins cannot audit or curate bundles, store credit or memberships separately, and any moderation of bundle pricing is blind. | Critical (operations) |
| E2 | **The Expo home merchandiser only knows gift-era sections**: `heroCarousel`, `featuredBusinesses`, `categories`, `collections`, `sponsoredGifts`, `trending`, `recommended` (`web/lib/expo-app-config.ts`, `admin/(dashboard)/expo-app/home/page.tsx`). There is no shelf for “Merchants you save at”, “Recently added businesses”, “Popular prepaid offers” or a wallet strip, and shelf sizes are only `trendingLimit` / `recommendedLimit`. | High |
| E3 | Category names edited in admin power **both** the app and the public site (the page itself warns “turning off In app also hides it from the public site”), so renaming categories is a cross-surface change with no preview. | Medium (risk) |

### F. Website

| # | Finding | Severity |
|---|---|---|
| F1 | Copy is repositioned (prepaid wallet, buy for yourself, spend in parts, vendor upfront revenue). **Navigation is not:** `/vendors`, `/ai-gift-cards`, “How it works”, plus a business dropdown. There is no plain “Offers / Bundles” browse entry, so the value proposition is stronger than the way you act on it. | High |
| F2 | The **three value propositions are unequal**: consumer and vendor have full sections with CTAs; **corporate lives in the dropdown and a secondary CTA**. A corporate buyer lands on `/corporate`, never sees the bulk/enterprise capability on the homepage. | High |
| F3 | Product explanations still default to “gift cards” as the category; bundles/store credit appear as one of three “types” rather than as the default way to save. | Medium |
| F4 | `/ai-gift-cards` and `/plug-in-integrations` keep gift-card framing in navigation and metadata, which is the first thing search engines and returning users see. | Medium |

### G. Corporate (bulk buyer + enterprise)

| # | Finding | Severity |
|---|---|---|
| G1 | **Bulk buyer** copy is still “Bulk gift card offers / Buy gift cards at corporate rates”. It works well structurally (deals, one-checkout cart across merchants, recipients, reports) but never says “prepaid bundles for your team” or “store credit your staff can spend over months”. | Medium |
| G2 | **Enterprise partner** is a separate universe: self-issued codes, inventory, import, members, reports. There is **no multi-merchant basket** for enterprise (that exists only in the bulk-buyer portal) and no purchase of Tazella-issued bundles, so a corporate buyer ends up in one of two dashboards depending on who issues the code. | High |
| G3 | Two dashboards, two vocabularies: “bulk buyer / company / account” vs “enterprise partner / organisation / partner”. Nothing tells a buyer which one they need. | Medium |

### H. Cross-cutting

| # | Finding | Severity |
|---|---|---|
| H1 | **“Basket” means two different things.** The customer tab “Gift Basket” is a shared group-gift book; the business portal “Basket & checkout” is a cart. Same word, opposite mental models, in the same product. | Critical (terminology) |
| H2 | **“Gift” is the generic noun for a product** in ~20 screens while the data model has 5 kinds. This is the single biggest source of “gift card app with extra features”. | Critical (positioning) |
| H3 | Savings is computed in three places with three sources: `savings_percent` stored (DB), computed in `web/lib/catalog.ts`, and computed in the mobile detail screen. They can disagree after an edit. | Medium (data integrity risk) |
| H4 | No single source of truth for user-facing category names (DB `categories`, mobile `CATEGORIES`/`OCCASIONS` defaults, admin labels). | Medium |

---

## 5. Marketplace homepage proposal

Homepage for a returning customer is **a wallet app that also sells**, not a catalogue that also stores.

### Section order (top → bottom)

1. **Header** — greeting + wallet balance chip + notifications. Tapping the chip opens My Wallet.
2. **Savings strip** — “You have QAR 240 ready to spend at 6 places · QAR 60 saved so far”. One line, real numbers.
3. **Search** — placeholder “Search businesses, bundles and store credit”.
4. **“Save at businesses you already love”** — horizontal cards: merchant logo/brand colour, the best offer (“10 coffees for QAR 80 · 20% off”), per-visit price, distance. 6 cards.
5. **Popular prepaid offers** — the best bundle deals by savings %, with the struck-through regular total and the bundle price. 8 cards.
6. **Categories** — dining, coffee, wellness, beauty, fitness, entertainment; merchant counts, no occasion tiles.
7. **Recently added merchants** — new businesses, with a “new” tag and their entry offer.
8. **Your wallet** — a compact strip of your 3 nearest-to-expiry cards with balances and “Use by …”. Hidden for signed-out users (replaced by “How the wallet works”, one card).
9. **Recommended for you** — genuinely personalised once signals exist (§7 Phase 2); until then labelled “Popular this week” rather than pretending.
10. **Gifting** — one compact band: “Sending a gift?” → occasions and covers. Demoted, still present, still one tap.
11. **Footer** — language, support, legal.

Removed from the default order: “Active basket strip” (group gifting moves under the gifting band), “Promo hero card” as a fixed full-width block (becomes a slim announcement for campaigns), and the six gift collections.

### Wireframe

```
┌───────────────────────────────────────────┐
│ Hello, Sara            [QAR 240 ▾] 🔔 ⚙   │  ← balance chip opens wallet
│ You saved QAR 60 so far · 4 cards expiring │
│ [ Search businesses, bundles, store credit]│
├───────────────────────────────────────────┤
│ Save at places you already love       All →│
│ ┌────────┐ ┌────────┐ ┌────────┐          │
│ │ logo   │ │ logo   │ │ logo   │  →       │
│ │10 coffees│ │5 spa  │ │QAR 100 │          │
│ │QAR 80  │ │QAR 300 │ │credit  │          │
│ │20% off │ │25% off │ │        │          │
│ └────────┘ └────────┘ └────────┘          │
├───────────────────────────────────────────┤
│ Popular prepaid offers                All →│
│ ┌──────────────┐ ┌──────────────┐          │
│ │ art   Save 25%│ │ art  Save 18%│   →     │
│ │ QAR 100 ▸ 75  │ │ QAR 200 ▸164 │          │
│ │ 10 visits      │ │ 5 sessions    │          │
│ └──────────────┘ └──────────────┘          │
├───────────────────────────────────────────┤
│ Categories                                 │
│ [Dining 24] [Coffee 18] [Wellness 12] …   │
├───────────────────────────────────────────┤
│ New on Tazella                        All →│
│ ┌────────┐ ┌────────┐ ┌────────┐          │
│ └────────┘ └────────┘ └────────┘          │
├───────────────────────────────────────────┤
│ Your wallet                    Open wallet→│
│ ☕ Coffee House  QAR 60 · 6 left · Jun 2027 │
│ 💆 Dune Spa     QAR 300 · 2 of 5 · Sep 2027│
├───────────────────────────────────────────┤
│ Popular this week                          │
│ (rows, once personalisation exists → yours)│
├───────────────────────────────────────────┤
│ Sending a gift?  Birthday · Thank you →    │
└───────────────────────────────────────────┘
```

### User journey (returning customer, weekly)

Open app → see balance and what expires → tap a merchant they already use → see bundle per-visit price → buy → it lands in the wallet → next visit the merchant scans, balance drops, card stays open. Gifting is one tap away but never the default.

---

## 6. Terminology matrix (proposed canonical terms)

| Concept | Canonical | Never |
|---|---|---|
| Money stored for one merchant, spendable in parts | **Store credit / balance** | “gift card” when it was bought for self |
| Fixed-value purchasable card | **Gift card** | “voucher”, “card” alone |
| Prepay N visits at a discount | **Prepaid bundle** (or “Multi-visit pass”) | “package” (reserved for experience) |
| Fixed set of sessions for an experience | **Package** | “bundle” |
| Group gift with friends | **Group gift** | **“Basket”** (this word must be freed for carts) |
| Cart in the business/enterprise portals | **Cart** | “Basket” |
| Customer balance view | **My wallet** | “My gifts”, “My cards” |
| Merchant money received at purchase | **Upfront revenue** | “gross sales” alone |
| Unredeemed value owed by merchant | **Outstanding balance** | “liability” in merchant UI |
| Issued code | **Code** (partner) / **Card** (Tazella) | mixing both |

Migration on screen: rename the customer tab “Gift Basket” → **“Group gift”**, business “Basket & checkout” → **“Cart & checkout”**, and stop using “Gift card” as a product-type label wherever `product_kind` is known.

---

## 7. Prioritised roadmap

### Phase 0 — Decisions + copy (no code risk) — ~2 days
- Approve terminology matrix (§6).
- Decide: single savings source of truth (DB columns vs computed) — recommendation: **computed from DB fields at read time, stored as display cache only**.
- Decide: does “trending” become redemption-based? (needs a view/aggregate, no schema change to existing tables).
- Copy-only sweep: mobile i18n strings, site nav labels, vendor/admin labels. No layout change.

### Phase 1 — Consumer homepage + purchase (highest impact) — ~1.5 weeks
1. Reorder / rebuild the mobile home (§5) with: wallet strip, “save at businesses”, popular prepaid offers, recently added merchants. Requires **new admin-configurable home sections** — frontend + config keys (JSONB config, no new tables).
2. Product detail: kind-aware title and CTA, prominent self-purchase, bundle quantity/per-use/saving block.
3. Checkout: show quantity + regular total + bundle price + saving; kind-aware success receipt.
4. Wallet filters: All / Store credit / Gift cards / Bundles by merchant, grouped by merchant, expiring-soon.
5. Free “Basket” → “Group gift” rename and move it into the gifting band.

**Backend:** read-only additions (new queries, aggregate RPC for popularity). **No changes to money paths.** No payment, ledger, redemption or claim code touched. Risk: low.

### Phase 2 — Personalisation + merchant discovery — ~1 week
6. Onboarding interest picker (categories + “which places do you visit?”), persisted per user; “Recommended for you” from interests + purchase history, with a fallback label until data exists.
7. Search: merchant/category/distance/savings filters; sponsored results moved below the first organic rows.
8. Business profile: “what you save here”, per-visit price, “used by N people”.
9. Real trending from redemptions/sales (aggregate view + cache).

**Backend:** one new table or column group for interests (own migration, RLS), plus a popularity view. Risk: low–medium (new read paths only).

### Phase 3 — Merchant dashboard — ~1 week
10. Products list: filter by `product_kind`, kind-specific columns (bundle quantity/price/saving, store credit range), “prepaid” badge.
11. Overview: “Paid upfront this month”, “Outstanding balance”, per-kind revenue; gift-first wording replaced.
12. Analytics: revenue and redemptions by `product_kind`; bundle attach rate; sessions sold vs used.
13. Admin products page: show and filter by `product_kind`; bundle-pricing moderation.

**Backend:** read-only queries; admin page needs `product_kind` in its select. Risk: low.

### Phase 4 — Corporate + website — ~1.5 weeks
14. Homepage: add “Prepaid bundles and store credit for teams”; surface corporate as a first-class section; add an “Offers & bundles” nav entry.
15. Bulk buyer copy + bundles/store credit for teams; one-screen chooser “buying for yourself / your team / your company”.
16. Enterprise: multi-merchant cart (reuse bulk-cart patterns) and purchasing Tazella bundles, without changing enterprise code issuance.

**Backend:** the enterprise cart is the only meaningful build, and it reuses existing payment functions; needs careful allocation review. Risk: medium — **must not change supplier allocation or payment splitting**.

### Phase 5 — Optional
17. Store-credit top-up (product + payment decision first).
18. Savings-led collections, merchant-side “savings offered” reporting.

---

## 8. Technical assessment

| Change | Frontend | Backend/functions | DB migration | Config only |
|---|---|---|---|---|
| Home section reorder/additions | ✔ | — | — | ✔ (existing JSONB config + new keys) |
| Home wallet balance strip (not a shelf) | ✔ | — | — | — |
| Kind-aware product detail / checkout | ✔ | — | — | — |
| Wallet grouping/filters | ✔ | — | — | — |
| Term “Basket” rename | ✔ | — | — | — |
| Interests onboarding + recommendations | ✔ | — | ✔ (new table, RLS) | — |
| Popularity/trending | ✔ | maybe one RPC | view only | — |
| Merchant products by kind | ✔ | — | — | — |
| Admin products by kind | ✔ | — | — | — |
| Website nav + corporate section | ✔ | — | — | — |
| Enterprise multi-merchant cart | ✔ | ✔ (reuse create-bulk-payment) | possibly (cart allocation) | — |
| Store-credit top-up | ✔ | ✔ | maybe | — |

Nothing in Phases 0–3 needs an Edge Function change. That is deliberate: the audit found the consumer surface is the weak link, not the money plumbing.

---

## 9. Risk assessment

| Risk | Where | Mitigation |
|---|---|---|
| **Money/ledger regression** | Any change near checkout, redemption or claim | Phases 1–3 are display-only. No edits to `ledger_entries`, `redemptions`, claim tokens or payment functions. `npm test` (57 tests) plus `web` typecheck/build gate every phase. |
| **Existing purchases/balances** | Wallet filters/grouping, kind-aware labels | Pure reads; card shape unchanged; no migration that rewrites `products` or `gift_cards`. |
| **Merchant-facing reporting** | Products filter switch from `fulfilment_type` to `product_kind` | Keep `fulfilment_type` as an additional filter during transition; bundles today have `fulfilment_type = monetary`, so a naive switch would hide them. Verified in `ProductForm`/migrations. |
| **Admin category rename reaching the public site** | Admin categories page | Add a “shown on public site” preview before save; no change to how categories are written. |
| **Multi-tenant leakage** | New interests table, popularity view | RLS on the new table; views over aggregate data only, no per-vendor money exposed to consumers. |
| **Savings mismatch** | Stored vs computed | One helper used by app + web; stored columns remain a cache; display never claims a saving the DB constraint would reject. |
| **Corporate cart** | Phase 4 | Deferred until Phases 1–3 ship; explicitly out of scope for the money-plumbing pass. |
| **Translation quality** | Arabic strings | Every changed string lands in both `en.json` and `ar.json`; RTL check on the new shelves. |

---

## 10. What I did not inspect line by line

Recorded here so the plan is not read as a claim of full code review:

- Claim flow (14 screens) and wallet-pass function — inventoried only.
- Merchant onboarding, payments application/agreement/review, advertising pages, staff, support, financials, reports.
- Admin: settlements, payment management, orders, vendors detail, enterprise detail, bulk products/orders, promotions, vouchers, integrations, settings.
- Enterprise: products, inventory, import, reports, financials, team, settings pages (overview read).
- Public site: `/corporate`, `/vendors/[slug]`, `/become-a-vendor`, `/become-a-partner`, FAQ, download, AI gift cards, integrations, legal (homepage + header read).
- Arabic copy quality across the ecosystem.

Those should be covered by a short follow-up pass before Phase 4.

---

## 11. Decisions I need from you

1. **“Basket”** — do we rename the group-gift feature to “Group gift” (recommended) and free the word for carts?
2. **Savings source of truth** — computed at read time with DB columns as cache (recommended), or DB columns as the only source?
3. **Trending** — may it be defined by redemptions/sales rather than ratings? (needs an aggregate view)
4. **Group gifting** — keep, demote, or retire after Phase 1?
5. **Store-credit top-up** — in or out of this programme?
6. **Corporate** — should enterprise and bulk buyer converge into one dashboard, or stay two with a chooser? (recommended: stay two, add a chooser, for now)

Approved decisions used for this pass: “Basket” → **Group gift**, savings computed at read time with DB columns as cache, popular shelf from real activity, group gifting kept but demoted.

---

## 12. Implementation status (this pass)

### Done

**Phase 0 — terminology**
- Mobile and web copy: “Group gift” replaces the gifting basket label; business “Basket & checkout” → “Cart & checkout”; product kinds now have their own names (gift card, prepaid bundle, store credit, experience, membership).
- Website navigation gained **Offers & bundles** (`/offers`) — a real page to browse every live offer.

**Phase 1 — consumer homepage and purchase**
- Home shelves rebuilt and reordered: one wallet balance strip above every shelf (available total, expiring-soon count, saved so far — it opens the wallet tab, so the wallet is never a second shelf), **Save at places you love**, **Popular prepaid offers**, categories, **New on Tazella**, popular this week, recommended, then a compact gifting band. Legacy gift collections and the group-gift strip are off by default and still available to admins. The old standalone wallet shelf and the duplicate bundle-savings shelf were removed.
- New home components: prepaid offer card (bundle price, uses included, price per visit, saving badge), merchant savings card, gifting band.
- Product page: kind-aware label, **Buy for myself** as the primary action, “Send as a gift” secondary, bundle saving in money as well as percent.
- Checkout: kind label, quantity, price per visit and the saving now survive to the payment step.
- Wallet: filters by All balances / Store credit / Gift cards / Bundles / Sent. Cards are grouped by business, and cards about to lapse appear once in an Expiring soon shelf instead of being repeated inside a group; a kind filter shows a plain list.
- Popular this week comes from real purchases and redemptions, with a graceful fallback before the migration is applied.

**Phase 2 — personalisation and discovery**
- Onboarding now asks what the customer wants to save on and stores it; the recommended shelf uses it and is hidden until there is a signal.
- Search gained “Biggest saving” and “Newest” sorts.
- Business profile shows **You save here**: best prepaid percentage and price per visit.

**Phase 3 — merchant and admin**
- Merchant products list filters by product kind and shows bundle quantity/price and the saving badge; the product type column no longer calls a bundle a gift card.
- Merchant overview leads with **Paid upfront** and explains outstanding balance.
- Analytics labels products by their real kind.
- Admin products can filter by product kind and shows the kind, not the legacy fulfilment type.
- Admin Expo merchandiser knows the new shelves and their default order/visibility.

**Phase 4 — website and corporate**
- Homepage gained a first-class **For companies** section linking to the corporate experience and business sign-in.
- Bulk buyer copy now speaks about prepaid bundles and store credit, not “bulk gift cards”.

**Database (new migrations, must be applied)**
- `0201_home_sections_prepaid.sql` — adds `created_at` to the directory view and rewrites the Expo home shelves.
- `0202_customer_interests.sql` — new RLS-protected interests table.
- `0203_offer_popularity.sql` — aggregate popularity view and `popular_offer_ids()`.

### Deliberately not done in this pass

- **Enterprise multi-merchant cart (G2).** It changes payment allocation across suppliers. It needs its own review and cannot be tested in this workspace (no database or payment sandbox). Reusing the bulk-buyer cart without that review risks the money path.
- **Store-credit top-up (C5).** Still a product decision: it creates a new money flow.
- **AI gift-card page reframing and per-kind website collections.** Copy-only follow-up, lower impact than the shelves changed above.
- **Named retailer/merchant-wide reporting beyond kind segmentation** in merchant analytics.

### Checks run

- `npx tsc --noEmit` (mobile): clean.
- `npx expo lint`: one pre-existing error remains in `app/(customer)/gift/[id]/design.tsx` (setState inside an effect in code untouched by this pass); no new lint errors.
- `npm test`: 144 passed, 26 skipped.
- `cd web && npx tsc --noEmit --incremental false`: clean.
- `cd web && npm run build`: compiles, TypeScript passes, then prerender stops on `supabaseUrl is required` because this workspace has no Supabase environment variables. That is an environment limitation, not a code failure.
- Arabic and English key sets match for every changed string.
