import { toWellFormedText } from '../model/text';
import type { FieldName } from '../model/payload';
import type { UrlTemplate } from './types';

/** Percent-encodes one value (spaces become %20, never `+`). Lone surrogates cannot throw. */
export function encodeValue(value: string): string {
  return encodeURIComponent(toWellFormedText(value));
}

/** RFC 6068: body line breaks must be %0D%0A. Input is LF-normalised first. */
export function toCrlf(value: string): string {
  return value.replace(/\r\n?/g, '\n').replace(/\n/g, '\r\n');
}

export function buildUrl(
  template: UrlTemplate,
  fieldValues: ReadonlyMap<FieldName, string>,
): string {
  const query: string[] = [];
  for (const param of template.params) {
    const raw = fieldValues.get(param.field);
    if (!raw) continue;
    const value = template.newline === 'crlf' ? toCrlf(raw) : raw;
    query.push(`${param.name}=${encodeValue(value)}`);
  }
  return query.length ? `${template.base}?${query.join('&')}` : template.base;
}
