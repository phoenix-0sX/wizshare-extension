// Fails if a production manifest drifts from the approved M1/M2 permission set.
// Run after `pnpm build` and `pnpm build:firefox`.
import fs from 'node:fs';

const APPROVED = ['activeTab', 'contextMenus', 'scripting', 'storage'];
let failed = false;
const fail = (msg) => {
  console.error(`✗ ${msg}`);
  failed = true;
};

for (const target of ['chrome-mv3', 'firefox-mv3']) {
  const file = `.output/${target}/manifest.json`;
  if (!fs.existsSync(file)) {
    fail(`${file} missing (build first)`);
    continue;
  }
  const m = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (m.manifest_version !== 3)
    fail(`${target}: manifest_version ${m.manifest_version}, expected 3`);
  const perms = [...(m.permissions ?? [])].sort();
  if (JSON.stringify(perms) !== JSON.stringify(APPROVED))
    fail(`${target}: permissions ${JSON.stringify(perms)} != ${JSON.stringify(APPROVED)}`);
  if (m.optional_permissions?.length) fail(`${target}: unexpected optional_permissions`);
  if (m.host_permissions?.length || m.optional_host_permissions?.length)
    fail(`${target}: host permissions present`);
  if (m.content_scripts?.length) fail(`${target}: static content_scripts present`);
  for (const page of ['spike.html', 'spike-popup.html'])
    if (fs.existsSync(`.output/${target}/${page}`))
      fail(`${target}: ${page} leaked into production build`);
  if (target === 'firefox-mv3') {
    const g = m.browser_specific_settings?.gecko ?? {};
    if (g.id !== 'wizshare@lanja.dev') fail(`firefox: gecko.id is ${g.id}`);
    if (!g.strict_min_version) fail('firefox: strict_min_version missing');
    if (JSON.stringify(g.data_collection_permissions?.required) !== '["none"]')
      fail('firefox: data_collection_permissions.required must be ["none"]');
  } else if (m.browser_specific_settings) {
    fail(`${target}: browser_specific_settings should be Firefox-only`);
  }
  if (!failed) console.log(`✓ ${target}: ${JSON.stringify(perms)}`);
}
process.exit(failed ? 1 : 0);
