// Shared test data ("nasty strings", plan section 11.2). Not imported by app code.
const nbsp = String.fromCharCode(0xa0);
const combining = `e${String.fromCharCode(0x301)}`;

export const NASTY_STRINGS: readonly { readonly name: string; readonly value: string }[] = [
  { name: 'plain', value: 'The quick brown fox jumps over the lazy dog.' },
  { name: 'url-special', value: '& < > # % + ? = / \\ " \' ; : @ $ , [ ] { } | ^ `' },
  { name: 'percent-sequences', value: '100% done %20 %0A %zz' },
  { name: 'smart-quotes', value: '“smart” ‘quotes’ – dash … ellipsis' },
  { name: 'emoji-zwj', value: '👩🏽‍💻 🎉 🇲🇬 👨‍👩‍👧‍👦' },
  { name: 'cjk', value: '日本語のテキスト 中文 한국어' },
  { name: 'rtl', value: 'مرحبا بالعالم — هذا نص من اليمين إلى اليسار.' },
  { name: 'combining', value: `caf${combining} nai${String.fromCharCode(0x308)}ve` },
  { name: 'newlines-lf', value: 'First item\nSecond item\nThird item' },
  { name: 'newlines-crlf', value: 'First\r\nSecond\r\n\r\nFourth' },
  { name: 'tabs', value: 'col1\tcol2\tcol3' },
  { name: 'nbsp', value: `a${nbsp}b${nbsp}${nbsp}c` },
  { name: 'single-char', value: '1' },
  { name: 'long-100k', value: 'Long paragraph sentence. '.repeat(4000) },
];

/** A string with a lone high surrogate, built at run time (bundlers rewrite such literals). */
export const LONE_SURROGATE = `a${String.fromCharCode(0xd83d)}b`;
