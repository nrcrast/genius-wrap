import { MAX_COLUMNS, type Layout, type Measurer } from './fit';

/** Keep in step with column-gap in viewer.css. */
export const GAP_EM = 2;

const PROBE_SIZE = 100;

export function applyLayout(lyrics: HTMLElement, { size, columns }: Layout): void {
  lyrics.style.fontSize = `${size}px`;
  lyrics.style.columnCount = String(columns);
}

/** Text widths scale with font size, so measure once and express them in em. */
function widthInEm(lyrics: HTMLElement, width: 'min-content' | 'max-content'): number {
  const probe = lyrics.cloneNode(true) as HTMLElement;
  probe.removeAttribute('tabindex');
  probe.style.cssText =
    `position:absolute;visibility:hidden;flex:none;height:auto;columns:auto;` +
    `overflow:visible;overflow-wrap:normal;font-size:${PROBE_SIZE}px;width:${width}`;
  lyrics.parentElement?.append(probe);
  const em = probe.getBoundingClientRect().width / PROBE_SIZE;
  probe.remove();
  return em;
}

export function createMeasurer(lyrics: HTMLElement): Measurer {
  // Both widths already include the hanging indent, which is line padding.
  const longestWord = widthInEm(lyrics, 'min-content');
  const longestLine = widthInEm(lyrics, 'max-content');
  return {
    fits(layout) {
      applyLayout(lyrics, layout);
      const { size, columns } = layout;
      const columnWidth = (lyrics.clientWidth - GAP_EM * size * (columns - 1)) / columns;
      return (
        longestWord * size <= columnWidth &&
        lyrics.scrollWidth <= lyrics.clientWidth &&
        lyrics.scrollHeight <= lyrics.clientHeight
      );
    },
    scrollingColumns(size) {
      const columns = Math.floor(
        (lyrics.clientWidth + GAP_EM * size) / ((longestLine + GAP_EM) * size),
      );
      return Math.min(MAX_COLUMNS, Math.max(1, columns || 1));
    },
  };
}
