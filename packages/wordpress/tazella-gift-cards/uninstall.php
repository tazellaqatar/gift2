<?php
/**
 * Uninstall routine for Tazella Gift Cards.
 *
 * WordPress runs this file when the plugin is deleted from the Plugins screen.
 * Deleting a plugin is not the same as deactivating it: settings are only
 * removed when the store explicitly opted in, so a store can reinstall without
 * re-entering its credential.
 *
 * Opt in by defining TAZELLA_WC_REMOVE_DATA_ON_UNINSTALL as true in
 * wp-config.php, or by setting the
 * `tazella_gift_cards_remove_data_on_uninstall` option to `yes`.
 *
 * No card code, API key or signing secret is logged here.
 */

if (!defined('WP_UNINSTALL_PLUGIN')) {
    exit;
}

/**
 * Removes this site's data. Called once per site on multisite.
 */
function tazella_gift_cards_uninstall_site()
{
    $opted_in = defined('TAZELLA_WC_REMOVE_DATA_ON_UNINSTALL')
        && TAZELLA_WC_REMOVE_DATA_ON_UNINSTALL;
    $opted_in = $opted_in || get_option('tazella_gift_cards_remove_data_on_uninstall') === 'yes';

    // The scheduled sweep is always cleared, even when settings are kept: a
    // hook with no plugin behind it would otherwise fail on every run.
    wp_clear_scheduled_hook('tazella_gift_cards_sweep_holds');

    if (!$opted_in) {
        return;
    }

    // WooCommerce stores gateway settings under this option name.
    delete_option('woocommerce_tazella_gift_cards_settings');
    delete_option('tazella_gift_cards_remove_data_on_uninstall');

    // Per-client attempt counters written by the gateway throttle.
    global $wpdb;
    foreach (['_transient_tazella_attempt_', '_transient_timeout_tazella_attempt_'] as $prefix) {
        $wpdb->query(
            $wpdb->prepare(
                "DELETE FROM {$wpdb->options} WHERE option_name LIKE %s",
                $wpdb->esc_like($prefix) . '%'
            )
        );
    }
}

if (is_multisite()) {
    $site_ids = get_sites(['fields' => 'ids', 'number' => 0]);
    foreach ($site_ids as $site_id) {
        switch_to_blog((int) $site_id);
        tazella_gift_cards_uninstall_site();
        restore_current_blog();
    }
} else {
    tazella_gift_cards_uninstall_site();
}
