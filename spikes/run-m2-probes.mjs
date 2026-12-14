// M2-0 automated probes (Chromium only): platform feature probes (spike G) on the spike page.
// NOTE: written here but NOT executed with the repo Playwright (1.65.1) in the authoring sandbox, whose
// preinstalled Chromium revision differs. The same logic was run through the sandbox Playwright (results in
// docs/spikes.md). The real-menu, real-composer and real-popup checks cannot be automated.
// Usage: node spikes/run-m2-probes.mjs <path-to-extension-build-with-WXT_SPIKE=1>
import { chromium } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ext = path.resolve(process.argv[2]);
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'wz-')), {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
});
let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent('serviceworker', { timeout: 20000 });
const id = new URL(sw.url()).host;
console.log('chromium', ctx.browser().version());
const page = await ctx.newPage();
await page.goto(`chrome-extension://${id}/spike.html`);
await page.click('#probe-run');
await page.waitForFunction(() => document.getElementById('probe-out').textContent.length > 10);
console.log(await page.textContent('#probe-out'));
await ctx.close();
