import { browser } from 'wxt/browser';
import type { Capture } from '../model/capture';

// Hand-off between the background (context menu) and the popup.
// storage.session is used because the background can be unloaded at any time.
export const PENDING_KEY = 'wizshare:pending';
export const PENDING_TTL_MS = 30_000;

export interface PendingCapture {
  capture: Capture;
  createdAt: number;
}

export async function savePending(capture: Capture, now = Date.now()): Promise<void> {
  const value: PendingCapture = { capture, createdAt: now };
  await browser.storage.session.set({ [PENDING_KEY]: value });
}

/** Returns the pending capture once, if fresh. Always clears it. */
export async function consumePending(now = Date.now()): Promise<Capture | null> {
  const stored = await browser.storage.session.get(PENDING_KEY);
  const value = stored[PENDING_KEY] as PendingCapture | undefined;
  if (!value) return null;
  await browser.storage.session.remove(PENDING_KEY);
  return now - value.createdAt <= PENDING_TTL_MS ? value.capture : null;
}
