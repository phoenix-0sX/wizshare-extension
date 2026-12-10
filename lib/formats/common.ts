import type { Source } from '../model/capture';
import { collapseWhitespace, normalizeNewlines, toWellFormedText } from '../model/text';
import { hostOf, isShareableUrl } from '../model/url';

/**
 * Selected text as shared: LF newlines, well-formed Unicode, leading blank lines and trailing
 * whitespace removed. Interior text and the first line's indentation are untouched.
 */
export function cleanText(raw: string): string {
  const s = toWellFormedText(normalizeNewlines(raw));
  return s.replace(/^(?:[ \t]*\n)+/, '').trimEnd();
}

export interface SourceParts {
  readonly title?: string;
  readonly url?: string;
  readonly urlMissing: boolean;
}

/** Title on one line (host name when empty); URL only if http(s). */
export function sourceParts(source: Source): SourceParts {
  const url = isShareableUrl(source.url) ? source.url : undefined;
  const cleaned = collapseWhitespace(toWellFormedText(source.title ?? ''));
  const title = cleaned || hostOf(url);
  return { title: title || undefined, url, urlMissing: url === undefined };
}
