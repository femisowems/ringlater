<?php
/**
 * Plugin Name: RingLater Embed
 * Description: Tap a number, pick when it rings. Adds the RingLater popup to phone-number links on your site, with a receipt both sides keep.
 * Version: 0.9.2
 * Author: StarterDev
 * Author URI: https://starterdev.com/
 * Plugin URI: https://ringlater.starterdev.com/
 * License: GPLv2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Requires at least: 6.0
 * Tested up to: 7.2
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
    echo '<div class="wrap"><h1>RingLater Embed</h1>';
    echo '<p>Visitors tapping your phone number get Call now / 15 / 30 / 60 / Book, with a receipt both sides keep. Just dial and emergency numbers always dial directly.</p>';
    echo '<form method="post" action="options.php">';
    settings_fields('ringlater');
    echo '<table class="form-table">';
    foreach ([['ringlater_business','Business ID (slug)','e.g. northpeak-plumbing'],
              ['ringlater_name','Business name','e.g. NorthPeak Plumbing'],
              ['ringlater_number','Phone number','e.g. +14035550148'],
              ['ringlater_hours','Hours (optional)','e.g. Mon-Sat 8-6']] as $f) {
        printf('<tr><th><label for="%1$s">%2$s</label></th><td><input id="%1$s" name="%1$s" value="%3$s" placeholder="%4$s" class="regular-text"></td></tr>',
            esc_attr($f[0]), esc_html($f[1]), esc_attr(get_option($f[0], '')), esc_attr($f[2]));
    }
    echo '</table>';
    submit_button();
    echo '</form><p><strong>External service:</strong> the popup script is bundled with this plugin. When a visitor books a callback, the receipt details they enter are sent to the RingLater service at ringlater.starterdev.com so both sides can manage the booking. See the <a href="https://ringlater.starterdev.com/privacy">privacy policy</a> and <a href="https://ringlater.starterdev.com/terms">terms</a>.</p><p>Queue dashboard: ask RingLater for your private dashboard link. Built by StarterDev.</p></div>';
}
add_action('wp_enqueue_scripts', function () {
    $business = get_option('ringlater_business', '');
    if (!$business) return;
    wp_enqueue_script('ringlater-embed', plugin_dir_url(__FILE__) . 'assets/embed.js', [], '0.9.2', true);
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
