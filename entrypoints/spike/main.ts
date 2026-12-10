// Dev-only spike page, included only in builds made with WXT_SPIKE=1 (see wxt.config.ts hook).
import { browser } from 'wxt/browser';
import { SPIKE_LOG_KEY } from './compare';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const copyText = async (text: string) => {
  await navigator.clipboard.writeText(text);
};

// ---- Spike C: clipboard (unchanged from M1) ----
const SAMPLE = 'Hello WizShare ✨ — “quotes”, 日本語, العربية, emoji 👩🏽‍💻\nline 2 & <tag> #hash %20';
const result = $('result');
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(SAMPLE);
    result.textContent = 'OK';
  } catch (error) {
    result.textContent = `FAIL: ${(error as Error).name}: ${(error as Error).message}`;
  }
});
(window as unknown as { SPIKE_SAMPLE: string }).SPIKE_SAMPLE = SAMPLE;

// ---- M2-0 D / U12: compare log ----
const norm = (s: string) => s.replace(new RegExp('[\\s\\u00a0\\u2028\\u2029]+', 'g'), ' ').trim();
async function renderCompare() {
  const got = await browser.storage.session.get(SPIKE_LOG_KEY);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dev-only spike page reading untyped records
  const list = (got[SPIKE_LOG_KEY] as Array<Record<string, any>> | undefined) ?? [];
  const out = list.map((r, i) => {
    const menuText: string | null = r.menu?.selectionText ?? null;
    const frameRes = r.clickedFrame?.results?.[0];
    const verdict =
      menuText !== null && frameRes
        ? {
            exactEqualToRange: frameRes.range === menuText,
            exactEqualToSelection: frameRes.selection === menuText,
            equalModWhitespaceRange:
              frameRes.range !== null && norm(frameRes.range) === norm(menuText),
            equalModWhitespaceSelection: norm(frameRes.selection) === norm(menuText),
            menuHasNewline: menuText.includes('\n'),
            pageSelectionHasNewline: frameRes.selection.includes('\n'),
          }
        : 'n/a (no menu text or clicked-frame read failed)';
    return `#${i + 1}\n${JSON.stringify({ ...r, verdict }, null, 1)}`;
  });
  $('cmp-out').textContent = out.length ? out.join('\n\n') : '(no records)';
  return list;
}
$('cmp-refresh').addEventListener('click', () => void renderCompare());
$('cmp-clear').addEventListener('click', async () => {
  await browser.storage.session.remove(SPIKE_LOG_KEY);
  await renderCompare();
});
$('cmp-copy').addEventListener('click', async () => {
  await copyText(JSON.stringify(await renderCompare(), null, 1));
});
browser.storage.session.onChanged.addListener((c) => {
  if (SPIKE_LOG_KEY in c) void renderCompare();
});
void renderCompare();

// ---- M2-0 G: platform probes ----
async function probes() {
  const lone = `a${String.fromCharCode(0xd83d)}b`; // built at runtime: bundlers rewrite lone-surrogate literals
  const p: Record<string, unknown> = {
    userAgent: navigator.userAgent,
    intlSegmenter: typeof Intl.Segmenter,
    toWellFormed: typeof ''.toWellFormed,
    webLocks: typeof navigator.locks,
    sessionQuotaBytes:
      (browser.storage.session as unknown as { QUOTA_BYTES?: number }).QUOTA_BYTES ?? 'n/a',
  };
  try {
    p.graphemesOf_family_emoji_and_flag = [
      ...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment('👩🏽‍💻🇲🇬é'),
    ].length;
  } catch (e) {
    p.graphemesError = String(e);
  }
  try {
    p.encodeLoneSurrogate = `no throw: ${encodeURIComponent(lone)}`; // result must be used or the minifier drops the call
  } catch (e) {
    p.encodeLoneSurrogate = `throws ${(e as Error).name}`;
  }
  try {
    p.toWellFormedResult = encodeURIComponent(lone.toWellFormed());
  } catch (e) {
    p.toWellFormedResult = `error ${String(e)}`;
  }
  const info = (browser.runtime as unknown as { getBrowserInfo?: () => Promise<unknown> })
    .getBrowserInfo;
  if (info) p.firefoxInfo = await info.call(browser.runtime);
  p.manifestPermissions = browser.runtime.getManifest().permissions;
  p.permissionsEffective = await browser.permissions.getAll();
  return p;
}
let lastProbe = '';
$('probe-run').addEventListener('click', async () => {
  lastProbe = JSON.stringify(await probes(), null, 1);
  $('probe-out').textContent = lastProbe;
});
$('probe-copy').addEventListener('click', () => void copyText(lastProbe));

// ---- M2-0 E: destination openers ----
const enc = encodeURIComponent;
const REF = 'https://example.com/wizshare-spike';
function ladderText(n: number): string {
  const tail = ` END-${n}`;
  let s = `WizShare length test ${n}: `;
  let i = 1;
  while (s.length + tail.length < n) s += `${String(i++).padStart(4, '0')} `;
  return (s.slice(0, Math.max(0, n - tail.length)) + tail).slice(0, n);
}
function destUrl(dest: string, text: string): string {
  switch (dest) {
    case 'whatsapp':
      return `https://wa.me/?text=${enc(text)}`;
    case 'telegram':
      return `https://t.me/share/url?url=${enc(REF)}&text=${enc(text)}`;
    case 'linkedin':
      return `https://www.linkedin.com/sharing/share-offsite/?url=${enc(REF)}`;
    case 'facebook':
      return `https://www.facebook.com/sharer/sharer.php?u=${enc(REF)}`;
    default:
      throw new Error('unknown destination');
  }
}
const sizes = [200, 500, 1000, 2000, 4000, 8000, 16000, 32000];
const ladder = $('ladder');
for (const n of sizes) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = `${n} chars`;
  b.addEventListener('click', async () => {
    const dest = ($('dest') as HTMLSelectElement).value;
    const url = destUrl(dest, ladderText(n));
    $('dest-out').textContent = `${dest}: opened URL of ${url.length} characters (text ${n})`;
    await browser.tabs.create({ url });
  });
  ladder.appendChild(b);
}
$('open-custom').addEventListener('click', async () => {
  const dest = ($('dest') as HTMLSelectElement).value;
  const url = destUrl(dest, ($('custom') as HTMLTextAreaElement).value);
  $('dest-out').textContent = `${dest}: ${url.length} characters\n${url.slice(0, 400)}`;
  await browser.tabs.create({ url });
});

// ---- M2-0 E: mailto ----
const mailBody =
  'Line 1 & x\r\nLine 2 # % + ? = ✨ 日本語\r\n\r\nExample title\r\nhttps://example.com/a?b=1&c=2#frag';
const mailUrl = `mailto:?subject=${enc('Example title ✨')}&body=${enc(mailBody)}`;
const mailOut = $('mail-out');
mailOut.textContent = `URL (${mailUrl.length} chars): ${mailUrl}`;
$('mail-tabs').addEventListener('click', async () => {
  try {
    const t = await browser.tabs.create({ url: mailUrl });
    mailOut.textContent += `\ntabs.create resolved (tab ${t.id})`;
  } catch (e) {
    mailOut.textContent += `\ntabs.create rejected: ${String(e)}`;
  }
});
$('mail-open').addEventListener('click', () => {
  const w = window.open(mailUrl, '_blank');
  mailOut.textContent += `\nwindow.open returned ${w === null ? 'null' : 'a window'}`;
});
$('mail-anchor').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = mailUrl;
  a.target = '_blank';
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  mailOut.textContent += '\nanchor clicked';
});
$('mail-location').addEventListener('click', () => {
  mailOut.textContent += '\nlocation.href assigned';
  location.href = mailUrl;
});
$('mail-ladder').addEventListener('click', async () => {
  for (const n of [500, 2000, 8000, 32000]) {
    const body = ladderText(n).replace(/ /g, '\r\n');
    await browser.tabs.create({ url: `mailto:?subject=${enc(`ladder ${n}`)}&body=${enc(body)}` });
    mailOut.textContent += `\nopened body ${n} chars (URL ${`mailto:?subject=&body=${enc(body)}`.length})`;
  }
});

// ---- M2-0 F: popup sizing ----
const sizeBox = $('size-buttons');
for (const [w, h] of [
  [360, 400],
  [360, 560],
  [360, 600],
  [360, 700],
  [360, 900],
] as const) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = `${w}x${h}`;
  b.addEventListener('click', async () => {
    await browser.action.setPopup({ popup: `spike-popup.html?w=${w}&h=${h}` });
    $('size-out').textContent = `popup set to ${w}x${h}; click the toolbar button`;
  });
  sizeBox.appendChild(b);
}
$('size-restore').addEventListener('click', async () => {
  await browser.action.setPopup({ popup: 'popup.html' });
  $('size-out').textContent = 'popup restored to popup.html';
});
