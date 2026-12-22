import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { extractSong } from '../src/extract';

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');
const box = (html: string) => `<div data-lyrics-container="true">${html}</div>`;
const stanzas = (html: string) => extractSong(parse(html)).stanzas;
const fixture = readFileSync('test/fixtures/song.html', 'utf8');

describe('lyrics', () => {
  it('reads a full page, without header, ads or labels', () => {
    expect(stanzas(fixture)).toEqual([
      ['First made up line', 'Second made up line', 'Third made up line'],
      ['Before the ad', 'After the ad', 'Some partly noted words', 'Sung softly'],
      ['Last line'],
    ]);
  });
  it('joins containers in order without a blank line', () => {
    expect(stanzas(box('a<br>') + box('') + box('b<br>c'))).toEqual([['a', 'b', 'c']]);
  });
  it('ends a line at a container boundary with no trailing <br>', () => {
    expect(stanzas(box('a') + box('b'))).toEqual([['a', 'b']]);
  });
  it('keeps a stanza break that falls on a container boundary', () => {
    expect(stanzas(box('a<br><br>') + box('b'))).toEqual([['a'], ['b']]);
  });
  it('drops the lyrics header even without the exclusion attribute', () => {
    expect(stanzas(box('<div class="LyricsHeader__Container-x">Credits</div>a'))).toEqual([['a']]);
  });
  it('reads annotations covering several lines or part of one', () => {
    expect(stanzas(box('<a>a<br>b</a><br>c <a><span>d</span></a>, e'))).toEqual([['a', 'b', 'c d, e']]);
  });
  it('keeps italic and bold text', () => {
    expect(stanzas(box('<i>a</i> <b>b</b>'))).toEqual([['a b']]);
  });
  it('treats block elements as separate lines', () => {
    expect(stanzas(box('a<div>b</div>c'))).toEqual([['a', 'b', 'c']]);
  });
  it('replaces section labels with a stanza break', () => {
    expect(stanzas(box('[Verse 1: A &amp; B]<br>a<br>[<i>Chorus</i>]<br>b'))).toEqual([['a'], ['b']]);
  });
  it('keeps brackets that are not section labels', () => {
    expect(stanzas(box('a [x2]<br>[?]<br>[b] c [d]'))).toEqual([['a [x2]', '[?]', '[b] c [d]']]);
  });
  it('collapses repeated blank lines and tidies whitespace', () => {
    expect(stanzas(box('<br><br>a \n  b&nbsp;<br><br> <br><br>c<br><br>'))).toEqual([['a b'], ['c']]);
  });
  it('falls back to the class name, reading nested matches once', () => {
    const html = '<div class="Lyrics__Container-x">a<div class="Lyrics__Container-y">b</div></div>';
    expect(stanzas(html)).toEqual([['a', 'b']]);
  });
  it('is empty when there are no lyrics, or only labels', () => {
    expect(stanzas('<p>News</p>')).toEqual([]);
    expect(stanzas(box('[Instrumental]'))).toEqual([]);
  });
  it('does not modify the page', () => {
    const doc = parse(fixture);
    const before = doc.documentElement.outerHTML;
    extractSong(doc);
    expect(doc.documentElement.outerHTML).toBe(before);
  });
});

describe('title and artist', () => {
  const heading = (html: string) => {
    const { title, artist } = extractSong(parse(html));
    return { title, artist };
  };
  it('reads the song header, ignoring producers and the footer', () => {
    expect(heading(fixture)).toEqual({ title: 'Paper Boats', artist: 'Test Singer' });
  });
  it('lists each artist once', () => {
    const link = (name: string) => `<a href="/artists/${name}">${name}</a>`;
    const html = `<div data-testid="song-header"><h1>T</h1><div class="x__CreditList-y">${link('A')}${link('B')}${link('A')}</div></div>`;
    expect(heading(html).artist).toBe('A, B');
  });
  it('falls back to the page title', () => {
    expect(heading('<title>A&nbsp;B – C – D Lyrics | Genius Lyrics</title>')).toEqual({
      title: 'C – D',
      artist: 'A B',
    });
  });
  it('uses an unrecognized page title as is', () => {
    expect(heading('<title>Something</title>')).toEqual({ title: 'Something', artist: '' });
  });
});

const localPage = 'fixtures/local/maybe.html';
describe.skipIf(!existsSync(localPage))('real captured page (local only)', () => {
  it('extracts the whole song cleanly', () => {
    const song = extractSong(parse(readFileSync(localPage, 'utf8')));
    expect(song).toMatchObject({ title: 'Maybe', artist: 'Dan Reeder' });
    const lines = song.stanzas.flat();
    expect(lines.length).toBeGreaterThan(50);
    expect(lines.filter((line) => /^\[|Contributor|Lyrics$/.test(line))).toEqual([]);
  });
});
