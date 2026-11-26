import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';

// Pure layers: no browser APIs, no WXT, no React. They must stay portable and
// unit-testable without any extension environment (see docs/decisions.md).
const PURE_GLOBS = ['lib/model/**', 'lib/formats/**', 'lib/share/**'];
const BROWSER_API_GLOBALS = [
  'browser',
  'chrome',
  'document',
  'window',
  'navigator',
  'localStorage',
];

export default tseslint.config(
  { ignores: ['.output/**', '.wxt/**', 'node_modules/**', 'spikes/out/**', 'coverage/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { react, 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y },
    languageOptions: { globals: { ...globals.browser, ...globals.webextensions } },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,
      'react/no-danger': 'error', // captured page content is untrusted: never inject as HTML
      'react/prop-types': 'off',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    files: PURE_GLOBS.map((g) => `${g}/*.{ts,tsx}`).concat(
      PURE_GLOBS.map((g) => `${g}/**/*.{ts,tsx}`),
    ),
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['wxt', 'wxt/*', '#imports', 'webextension-polyfill'],
              message: 'Pure layers must not depend on WXT or browser APIs.',
            },
            {
              group: ['react', 'react-dom', 'react/*', 'react-dom/*'],
              message: 'Pure layers must not depend on React.',
            },
            {
              group: ['**/platform/**', '**/ui/**', '**/components/**', '**/entrypoints/**'],
              message: 'Pure layers must not import platform, UI or entrypoint code.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        ...BROWSER_API_GLOBALS.map((name) => ({
          name,
          message: 'Pure layers must not touch browser globals.',
        })),
      ],
    },
  },
  {
    // Node scripts. The Playwright harness runs `chrome.*` inside page.evaluate callbacks.
    files: ['**/*.{js,mjs,cjs}'],
    languageOptions: { globals: { ...globals.node, ...globals.browser, ...globals.webextensions } },
    rules: { 'no-empty': ['error', { allowEmptyCatch: true }] },
  },
);
