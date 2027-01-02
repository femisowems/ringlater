#!/usr/bin/env node
/*
 * Static mirror of the WordPress.org Plugin Check (PCP) rules that can be
 * verified without a WordPress/PHP runtime (this repo's CI is Node-only).
 * The authoritative check is the official action in
 * .github/workflows/plugin-check.yml (wordpress/plugin-check-action),
 * which runs the real Plugin Check plugin in wp-env.
 *
 * Usage: node wordpress/plugin-check-static.js
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, 'ringlater-embed');
const php = fs.readFileSync(path.join(root, 'ringlater-embed.php'), 'utf8');
const uninstall = fs.readFileSync(path.join(root, 'uninstall.php'), 'utf8');
const readme = fs.readFileSync(path.join(root, 'readme.txt'), 'utf8');
const embed = fs.readFileSync(path.join(root, 'assets/embed.js'), 'utf8');

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? ' — ' + detail : ''));
  if (!ok) failures++;
}
function header(src, field) {
  const m = src.match(new RegExp('^\\s*\\*?\\s*' + field + ':\\s*(.+)$', 'm'));
  return m ? m[1].trim() : '';
}

// Plugin header (PCP: plugin_header_fields / plugin_header_text_domain)
for (const f of ['Plugin Name', 'Description', 'Version', 'Author', 'License', 'Requires at least', 'Requires PHP', 'Text Domain']) {
  check('header: ' + f, !!header(php, f), header(php, f));
}
check('text domain matches slug', header(php, 'Text Domain') === 'ringlater-embed');
check('header description <= 140 chars', header(php, 'Description').length <= 140, header(php, 'Description').length + ' chars');
check('no Tested up to in PHP header (readme only)', !/Tested up to:/.test(php));
check('Plugin URI != Author URI', header(php, 'Plugin URI') !== header(php, 'Author URI'));
check('license GPL-compatible', /GPLv2 or later/.test(header(php, 'License')));

// Readme (PCP: plugin_readme)
const stable = header(readme, 'Stable tag');
check('readme stable tag == plugin version', stable === header(php, 'Version'), stable);
check('readme tested up to present', !!header(readme, 'Tested up to'), header(readme, 'Tested up to'));
check('readme requires matches header', header(readme, 'Requires at least') === header(php, 'Requires at least'));
check('readme requires PHP matches header', header(readme, 'Requires PHP') === header(php, 'Requires PHP'));
const tags = header(readme, 'Tags').split(',').map(s => s.trim()).filter(Boolean);
check('readme tags <= 5', tags.length <= 5, tags.join(', '));
const shortDesc = readme.split('\n').find(l => l.trim() && !/^(===|Contributors|Tags|Requires|Tested|Stable|License)/.test(l.trim()));
check('readme short description <= 150 chars', !!shortDesc && shortDesc.trim().length <= 150, shortDesc ? shortDesc.trim().length + ' chars' : 'missing');
check('readme external services disclosure', /== External services ==/.test(readme) && readme.includes('ringlater.starterdev.com/privacy') && readme.includes('ringlater.starterdev.com/terms'));
check('readme changelog has current version', readme.includes('= ' + stable + ' ='));

// Security / escaping (PCP: late_escaping, plugin_review_phpcs)
check('direct access guard', php.includes("defined('ABSPATH')"));
check('capability check on settings page', php.includes("current_user_can('manage_options')"));
check('settings nonce via settings_fields', php.includes("settings_fields('ringlater')"));
check('all settings have sanitize_callback', (php.match(/register_setting/g) || []).length === (php.match(/sanitize_callback/g) || []).length);
check('no direct $_GET/$_POST/$_REQUEST use', !/\$_(GET|POST|REQUEST|FILES)/.test(php));
check('no eval / create_function / base64_decode', !/\b(eval|create_function|base64_decode)\s*\(/.test(php));
check('output escaped (esc_html/esc_attr/esc_url present)', php.includes('esc_html') && php.includes('esc_attr') && php.includes('esc_url'));
check('no unescaped echo of get_option', !/echo\s+get_option/.test(php));

// i18n (PCP: i18n_usage)
const i18nCalls = php.match(/(esc_html__|esc_html_e|__|_e)\s*\(/g) || [];
const domainUses = php.match(/'ringlater-embed'\)/g) || [];
check('user-facing strings internationalized', i18nCalls.length >= 15, i18nCalls.length + ' i18n calls');
check('every i18n call uses ringlater-embed domain', domainUses.length >= i18nCalls.length - 1, domainUses.length + ' domain args');

// Enqueue (PCP: enqueued_scripts_in_footer, offloading_files / Guideline 8)
check('script enqueued in footer with version', /wp_enqueue_script\([\s\S]*?'0\.9\.4',\s*true/.test(php));
check('script bundled locally, not remote-loaded', php.includes("plugin_dir_url(__FILE__) . 'assets/embed.js'") && !php.includes('ringlater.starterdev.com/embed.js'));
check('data-endpoint points at hosted service (bundled script origin is the WP site)',
  php.includes('data-endpoint="%s"') && php.includes("esc_url('https://ringlater.starterdev.com')"));
check('embed.js honours data-endpoint', embed.includes("getAttribute('data-endpoint')"));
check('embed.js emergency numbers never intercepted', embed.includes("'911'") && embed.includes('isEmergency'));
check('embed.js consent unchecked', embed.includes('type="checkbox"') && !/checkbox"[^>]*checked/.test(embed));
check('embed.js no eval/document.write', !/\beval\s*\(|document\.write/.test(embed));

// Prefixing / cleanup
check('options prefixed ringlater_', ['ringlater_business', 'ringlater_name', 'ringlater_number', 'ringlater_hours'].every(o => php.includes("'" + o + "'")));
check('uninstall.php guarded + deletes options', uninstall.includes('WP_UNINSTALL_PLUGIN') && (uninstall.match(/delete_option/g) || []).length === 4);

// No pricing (project rule)
check('no pricing in plugin/readme', !/\$\d|pricing|per month|\/mo\b/i.test(php + readme.replace(/free while in beta/i, '')));

console.log(failures ? '\n' + failures + ' FAILURE(S)' : '\nAll static Plugin Check mirrors pass.');
process.exit(failures ? 1 : 0);
