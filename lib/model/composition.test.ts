import { describe, expect, it } from 'vitest';
import { reviseCapture, type TextCapture } from './capture';
import {
  createComposition,
  DEFAULT_FORMAT_ID,
  isPristine,
  withDestination,
  withFormat,
  withText,
} from './composition';
import { hostOf } from './url';

const capture: TextCapture = Object.freeze({
  id: 'c1',
  kind: 'text',
  capturedAt: 1000,
  origin: 'context-menu',
  source: { url: 'https://example.com/', title: 'Example' },
  text: 'First item Second item',
  textSource: 'menu',
}) as TextCapture;

describe('composition', () => {
  it('starts equal to the capture, with the approved default format', () => {
    const c = createComposition(capture);
    expect(c).toEqual({
      captureId: 'c1',
      text: 'First item Second item',
      formatId: DEFAULT_FORMAT_ID,
      destinationId: null,
    });
    expect(DEFAULT_FORMAT_ID).toBe('text-with-source');
    expect(isPristine(c, capture)).toBe(true);
  });

  it('edits change only the composition', () => {
    const c = withDestination(
      withFormat(withText(createComposition(capture), 'edited'), 'text-only'),
      'copy',
    );
    expect(c.text).toBe('edited');
    expect(c.formatId).toBe('text-only');
    expect(c.destinationId).toBe('copy');
    expect(isPristine(c, capture)).toBe(false);
    expect(capture.text).toBe('First item Second item');
  });

  it('is not pristine for another capture id', () => {
    expect(isPristine({ ...createComposition(capture), captureId: 'other' }, capture)).toBe(false);
  });

  it('changing format or destination keeps pristine', () => {
    const c = withDestination(withFormat(createComposition(capture), 'source-link'), 'copy');
    expect(isPristine(c, capture)).toBe(true);
  });
});

describe('reviseCapture', () => {
  it('returns a new revision and never mutates the original', () => {
    const revised = reviseCapture(capture, 'First item\nSecond item', 'page-selection');
    expect(revised).not.toBe(capture);
    expect(revised.id).toBe(capture.id);
    expect(revised.capturedAt).toBe(capture.capturedAt);
    expect(revised.text).toBe('First item\nSecond item');
    expect(revised.textSource).toBe('page-selection');
    expect(capture.text).toBe('First item Second item');
    expect(capture.textSource).toBe('menu');
  });
});

describe('hostOf', () => {
  it('returns the host for http(s) and undefined otherwise', () => {
    expect(hostOf('https://sub.example.com/a?b=1')).toBe('sub.example.com');
    expect(hostOf('file:///a.html')).toBeUndefined();
    expect(hostOf('about:blank')).toBeUndefined();
    expect(hostOf('')).toBeUndefined();
    expect(hostOf(undefined)).toBeUndefined();
  });
});
