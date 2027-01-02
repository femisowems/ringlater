<?php
/**
 * Plugin Name: RingLater Embed
 * Description: Tap a number, pick when it rings. Adds the RingLater popup to phone-number links on your site, with a receipt both sides keep.
 * Version: 0.9.4
 * Author: StarterDev
 * Author URI: https://starterdev.com/
 * Plugin URI: https://ringlater.starterdev.com/
 * License: GPLv2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * Text Domain: ringlater-embed
 */
if (!defined('ABSPATH')) {
    exit;
}

add_action('admin_menu', function () {
    add_options_page(
        esc_html__('RingLater', 'ringlater-embed'),
        esc_html__('RingLater', 'ringlater-embed'),
        'manage_options',
        'ringlater',
        'ringlater_settings_page'
    );
});

add_action('admin_init', function () {
    register_setting('ringlater', 'ringlater_business', [
        'type' => 'string',
        'default' => '',
        'sanitize_callback' => 'sanitize_title',
    ]);
    register_setting('ringlater', 'ringlater_name', [
        'type' => 'string',
        'default' => '',
        'sanitize_callback' => 'sanitize_text_field',
    ]);
    register_setting('ringlater', 'ringlater_number', [
        'type' => 'string',
        'default' => '',
        'sanitize_callback' => 'sanitize_text_field',
    ]);
    register_setting('ringlater', 'ringlater_hours', [
        'type' => 'string',
        'default' => '',
        'sanitize_callback' => 'sanitize_text_field',
    ]);

    if (function_exists('wp_add_privacy_policy_content')) {
        wp_add_privacy_policy_content(
            esc_html__('RingLater Embed', 'ringlater-embed'),
            esc_html__('When a visitor uses the RingLater popup to book a callback, the name, phone number, reason and chosen time they enter are sent to the RingLater service (ringlater.starterdev.com, operated by StarterDev) to create a receipt and manage link. Emergency and Just dial calls are never intercepted. See https://ringlater.starterdev.com/privacy', 'ringlater-embed')
        );
    }
});

function ringlater_settings_page() {
    if (!current_user_can('manage_options')) {
        return;
    }
    $business = get_option('ringlater_business', '');
    $ready = $business && get_option('ringlater_number', '');
    ?>
    <div class="wrap">
        <h1><?php esc_html_e('RingLater Embed', 'ringlater-embed'); ?></h1>
        <p style="font-size:15px;max-width:720px">
            <strong><?php esc_html_e('Tap a number. Pick when it rings.', 'ringlater-embed'); ?></strong>
            <?php esc_html_e('Visitors tapping your phone number get Call now / in 15 / 30 / 60 minutes / Book a time, with an optional reason and a receipt both sides keep. Just dial is always there, and emergency numbers always dial directly.', 'ringlater-embed'); ?>
        </p>
        <?php if ($ready) : ?>
            <div class="notice notice-success inline"><p>
                <strong><?php esc_html_e('RingLater is live on your site.', 'ringlater-embed'); ?></strong>
                <?php esc_html_e('Tap your phone number on any page to see the popup. If anything fails to load, your links keep working as normal.', 'ringlater-embed'); ?>
            </p></div>
        <?php else : ?>
            <div class="notice notice-warning inline"><p>
                <strong><?php esc_html_e('Almost there:', 'ringlater-embed'); ?></strong>
                <?php esc_html_e('add your business ID and phone number below, save, and the popup appears sitewide. No code, no shortcodes, no theme edits.', 'ringlater-embed'); ?>
            </p></div>
        <?php endif; ?>
        <form method="post" action="options.php">
            <?php settings_fields('ringlater'); ?>
            <table class="form-table" role="presentation">
                <?php
                $fields = [
                    ['ringlater_business', __('Business ID (slug)', 'ringlater-embed'), 'e.g. northpeak-plumbing', __('A short lowercase ID for your queue and receipts.', 'ringlater-embed')],
                    ['ringlater_name', __('Business name', 'ringlater-embed'), 'e.g. NorthPeak Plumbing & Heating', __('Shown at the top of the popup and on receipts.', 'ringlater-embed')],
                    ['ringlater_number', __('Phone number', 'ringlater-embed'), 'e.g. +14035550148', __('The number visitors call. Use international format if you can.', 'ringlater-embed')],
                    ['ringlater_hours', __('Hours (optional)', 'ringlater-embed'), 'e.g. Mon-Sat 8 AM-6 PM', __('Shown in the popup so visitors know when you are open.', 'ringlater-embed')],
                ];
                foreach ($fields as $field) :
                    ?>
                    <tr>
                        <th><label for="<?php echo esc_attr($field[0]); ?>"><?php echo esc_html($field[1]); ?></label></th>
                        <td>
                            <input type="text" id="<?php echo esc_attr($field[0]); ?>" name="<?php echo esc_attr($field[0]); ?>"
                                value="<?php echo esc_attr(get_option($field[0], '')); ?>"
                                placeholder="<?php echo esc_attr($field[2]); ?>" class="regular-text">
                            <p class="description"><?php echo esc_html($field[3]); ?></p>
                        </td>
                    </tr>
                <?php endforeach; ?>
            </table>
            <?php submit_button(esc_html__('Save RingLater settings', 'ringlater-embed')); ?>
        </form>
        <h2><?php esc_html_e('How it works', 'ringlater-embed'); ?></h2>
        <ol style="max-width:720px">
            <li><?php esc_html_e('A visitor taps your number and picks when it should ring, with an optional reason.', 'ringlater-embed'); ?></li>
            <li><?php esc_html_e('Both sides keep a receipt with a private manage link to confirm, reschedule, cancel, or edit — no account needed.', 'ringlater-embed'); ?></li>
            <li><?php esc_html_e('Calendar buttons (Google, Outlook, .ics) put the call in a calendar with a reminder.', 'ringlater-embed'); ?></li>
        </ol>
        <h2><?php esc_html_e('External service, in plain language', 'ringlater-embed'); ?></h2>
        <p style="max-width:720px">
            <?php esc_html_e('The popup script is bundled with this plugin. Only when a visitor books a callback are the details they enter sent to the RingLater service at ringlater.starterdev.com so both sides can manage the booking. Dialling sends nothing.', 'ringlater-embed'); ?>
            <?php esc_html_e('See the', 'ringlater-embed'); ?>
            <a href="<?php echo esc_url('https://ringlater.starterdev.com/privacy'); ?>"><?php esc_html_e('privacy policy', 'ringlater-embed'); ?></a>
            <?php esc_html_e('and', 'ringlater-embed'); ?>
            <a href="<?php echo esc_url('https://ringlater.starterdev.com/terms'); ?>"><?php esc_html_e('terms', 'ringlater-embed'); ?></a>.
        </p>
        <p>
            <?php esc_html_e('Queue dashboard: ask RingLater for your private dashboard link. Learn more at', 'ringlater-embed'); ?>
            <a href="<?php echo esc_url('https://ringlater.starterdev.com/'); ?>">ringlater.starterdev.com</a>.
            <?php esc_html_e('Built by StarterDev.', 'ringlater-embed'); ?>
        </p>
    </div>
    <?php
}

add_action('wp_enqueue_scripts', function () {
    $business = get_option('ringlater_business', '');
    if (!$business) {
        return;
    }
    wp_enqueue_script(
        'ringlater-embed',
        plugin_dir_url(__FILE__) . 'assets/embed.js',
        [],
        '0.9.4',
        true
    );
});

/*
 * The bundled script reads its config from data attributes on its own tag.
 * data-endpoint is essential: without it the script would default to the
 * origin it was served from (this WordPress site) instead of the hosted
 * RingLater service that creates receipts.
 */
add_filter('script_loader_tag', function ($tag, $handle) {
    if ($handle !== 'ringlater-embed') {
        return $tag;
    }
    $attrs = sprintf(
        ' data-business="%s" data-name="%s" data-number="%s" data-hours="%s" data-endpoint="%s" defer',
        esc_attr(get_option('ringlater_business', '')),
        esc_attr(get_option('ringlater_name', get_bloginfo('name'))),
        esc_attr(get_option('ringlater_number', '')),
        esc_attr(get_option('ringlater_hours', '')),
        esc_url('https://ringlater.starterdev.com')
    );
    return str_replace(' src=', $attrs . ' src=', $tag);
}, 10, 2);
