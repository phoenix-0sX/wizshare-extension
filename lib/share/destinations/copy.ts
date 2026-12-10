import type { ClipboardDestination } from '../types';

/** Verified in M1 (F2, Firefox 128 and 160.0.1; automated on Chromium): writeText in a click. */
export const copyDestination: ClipboardDestination = {
  id: 'copy',
  label: 'Copy',
  delivery: 'clipboard',
  outcome: 'copied',
  fields: [{ name: 'body', accepts: ['text', 'title', 'url'] }],
  evidence: 'verified',
};
