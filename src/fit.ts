export const MIN_SIZE = 10;
export const MAX_SIZE = 48;
export const MAX_COLUMNS = 6;

export interface Layout {
  size: number;
  columns: number;
}

export interface Measurer {
  /** Whether everything is visible without scrolling or breaking a word. */
  fits(layout: Layout): boolean;
  /** Columns to show per screen when the text has to scroll anyway. */
  scrollingColumns(size: number): number;
}

export const clampSize = (size: number): number => Math.min(MAX_SIZE, Math.max(MIN_SIZE, size));

/** The largest text that fits on one screen, or the smallest size if nothing fits. */
export function bestFit(measurer: Measurer): Layout {
  let best: Layout | undefined;
  for (let columns = 1; columns <= MAX_COLUMNS; columns++) {
    // Only a strictly larger size beats a layout with fewer columns.
    let low = best ? best.size + 1 : MIN_SIZE;
    let high = MAX_SIZE;
    while (low <= high) {
      const size = Math.floor((low + high) / 2);
      if (measurer.fits({ size, columns })) {
        best = { size, columns };
        low = size + 1;
      } else {
        high = size - 1;
      }
    }
  }
  return best ?? { size: MIN_SIZE, columns: measurer.scrollingColumns(MIN_SIZE) };
}

/** Columns for a size the user chose: the fewest that fit, else a scrolling layout. */
export function layoutForSize(requested: number, measurer: Measurer): Layout {
  const size = clampSize(requested);
  for (let columns = 1; columns <= MAX_COLUMNS; columns++) {
    if (measurer.fits({ size, columns })) return { size, columns };
  }
  return { size, columns: measurer.scrollingColumns(size) };
}
