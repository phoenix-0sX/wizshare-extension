import type { FormatId } from '../model/rendering';
import { sourceLink } from './source-link';
import { textOnly } from './text-only';
import { textWithSource } from './text-with-source';
import type { FormatRecipe } from './types';

/** Display order. The first entry is the default (approved: title + link). */
export const FORMATS: readonly FormatRecipe[] = [textWithSource, textOnly, sourceLink];

export function getFormat(id: FormatId): FormatRecipe {
  const found = FORMATS.find((f) => f.id === id);
  if (!found) throw new Error(`Unknown format: ${id}`);
  return found;
}
