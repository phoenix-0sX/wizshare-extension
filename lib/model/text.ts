// Pure text utilities. No browser globals (Intl is a language built-in).

/** Above this many UTF-16 units we count code points instead of graphemes (performance guard). */
export const SEGMENTER_MAX_CHARS = 200_000;

let cachedSegmenter: Intl.Segmenter | null | undefined;
function segmenter(): Intl.Segmenter | null {
  if (cachedSegmenter === undefined) {
    cachedSegmenter =
      typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
        ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
        : null;
  }
  return cachedSegmenter;
}

/** Characters as a person sees them (grapheme clusters). Falls back to code points. */
export function countGraphemes(text: string): number {
  if (text.length === 0) return 0;
  const seg = text.length <= SEGMENTER_MAX_CHARS ? segmenter() : null;
  if (!seg) return Array.from(text).length;
  return Array.from(seg.segment(text)).length;
}

/** CRLF and lone CR become LF. */
export function normalizeNewlines(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}

/**
 * Whitespace-insensitive form used ONLY to decide whether two readings of the same selection
 * agree (D-M2-1): every whitespace run (incl. NBSP and line/paragraph separators, which `\s` covers)
 * becomes one space, then trim. Never used to produce text that is shared.
 */
export function normalizeForCompare(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Single-line form for titles: whitespace runs (including newlines) become one space. */
export function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Replaces lone surrogates with U+FFFD so `encodeURIComponent` cannot throw URIError
 * (confirmed on Chromium 153 in M2-0). Uses the built-in when present.
 */
export function toWellFormedText(text: string): string {
  const native = (text as string & { toWellFormed?: () => string }).toWellFormed;
  if (typeof native === 'function') return native.call(text);
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const next = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += text[i]! + text[i + 1]!;
        i++;
      } else {
        out += String.fromCharCode(0xfffd);
      }
    } else if (c >= 0xdc00 && c <= 0xdfff) {
      out += String.fromCharCode(0xfffd);
    } else {
      out += text[i]!;
    }
  }
  return out;
}
