<?php
/**
 * Plugin Name: RingLater Embed
 * Description: Tap a number, pick when it rings. Adds the RingLater popup to phone-number links on your site, with a receipt both sides keep.
 * Version: 0.9.3
 * Author: StarterDev
 * Author URI: https://starterdev.com/
 * Plugin URI: https://ringlater.starterdev.com/
 * License: GPLv2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * Text Domain: ringlater-embed
 */
if (!defined('ABSPATH')) exit;

add_action('admin_menu', function () {
    add_options_page('RingLater', 'RingLater', 'manage_options', 'ringlater', 'ringlater_settings_page');
});
add_action('admin_init', function () {
    register_setting('ringlater', 'ringlater_business', ['sanitize_callback' => 'sanitize_title']);
    register_setting('ringlater', 'ringlater_name', ['sanitize_callback' => 'sanitize_text_field']);
    register_setting('ringlater', 'ringlater_number', ['sanitize_callback' => 'sanitize_text_field']);
    register_setting('ringlater', 'ringlater_hours', ['sanitize_callback' => 'sanitize_text_field']);
});
function ringlater_settings_page() {
    if (!current_user_can('manage_options')) return;
    $business = get_option('ringlater_business', '');
    $ready = $business && get_option('ringlater_number', '');
    echo '<div class="wrap"><h1>RingLater Embed</h1>';
    echo '<p style="font-size:15px;max-width:720px"><strong>Tap a number. Pick when it rings.</strong> Visitors tapping your phone number get Call now / in 15 / 30 / 60 minutes / Book a time, with an optional reason and a receipt both sides keep. Just dial is always there, and emergency numbers always dial directly.</p>';
    if ($ready) {
        echo '<div class="notice notice-success inline"><p><strong>RingLater is live on your site.</strong> Tap your phone number on any page to see the popup. If anything fails to load, your links keep working as normal.</p></div>';
    } else {
        echo '<div class="notice notice-warning inline"><p><strong>Almost there:</strong> add your business ID and phone number below, save, and the popup appears sitewide. No code, no shortcodes, no theme edits.</p></div>';
    }
    echo '<form method="post" action="options.php">';
    settings_fields('ringlater');
    echo '<table class="form-table" role="presentation">';
    foreach ([['ringlater_business','Business ID (slug)','e.g. northpeak-plumbing','A short lowercase ID for your queue and receipts.'],
              ['ringlater_name','Business name','e.g. NorthPeak Plumbing & Heating','Shown at the top of the popup and on receipts.'],
              ['ringlater_number','Phone number','e.g. +14035550148','The number visitors call. Use international format if you can.'],
              ['ringlater_hours','Hours (optional)','e.g. Mon-Sat 8 AM-6 PM','Shown in the popup so visitors know when you are open.']] as $f) {
        printf('<tr><th><label for="%1$s">%2$s</label></th><td><input id="%1$s" name="%1$s" value="%3$s" placeholder="%4$s" class="regular-text"><p class="description">%5$s</p></td></tr>',
            esc_attr($f[0]), esc_html($f[1]), esc_attr(get_option($f[0], '')), esc_attr($f[2]), esc_html($f[3]));
    }
    echo '</table>';
    submit_button('Save RingLater settings');
    echo '</form>';
    echo '<h2>How it works</h2><ol style="max-width:720px"><li>A visitor taps your number and picks when it should ring, with an optional reason.</li><li>Both sides keep a receipt with a private manage link to confirm, reschedule, cancel, or edit — no account needed.</li><li>Calendar buttons (Google, Outlook, .ics) put the call in a calendar with a reminder.</li></ol>';
    echo '<h2>External service, in plain language</h2><p style="max-width:720px">The popup script is bundled with this plugin. Only when a visitor books a callback are the details they enter sent to the RingLater service at ringlater.starterdev.com so both sides can manage the booking. Dialling sends nothing. See the <a href="https://ringlater.starterdev.com/privacy">privacy policy</a> and <a href="https://ringlater.starterdev.com/terms">terms</a>.</p>';
    echo '<p>Queue dashboard: ask RingLater for your private dashboard link. Learn more at <a href="https://ringlater.starterdev.com/">ringlater.starterdev.com</a>. Built by StarterDev.</p></div>';
}
add_action('wp_enqueue_scripts', function () {
    $business = get_option('ringlater_business', '');
    if (!$business) return;
    wp_enqueue_script('ringlater-embed', plugin_dir_url(__FILE__) . 'assets/embed.js', [], '0.9.3', true);
    add_filter('script_loader_tag', function ($tag, $handle) use ($business) {
        if ($handle !== 'ringlater-embed') return $tag;
        $attrs = sprintf(' data-business="%s" data-name="%s" data-number="%s" data-hours="%s" defer',
            esc_attr($business), esc_attr(get_option('ringlater_name', get_bloginfo('name'))),
            esc_attr(get_option('ringlater_number', '')), esc_attr(get_option('ringlater_hours', '')));
        return str_replace(' src=', $attrs . ' src=', $tag);
    }, 10, 2);
});

add_action('admin_init', function () {
    if (function_exists('wp_add_privacy_policy_content')) {
        wp_add_privacy_policy_content('RingLater Embed', 'When a visitor uses the RingLater popup to book a callback, the name, phone number, reason and chosen time they enter are sent to the RingLater service (ringlater.starterdev.com, operated by StarterDev) to create a receipt and manage link. Emergency and Just dial calls are never intercepted. See https://ringlater.starterdev.com/privacy');
    }
});
