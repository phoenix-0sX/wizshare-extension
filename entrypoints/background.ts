import { browser } from 'wxt/browser';
import type { Browser } from 'wxt/browser';
import { savePending } from '@/lib/platform/pending';
import { runCompare, SPIKE_MENU_ID } from './spike/compare';

const MENU_ID = 'wizshare-share-selection';

type MenuInfo = Pick<Browser.contextMenus.OnClickData, 'selectionText'>;
type MenuTab = Pick<Browser.tabs.Tab, 'url' | 'title'> | undefined;

// NOTE (M1 spike A): handler intentionally issues storage.set and openPopup
// back to back WITHOUT awaiting in between. Firefox < 149 requires openPopup to
// run inside the user-gesture handler and has lost the gesture across awaits.
function handleMenuClick(info: MenuInfo, tab: MenuTab): void {
  const text = info.selectionText ?? '';
  if (!text) return;
  void savePending({
    id: crypto.randomUUID(),
    kind: 'text',
    capturedAt: Date.now(),
    origin: 'context-menu',
    source: { url: tab?.url ?? '', title: tab?.title ?? '' },
    text,
  });
  void browser.action.openPopup().catch((error: unknown) => {
    console.warn('[wizshare] openPopup failed', error);
  });
}

export default defineBackground(() => {
  // Listeners are registered synchronously at top level: the background is
  // event-driven and may be unloaded (service worker / event page).
  browser.runtime.onInstalled.addListener(() => {
    void browser.contextMenus.removeAll().then(() => {
      browser.contextMenus.create({
        id: MENU_ID,
        title: 'Share selection with WizShare',
        contexts: ['selection'],
      });
      // M2-0 spike menu item, compiled out unless the build sets WXT_SPIKE=1.
      if (import.meta.env.WXT_SPIKE === '1') {
        browser.contextMenus.create({
          id: SPIKE_MENU_ID,
          title: 'WizShare spike: compare selection',
          contexts: ['selection'],
        });
      }
    });
  });

  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === MENU_ID) handleMenuClick(info, tab);
    if (import.meta.env.WXT_SPIKE === '1' && info.menuItemId === SPIKE_MENU_ID) {
      void runCompare(info, tab);
    }
  });

  // Spike-only test hook, compiled out unless the build sets WXT_SPIKE=1.
  if (import.meta.env.WXT_SPIKE === '1') {
    browser.runtime.onMessage.addListener((message: unknown) => {
      const m = message as { type?: string; selectionText?: string; url?: string; title?: string };
      if (m?.type === 'spike:simulate-menu-click') {
        handleMenuClick({ selectionText: m.selectionText }, { url: m.url, title: m.title });
      }
    });
  }
});
