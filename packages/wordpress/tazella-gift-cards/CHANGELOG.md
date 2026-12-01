# Changelog

All notable changes to the Tazella Gift Cards WooCommerce plugin.

This file mirrors the `== Changelog ==` section of `readme.txt`.

## 0.2.4

Packaging and licence release. No checkout behaviour changes and no settings
need to be reconfigured after upgrading.

- Added `readme.txt`, `uninstall.php`, `LICENSE.txt`, `.distignore` and
  `languages/tazella-gift-cards.pot` so the plugin has the files a WordPress.org
  listing and a clean uninstall require.
- Relicensed as GPL-2.0-or-later (the previous `composer.json` said
  `proprietary`) and declared the licence in the plugin header.
- Uninstalling can now delete the gateway settings and the throttle transients,
  but only for stores that opt in with
  `TAZELLA_WC_REMOVE_DATA_ON_UNINSTALL` (or the
  `tazella_gift_cards_remove_data_on_uninstall` option). The scheduled hold
  sweep is always cleared.

## 0.2.3

- Card-attempt throttling per client address, cleared when a payment completes.
- Hold sweep hardened so a captured order is never cancelled.
- Split tender: partial capture with the remainder due on the order.

## 0.2.2

- WooCommerce Blocks (Store API) checkout support.
- Refunds by redemption UUID, including two identical partial refunds.
- HPOS compatibility declarations and an HPOS-aware sandbox run.

## 0.2.1

- Classic checkout gateway with validate → reserve → capture.
- Release on cancellation; reconciliation status on an unconfirmed capture.

## 0.2.0

- First working gateway and PHP client for the Tazella integration gateway.
