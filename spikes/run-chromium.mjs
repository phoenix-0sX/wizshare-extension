// M1 spike harness (Chromium only). Firefox cannot be run in this environment:
// see docs/spikes.md for the manual Firefox procedure.
// Usage: node spikes/run-chromium.mjs <path-to-extension-build-with-WXT_SPIKE=1>
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const extDir = path.resolve(process.argv[2]);
const pagesDir = path.resolve('docs/test-pages');

function serve(port) {
  return new Promise((resolve) => {
    const s = http
      .createServer((req, res) => {
        const file = path.join(
          pagesDir,
          req.url.split('?')[0] === '/' ? 'index.html' : req.url.split('?')[0],
        );
        if (!file.startsWith(pagesDir) || !fs.existsSync(file)) {
          res.writeHead(404).end();
          return;
        }
        res
          .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
          .end(fs.readFileSync(file));
      })
      .listen(port, '127.0.0.1', () => resolve(s));
  });
}
const servers = [await serve(8801), await serve(8802)];
const results = {};
const report = (k, v) => {
  results[k] = v;
  console.log(k.padEnd(34), typeof v === 'string' ? v : JSON.stringify(v));
};

const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wz-'));
const context = await chromium.launchPersistentContext(userDataDir, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`],
});
let [sw] = context.serviceWorkers();
if (!sw) sw = await context.waitForEvent('serviceworker', { timeout: 15000 });
const extId = new URL(sw.url()).host;
report('chromium version', context.browser().version());
report('extension id', extId);

// ---- Manifest actually loaded by the browser (permissions as granted) ----
const loaded = await sw.evaluate(() => chrome.runtime.getManifest());
report('loaded permissions', loaded.permissions);
report('loaded host_permissions', loaded.host_permissions ?? 'none');

// ---- Spike A: pending hand-off + openPopup (menu click is simulated) ----
const swLogs = [];
sw.on('console', (m) => swLogs.push(m.text()));
const web = await context.newPage();
await web.goto('http://127.0.0.1:8801/');
const helper = await context.newPage();
await helper.goto(`chrome-extension://${extId}/spike.html`);
const cdp = await context.browser().newBrowserCDPSession();
const popupTargets = async () =>
  (await cdp.send('Target.getTargets')).targetInfos
    .filter((t) => t.url.includes('popup.html'))
    .map((t) => ({ type: t.type, url: t.url.split('/').pop() }));
report('A: popup targets BEFORE', await popupTargets());

// A1: hand-off alone (no openPopup involvement): stop the popup from consuming by reading storage first
await helper.evaluate(() => chrome.storage.session.remove('wizshare:pending'));
await helper.evaluate(() =>
  chrome.runtime.sendMessage({
    type: 'spike:simulate-menu-click',
    selectionText: 'Hello ✨ from the spike',
    url: 'http://127.0.0.1:8801/',
    title: 'WizShare test page',
  }),
);
await helper.waitForTimeout(1500);
report('A: popup targets AFTER message', await popupTargets());
report('A: service-worker console', swLogs.length ? swLogs : 'no warnings');
{
  const dom = await helper.evaluate(() => {
    const v = chrome.extension.getViews({ type: 'popup' })[0];
    if (!v) return { views: 0 };
    return {
      views: chrome.extension.getViews({ type: 'popup' }).length,
      text: v.document.querySelector('[data-testid=captured-text]')?.textContent ?? 'MISSING',
      source: v.document.querySelector('[data-testid=captured-source]')?.textContent ?? 'MISSING',
      origin:
        v.document.querySelector('[data-testid=status] p.font-medium')?.textContent ?? 'MISSING',
    };
  });
  report('A: popup DOM (via getViews)', dom);
  await helper.evaluate(() =>
    chrome.extension.getViews({ type: 'popup' }).forEach((v) => v.close()),
  );
  await helper.waitForTimeout(500);
  report('A: popup targets after close', await popupTargets());
}
// A2: separate check that background SAVES: disable the popup consumer by using a unique key probe
await helper.evaluate(() => chrome.storage.session.remove('wizshare:pending'));
const saved = await helper.evaluate(async () => {
  const seen = [];
  chrome.storage.session.onChanged.addListener((c) => {
    if (c['wizshare:pending']) seen.push(c['wizshare:pending'].newValue ? 'set' : 'removed');
  });
  await chrome.runtime.sendMessage({
    type: 'spike:simulate-menu-click',
    selectionText: 'probe',
    url: 'http://127.0.0.1:8801/',
    title: 'T',
  });
  await new Promise((r) => setTimeout(r, 1200));
  return seen;
});
report('A: storage.session change events seen', saved);
// A3: popup page consumes correctly when opened by a tab (no openPopup)
await helper.evaluate(() => chrome.extension.getViews({ type: 'popup' }).forEach((v) => v.close()));
await helper.waitForTimeout(500);
await helper.evaluate(() =>
  chrome.storage.session.set({
    'wizshare:pending': {
      createdAt: Date.now(),
      capture: {
        id: 'z',
        kind: 'text',
        capturedAt: Date.now(),
        origin: 'context-menu',
        source: { url: 'http://x/', title: 'T' },
        text: 'tab hand-off ✨',
      },
    },
  }),
);
const tab = await context.newPage();
await tab.goto(`chrome-extension://${extId}/popup.html`);
report(
  'A: popup page renders pending (as tab)',
  await tab
    .waitForSelector('[data-testid=captured-text]', { timeout: 4000 })
    .then(() => tab.textContent('[data-testid=captured-text]'))
    .catch(() => 'MISSING'),
);

// ---- Spike C: clipboard.writeText without clipboardWrite ----
const spike = await context.newPage();
await spike.goto(`chrome-extension://${extId}/spike.html`);
await spike.click('#copy'); // real user activation
report('C: writeText from click', await spike.textContent('#result'));
await spike.click('#paste');
await spike.keyboard.press('Control+V');
const pasted = await spike.inputValue('#paste');
const sample = await spike.evaluate(() => window.SPIKE_SAMPLE);
report(
  'C: Ctrl+V round-trip exact match',
  pasted === sample ? 'YES' : `NO -> ${JSON.stringify(pasted)}`,
);
// Control: a FRESH page, never clicked, wait past the ~5s transient-activation window
const fresh = await context.newPage();
await fresh.goto(`chrome-extension://${extId}/spike.html`);
await fresh.waitForTimeout(6000);
report(
  'C: writeText with NO gesture (fresh page)',
  await fresh.evaluate(async () => {
    try {
      await navigator.clipboard.writeText('no gesture');
      return 'OK';
    } catch (e) {
      return `FAIL ${e.name}: ${e.message}`;
    }
  }),
);

// ---- Spike B: selection fidelity (page-side semantics; real mouse selection not simulated) ----
await web.goto(
  `http://127.0.0.1:8801/?xo=${encodeURIComponent('http://127.0.0.1:8802/iframe.html')}`,
);
await web.waitForTimeout(500);
const fidelity = await web.evaluate(() => {
  const out = {};
  const clear = () => {
    getSelection().removeAllRanges();
    document.activeElement?.blur?.();
  };
  const selectNode = (el) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
  };
  const read = () => {
    const a = document.activeElement;
    if (a && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT')) {
      try {
        if (typeof a.selectionStart === 'number' && a.selectionStart !== a.selectionEnd)
          return { via: 'value-range', text: a.value.slice(a.selectionStart, a.selectionEnd) };
      } catch {}
      return { via: 'input-no-range', text: '' };
    }
    return { via: 'getSelection', text: getSelection().toString() };
  };
  for (const id of ['plain', 'unicode', 'rtl', 'multi', 'editable']) {
    selectNode(document.getElementById(id));
    out[id] = read();
  }
  const long = document.getElementById('long');
  selectNode(long);
  const lr = read();
  out.long = { via: lr.via, length: lr.text.length, expected: long.textContent.length };
  for (const id of ['input-text', 'textarea']) {
    const el = document.getElementById(id);
    el.focus();
    el.setSelectionRange(0, el.value.length);
    out[id] = read();
  }
  const em = document.getElementById('input-email');
  em.focus();
  let selStart = 'threw';
  try {
    selStart = em.selectionStart;
  } catch {}
  out['input-email selectionStart'] = selStart;
  try {
    em.select();
  } catch {}
  out['input-email (value-range reader)'] = read();
  out['input-email (getSelection().toString())'] = getSelection().toString();
  const tx = document.getElementById('input-text');
  tx.focus();
  tx.setSelectionRange(0, 5);
  out['input-text partial (getSelection().toString())'] = getSelection().toString();
  clear();
  const host = document.getElementById('shadow-host');
  const sp = host.shadowRoot.getElementById('shadow-p');
  selectNode(sp);
  out['shadow (document.getSelection)'] = { text: getSelection().toString() };
  const sr = host.shadowRoot;
  out['shadow (shadowRoot.getSelection exists)'] = typeof sr.getSelection === 'function';
  if (typeof sr.getSelection === 'function')
    out['shadow (shadowRoot.getSelection)'] = { text: sr.getSelection().toString() };
  clear();
  // same-origin iframe: top-level selection is empty, need frame-level read
  const f = document.getElementById('same-origin-iframe');
  const fd = f.contentDocument;
  const r2 = fd.createRange();
  r2.selectNodeContents(fd.getElementById('iframe-p'));
  f.contentWindow.getSelection().removeAllRanges();
  f.contentWindow.getSelection().addRange(r2);
  out['same-origin iframe (top getSelection)'] = getSelection().toString();
  out['same-origin iframe (frame getSelection)'] = f.contentWindow.getSelection().toString();
  let xo = 'n/a';
  try {
    xo = document.getElementById('cross-origin-iframe').contentDocument ? 'accessible' : 'null';
  } catch (e) {
    xo = `blocked: ${e.name}`;
  }
  out['cross-origin iframe contentDocument'] = xo;
  return out;
});
for (const [k, v] of Object.entries(fidelity)) report(`B: ${k}`, v);

fs.mkdirSync('spikes/out', { recursive: true });
fs.writeFileSync('spikes/out/chromium-results.json', JSON.stringify(results, null, 2));
await context.close();
servers.forEach((s) => s.close());
