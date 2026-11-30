import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Download,
  Gift,
  Globe2,
  KeyRound,
  Layers3,
  PackageCheck,
  Plug,
  ReceiptText,
  RefreshCcw,
  ShieldCheck,
  Store,
  Wallet,
} from 'lucide-react';
import { integrationsCopy } from '@/lib/i18n/integrations';
import { fill, pick } from '@/lib/i18n';
import { getPublicLocale } from '@/lib/i18n/server';
import { CodeBlock } from '@/components/docs/CodeBlock';
import { CodeTabs } from '@/components/docs/CodeTabs';
import { DocsSidebar } from '@/components/docs/DocsSidebar';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://tazella.com.qa').replace(
  /\/$/,
  '',
);

/** Kept in step with packages/wordpress/tazella-gift-cards/tazella-gift-cards.php. */
const PLUGIN_VERSION = '0.2.3';
const PLUGIN_DOWNLOAD = '/downloads/tazella-gift-cards.zip';
const API_BASE = 'https://tazella.com.qa/v1';

function pageUrl(locale: string) {
  return `${SITE_URL}/${locale}/plug-in-integrations`;
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getPublicLocale();
  const t = pick(integrationsCopy, locale);
  const canonical = pageUrl(locale);

  return {
    metadataBase: new URL(SITE_URL),
    title: { absolute: t.meta.title },
    description: t.meta.description,
    alternates: {
      canonical,
      languages: { en: pageUrl('en'), ar: pageUrl('ar') },
    },
    openGraph: {
      title: t.meta.ogTitle,
      description: t.meta.ogDescription,
      url: canonical,
      siteName: 'Tazella',
      locale: locale === 'ar' ? 'ar_QA' : 'en_QA',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: t.meta.ogTitle,
      description: t.meta.ogDescription,
    },
    robots: { index: true, follow: true },
  };
}

const SIDEBAR = [
  {
    title: 'Get started',
    links: [{ href: '#overview', label: 'Overview' }],
  },
  {
    title: 'Integrate',
    links: [
      { href: '#wordpress', label: 'WordPress plugin' },
      { href: '#hosted-modal', label: 'Hosted redeem modal' },
      { href: '#api', label: 'REST API' },
      { href: '#mobile-sdk', label: 'Mobile SDKs' },
    ],
  },
  {
    title: 'Trust',
    links: [
      { href: '#security', label: 'Security & keys' },
      { href: '#faq', label: 'FAQ' },
    ],
  },
];

const CHECK_CURL = `curl -X POST ${API_BASE}/cards/check \\
  -H "Authorization: Bearer pk_live_xxxxxxxxx" \\
  -H "Content-Type: application/json" \\
  -d '{"code":"GIFT-8821"}'`;

const CHECK_RESPONSE = `{
  "request_id": "req_8f2c...",
  "valid": true,
  "available_balance": 100.00,
  "currency": "QAR",
  "merchant_locked": true,
  "masked_code": "GIFT-••••"
}`;

const RESERVE_CURL = `curl -X POST ${API_BASE}/cards/reserve \\
  -H "Authorization: Bearer pk_live_xxxxxxxxx" \\
  -H "Content-Type: application/json" \\
  -d '{"code":"GIFT-8821","order_id":"ORD-501","cart_total":150.00}'`;

const RESERVE_RESPONSE = `{
  "request_id": "req_91ab...",
  "reservation_id": "RSV-987654",
  "applied_amount": 100.00,
  "remaining_card_balance": 0.00,
  "order_total": 150.00,
  "remaining_to_pay": 50.00,
  "currency": "QAR",
  "expires_at": "2026-11-30T15:00:00Z"
}`;

const CONFIRM_CURL = `curl -X POST ${API_BASE}/cards/confirm \\
  -H "Authorization: Bearer sk_live_xxxxxxxxx" \\
  -H "Idempotency-Key: confirm-ORD-501" \\
  -H "Content-Type: application/json" \\
  -d '{"reservation_id":"RSV-987654","order_id":"ORD-501"}'`;

const CONFIRM_RESPONSE = `{
  "request_id": "req_44d1...",
  "status": "CONFIRMED",
  "deducted_amount": 100.00,
  "remaining_card_balance": 0.00,
  "transaction_id": "RDM-44321",
  "confirmed_at": "2026-11-30T14:52:11Z"
}`;

const RELEASE_CURL = `curl -X POST ${API_BASE}/cards/release \\
  -H "Authorization: Bearer sk_live_xxxxxxxxx" \\
  -H "Content-Type: application/json" \\
  -d '{"reservation_id":"RSV-987654","reason":"cart_removed"}'`;

const REDEEM_CURL = `curl -X POST ${API_BASE}/cards/redeem \\
  -H "Authorization: Bearer sk_live_xxxxxxxxx" \\
  -H "Idempotency-Key: redeem-ORD-501" \\
  -H "Content-Type: application/json" \\
  -d '{"code":"GIFT-8821","order_id":"ORD-501","cart_total":150.00}'`;

const MODAL_CURL = `https://giftcards-jade.vercel.app/redeem
  ?key=pk_live_xxxxxxxxx
  &order_id=ORD-501
  &cart_total=150.00
  &currency=QAR
  &locale=en
  &merchant=Qatar%20Coffee`;

const MODAL_EVENT = `{
  "event": "GIFT_CARD_APPLIED",
  "data": {
    "reservationId": "RSV-987654",
    "code": "GIFT-8821",
    "appliedAmount": 100.00,
    "currency": "QAR",
    "remainingToPay": 50.00,
    "expiresAt": "2026-11-30T15:00:00Z"
  }
}`;

const FLUTTER_CODE = `import 'package:tazella_giftcard_sdk/tazella_giftcard_sdk.dart';

final result = await TazellaGiftCard.openRedeemModal(
  context: context,
  apiKey: 'pk_live_xxxxxxxxx',
  orderId: 'ORD-501',
  cartTotal: 150.00,
  currency: 'QAR',
  locale: 'en',
);

if (result.applied) {
  applyDiscount(result.appliedAmount);
}`;

const REACT_NATIVE_CODE = `import { openRedeemModal } from '@tazella/giftcard-sdk';

const result = await openRedeemModal({
  apiKey: 'pk_live_xxxxxxxxx',
  orderId: 'ORD-501',
  cartTotal: 150.00,
  currency: 'QAR',
  locale: 'en',
});

if (result.applied) {
  applyDiscount(result.appliedAmount);
}`;

const SWIFT_CODE = `import TazellaGiftCardSDK

let result = try await TazellaGiftCard.openRedeemModal(
  apiKey: "pk_live_xxxxxxxxx",
  orderId: "ORD-501",
  cartTotal: 150.00,
  currency: "QAR",
  locale: "en",
  from: self
)

if result.applied {
  applyDiscount(result.appliedAmount)
}`;

const KOTLIN_CODE = `import com.tazella.giftcard.TazellaGiftCard

val result = TazellaGiftCard.openRedeemModal(
  activity = this,
  apiKey = "pk_live_xxxxxxxxx",
  orderId = "ORD-501",
  cartTotal = 150.00,
  currency = "QAR",
  locale = "en",
)

if (result.applied) {
  applyDiscount(result.appliedAmount)
}`;

const WORDPRESS_HOOKS = `// The plugin does this for you. The hooks it uses:
add_action('woocommerce_checkout_order_processed', 'tazella_confirm_reservation');
add_action('woocommerce_payment_complete',       'tazella_confirm_reservation');
add_action('woocommerce_removed_coupon',         'tazella_release_reservation');
add_action('woocommerce_order_status_cancelled', 'tazella_release_reservation');
add_action('woocommerce_order_status_failed',    'tazella_release_reservation');`;

const ERRORS: { code: string; status: string; meaning: string }[] = [
  { code: 'CARD_NOT_FOUND', status: '404', meaning: 'Unknown code, or the card belongs to another merchant.' },
  { code: 'CARD_INACTIVE', status: '409', meaning: 'The card is not active yet or already redeemed.' },
  { code: 'CARD_EXPIRED', status: '409', meaning: 'The card is past its expiry date.' },
  { code: 'INSUFFICIENT_BALANCE', status: '409', meaning: 'No available balance after active holds.' },
  { code: 'CURRENCY_MISMATCH', status: '409', meaning: 'The order currency differs from the card currency.' },
  { code: 'RESERVATION_EXPIRED', status: '409', meaning: 'The 10-minute hold has expired; reserve again.' },
  { code: 'RESERVATION_NOT_CAPTURABLE', status: '409', meaning: 'The hold was already captured or cancelled.' },
  { code: 'RECONCILIATION_REQUIRED', status: '409', meaning: 'The card was spent elsewhere mid-checkout; a human must review.' },
  { code: 'RATE_LIMITED', status: '429', meaning: 'Too many code checks; wait 60 seconds.' },
  { code: 'UNAUTHORIZED', status: '401', meaning: 'Missing, revoked or wrong-environment key.' },
];

export default async function PlugInIntegrationsPage() {
  const locale = await getPublicLocale();
  const t = pick(integrationsCopy, locale);
  const isArabic = locale === 'ar';
  const canonical = pageUrl(locale);

  const valueIcons = [Wallet, Globe2, Store, ReceiptText];

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: t.meta.title,
      description: t.meta.description,
      url: canonical,
      inLanguage: isArabic ? 'ar-QA' : 'en-QA',
      isPartOf: { '@type': 'WebSite', name: 'Tazella', url: SITE_URL },
      about: {
        '@type': 'Service',
        name: 'Tazella gift card integrations',
        serviceType: 'Gift-card redemption inside partner stores, apps and websites',
        areaServed: 'Qatar',
        provider: { '@type': 'Organization', name: 'Tazella', url: SITE_URL },
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: isArabic ? 'الرئيسية' : 'Home',
          item: SITE_URL,
        },
        { '@type': 'ListItem', position: 2, name: t.hero.title, item: canonical },
      ],
    },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd)
            .replace(/</g, '\\u003c')
            .replace(/>/g, '\\u003e')
            .replace(/&/g, '\\u0026'),
        }}
      />

      <section className="page-hero">
        <div className="container">
          <div className="hero-copy" style={{ maxWidth: 860 }}>
            <span className="eyebrow mint">{t.hero.eyebrow}</span>
            <h1>{t.hero.title}</h1>
            <p className="lede">{t.hero.lede}</p>
            <div className="btn-row">
              <Link className="btn primary lg" href="#wordpress">
                {isArabic ? 'حمّل الإضافة' : 'Get the plugin'} <ArrowRight size={18} />
              </Link>
              <Link className="btn lg" href="#api">
                {isArabic ? 'مرجع الواجهة' : 'API reference'}
              </Link>
            </div>
            <div className="hero-trust" style={{ marginTop: 24 }}>
              <span>
                <Layers3 size={16} /> {t.hero.trustOne}
              </span>
              <span>
                <ShieldCheck size={16} /> {t.hero.trustTwo}
              </span>
              <span>
                <Plug size={16} /> {t.hero.trustThree}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="container docs-shell">
        <DocsSidebar groups={SIDEBAR} />

        <main className="docs-main">
          <section className="docs-section" id="overview">
            <span className="docs-kicker">Available now</span>
            <h2>One gift card, spent anywhere Tazella is accepted.</h2>
            <p className="lede docs-lede">{t.hero.statusNote}</p>
            <div className="docs-meta">
              <span>WordPress plugin v{PLUGIN_VERSION}</span>
              <span>Hosted modal</span>
              <span>REST API v1</span>
              <span>Flutter · React Native · iOS · Android</span>
            </div>
            <p>{t.value.body}</p>

            <div className="grid-4">
              {t.value.cards.map((card, index) => {
                const Icon = valueIcons[index] ?? Gift;
                return (
                  <article className="card step-card" key={card.title}>
                    <span className="icon-tile">
                      <Icon size={22} />
                    </span>
                    <h3 style={{ marginTop: 14 }}>{card.title}</h3>
                    <p className="small" style={{ marginTop: 8 }}>
                      {card.body}
                    </p>
                  </article>
                );
              })}
            </div>

            <h3 style={{ marginTop: 34 }}>The payment lifecycle</h3>
            <p>{t.flow.body}</p>
            <div className="timeline-card">
              {t.flow.steps.map((step, index) => (
                <div className="timeline-item" key={step.title}>
                  <span className="timeline-dot" />
                  <div>
                    <strong>
                      {index + 1}. {step.title}
                    </strong>
                    <span>{step.body}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="callout info" style={{ marginTop: 18 }}>
              <ShieldCheck size={16} /> {t.flow.note}
            </div>
          </section>

          <section className="docs-section" id="wordpress">
            <span className="docs-kicker">WordPress / WooCommerce</span>
            <h2>Drop it into WooCommerce.</h2>
            <p className="lede docs-lede">{t.wordpress.body}</p>

            <div className="ai-mcp card" style={{ marginBottom: 22 }}>
              <div className="grid-2" style={{ alignItems: 'start' }}>
                <div>
                  <span className="icon-tile mint">
                    <PackageCheck size={22} />
                  </span>
                  <h3 style={{ marginTop: 12 }}>{t.wordpress.downloadTitle}</h3>
                  <p className="small" style={{ marginTop: 8 }}>
                    {fill(t.wordpress.downloadBody, { version: PLUGIN_VERSION })}
                  </p>
                  <a className="btn primary" href={PLUGIN_DOWNLOAD} download style={{ marginTop: 14 }}>
                    <Download size={16} /> {t.wordpress.downloadCta}
                  </a>
                  <p className="small muted" style={{ marginTop: 10 }}>
                    {t.wordpress.downloadNote}
                  </p>
                  <p className="small muted" style={{ marginTop: 10 }}>
                    <code>tazella-gift-cards.zip</code> · v{PLUGIN_VERSION}
                  </p>
                </div>
                <div>
                  <h3>{t.wordpress.requirementsTitle}</h3>
                  <ul className="check-list">
                    {t.wordpress.requirements.map((requirement) => (
                      <li key={requirement}>
                        <Check size={16} /> {requirement}
                      </li>
                    ))}
                  </ul>
                  <div className="callout info" style={{ marginTop: 18 }}>
                    <KeyRound size={16} />{' '}
                    <Link href="/vendor/settings#integrations" style={{ textDecoration: 'underline' }}>
                      {t.wordpress.keysCta}
                    </Link>
                  </div>
                </div>
              </div>

              <div>
                <h3 style={{ marginBottom: 12 }}>{t.wordpress.installTitle}</h3>
                <div className="timeline-card">
                  {t.wordpress.installSteps.map((step, index) => (
                    <div className="timeline-item" key={step}>
                      <span className="timeline-dot" />
                      <div>
                        <strong>
                          {index + 1}. {step}
                        </strong>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid-3">
              {t.wordpress.steps.map((step, index) => {
                const Icon = [KeyRound, Plug, Wallet][index] ?? Gift;
                return (
                  <article className="card step-card" key={step.title}>
                    <div className="btn-row" style={{ justifyContent: 'space-between' }}>
                      <span className="step-number">{index + 1}</span>
                      <Icon size={22} />
                    </div>
                    <h3>{step.title}</h3>
                    <p className="small">{step.body}</p>
                  </article>
                );
              })}
            </div>

            <h3>Reserve, confirm, release</h3>
            <p>
              The plugin holds the card at checkout, confirms automatically when the WooCommerce
              order completes, and releases the hold if the order is cancelled or fails. The same
              ledger backs the API and the mobile SDKs, so a card cannot be spent twice.
            </p>
            <CodeBlock code={WORDPRESS_HOOKS} language="PHP" title="WooCommerce hooks" />

            <div className="callout warn" style={{ marginTop: 18 }}>
              <ShieldCheck size={16} /> {t.wordpress.note}
            </div>
          </section>

          <section className="docs-section" id="hosted-modal">
            <span className="docs-kicker">Hosted UI</span>
            <h2>Hosted redeem modal.</h2>
            <p>
              A standalone web page built for mobile WebViews. It opens as a bottom sheet in the
              native SDKs, or as a plain link from a merchant website. It handles code entry, paste,
              the partial-redemption breakdown, and the reserve call.
            </p>

            <h3>Open it</h3>
            <CodeBlock code={MODAL_CURL} language="URL" title="GET /redeem" />

            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr>
                    <th>Parameter</th>
                    <th>Required</th>
                    <th>Purpose</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><code>key</code></td>
                    <td>Yes</td>
                    <td>Publishable key (<code>pk_…</code>). It can check and reserve only.</td>
                  </tr>
                  <tr>
                    <td><code>order_id</code></td>
                    <td>Yes</td>
                    <td>Your order reference. Stored on the reservation for reconciliation.</td>
                  </tr>
                  <tr>
                    <td><code>cart_total</code></td>
                    <td>Yes</td>
                    <td>Order total in decimal form, e.g. <code>150.00</code>.</td>
                  </tr>
                  <tr>
                    <td><code>currency</code></td>
                    <td>No</td>
                    <td>Defaults to <code>QAR</code>. Must match the card.</td>
                  </tr>
                  <tr>
                    <td><code>locale</code></td>
                    <td>No</td>
                    <td><code>en</code> or <code>ar</code> (RTL).</td>
                  </tr>
                  <tr>
                    <td><code>merchant</code></td>
                    <td>No</td>
                    <td>Display name shown at the top of the sheet.</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3>Bridge events</h3>
            <p>
              On success the page posts a JSON payload to the native wrapper. React Native uses
              <code>ReactNativeWebView</code>; iOS uses <code>webkit.messageHandlers.tazella</code>;
              Android and Flutter use a <code>TazellaBridge</code> JavaScript interface.
            </p>
            <CodeBlock code={MODAL_EVENT} language="JSON" title="GIFT_CARD_APPLIED" />

            <div className="docs-callout info">
              <strong>Partial redemption is expected.</strong> The modal applies
              <code> min(card balance, cart total)</code>. The merchant app subtracts
              <code> appliedAmount</code> and collects the rest through its own payment method.
            </div>
          </section>

          <section className="docs-section" id="api">
            <span className="docs-kicker">REST API v1</span>
            <h2>The integration surface.</h2>
            <p>
              All endpoints return JSON, authenticate with a Bearer key, and respond in decimal
              amounts. Every money-moving call is idempotent and decided on the server.
            </p>

            <h3>Authentication</h3>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr>
                    <th>Key</th>
                    <th>Used by</th>
                    <th>Can do</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><code>pk_live_…</code> / <code>pk_sandbox_…</code></td>
                    <td>Mobile app, hosted modal</td>
                    <td><code>check</code>, <code>reserve</code>, <code>release</code></td>
                  </tr>
                  <tr>
                    <td><code>sk_live_…</code> / <code>sk_sandbox_…</code></td>
                    <td>Merchant backend, WordPress</td>
                    <td>Everything, including <code>confirm</code> and <code>redeem</code></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              Send <code>Authorization: Bearer &lt;key&gt;</code>. Publishable keys are safe to
              ship in a mobile app because they can never move money. Confirmation always needs the
              secret key.
            </p>

            <h3>Endpoints</h3>
            <div className="docs-endpoints">
              <div className="docs-endpoint">
                <span className="method">POST</span>
                <div>
                  <code>/v1/cards/check</code>
                  <p>Read-only balance inquiry.</p>
                </div>
              </div>
              <div className="docs-endpoint">
                <span className="method">POST</span>
                <div>
                  <code>/v1/cards/reserve</code>
                  <p>Hold the eligible amount for 10 minutes.</p>
                </div>
              </div>
              <div className="docs-endpoint">
                <span className="method">POST</span>
                <div>
                  <code>/v1/cards/confirm</code>
                  <p>Permanently deduct the held amount. Server-to-server.</p>
                </div>
              </div>
              <div className="docs-endpoint">
                <span className="method">POST</span>
                <div>
                  <code>/v1/cards/release</code>
                  <p>Cancel the hold when the card or payment is removed.</p>
                </div>
              </div>
              <div className="docs-endpoint">
                <span className="method">POST</span>
                <div>
                  <code>/v1/cards/redeem</code>
                  <p>Single-step reserve + confirm for simple integrations.</p>
                </div>
              </div>
            </div>

            <h3>Check a card</h3>
            <CodeBlock code={CHECK_CURL} language="cURL" title="Request" />
            <CodeBlock code={CHECK_RESPONSE} language="JSON" title="Response" />

            <h3>Reserve</h3>
            <CodeBlock code={RESERVE_CURL} language="cURL" title="Request" />
            <CodeBlock code={RESERVE_RESPONSE} language="JSON" title="Response" />

            <h3>Confirm</h3>
            <CodeBlock code={CONFIRM_CURL} language="cURL" title="Request" />
            <CodeBlock code={CONFIRM_RESPONSE} language="JSON" title="Response" />

            <h3>Release</h3>
            <CodeBlock code={RELEASE_CURL} language="cURL" title="Request" />

            <h3>Single-step redeem</h3>
            <p>
              For merchants without a backend webhook. Reserve and confirm happen in one call; if
              confirm fails the hold is released.
            </p>
            <CodeBlock code={REDEEM_CURL} language="cURL" title="Request" />

            <h3>Errors</h3>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>HTTP</th>
                    <th>Meaning</th>
                  </tr>
                </thead>
                <tbody>
                  {ERRORS.map((error) => (
                    <tr key={error.code}>
                      <td><code>{error.code}</code></td>
                      <td>{error.status}</td>
                      <td>{error.meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="docs-callout">
              <RefreshCcw size={15} /> Retry <code>reserve</code> and <code>confirm</code> with the
              same <code>Idempotency-Key</code>. Reusing a key with different content returns
              <code> IDEMPOTENCY_CONFLICT</code>.
            </div>
            <div className="docs-callout">
              <Globe2 size={15} /> Sandbox and production are separate key environments. Sandbox
              calls never touch production balances.
            </div>
          </section>

          <section className="docs-section" id="mobile-sdk">
            <span className="docs-kicker">Build once, wrap everywhere</span>
            <h2>Mobile SDKs.</h2>
            <p>
              Four thin wrappers around the same hosted modal and JavaScript bridge. Each opens a
              native bottom sheet and returns one result object. The UI and money rules are shared,
              so a fix in the modal reaches every platform.
            </p>

            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr>
                    <th>Platform</th>
                    <th>Package</th>
                    <th>Registry</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Flutter</td>
                    <td><code>tazella_giftcard_sdk</code></td>
                    <td>pub.dev</td>
                  </tr>
                  <tr>
                    <td>React Native</td>
                    <td><code>@tazella/giftcard-sdk</code></td>
                    <td>npm</td>
                  </tr>
                  <tr>
                    <td>iOS</td>
                    <td><code>TazellaGiftCardSDK</code></td>
                    <td>Swift Package Manager / CocoaPods</td>
                  </tr>
                  <tr>
                    <td>Android</td>
                    <td><code>com.tazella:giftcard-sdk</code></td>
                    <td>Maven Central</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3>Same method, four syntaxes</h3>
            <CodeTabs
              tabs={[
                { label: 'Flutter', code: FLUTTER_CODE, language: 'Dart' },
                { label: 'React Native', code: REACT_NATIVE_CODE, language: 'TypeScript' },
                { label: 'iOS', code: SWIFT_CODE, language: 'Swift' },
                { label: 'Android', code: KOTLIN_CODE, language: 'Kotlin' },
              ]}
            />

            <h3>What the wrapper returns</h3>
            <CodeBlock
              code={`{
  applied: true,
  reservationId: 'RSV-987654',
  code: 'GIFT-8821',
  appliedAmount: 100.00,
  currency: 'QAR',
  remainingToPay: 50.00,
  expiresAt: '2026-11-30T15:00:00Z'
}`}
              language="JSON"
              title="Result"
            />

            <div className="docs-callout warn">
              <strong>Confirm on your server.</strong> The SDK returns the reservation; it never
              confirms it. After the order succeeds, call <code>/v1/cards/confirm</code> from your
              backend with the secret key. If the order is abandoned, the hold expires after 10
              minutes automatically.
            </div>
          </section>

          <section className="docs-section" id="security">
            <span className="docs-kicker">Guardrails</span>
            <h2>What the integration cannot do.</h2>
            <p>{t.trust.body}</p>
            <ul className="check-list">
              {t.trust.bullets.map((bullet) => (
                <li key={bullet}>
                  <Check size={16} /> {bullet}
                </li>
              ))}
            </ul>

            <h3>Closed-loop by construction</h3>
            <p>
              A key is bound to one verified merchant mapping. A code issued by another merchant
              returns the same <code>CARD_NOT_FOUND</code> response as an unknown code, so the API
              never becomes an existence oracle across businesses.
            </p>

            <h3>Rate limits</h3>
            <p>
              <code>check</code> and <code>reserve</code> are limited to 10 attempts per minute per
              card code, plus a per-credential ceiling. That stops brute-force guessing without
              blocking a genuine shopper.
            </p>
          </section>

          <section className="docs-section" id="faq">
            <span className="docs-kicker">Questions</span>
            <h2>{t.faq.title}</h2>
            <div className="faq-list">
              {t.faq.items.map((item) => (
                <details className="faq-item" key={item.q}>
                  <summary>{item.q}</summary>
                  <div className="answer">{item.a}</div>
                </details>
              ))}
            </div>
          </section>

          <section className="docs-section" id="start">
            <div className="cta-band">
              <span className="eyebrow gold">
                <Plug size={14} /> {t.cta.eyebrow}
              </span>
              <h2>{t.cta.title}</h2>
              <p>{t.cta.body}</p>
              <div className="btn-row">
                <a className="btn primary" href={PLUGIN_DOWNLOAD} download>
                  <Download size={16} /> Download the plugin
                </a>
                <Link className="btn ghost" href="/contact" style={{ color: '#fff' }}>
                  {t.cta.primary}
                </Link>
              </div>
            </div>
          </section>
        </main>
      </div>
    </>
  );
}
