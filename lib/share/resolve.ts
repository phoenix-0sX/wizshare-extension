import type { Part, Parts, Rendering, FormatId } from '../model/rendering';
import { composePlain, PART_ORDER } from '../model/rendering';
import type { FieldName, Payload, PayloadField } from '../model/payload';
import { countGraphemes } from '../model/text';
import { FORMATS } from '../formats/registry';
import type { FormatInput } from '../formats/types';
import { buildUrl } from './encode';
import type { Destination } from './types';

export type ResolutionStatus = 'ok' | 'ok-with-loss' | 'unavailable';
export type UnavailableReason =
  'empty' | 'no-shareable-url' | 'cannot-carry-primary' | 'missing-required-field' | 'too-long';

export interface Loss {
  readonly part: Part;
  readonly kind: 'not-carried' | 'unavailable-for-page';
  /** Plain-language sentence shown to the user. */
  readonly message: string;
}

export interface Resolution {
  readonly status: ResolutionStatus;
  readonly payload?: Payload;
  readonly losses: readonly Loss[];
  readonly reason?: UnavailableReason;
  readonly reasonMessage?: string;
  /** A hint only: the caller shows it as a button. It is NEVER applied automatically. */
  readonly suggestedFormatId?: FormatId;
  readonly counts?: { readonly characters: number; readonly encodedUrlLength?: number };
}

const PART_LABEL: Record<Part, string> = {
  text: 'The selected text',
  title: 'The page title',
  url: 'The page link',
};

const unavailable = (
  reason: UnavailableReason,
  reasonMessage: string,
  losses: readonly Loss[] = [],
): Resolution => ({ status: 'unavailable', losses, reason, reasonMessage });

const isNonEmpty = (v: string | undefined): v is string => !!v && v.trim().length > 0;

/**
 * The single place that decides compatibility between a rendered format and a destination.
 * Order: preconditions, primary subject, modifiers, required fields, build, length.
 * Never truncates. Never changes the format (see suggestFormat for a hint only).
 */
export function resolve(rendering: Rendering, destination: Destination): Resolution {
  // 1. Preconditions: required parts must exist for this input.
  for (const part of rendering.required) {
    const value = rendering.parts[part];
    if (!isNonEmpty(value)) {
      if (part === 'url') {
        return unavailable(
          'no-shareable-url',
          'This page has no shareable link (only http and https pages do).',
        );
      }
      return unavailable('empty', 'There is no text to share.');
    }
  }

  // 2. Assign each present part to the first field that accepts it.
  const perField = new Map<FieldName, { -readonly [K in keyof Parts]: Parts[K] }>();
  const unplaced: Part[] = [];
  for (const part of PART_ORDER) {
    const value = rendering.parts[part];
    if (!isNonEmpty(value)) continue;
    const field = destination.fields.find((f) => f.accepts.includes(part));
    if (!field) {
      unplaced.push(part);
      continue;
    }
    const bucket = perField.get(field.name) ?? {};
    bucket[part] = value;
    perField.set(field.name, bucket);
  }

  // 3. Primary subject must be carried; modifiers may be dropped with a message.
  const losses: Loss[] = [];
  for (const part of unplaced) {
    if (rendering.required.includes(part)) {
      return unavailable(
        'cannot-carry-primary',
        `${destination.label} cannot carry ${PART_LABEL[part].toLowerCase()}.`,
      );
    }
    losses.push({
      part,
      kind: 'not-carried',
      message: `${PART_LABEL[part]} will not be sent to ${destination.label}.`,
    });
  }
  for (const part of rendering.unavailable) {
    if (!rendering.required.includes(part)) {
      losses.push({
        part,
        kind: 'unavailable-for-page',
        message: 'This page has no shareable link, so no link is included.',
      });
    }
  }

  // 4. Field values and required fields.
  const fieldValues = new Map<FieldName, string>();
  const fields: PayloadField[] = [];
  for (const spec of destination.fields) {
    const bucket = perField.get(spec.name);
    if (!bucket) continue;
    const value = composePlain(bucket);
    if (value) {
      fieldValues.set(spec.name, value);
      fields.push({ name: spec.name, value });
    }
  }
  for (const name of destination.requiredFields ?? []) {
    if (!fieldValues.has(name)) {
      return unavailable(
        'missing-required-field',
        `${destination.label} needs a page link, which this format does not include.`,
        losses,
      );
    }
  }

  // 5. Build the payload.
  const plain =
    fields.length === 1
      ? fields[0]!.value
      : fields.map((f) => `${f.name}: ${f.value}`).join('\n\n');
  const characters = countGraphemes(fields.map((f) => f.value).join('\n\n'));
  let payload: Payload;
  let encodedUrlLength: number | undefined;
  if (destination.delivery === 'clipboard') {
    payload = { kind: 'clipboard', text: fields.map((f) => f.value).join('\n\n'), fields, plain };
  } else {
    const url = buildUrl(destination.url, fieldValues);
    encodedUrlLength = url.length;
    const cap = destination.maxEncodedUrlLength;
    if (cap !== undefined && url.length > cap) {
      return unavailable(
        'too-long',
        `Too long for ${destination.label}: the link would be ${url.length} characters and the limit is ${cap}.`,
        losses,
      );
    }
    payload = { kind: 'open-url', url, fields, plain };
  }

  return {
    status: losses.length ? 'ok-with-loss' : 'ok',
    payload,
    losses,
    counts: { characters, ...(encodedUrlLength !== undefined ? { encodedUrlLength } : {}) },
  };
}

/**
 * Hint for the UI when a destination is unavailable for the chosen format: the first OTHER format
 * that would work. The caller must show it as a button; it is never applied automatically.
 */
export function suggestFormat(
  input: FormatInput,
  currentFormatId: FormatId,
  destination: Destination,
): FormatId | undefined {
  for (const format of FORMATS) {
    if (format.id === currentFormatId) continue;
    if (resolve(format.render(input), destination).status !== 'unavailable') return format.id;
  }
  return undefined;
}

/** Resolution of the current format for one destination, with the suggestion attached when blocked. */
export function resolveWithHint(
  input: FormatInput,
  formatId: FormatId,
  destination: Destination,
): Resolution {
  const format = FORMATS.find((f) => f.id === formatId);
  if (!format) throw new Error(`Unknown format: ${formatId}`);
  const result = resolve(format.render(input), destination);
  if (result.status !== 'unavailable') return result;
  if (result.reason === 'cannot-carry-primary' || result.reason === 'missing-required-field') {
    const suggestedFormatId = suggestFormat(input, formatId, destination);
    if (suggestedFormatId) return { ...result, suggestedFormatId };
  }
  return result;
}
