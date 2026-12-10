import { describe, expect, it } from 'vitest';
import {
  collapseWhitespace,
  countGraphemes,
  normalizeForCompare,
  normalizeNewlines,
  SEGMENTER_MAX_CHARS,
  toWellFormedText,
} from './text';

const nbsp = String.fromCharCode(0xa0);
const lineSep = String.fromCharCode(0x2028);
const loneHigh = String.fromCharCode(0xd83d);
const loneLow = String.fromCharCode(0xde00);

describe('countGraphemes', () => {
  it.each([
    ['empty', '', 0],
    ['ascii', 'abc', 3],
    ['emoji with skin tone and ZWJ', '👩🏽‍💻', 1],
    ['family ZWJ sequence', '👨‍👩‍👧‍👦', 1],
    ['flag', '🇲🇬', 1],
    ['combining mark', `e${String.fromCharCode(0x301)}`, 1],
    ['CJK', '日本語', 3],
    ['Arabic word', 'مرحبا', 5],
    ['100k ascii', 'a'.repeat(100_000), 100_000],
  ])('%s', (_name, text, expected) => {
    expect(countGraphemes(text)).toBe(expected);
  });

  it('falls back to code points above the size guard', () => {
    const emoji = '😀'.repeat(SEGMENTER_MAX_CHARS / 2 + 1); // > guard in UTF-16 units
    expect(emoji.length).toBeGreaterThan(SEGMENTER_MAX_CHARS);
    expect(countGraphemes(emoji)).toBe(SEGMENTER_MAX_CHARS / 2 + 1);
  });
});

describe('normalizeNewlines', () => {
  it('turns CRLF and lone CR into LF', () => {
    expect(normalizeNewlines('a\r\nb\rc\nd')).toBe('a\nb\nc\nd');
  });
});

describe('normalizeForCompare (D-M2-1 acceptance rule)', () => {
  it('treats line breaks and spaces as equal', () => {
    expect(normalizeForCompare('First item\nSecond item\nThird item')).toBe(
      normalizeForCompare('First item Second item Third item'),
    );
  });
  it('treats NBSP, tabs, separators and edges as whitespace', () => {
    expect(normalizeForCompare(` a${nbsp}b\t c${lineSep}d \n`)).toBe('a b c d');
  });
  it('still tells different text apart', () => {
    expect(normalizeForCompare('one two')).not.toBe(normalizeForCompare('one too'));
    expect(normalizeForCompare('ab')).not.toBe(normalizeForCompare('a b'));
  });
});

describe('collapseWhitespace', () => {
  it('makes a one-line title', () => {
    expect(collapseWhitespace('  A\n   B\t C ')).toBe('A B C');
  });
});

describe('toWellFormedText', () => {
  it('replaces lone surrogates and keeps valid pairs', () => {
    expect(toWellFormedText(`a${loneHigh}b`)).toBe(`a${String.fromCharCode(0xfffd)}b`);
    expect(toWellFormedText(`a${loneLow}`)).toBe(`a${String.fromCharCode(0xfffd)}`);
    expect(toWellFormedText('ok 😀 ok')).toBe('ok 😀 ok');
  });
  it('makes encodeURIComponent safe', () => {
    expect(() => encodeURIComponent(`a${loneHigh}b`)).toThrow(URIError);
    expect(encodeURIComponent(toWellFormedText(`a${loneHigh}b`))).toBe('a%EF%BF%BDb');
  });
  it('fallback path (no native toWellFormed) gives the same result', () => {
    const proto = String.prototype as unknown as { toWellFormed?: unknown };
    const original = Object.getOwnPropertyDescriptor(String.prototype, 'toWellFormed');
    Object.defineProperty(String.prototype, 'toWellFormed', {
      value: undefined,
      configurable: true,
    });
    try {
      expect(proto.toWellFormed).toBeUndefined();
      expect(toWellFormedText(`x${loneHigh}${loneHigh}😀${loneLow}`)).toBe(`x��😀�`);
    } finally {
      if (original) Object.defineProperty(String.prototype, 'toWellFormed', original);
    }
  });
});
