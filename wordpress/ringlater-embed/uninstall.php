<?php
/**
 * RingLater Embed uninstall: remove the plugin's settings.
 * Hosted receipts and manage links are not touched.
 */
if (!defined('WP_UNINSTALL_PLUGIN')) {
    exit;
}

delete_option('ringlater_business');
delete_option('ringlater_name');
delete_option('ringlater_number');
delete_option('ringlater_hours');
