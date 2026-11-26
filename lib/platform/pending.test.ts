import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { TextCapture } from '../model/capture';
import { consumePending, PENDING_TTL_MS, savePending } from './pending';

const capture: TextCapture = {
  id: 'c1',
  kind: 'text',
  capturedAt: 1000,
  origin: 'context-menu',
  source: { url: 'https://example.com/', title: 'Example' },
  text: 'hello ✨',
};

describe('pending hand-off', () => {
  beforeEach(() => fakeBrowser.reset());

  it('returns a fresh capture once, then nothing', async () => {
    await savePending(capture, 1000);
    expect(await consumePending(1000 + 5)).toEqual(capture);
    expect(await consumePending(1000 + 6)).toBeNull();
  });

  it('drops a stale capture and still clears it', async () => {
    await savePending(capture, 1000);
    expect(await consumePending(1000 + PENDING_TTL_MS + 1)).toBeNull();
    expect(await consumePending(1000 + PENDING_TTL_MS + 2)).toBeNull();
  });

  it('returns null when nothing is pending', async () => {
    expect(await consumePending()).toBeNull();
  });
});
