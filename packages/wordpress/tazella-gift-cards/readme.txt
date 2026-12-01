=== Tazella Gift Cards ===
Contributors: tazella
Tags: woocommerce, gift cards, payments, gift card, qatar
Requires at least: 6.4
Tested up to: 6.7
Requires PHP: 7.4
Stable tag: 0.2.4
License: GPL-2.0-or-later
License URI: https://www.gnu.org/licenses/old-licenses/gpl-2.0.html

Accept Tazella gift cards as a WooCommerce payment method through the Tazella integration gateway.

== Description ==

Tazella Gift Cards adds a payment method to WooCommerce checkout so a customer can pay with a Tazella gift card.

The card code is collected at checkout and validated against the business that issued it. A short-lived hold is placed for the order total, and the hold is captured when WooCommerce completes the order. Cancelling an order releases an uncaptured hold; refunds are sent back to the card through the audited reversal endpoint.

**What the plugin does**

* Adds a "Tazella gift card" payment method to the classic shortcode checkout and to the WooCommerce Blocks checkout (Store API).
* Validates the card against the store before any balance is reserved.
* Reserves exactly the order total, then captures it when the order is paid.
* Releases uncaptured holds when an order is cancelled or fails.
* Refunds a captured payment back to the card, including repeated partial refunds.
* Reports `order.paid` and `order.refunded` events to Tazella for reconciliation.
* Runs an hourly sweep for holds left behind by abandoned checkouts.
* Never places the card code, API key or signing secret in browser JavaScript. The code is removed from order meta once the card is captured.

**Requirements**

* WordPress 6.4 or newer with WooCommerce 8.0 or newer active.
* PHP 7.4 or newer, with the WordPress HTTP API or cURL available.
* HTTPS on the store domain.
* A Tazella platform credential for the `wordpress` platform code, plus a verified external vendor mapping created by Tazella. A store ID typed into settings is not proof of ownership.
* The same currency configured in WooCommerce and in Tazella. No currency conversion is performed; a mismatch is rejected and the method hides itself at checkout.

**Split tender (opt-in)**

With split tender off (the default) the card must cover the whole order. When it is on, an order the card cannot cover is captured for the available balance, the order is left **on hold**, and the remainder is collected by the store by its own means (transfer, cash on delivery, a second invoice). WooCommerce cannot charge two payment methods in one checkout, so this is a partial capture with an explicit balance due, not a second card charge.

**Credentials**

The API key and signing secret are server-side only. They are stored by WordPress in the payment gateway settings, or supplied out of the database through constants in `wp-config.php`:

`define('TAZELLA_WC_API_KEY', 'tz_sandbox_...');`
`define('TAZELLA_WC_SIGNING_SECRET', '...');`

A constant always takes precedence over the settings page.

== Installation ==

1. In WordPress open **Plugins → Add New → Upload Plugin**, choose `tazella-gift-cards.zip` and click **Install Now**. Do not unzip the archive.
2. Activate **Tazella Gift Cards**.
3. Make sure WooCommerce is installed and active. The plugin refuses to load its gateway without WooCommerce.
4. Go to **WooCommerce → Settings → Payments → Tazella gift cards**.
5. Paste the **API key** and **signing secret** issued in the Tazella vendor dashboard.
6. Set **Environment** to the environment the key was issued for. Sandbox credentials cannot reach production data.
7. Set **Site URL** to the Tazella deployment that issued the credential. This is Tazella's URL, not the store's URL.
8. Leave **External vendor ID** empty. The verified store is resolved from the key. Fill it only if Tazella support asks; if supplied it must match the mapping the key is bound to, or requests are rejected with `FORBIDDEN_SCOPE`.
9. The settings page runs a `/health` call. It must report **Connection verified** before you enable the method.
10. Enable the method and place a sandbox order.

== Frequently Asked Questions ==

= Does the browser ever see my API key or signing secret? =

No. Every gateway call is made server-side by `Tazella\GiftCards\Client`, which owns the credential and signs each request. The checkout page only posts the card code.

= What happens if the customer abandons checkout? =

A hold is placed for the order total and expires on its own after the hold lifetime (default 600 seconds). An hourly WP-Cron sweep also releases holds on orders that were never captured. On a store with no traffic WP-Cron only runs on page views, so the server-side expiry is the guarantee.

= Which currency does the card need to be in? =

The store currency. No conversion is performed. A card in another currency is rejected and the payment method hides itself from checkout.

= Can a customer pay part of an order with a card? =

Only if **Split tender** is enabled. The available balance is captured, the order stays on hold and the remainder is due to the store.

= What happens if the capture call times out? =

The capture is retried once with the same idempotency key. If it still cannot be confirmed the order is left **on hold** with a `reconciliation` status for an operator to check. It is never marked failed, and the customer's balance is never double-charged.

= Are card codes or secrets written to the WooCommerce log? =

No. The debug log records error codes and request IDs only, and only when **Debug log** is enabled. Card codes are masked in every message.

= Does uninstalling delete my settings? =

Only if you opt in. Define `TAZELLA_WC_REMOVE_DATA_ON_UNINSTALL` as `true` in `wp-config.php` (or set the `tazella_gift_cards_remove_data_on_uninstall` option to `yes`) before deleting the plugin. Otherwise the gateway settings are left in place so a reinstall keeps working.

= Does this plugin work with High-Performance Order Storage (HPOS)? =

Yes. It declares compatibility with custom order tables and with cart/checkout blocks.

= Where do I get a credential? =

From the Tazella vendor dashboard: **Vendor → Settings → WordPress payment keys**. Issue a key for the `wordpress` platform and copy both the API key and the signing secret. The secret is shown only once.

== Changelog ==

= 0.2.4 =
* Added `readme.txt`, `uninstall.php`, `LICENSE.txt`, `.distignore` and a `languages/tazella-gift-cards.pot` translation template for distribution.
* Relicensed the plugin as GPL-2.0-or-later so it can be distributed through WordPress.org.
* Uninstalling can now remove the gateway settings for stores that opt in.

= 0.2.3 =
* Card-attempt throttling per client address, cleared when a payment completes.
* Hold sweep hardened so a captured order is never cancelled.
* Split tender: partial capture with the remainder due on the order.

= 0.2.2 =
* WooCommerce Blocks (Store API) checkout support.
* Refunds by redemption UUID, including repeated identical partial refunds.
* HPOS compatibility declarations and an HPOS-aware sandbox run.

= 0.2.1 =
* Classic checkout gateway with validate → reserve → capture.
* Release on cancellation, reconciliation status on an unconfirmed capture.

= 0.2.0 =
* First working gateway and PHP client for the Tazella integration gateway.

== Upgrade Notice ==

= 0.2.4 =
Packaging and licence release: adds the WordPress.org listing files and a translation template. No behaviour change on checkout. No settings need to be changed.
