import { describe, expect, it } from 'vitest';
import { isShareableUrl } from './url';

describe('isShareableUrl', () => {
  it.each(['https://example.com/a?b=c#d', 'http://localhost:3000/', 'https://例え.jp/ページ'])(
    'accepts %s',
    (url) => expect(isShareableUrl(url)).toBe(true),
  );

  it.each([
    'about:blank',
    'chrome://extensions',
    'moz-extension://abc/popup.html',
    'file:///home/a.txt',
    'javascript:alert(1)',
    'data:text/html,hi',
    'not a url',
    '',
    undefined,
    null,
  ])('rejects %s', (url) => expect(isShareableUrl(url as string | undefined)).toBe(false));
});
