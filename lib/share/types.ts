import type { FieldName } from '../model/payload';
import type { Part } from '../model/rendering';

/** A destination field and the parts it can carry. Parts go to the FIRST field that accepts them. */
export interface FieldSpec {
  readonly name: FieldName;
  readonly accepts: readonly Part[];
}

/** URL builder data: no destination-specific code (D-M2 data-driven rule). */
export interface UrlTemplate {
  /** Everything before the query, e.g. `https://wa.me/` or `mailto:`. */
  readonly base: string;
  /** Query parameters in order: parameter name <- field value. Empty values are skipped. */
  readonly params: readonly { readonly name: string; readonly field: FieldName }[];
  /** `crlf` for mailto (RFC 6068 requires %0D%0A in bodies). */
  readonly newline: 'lf' | 'crlf';
}

/** `verified` = evidence recorded in docs/spikes.md. Only verified destinations are offered. */
export type Evidence = 'verified' | 'unverified' | 'failed';

interface DestinationBase {
  readonly id: string;
  readonly label: string;
  readonly fields: readonly FieldSpec[];
  /** Fields that must be non-empty for the destination to work at all (e.g. Telegram `url`). */
  readonly requiredFields?: readonly FieldName[];
  readonly evidence: Evidence;
}

export interface ClipboardDestination extends DestinationBase {
  readonly delivery: 'clipboard';
  readonly outcome: 'copied';
}

export interface OpenUrlDestination extends DestinationBase {
  readonly delivery: 'open-url';
  readonly outcome: 'composer-opened' | 'handoff-attempted';
  readonly url: UrlTemplate;
  /**
   * Maximum final (encoded) URL length. Set ONLY from recorded evidence (M2-0); absent means
   * "no verified cap", never "unlimited".
   */
  readonly maxEncodedUrlLength?: number;
}

export type Destination = ClipboardDestination | OpenUrlDestination;
