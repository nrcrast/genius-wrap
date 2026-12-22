import { describe, expect, it } from 'vitest';
import { MAX_COLUMNS, MAX_SIZE, MIN_SIZE, bestFit, clampSize, layoutForSize } from '../src/fit';

/** limits[n - 1] is the largest size that fits in n columns; 0 means none. */
const fake = (limits: number[], scrolling = 2) => ({
  fits: ({ size, columns }: { size: number; columns: number }) => size <= (limits[columns - 1] ?? 0),
  scrollingColumns: () => scrolling,
});

describe('bestFit', () => {
  it('finds the largest size across column counts', () => {
    expect(bestFit(fake([12, 18, 23, 20]))).toEqual({ size: 23, columns: 3 });
  });
  it.each(Array.from({ length: MAX_SIZE - MIN_SIZE + 1 }, (_, i) => MIN_SIZE + i))(
    'finds a limit of exactly %ipx',
    (limit) => expect(bestFit(fake([0, limit]))).toEqual({ size: limit, columns: 2 }),
  );
  it('prefers fewer columns on a tie', () => {
    expect(bestFit(fake([15, 20, 20, 20]))).toEqual({ size: 20, columns: 2 });
  });
  it('never exceeds the maximum size', () => {
    expect(bestFit(fake([500, 500]))).toEqual({ size: MAX_SIZE, columns: 1 });
  });
  it('can use the maximum number of columns but no more', () => {
    expect(bestFit(fake([0, 0, 0, 0, 0, 11, 40]))).toEqual({ size: 11, columns: MAX_COLUMNS });
  });
  it('scrolls at the minimum size when nothing fits', () => {
    expect(bestFit(fake([], 4))).toEqual({ size: MIN_SIZE, columns: 4 });
  });
});

describe('layoutForSize', () => {
  it('uses the fewest columns that fit', () => {
    expect(layoutForSize(16, fake([12, 18, 23]))).toEqual({ size: 16, columns: 2 });
    expect(layoutForSize(20, fake([12, 18, 23]))).toEqual({ size: 20, columns: 3 });
  });
  it('keeps the chosen size and scrolls when it does not fit', () => {
    expect(layoutForSize(30, fake([12, 18, 23], 2))).toEqual({ size: 30, columns: 2 });
  });
  it('keeps the size within limits', () => {
    expect(layoutForSize(2, fake([12])).size).toBe(MIN_SIZE);
    expect(layoutForSize(99, fake([12])).size).toBe(MAX_SIZE);
    expect(clampSize(20)).toBe(20);
  });
});
