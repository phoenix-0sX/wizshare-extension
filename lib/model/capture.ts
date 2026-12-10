// Capture = immutable facts gathered from the page. User edits live in
// Composition (added in M2), never here.
export interface Source {
  readonly url: string;
  readonly title: string;
}

export type CaptureOrigin = 'toolbar' | 'context-menu';

/** How the text was obtained. Absent on M1-era captures (treated as `menu` or the toolbar read). */
export type TextSource = 'menu' | 'page-selection' | 'page-input-range';

export interface TextCapture {
  readonly id: string;
  readonly kind: 'text';
  readonly capturedAt: number;
  readonly origin: CaptureOrigin;
  readonly source: Source;
  readonly text: string;
  readonly textSource?: TextSource;
}

// Grows by adding members later ('page' | 'image' | 'element' | 'screenshot').
export type Capture = TextCapture;

/**
 * A capture is immutable. A better reading of the same selection (D-M2-1) is a new revision:
 * same `id` and `capturedAt`, new `text` and `textSource`. The original object is not touched.
 */
export function reviseCapture(
  capture: TextCapture,
  text: string,
  textSource: TextSource,
): TextCapture {
  return { ...capture, text, textSource };
}
