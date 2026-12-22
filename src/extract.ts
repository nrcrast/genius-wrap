export interface Song {
  title: string;
  artist: string;
  /** Lyric lines grouped by stanza. Empty when the page has no lyrics. */
  stanzas: string[][];
}

const CONTAINER = '[data-lyrics-container="true"]';
const CONTAINER_FALLBACK = '[class*="Lyrics__Container"]';
const NOT_LYRICS =
  '[data-exclude-from-selection="true"], [class*="LyricsHeader__"], script, style';
const BLOCK = 'div, p';

/** A whole line like "[Chorus]". The letter keeps "[?]", Genius's mark for an unknown lyric. */
const SECTION_LABEL = /^\[[^[\]]*\p{L}[^[\]]*\]$/u;

const clean = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, ' ').trim();

function findContainers(doc: Document): Element[] {
  const primary = [...doc.querySelectorAll(CONTAINER)];
  if (primary.length > 0) return primary;
  // Skip nested matches so their text isn't read twice.
  return [...doc.querySelectorAll(CONTAINER_FALLBACK)].filter(
    (el) => !el.parentElement?.closest(CONTAINER_FALLBACK),
  );
}

function readLines(containers: Element[]): string[] {
  const lines: string[] = [];
  let current = '';
  const endLine = () => {
    lines.push(clean(current));
    current = '';
  };
  const endPartialLine = () => {
    if (clean(current)) endLine();
    else current = '';
  };

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      current += node.nodeValue ?? '';
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    if (el.matches(NOT_LYRICS)) return;
    if (el.localName === 'br') {
      endLine();
      return;
    }
    const isBlock = el.matches(BLOCK);
    if (isBlock) endPartialLine();
    el.childNodes.forEach(walk);
    if (isBlock) endPartialLine();
  };

  // Ads split the lyrics into containers mid-verse, so a container boundary
  // ends a line but never adds a blank one.
  for (const container of containers) {
    container.childNodes.forEach(walk);
    endPartialLine();
  }
  return lines;
}

function groupStanzas(lines: string[]): string[][] {
  const stanzas: string[][] = [];
  let stanza: string[] = [];
  for (const line of [...lines, '']) {
    if (line && !SECTION_LABEL.test(line)) {
      stanza.push(line);
    } else if (stanza.length > 0) {
      stanzas.push(stanza);
      stanza = [];
    }
  }
  return stanzas;
}

function readHeading(doc: Document): Pick<Song, 'title' | 'artist'> {
  const header = doc.querySelector('[data-testid="song-header"]');
  const title = clean(header?.querySelector('h1')?.textContent);
  // Later credit lists are producers, writers and so on.
  const credits = header?.querySelector('[class*="CreditList"]');
  const names = [...(credits?.querySelectorAll('a[href*="/artists/"]') ?? [])]
    .map((link) => clean(link.textContent))
    .filter(Boolean);
  const artist = [...new Set(names)].join(', ');

  // "Artist – Title Lyrics | Genius Lyrics"
  const pageTitle = clean(doc.title).replace(/\s*\|\s*Genius.*$/i, '');
  const parts = /^(.+?) – (.+?)(?: Lyrics)?$/.exec(pageTitle);
  return {
    title: title || parts?.[2] || pageTitle,
    artist: artist || parts?.[1] || '',
  };
}

export function extractSong(doc: Document): Song {
  return { ...readHeading(doc), stanzas: groupStanzas(readLines(findContainers(doc))) };
}
