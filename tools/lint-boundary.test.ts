// @vitest-environment node
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

async function lint(filePath: string, code: string) {
  const eslint = new ESLint({ cwd: process.cwd() });
  const [result] = await eslint.lintText(code, { filePath });
  return result?.messages.filter((m) => m.severity === 2).map((m) => m.ruleId) ?? [];
}

describe('purity boundary (lib/model, lib/formats, lib/share)', () => {
  it.each(['lib/model/x.ts', 'lib/formats/x.ts', 'lib/share/adapters/x.ts'])(
    'rejects wxt/browser imports in %s',
    async (file) => {
      expect(
        await lint(file, "import { browser } from 'wxt/browser';\nexport const b = browser;\n"),
      ).toContain('no-restricted-imports');
    },
  );

  it('rejects React and platform imports in pure layers', async () => {
    expect(
      await lint(
        'lib/share/x.ts',
        "import { useState } from 'react';\nexport const s = useState;\n",
      ),
    ).toContain('no-restricted-imports');
    expect(
      await lint(
        'lib/model/x.ts',
        "import { savePending } from '../platform/pending';\nexport const s = savePending;\n",
      ),
    ).toContain('no-restricted-imports');
  });

  it('rejects browser globals in pure layers', async () => {
    expect(await lint('lib/formats/x.ts', 'export const t = navigator.clipboard;\n')).toContain(
      'no-restricted-globals',
    );
  });

  it('allows the same code outside the pure layers', async () => {
    expect(
      await lint(
        'lib/platform/x.ts',
        "import { browser } from 'wxt/browser';\nexport const b = browser;\n",
      ),
    ).not.toContain('no-restricted-imports');
  });

  it('rejects dangerouslySetInnerHTML anywhere', async () => {
    expect(
      await lint(
        'components/x.tsx',
        "export const X = () => <div dangerouslySetInnerHTML={{ __html: 'a' }} />;\n",
      ),
    ).toContain('react/no-danger');
  });
});
