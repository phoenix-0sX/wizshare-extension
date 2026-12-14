// Payload -> Delivery -> Outcome. Types only, plus honest outcome wording (D-M2-5).
export type FieldName = 'body' | 'text' | 'url' | 'subject';

export interface PayloadField {
  readonly name: FieldName;
  readonly value: string;
}

interface PayloadBase {
  /** Fields in destination order (what actually leaves the popup). */
  readonly fields: readonly PayloadField[];
  /** Human-readable preview of exactly what will be handed over. */
  readonly plain: string;
}
export interface ClipboardPayload extends PayloadBase {
  readonly kind: 'clipboard';
  readonly text: string;
}
export interface OpenUrlPayload extends PayloadBase {
  readonly kind: 'open-url';
  readonly url: string;
}
export type Payload = ClipboardPayload | OpenUrlPayload;

export interface Delivery {
  readonly attemptId: string;
  readonly startedAt: number;
  readonly payload: Payload;
}

export type OutcomeKind = 'copied' | 'composer-opened' | 'handoff-attempted' | 'failed';

export interface Outcome {
  readonly kind: OutcomeKind;
  /** Short code for failures; never contains captured text or URLs. */
  readonly errorCode?: string;
}

/** WizShare cannot see what happens after hand-off, so it never says "shared", "posted" or "published". */
export const OUTCOME_MESSAGES: Record<Exclude<OutcomeKind, 'failed'>, string> = {
  copied: 'Copied to clipboard. Paste it where you want.',
  'composer-opened': 'Composer opened. Review and send it there.',
  'handoff-attempted': 'Hand-off attempted. Your email app or webmail should open.',
};
