import { describe, expect, it } from 'vitest';
import type { Source } from '../model/capture';
import type { FormatId } from '../model/rendering';
import { getFormat, FORMATS } from '../formats/registry';
import { cleanText } from '../formats/common';
import { copyDestination } from './destinations/copy';
import { buildUrl, encodeValue, toCrlf } from './encode';
import { LONE_SURROGATE, NASTY_STRINGS } from './nasty-strings';
import { offeredDestinations } from './registry';
import { resolve, resolveWithHint, suggestFormat } from './resolve';
import type { OpenUrlDestination } from './types';

// ---------------------------------------------------------------------------------------------
// TEST FIXTURES ONLY. These describe the SHAPE of possible destinations to exercise the generic
// resolver. They are NOT evidence about WhatsApp, Telegram, LinkedIn or email behaviour: real
// descriptors are added in M2-4 only from verified M2-0 results (see docs/spikes.md).
// ---------------------------------------------------------------------------------------------
const messageLike: OpenUrlDestination = {
  id: 'fx-message',
  label: 'Message app',
  delivery: 'open-url',
  outcome: 'composer-opened',
  fields: [{ name: 'body', accepts: ['text', 'title', 'url'] }],
  url: { base: 'https://msg.test/', params: [{ name: 'text', field: 'body' }], newline: 'lf' },
  evidence: 'unverified',
};
const linkAndTextLike: OpenUrlDestination = {
  id: 'fx-link-text',
  label: 'Link+text app',
  delivery: 'open-url',
  outcome: 'composer-opened',
  fields: [
    { name: 'url', accepts: ['url'] },
    { name: 'text', accepts: ['text', 'title'] },
  ],
  requiredFields: ['url'],
  url: {
    base: 'https://link.test/share',
    params: [
      { name: 'url', field: 'url' },
      { name: 'text', field: 'text' },
    ],
    newline: 'lf',
  },
  evidence: 'unverified',
};
const linkOnlyLike: OpenUrlDestination = {
  id: 'fx-link-only',
  label: 'Link-only app',
  delivery: 'open-url',
  outcome: 'composer-opened',
  fields: [{ name: 'url', accepts: ['url'] }],
  url: {
    base: 'https://linkonly.test/share',
    params: [{ name: 'u', field: 'url' }],
    newline: 'lf',
  },
  evidence: 'unverified',
};
const mailLike: OpenUrlDestination = {
  id: 'fx-mail',
  label: 'Mail app',
  delivery: 'open-url',
  outcome: 'handoff-attempted',
  fields: [
    { name: 'subject', accepts: ['title'] },
    { name: 'body', accepts: ['text', 'url'] },
  ],
  url: {
    base: 'mailto:',
    params: [
      { name: 'subject', field: 'subject' },
      { name: 'body', field: 'body' },
    ],
    newline: 'crlf',
  },
  evidence: 'unverified',
};

const web: Source = { url: 'https://example.com/page', title: 'Example Domain' };
const file: Source = { url: 'file:///a.html', title: 'Local page' };
const render = (id: FormatId, text: string, source: Source) =>
  getFormat(id).render({ text, source });

type Expected = { status: string; reason?: string; lossParts?: string[] };
const SENTENCE = 'The quick brown fox.';

// Every format x destination x page cell is asserted explicitly.
const matrix: {
  name: string;
  format: FormatId;
  source: Source;
  text: string;
  expect: Record<string, Expected>;
}[] = [
  {
    name: 'text-with-source, web page',
    format: 'text-with-source',
    source: web,
    text: SENTENCE,
    expect: {
      copy: { status: 'ok' },
      'fx-message': { status: 'ok' },
      'fx-link-text': { status: 'ok' },
      'fx-mail': { status: 'ok' }, // title moved to the subject: not a loss
      'fx-link-only': { status: 'unavailable', reason: 'cannot-carry-primary' },
    },
  },
  {
    name: 'text-only, web page',
    format: 'text-only',
    source: web,
    text: SENTENCE,
    expect: {
      copy: { status: 'ok' },
      'fx-message': { status: 'ok' },
      'fx-link-text': { status: 'unavailable', reason: 'missing-required-field' },
      'fx-mail': { status: 'ok' },
      'fx-link-only': { status: 'unavailable', reason: 'cannot-carry-primary' },
    },
  },
  {
    name: 'source-link, web page',
    format: 'source-link',
    source: web,
    text: SENTENCE,
    expect: {
      copy: { status: 'ok' },
      'fx-message': { status: 'ok' },
      'fx-link-text': { status: 'ok' },
      'fx-mail': { status: 'ok' },
      'fx-link-only': { status: 'ok-with-loss', lossParts: ['title'] },
    },
  },
  {
    name: 'text-with-source, non-http page',
    format: 'text-with-source',
    source: file,
    text: SENTENCE,
    expect: {
      copy: { status: 'ok-with-loss', lossParts: ['url'] },
      'fx-message': { status: 'ok-with-loss', lossParts: ['url'] },
      'fx-link-text': { status: 'unavailable', reason: 'missing-required-field' },
      'fx-mail': { status: 'ok-with-loss', lossParts: ['url'] },
      'fx-link-only': { status: 'unavailable', reason: 'cannot-carry-primary' },
    },
  },
  {
    name: 'text-only, non-http page',
    format: 'text-only',
    source: file,
    text: SENTENCE,
    expect: {
      copy: { status: 'ok' },
      'fx-message': { status: 'ok' },
      'fx-link-text': { status: 'unavailable', reason: 'missing-required-field' },
      'fx-mail': { status: 'ok' },
      'fx-link-only': { status: 'unavailable', reason: 'cannot-carry-primary' },
    },
  },
  {
    name: 'source-link, non-http page',
    format: 'source-link',
    source: file,
    text: SENTENCE,
    expect: Object.fromEntries(
      ['copy', 'fx-message', 'fx-link-text', 'fx-mail', 'fx-link-only'].map((id) => [
        id,
        { status: 'unavailable', reason: 'no-shareable-url' },
      ]),
    ),
  },
  {
    name: 'text-with-source, empty text',
    format: 'text-with-source',
    source: web,
    text: '  \n ',
    expect: Object.fromEntries(
      ['copy', 'fx-message', 'fx-link-text', 'fx-mail', 'fx-link-only'].map((id) => [
        id,
        { status: 'unavailable', reason: 'empty' },
      ]),
    ),
  },
];
const byId = Object.fromEntries(
  [copyDestination, messageLike, linkAndTextLike, mailLike, linkOnlyLike].map((d) => [d.id, d]),
);

describe('resolver matrix', () => {
  for (const row of matrix) {
    describe(row.name, () => {
      for (const [id, exp] of Object.entries(row.expect)) {
        it(`${id} -> ${exp.status}${exp.reason ? ` (${exp.reason})` : ''}`, () => {
          const r = resolve(render(row.format, row.text, row.source), byId[id]!);
          expect(r.status).toBe(exp.status);
          expect(r.reason).toBe(exp.reason);
          if (exp.lossParts) expect(r.losses.map((l) => l.part)).toEqual(exp.lossParts);
          if (exp.status === 'unavailable') {
            expect(r.payload).toBeUndefined();
            expect(r.reasonMessage).toBeTruthy();
          } else {
            expect(r.payload).toBeDefined();
            expect(r.counts?.characters).toBeGreaterThan(0);
          }
        });
      }
    });
  }
});

describe('payload content', () => {
  it('copy: exactly the approved layout', () => {
    const r = resolve(render('text-with-source', SENTENCE, web), copyDestination);
    expect(r.payload).toMatchObject({
      kind: 'clipboard',
      text: `${SENTENCE}\n\nExample Domain\nhttps://example.com/page`,
    });
    expect(r.payload?.plain).toBe(r.payload?.kind === 'clipboard' ? r.payload.text : '');
  });

  it('mail-like: title goes to the subject, text and link to the body', () => {
    const r = resolve(render('text-with-source', SENTENCE, web), mailLike);
    expect(r.payload?.fields).toEqual([
      { name: 'subject', value: 'Example Domain' },
      { name: 'body', value: `${SENTENCE}\n\nhttps://example.com/page` },
    ]);
    const url = r.payload?.kind === 'open-url' ? r.payload.url : '';
    expect(url.startsWith('mailto:?subject=Example%20Domain&body=')).toBe(true);
    expect(url).toContain('%0D%0A%0D%0A'); // CRLF between text and link
  });

  it('link+text-like: link in the link field, text and title in the text field', () => {
    const r = resolve(render('text-with-source', SENTENCE, web), linkAndTextLike);
    expect(r.payload?.fields).toEqual([
      { name: 'url', value: 'https://example.com/page' },
      { name: 'text', value: `${SENTENCE}\n\nExample Domain` },
    ]);
  });

  it('loss messages are plain language and name the destination', () => {
    const r = resolve(render('source-link', SENTENCE, web), linkOnlyLike);
    expect(r.losses[0]?.message).toBe('The page title will not be sent to Link-only app.');
    const f = resolve(render('text-with-source', SENTENCE, file), messageLike);
    expect(f.losses[0]).toMatchObject({ part: 'url', kind: 'unavailable-for-page' });
  });
});

describe('length: never truncates', () => {
  const capped: OpenUrlDestination = { ...messageLike, maxEncodedUrlLength: 120 };
  it('is unavailable with numbers when the encoded URL exceeds a verified cap', () => {
    const long = 'word '.repeat(100);
    const r = resolve(render('text-only', long, web), capped);
    expect(r.status).toBe('unavailable');
    expect(r.reason).toBe('too-long');
    expect(r.reasonMessage).toMatch(/limit is 120/);
    expect(r.payload).toBeUndefined();
  });
  it('is ok exactly at the cap and unavailable one character over', () => {
    const oneChar = buildUrl(messageLike.url, new Map([['body', 'x']])).length;
    const urlLength = oneChar + 9; // ten 'x' characters
    const text = render('text-only', 'x'.repeat(10), web);
    expect(resolve(text, { ...messageLike, maxEncodedUrlLength: urlLength }).status).toBe('ok');
    expect(resolve(text, { ...messageLike, maxEncodedUrlLength: urlLength - 1 }).status).toBe(
      'unavailable',
    );
  });
  it('no cap set means no check (not unlimited evidence); copy never has a cap', () => {
    const r = resolve(render('text-only', 'x'.repeat(100_000), web), copyDestination);
    expect(r.status).toBe('ok');
    expect(r.counts?.characters).toBe(100_000);
    expect(r.counts?.encodedUrlLength).toBeUndefined();
  });
});

describe('format is never changed automatically', () => {
  it('resolve() only reports; resolveWithHint() adds a hint but keeps the status unavailable', () => {
    const input = { text: SENTENCE, source: web };
    const r = resolveWithHint(input, 'text-with-source', linkOnlyLike);
    expect(r.status).toBe('unavailable');
    expect(r.payload).toBeUndefined();
    expect(r.suggestedFormatId).toBe('source-link');
    expect(suggestFormat(input, 'text-only', linkAndTextLike)).toBe('text-with-source');
  });
  it('no hint when nothing else works', () => {
    expect(
      suggestFormat({ text: SENTENCE, source: file }, 'text-with-source', linkOnlyLike),
    ).toBeUndefined();
  });
  it('no hint for reasons a format switch cannot fix', () => {
    const r = resolveWithHint({ text: '', source: web }, 'text-with-source', copyDestination);
    expect(r.reason).toBe('empty');
    expect(r.suggestedFormatId).toBeUndefined();
  });
});

describe('encoding', () => {
  it('uses %20, never +', () => {
    expect(encodeValue('a b+c')).toBe('a%20b%2Bc');
  });
  it('toCrlf normalises all newline styles', () => {
    expect(toCrlf('a\nb\r\nc\rd')).toBe('a\r\nb\r\nc\r\nd');
  });

  for (const { name, value } of NASTY_STRINGS) {
    it(`round-trips "${name}" through URL and mailto builders`, () => {
      const cleaned = cleanText(value);
      const rendering = render('text-only', value, web);
      const wa = resolve(rendering, messageLike);
      if (!cleaned) {
        expect(wa.reason).toBe('empty');
        return;
      }
      const url = wa.payload?.kind === 'open-url' ? wa.payload.url : '';
      expect(url).not.toMatch(/[\s#]/); // no raw whitespace or fragment start
      expect(new URL(url).searchParams.get('text')).toBe(cleaned);

      const mail = resolve(rendering, mailLike);
      const murl = mail.payload?.kind === 'open-url' ? mail.payload.url : '';
      expect(murl).not.toMatch(/[\s#]/);
      const body = decodeURIComponent(murl.split('body=')[1]!);
      expect(body).toBe(toCrlf(cleaned));
    });
  }

  it('a lone surrogate cannot make the resolver throw', () => {
    const r = resolve(render('text-only', LONE_SURROGATE, web), messageLike);
    expect(r.status).toBe('ok');
    expect(r.payload?.kind === 'open-url' && r.payload.url).toContain('a%EF%BF%BDb');
  });

  it('counts graphemes, not UTF-16 units', () => {
    const r = resolve(render('text-only', '👩🏽‍💻🎉', web), copyDestination);
    expect(r.counts?.characters).toBe(2);
  });
});

describe('registry', () => {
  it('only offers verified destinations', () => {
    expect(offeredDestinations([copyDestination, messageLike]).map((d) => d.id)).toEqual(['copy']);
  });
  it('every format is covered by the matrix', () => {
    expect(new Set(matrix.map((m) => m.format))).toEqual(new Set(FORMATS.map((f) => f.id)));
  });
});
