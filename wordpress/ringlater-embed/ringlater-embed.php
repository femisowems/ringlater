<?php
/**
 * Plugin Name: RingLater Embed
 * Description: Tap a number, pick when it rings. Adds the RingLater popup to phone-number links on your site, with a receipt both sides keep.
 * Version: 0.9.0
 * Author: StarterDev
 * License: MIT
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
    echo '</form><p>Queue dashboard: ask RingLater for your private dashboard link. Built by StarterDev.</p></div>';
}
add_action('wp_enqueue_scripts', function () {
    $business = get_option('ringlater_business', '');
    if (!$business) return;
    wp_enqueue_script('ringlater-embed', 'https://ringlater.starterdev.com/embed.js', [], '0.9.0', true);
    add_filter('script_loader_tag', function ($tag, $handle) use ($business) {
        if ($handle !== 'ringlater-embed') return $tag;
        $attrs = sprintf(' data-business="%s" data-name="%s" data-number="%s" data-hours="%s" defer',
            esc_attr($business), esc_attr(get_option('ringlater_name', get_bloginfo('name'))),
            esc_attr(get_option('ringlater_number', '')), esc_attr(get_option('ringlater_hours', '')));
        return str_replace(' src=', $attrs . ' src=', $tag);
    }, 10, 2);
});
