import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_SIZE, MIN_SIZE } from '../src/fit';
import { toggleViewer } from '../src/viewer';

const LYRICS = '<div data-lyrics-container="true">[Verse]<br>one<br>two<br><br>&lt;img src=x&gt;</div>';

let limit: number; // Largest size that fits.
let stored: Record<string, unknown>;
let storage: { get: ReturnType<typeof vi.fn>; set: ReturnType<typeof vi.fn> };

const measure = vi.fn(() => ({
  fits: ({ size, columns }: { size: number; columns: number }) => columns === 2 && size <= limit,
  scrollingColumns: () => 3,
}));
const run = () => toggleViewer({ css: '', measure });
const host = () => document.getElementById('genius-wrap');
const find = (selector: string) => host()!.shadowRoot!.querySelector<HTMLElement>(selector)!;
const click = (name: string) => find(`button.${name}`).click();
const size = () => parseInt(find('.lyrics').style.fontSize, 10);
const columns = () => find('.lyrics').style.columnCount;
const isDark = () => find('.viewer').classList.contains('dark');
const settle = () => new Promise((resolve) => setTimeout(resolve));
const press = (key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  document.body.dispatchEvent(event);
  return event;
};

beforeEach(() => {
  limit = 20;
  stored = {};
  storage = {
    get: vi.fn(async () => stored),
    set: vi.fn(async () => {}),
  };
  vi.stubGlobal('chrome', { storage: { local: storage } });
  vi.stubGlobal('scrollTo', vi.fn());
  document.title = 'Singer – Song Lyrics | Genius Lyrics';
  document.body.innerHTML = LYRICS;
  measure.mockClear();
});
afterEach(() => {
  globalThis.geniusWrapClose?.();
  host()?.remove();
  document.body.removeAttribute('style');
  document.documentElement.removeAttribute('style');
  Reflect.deleteProperty(document, 'fonts');
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('opening', () => {
  it('shows the heading and lyrics by stanza', () => {
    run();
    expect(find('.song').textContent).toBe('Song – Singer');
    const shown = [...host()!.shadowRoot!.querySelectorAll('.stanza')].map((stanza) =>
      [...stanza.querySelectorAll('.line')].map((line) => line.textContent),
    );
    expect(shown).toEqual([['one', 'two'], ['<img src=x>']]);
  });
  it('shows markup in lyrics as plain text', () => {
    run();
    expect(find('img')).toBeNull();
  });
  it('hides the page without removing it', () => {
    run();
    expect(document.body.style.visibility).toBe('hidden');
    expect(document.body.hasAttribute('inert')).toBe(true);
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.innerHTML).toBe(LYRICS);
  });
  it('focuses the lyrics so arrow keys scroll', () => {
    run();
    expect(host()!.shadowRoot!.activeElement).toBe(find('.lyrics'));
  });
});

describe('closing', () => {
  it.each([
    ['a second run', run],
    ['the close button', () => click('close')],
    ['Escape', () => press('Escape')],
  ])('with %s restores the page and scroll position', (_name, close) => {
    vi.stubGlobal('scrollX', 5);
    vi.stubGlobal('scrollY', 700);
    document.body.setAttribute('style', 'color: red;');
    run();
    close();
    expect(host()).toBeNull();
    expect(document.body.getAttribute('style')).toBe('color: red;');
    expect(document.body.hasAttribute('inert')).toBe(false);
    expect(document.documentElement.hasAttribute('style')).toBe(false);
    expect(window.scrollTo).toHaveBeenCalledWith({ left: 5, top: 700, behavior: 'instant' });
  });
  it('can be opened again', () => {
    run();
    run();
    run();
    expect(host()).not.toBeNull();
  });
  it('stops listening to keys and resizes', () => {
    run();
    const lyrics = find('.lyrics');
    click('close');
    limit = 30;
    window.dispatchEvent(new Event('resize'));
    expect(lyrics.style.fontSize).toBe('20px');
    expect(press('-').defaultPrevented).toBe(false);
  });
});

describe('text size', () => {
  it('starts fitted', () => {
    run();
    expect([size(), columns()]).toEqual([20, '2']);
    expect(find('.fit').getAttribute('aria-pressed')).toBe('true');
  });
  it.each([
    ['buttons', () => click('larger'), () => click('smaller'), () => click('fit')],
    ['keys', () => press('+'), () => press('-'), () => press('0')],
  ])('changes with %s', (_name, larger, smaller, fit) => {
    run();
    smaller();
    expect([size(), columns()]).toEqual([19, '2']);
    expect(find('.fit').getAttribute('aria-pressed')).toBe('false');
    larger();
    larger();
    expect([size(), columns()]).toEqual([21, '3']); // Too big, so it scrolls.
    fit();
    expect([size(), columns()]).toEqual([20, '2']);
    expect(find('.fit').getAttribute('aria-pressed')).toBe('true');
  });
  it('accepts = as an unshifted +', () => {
    run();
    press('=');
    expect(size()).toBe(21);
  });
  it('returns to the start of the lyrics when fitting', () => {
    run();
    find('.lyrics').scrollLeft = 300;
    press('0');
    expect(find('.lyrics').scrollLeft).toBe(0);
  });
  it.each([
    ['maximum', MAX_SIZE, '+', 'larger'],
    ['minimum', MIN_SIZE, '-', 'smaller'],
  ])('stops at the %s', (_name, edge, key, button) => {
    limit = edge;
    run();
    press(key);
    expect(size()).toBe(edge);
    expect((find(`button.${button}`) as HTMLButtonElement).disabled).toBe(true);
  });
  it('refits on resize while fitting', () => {
    run();
    limit = 15;
    window.dispatchEvent(new Event('resize'));
    expect(size()).toBe(15);
  });
  it('keeps a chosen size on resize but updates the columns', () => {
    run();
    press('-');
    limit = 15;
    window.dispatchEvent(new Event('resize'));
    expect([size(), columns()]).toEqual([19, '3']);
  });
  it('measures again once fonts load', async () => {
    let loaded = () => {};
    const ready = new Promise<void>((resolve) => (loaded = resolve));
    Object.defineProperty(document, 'fonts', { value: { ready }, configurable: true });
    run();
    limit = 17;
    loaded();
    await settle();
    expect(measure).toHaveBeenCalledTimes(2);
    expect(size()).toBe(17);
  });
  it('ignores fonts that load after closing', async () => {
    Object.defineProperty(document, 'fonts', { value: { ready: Promise.resolve() }, configurable: true });
    run();
    run();
    await settle();
    expect(measure).toHaveBeenCalledTimes(1);
  });
});

describe('theme', () => {
  it('follows the system until one is saved', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    run();
    await settle();
    expect(isDark()).toBe(true);
    expect(find('.theme').textContent).toBe('Light');
  });
  it('restores the saved theme', async () => {
    stored = { theme: 'dark' };
    run();
    await settle();
    expect(isDark()).toBe(true);
  });
  it.each([
    ['button', () => click('theme')],
    ['key', () => press('d')],
    ['key with caps lock', () => press('D')],
  ])('toggles and saves with the %s', async (_name, toggle) => {
    run();
    await settle();
    toggle();
    expect(isDark()).toBe(true);
    expect(storage.set).toHaveBeenLastCalledWith({ theme: 'dark' });
    toggle();
    expect(isDark()).toBe(false);
    expect(storage.set).toHaveBeenLastCalledWith({ theme: 'light' });
  });
  it('does not let a slow load undo a toggle', async () => {
    stored = { theme: 'light' };
    run();
    click('theme');
    await settle();
    expect(isDark()).toBe(true);
  });
  it('still works when storage fails', async () => {
    storage.get.mockRejectedValue(new Error('no'));
    storage.set.mockRejectedValue(new Error('no'));
    run();
    await settle();
    click('theme');
    await settle();
    expect(isDark()).toBe(true);
  });
});

describe('monospace', () => {
  const isMono = () => find('.viewer').classList.contains('mono');
  const pressed = () => find('.mono[aria-pressed]').getAttribute('aria-pressed');

  it('is off by default', async () => {
    run();
    await settle();
    expect([isMono(), pressed()]).toEqual([false, 'false']);
  });
  it.each([
    ['button', () => click('mono')],
    ['key', () => press('m')],
  ])('toggles and saves with the %s', async (_name, toggle) => {
    run();
    await settle();
    toggle();
    expect([isMono(), pressed()]).toEqual([true, 'true']);
    expect(storage.set).toHaveBeenLastCalledWith({ mono: true });
    toggle();
    expect([isMono(), pressed()]).toEqual([false, 'false']);
    expect(storage.set).toHaveBeenLastCalledWith({ mono: false });
  });
  it('measures the new font and refits', () => {
    run();
    limit = 16;
    // The font must already be applied when it is measured.
    measure.mockImplementationOnce(() => {
      expect(isMono()).toBe(true);
      return { fits: ({ size, columns }) => columns === 2 && size <= limit, scrollingColumns: () => 3 };
    });
    press('m');
    expect(measure).toHaveBeenCalledTimes(2);
    expect(size()).toBe(16);
  });
  it('keeps a chosen size', () => {
    run();
    press('-');
    limit = 16;
    press('m');
    expect([size(), columns()]).toEqual([19, '3']);
  });
  it('restores the saved setting and refits, without changing the theme', async () => {
    stored = { mono: true };
    run();
    limit = 16;
    await settle();
    expect([isMono(), size(), isDark()]).toEqual([true, 16, false]);
  });
  it('does not let a slow load undo a toggle', async () => {
    stored = { mono: true };
    run();
    press('m');
    press('m');
    await settle();
    expect(isMono()).toBe(false);
  });
  it('ignores settings that load after closing', async () => {
    stored = { mono: true };
    run();
    run();
    await settle();
    expect(measure).toHaveBeenCalledTimes(1);
  });
  it('still works when storage fails', async () => {
    storage.get.mockRejectedValue(new Error('no'));
    storage.set.mockRejectedValue(new Error('no'));
    run();
    press('m');
    await settle();
    expect(isMono()).toBe(true);
  });
});

describe('keys', () => {
  it('keeps handled keys from reaching Genius', () => {
    const onKey = vi.fn();
    document.addEventListener('keydown', onKey);
    run();
    expect(press('d').defaultPrevented).toBe(true);
    expect(onKey).not.toHaveBeenCalled();
    document.removeEventListener('keydown', onKey);
  });
  it.each([
    ['other keys', 'x', {}],
    ['object property names', 'constructor', {}],
    ['Ctrl shortcuts', '-', { ctrlKey: true }],
    ['Cmd shortcuts', '0', { metaKey: true }],
    ['Alt shortcuts', 'd', { altKey: true }],
  ])('leaves %s alone', (_name, key, init) => {
    run();
    expect(press(key, init).defaultPrevented).toBe(false);
    expect(size()).toBe(20);
    expect(isDark()).toBe(false);
  });
});

describe('mouse wheel', () => {
  const wheel = (init: WheelEventInit, scrollWidth = 2000) => {
    run();
    const lyrics = find('.lyrics');
    Object.defineProperties(lyrics, { scrollWidth: { value: scrollWidth }, clientWidth: { value: 1000 } });
    const event = new WheelEvent('wheel', { cancelable: true, ...init });
    lyrics.dispatchEvent(event);
    return { left: lyrics.scrollLeft, prevented: event.defaultPrevented };
  };
  it.each([
    ['pixels', { deltaY: 120 }, 120],
    ['lines', { deltaY: 3, deltaMode: 1 }, 120],
    ['pages', { deltaY: 1, deltaMode: 2 }, 1000],
  ])('scrolls sideways by %s', (_name, init, left) => {
    expect(wheel(init)).toEqual({ left, prevented: true });
  });
  it('does nothing when everything fits', () => {
    expect(wheel({ deltaY: 120 }, 1000)).toEqual({ left: 0, prevented: false });
  });
  it('leaves sideways swipes and pinch zoom to the browser', () => {
    expect(wheel({ deltaX: 50, deltaY: 10 }).prevented).toBe(false);
    run();
    expect(wheel({ deltaY: 120, ctrlKey: true }).prevented).toBe(false);
  });
});

describe('page without lyrics', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '<p>News</p>';
  });
  it('shows a temporary message and leaves the page alone', () => {
    run();
    expect(find('.toast').textContent).toBe('No lyrics found on this page.');
    expect(document.body.hasAttribute('style')).toBe(false);
    expect(document.body.hasAttribute('inert')).toBe(false);
    vi.runAllTimers();
    expect(host()).toBeNull();
  });
  it('shows only one message at a time', () => {
    run();
    run();
    expect(document.querySelectorAll('#genius-wrap')).toHaveLength(1);
  });
});
