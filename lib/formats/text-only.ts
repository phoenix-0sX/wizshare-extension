import { composePlain, type Parts, type Rendering } from '../model/rendering';
import { cleanText } from './common';
import type { FormatInput, FormatRecipe } from './types';

export const textOnly: FormatRecipe = {
  id: 'text-only',
  label: 'Text only',
  description: 'Only the selected text, with no source.',
  required: ['text'],
  modifiers: [],
  render({ text }: FormatInput): Rendering {
    const t = cleanText(text);
    const parts: Parts = t ? { text: t } : {};
    return {
      formatId: 'text-only',
      parts,
      required: ['text'],
      modifiers: [],
      unavailable: [],
      plain: composePlain(parts),
    };
  },
};
