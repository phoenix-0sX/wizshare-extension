import type { Source } from '../model/capture';
import type { FormatId, Part, Rendering } from '../model/rendering';

export interface FormatInput {
  /** The composition text (already user-edited if the user edited it). */
  readonly text: string;
  readonly source: Source;
}

export interface FormatRecipe {
  readonly id: FormatId;
  readonly label: string;
  readonly description: string;
  readonly required: readonly Part[];
  readonly modifiers: readonly Part[];
  render(input: FormatInput): Rendering;
}
