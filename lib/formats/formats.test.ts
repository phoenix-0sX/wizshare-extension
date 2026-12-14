import { describe, expect, it } from 'vitest';
import type { Source } from '../model/capture';
import { LONE_SURROGATE } from '../share/nasty-strings';
import { FORMATS, getFormat } from './registry';
import { sourceLink } from './source-link';
import { textOnly } from './text-only';
import { textWithSource } from './text-with-source';

const web: Source = { url: 'https://example.com/page', title: 'Example Domain' };
const file: Source = { url: 'file:///home/a.html', title: 'Local page' };
const blank: Source = { url: 'about:blank', title: '' };

describe('registry', () => {
  it('lists the three approved formats, default first', () => {
    expect(FORMATS.map((f) => f.id)).toEqual(['text-with-source', 'text-only', 'source-link']);
    expect(getFormat('text-only')).toBe(textOnly);
    expect(() => getFormat('nope' as never)).toThrow();
  });
});

describe('text-with-source (approved layout)', () => {
  it('renders text, blank line, title, URL', () => {
    const r = textWithSource.render({ text: 'The quick brown fox.', source: web });
    expect(r.plain).toBe('The quick brown fox.\n\nExample Domain\nhttps://example.com/page');
    expect(r.parts).toEqual({
      text: 'The quick brown fox.',
      title: 'Example Domain',
      url: 'https://example.com/page',
    });
    expect(r.required).toEqual(['text']);
    expect(r.modifiers).toEqual(['title', 'url']);
    expect(r.unavailable).toEqual([]);
  });

  it('keeps multi-line text and first-line indentation, normalises newlines, trims the end', () => {
    const r = textWithSource.render({
      text: '\r\n  \n  indented\r\nsecond line   \n\n',
      source: web,
    });
    expect(r.parts.text).toBe('  indented\nsecond line');
  });

  it('non-http page: no URL, flagged unavailable, title kept', () => {
    const r = textWithSource.render({ text: 'hello', source: file });
    expect(r.parts).toEqual({ text: 'hello', title: 'Local page' });
    expect(r.unavailable).toEqual(['url']);
    expect(r.plain).toBe('hello\n\nLocal page');
  });

  it('empty title falls back to the host; multi-line title becomes one line', () => {
    expect(
      textWithSource.render({ text: 'x', source: { url: web.url, title: '' } }).parts.title,
    ).toBe('example.com');
    expect(
      textWithSource.render({ text: 'x', source: { url: web.url, title: 'A\n   B\tC' } }).parts
        .title,
    ).toBe('A B C');
  });

  it('no title and no URL: just the text', () => {
    const r = textWithSource.render({ text: 'only text', source: blank });
    expect(r.parts).toEqual({ text: 'only text' });
    expect(r.plain).toBe('only text');
    expect(r.unavailable).toEqual(['url']);
  });

  it('empty text has no text part', () => {
    expect(textWithSource.render({ text: '  \n ', source: web }).parts.text).toBeUndefined();
  });

  it('repairs lone surrogates', () => {
    expect(textWithSource.render({ text: LONE_SURROGATE, source: web }).parts.text).toBe(
      `a${String.fromCharCode(0xfffd)}b`,
    );
  });

  it('does not mutate its input', () => {
    const source = Object.freeze({ ...web });
    const input = Object.freeze({ text: 'x', source });
    expect(() => textWithSource.render(input)).not.toThrow();
  });
});

describe('text-only', () => {
  it('renders only the text', () => {
    const r = textOnly.render({ text: 'abc', source: web });
    expect(r.parts).toEqual({ text: 'abc' });
    expect(r.plain).toBe('abc');
    expect(r.modifiers).toEqual([]);
    expect(r.unavailable).toEqual([]);
  });
});

describe('source-link', () => {
  it('renders the title and link and ignores the text', () => {
    const r = sourceLink.render({ text: 'ignored', source: web });
    expect(r.parts).toEqual({ title: 'Example Domain', url: 'https://example.com/page' });
    expect(r.plain).toBe('Example Domain\nhttps://example.com/page');
    expect(r.required).toEqual(['url']);
    expect(r.modifiers).toEqual(['title']);
  });
  it('is unavailable for a page without a shareable link', () => {
    const r = sourceLink.render({ text: 'x', source: file });
    expect(r.parts).toEqual({});
    expect(r.unavailable).toEqual(['url']);
  });
});
