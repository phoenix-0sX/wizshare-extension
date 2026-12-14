import { composePlain, type Parts, type Rendering } from '../model/rendering';
import { cleanText, sourceParts } from './common';
import type { FormatInput, FormatRecipe } from './types';

export const textWithSource: FormatRecipe = {
  id: 'text-with-source',
  label: 'Text with source',
  description: 'The selected text, then the page title and link.',
  required: ['text'],
  modifiers: ['title', 'url'],
  render({ text, source }: FormatInput): Rendering {
    const t = cleanText(text);
    const s = sourceParts(source);
    const parts: Parts = {
      ...(t ? { text: t } : {}),
      ...(s.title ? { title: s.title } : {}),
      ...(s.url ? { url: s.url } : {}),
    };
    return {
      formatId: 'text-with-source',
      parts,
      required: ['text'],
      modifiers: ['title', 'url'],
      unavailable: s.urlMissing ? ['url'] : [],
      plain: composePlain(parts),
    };
  },
};
