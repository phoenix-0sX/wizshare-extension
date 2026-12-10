import { composePlain, type Parts, type Rendering } from '../model/rendering';
import { sourceParts } from './common';
import type { FormatInput, FormatRecipe } from './types';

/** The page link (with its title as a modifier). The selected text is NOT part of this format. */
export const sourceLink: FormatRecipe = {
  id: 'source-link',
  label: 'Source page link',
  description: 'Only the page link. Your selected text is not sent.',
  required: ['url'],
  modifiers: ['title'],
  render({ source }: FormatInput): Rendering {
    const s = sourceParts(source);
    const parts: Parts = {
      ...(s.title && s.url ? { title: s.title } : {}),
      ...(s.url ? { url: s.url } : {}),
    };
    return {
      formatId: 'source-link',
      parts,
      required: ['url'],
      modifiers: ['title'],
      unavailable: s.urlMissing ? ['url'] : [],
      plain: composePlain(parts),
    };
  },
};
