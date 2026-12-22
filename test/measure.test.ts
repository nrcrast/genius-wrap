import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLayout, createMeasurer } from '../src/measure';

// jsdom has no layout, so these supply the sizes a browser would report.
let lyrics: HTMLElement;
let scroll: { width: number; height: number };

beforeEach(() => {
  document.body.innerHTML = '<div><div id="lyrics" tabindex="0">text</div></div>';
  lyrics = document.getElementById('lyrics')!;
  scroll = { width: 1000, height: 500 };
  Object.defineProperties(lyrics, {
    clientWidth: { value: 1000 },
    clientHeight: { value: 500 },
    scrollWidth: { get: () => scroll.width },
    scrollHeight: { get: () => scroll.height },
  });
  // Longest word 5em, longest line 20em.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return { width: this.style.width === 'min-content' ? 500 : 2000 } as DOMRect;
  });
});
afterEach(() => vi.restoreAllMocks());

describe('createMeasurer', () => {
  it('removes its probes', () => {
    createMeasurer(lyrics);
    expect(document.querySelectorAll('div div')).toHaveLength(1);
  });
  it('applies the layout being tested', () => {
    createMeasurer(lyrics).fits({ size: 20, columns: 3 });
    expect(lyrics.style.fontSize).toBe('20px');
    expect(lyrics.style.columnCount).toBe('3');
  });
  it('accepts text with no overflow', () => {
    expect(createMeasurer(lyrics).fits({ size: 20, columns: 3 })).toBe(true);
  });
  it('rejects horizontal and vertical overflow', () => {
    const measurer = createMeasurer(lyrics);
    scroll = { width: 1001, height: 500 };
    expect(measurer.fits({ size: 20, columns: 3 })).toBe(false);
    scroll = { width: 1000, height: 501 };
    expect(measurer.fits({ size: 20, columns: 3 })).toBe(false);
  });
  it('rejects columns narrower than the longest word', () => {
    const measurer = createMeasurer(lyrics);
    // Six columns at 25px leave 125px each: exactly 5em.
    expect(measurer.fits({ size: 25, columns: 6 })).toBe(true);
    expect(measurer.fits({ size: 26, columns: 6 })).toBe(false);
  });
  it('sizes scrolling columns to the longest line, from one to six', () => {
    const measurer = createMeasurer(lyrics);
    expect(measurer.scrollingColumns(20)).toBe(2);
    expect(measurer.scrollingColumns(48)).toBe(1);
    expect(measurer.scrollingColumns(1)).toBe(6);
  });
});

it('applyLayout sets the font size and columns', () => {
  applyLayout(lyrics, { size: 14, columns: 2 });
  expect([lyrics.style.fontSize, lyrics.style.columnCount]).toEqual(['14px', '2']);
});
