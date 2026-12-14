// M2-0 spike D/U12/G (dev only; compiled in only with WXT_SPIKE=1).
// On a real context-menu click, records what the browser gives (`info.*`) next to what a
// page-side read returns for the clicked frame and for all frames. No captured text is logged
// to the console; records live in storage.session and are shown on the spike page.
import { browser } from 'wxt/browser';
import type { Browser } from 'wxt/browser';

export const SPIKE_MENU_ID = 'wizshare-spike-compare';
export const SPIKE_LOG_KEY = 'spike:compare';

// Injected into pages: must be self-contained (no imports, no closures).
function readInPage() {
  const el = document.activeElement as HTMLInputElement | HTMLTextAreaElement | null;
  let range: string | null = null;
  let rangeNote = 'no focused text control';
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) {
    const s = el.selectionStart;
    const e = el.selectionEnd;
    rangeNote = `${el.tagName.toLowerCase()} type=${el.getAttribute('type') ?? '-'} start=${s} end=${e}`;
    if (s !== null && e !== null && s !== e) range = el.value.slice(s, e);
  }
  return {
    url: location.href,
    hasFocus: document.hasFocus(),
    isTop: window.top === window,
    range,
    rangeNote,
    selection: window.getSelection()?.toString() ?? '',
  };
}

async function append(record: unknown): Promise<void> {
  const got = await browser.storage.session.get(SPIKE_LOG_KEY);
  const list = (got[SPIKE_LOG_KEY] as unknown[] | undefined) ?? [];
  list.push(record);
  await browser.storage.session.set({ [SPIKE_LOG_KEY]: list.slice(-40) });
}

export async function runCompare(
  info: Browser.contextMenus.OnClickData,
  tab: Browser.tabs.Tab | undefined,
): Promise<void> {
  const tabId = tab?.id;
  const record: Record<string, unknown> = {
    at: new Date().toISOString(),
    browser: navigator.userAgent,
    menu: {
      selectionText: info.selectionText ?? null,
      frameId: info.frameId ?? null,
      frameUrl: info.frameUrl ?? null,
      pageUrl: info.pageUrl ?? null,
    },
    tabId: tabId ?? null,
  };
  if (tabId === undefined) {
    record.error = 'no tab id';
    await append(record);
    return;
  }
  const t0 = performance.now();
  try {
    const r = await browser.scripting.executeScript({
      target: { tabId, frameIds: [info.frameId ?? 0] },
      func: readInPage,
    });
    record.clickedFrame = {
      ms: Math.round(performance.now() - t0),
      results: r.map((x) => x.result),
    };
  } catch (error) {
    record.clickedFrame = { ms: Math.round(performance.now() - t0), error: String(error) };
  }
  const t1 = performance.now();
  try {
    const r = await browser.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: readInPage,
    });
    record.allFrames = {
      ms: Math.round(performance.now() - t1),
      frames: r.map((x) => ({ frameId: x.frameId, result: x.result })),
    };
  } catch (error) {
    record.allFrames = { ms: Math.round(performance.now() - t1), error: String(error) };
  }
  await append(record);
}
