// Rendering = what a format recipe produces from a composition and the capture's source.
export type FormatId = 'text-with-source' | 'text-only' | 'source-link';

/** The three things a text share can consist of. */
export type Part = 'text' | 'title' | 'url';
export const PART_ORDER: readonly Part[] = ['text', 'title', 'url'];

export interface Parts {
  readonly text?: string;
  readonly title?: string;
  readonly url?: string;
}

export interface Rendering {
  readonly formatId: FormatId;
  /** Parts the format could produce for this input. */
  readonly parts: Parts;
  /** Primary subject of the format: never dropped silently (loss rule). */
  readonly required: readonly Part[];
  /** Modifiers: may be dropped if the user is clearly informed. */
  readonly modifiers: readonly Part[];
  /** Parts the format wanted but the input could not provide (e.g. no shareable URL). */
  readonly unavailable: readonly Part[];
  /** Full plain-text layout of `parts` (approved layout, see composePlain). */
  readonly plain: string;
}

/**
 * Approved layout (G0, item E):
 *
 *   Selected text
 *
 *   Page title
 *   Source URL
 *
 * Missing parts are skipped without leaving stray blank lines.
 */
export function composePlain(parts: Parts): string {
  const head = parts.text ?? '';
  const tail = [parts.title, parts.url].filter((p): p is string => !!p).join('\n');
  return [head, tail].filter((s) => s.length > 0).join('\n\n');
}
