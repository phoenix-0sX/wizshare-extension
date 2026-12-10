import type { TextCapture } from './capture';
import type { FormatId } from './rendering';

/**
 * Composition = the user's working copy. Edits change ONLY this; the capture stays immutable.
 * `destinationId` is a plain string so destinations stay data-driven.
 */
export interface Composition {
  readonly captureId: string;
  readonly text: string;
  readonly formatId: FormatId;
  readonly destinationId: string | null;
}

export const DEFAULT_FORMAT_ID: FormatId = 'text-with-source';

export function createComposition(
  capture: TextCapture,
  formatId: FormatId = DEFAULT_FORMAT_ID,
  destinationId: string | null = null,
): Composition {
  return { captureId: capture.id, text: capture.text, formatId, destinationId };
}

export const withText = (c: Composition, text: string): Composition => ({ ...c, text });
export const withFormat = (c: Composition, formatId: FormatId): Composition => ({
  ...c,
  formatId,
});
export const withDestination = (c: Composition, destinationId: string | null): Composition => ({
  ...c,
  destinationId,
});

/** Pristine = the user has not edited the text (strict equality with the capture's text). */
export function isPristine(c: Composition, capture: TextCapture): boolean {
  return c.captureId === capture.id && c.text === capture.text;
}
