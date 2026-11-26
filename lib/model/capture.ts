// Capture = immutable facts gathered from the page. User edits live in
// Composition (added in M2), never here.
export interface Source {
  readonly url: string;
  readonly title: string;
}

export type CaptureOrigin = 'toolbar' | 'context-menu';

export interface TextCapture {
  readonly id: string;
  readonly kind: 'text';
  readonly capturedAt: number;
  readonly origin: CaptureOrigin;
  readonly source: Source;
  readonly text: string;
}

// Grows by adding members later ('page' | 'image' | 'element' | 'screenshot').
export type Capture = TextCapture;
