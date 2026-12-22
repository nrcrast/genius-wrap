import { extractSong, type Song } from './extract';
import { MAX_SIZE, MIN_SIZE, bestFit, clampSize, layoutForSize, type Layout, type Measurer } from './fit';
import { applyLayout, createMeasurer } from './measure';

export interface ViewerOptions {
  css: string;
  /** Replaceable because jsdom has no layout engine. */
  measure?: (lyrics: HTMLElement) => Measurer;
}

type Theme = 'light' | 'dark';

const MESSAGE_MS = 4000;
const WHEEL_LINE_PX = 40;

// Each click injects the script again. The extension's isolated world outlives
// each run, so this is how a second click finds the open viewer.
declare global {
  var geniusWrapClose: (() => void) | undefined;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text = '',
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function createHost(css: string, kind: 'open' | 'message', content: HTMLElement): HTMLElement {
  const host = element('div', kind);
  host.id = 'genius-wrap';
  host.attachShadow({ mode: 'open' }).append(element('style', '', css), content);
  // Outside <body>, which gets hidden while the viewer is open.
  document.documentElement.append(host);
  return host;
}

export function toggleViewer(options: ViewerOptions): void {
  if (globalThis.geniusWrapClose) {
    globalThis.geniusWrapClose();
    return;
  }
  const song = extractSong(document);
  if (song.stanzas.length === 0) showMessage(options.css, 'No lyrics found on this page.');
  else openViewer(song, options);
}

function showMessage(css: string, text: string): void {
  document.getElementById('genius-wrap')?.remove();
  const toast = element('div', 'toast', text);
  toast.setAttribute('role', 'status');
  const host = createHost(css, 'message', toast);
  setTimeout(() => host.remove(), MESSAGE_MS);
}

function hidePage(): () => void {
  const { body, documentElement: root } = document;
  const { scrollX, scrollY } = window;
  const bodyStyle = body.getAttribute('style');
  const rootStyle = root.getAttribute('style');
  const wasInert = body.hasAttribute('inert');
  body.style.setProperty('visibility', 'hidden', 'important');
  root.style.setProperty('overflow', 'hidden', 'important');
  body.setAttribute('inert', '');

  const restore = (el: HTMLElement, style: string | null) =>
    style === null ? el.removeAttribute('style') : el.setAttribute('style', style);
  return () => {
    restore(body, bodyStyle);
    restore(root, rootStyle);
    if (!wasInert) body.removeAttribute('inert');
    window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' });
  };
}

function openViewer(song: Song, { css, measure = createMeasurer }: ViewerOptions): void {
  document.getElementById('genius-wrap')?.remove();
  const events = new AbortController();
  const { signal } = events;

  const viewer = element('div', 'viewer');
  viewer.setAttribute('role', 'dialog');
  viewer.setAttribute('aria-label', `Lyrics: ${song.title}`);
  const header = element('header');
  header.append(element('div', 'song', [song.title, song.artist].filter(Boolean).join(' – ')));

  const addButton = (name: string, text: string, label: string, action: () => void) => {
    const button = element('button', name, text);
    button.type = 'button';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.addEventListener('click', action, { signal });
    header.append(button);
    return button;
  };

  const lyrics = element('div', 'lyrics');
  lyrics.tabIndex = 0;
  for (const lines of song.stanzas) {
    const stanza = element('div', 'stanza');
    stanza.append(...lines.map((line) => element('div', 'line', line)));
    lyrics.append(stanza);
  }

  // --- Text size ---
  let fitting = true;
  let layout: Layout = { size: MIN_SIZE, columns: 1 };
  let measurer: Measurer;

  const render = () => {
    layout = fitting ? bestFit(measurer) : layoutForSize(layout.size, measurer);
    applyLayout(lyrics, layout);
    smaller.disabled = layout.size <= MIN_SIZE;
    larger.disabled = layout.size >= MAX_SIZE;
    fit.setAttribute('aria-pressed', String(fitting));
  };
  const changeSize = (step: number) => {
    const size = clampSize(layout.size + step);
    if (size === layout.size) return;
    fitting = false;
    layout = { ...layout, size };
    render();
  };
  const remeasure = () => {
    measurer = measure(lyrics);
    render();
  };
  const fitToScreen = () => {
    fitting = true;
    render();
    lyrics.scrollLeft = 0;
  };

  // --- Theme ---
  let theme: Theme = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  let themeChosen = false;
  const showTheme = () => {
    viewer.classList.toggle('dark', theme === 'dark');
    themeButton.textContent = theme === 'dark' ? 'Light' : 'Dark';
  };
  const toggleTheme = () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    themeChosen = true;
    showTheme();
    chrome.storage.local.set({ theme }).catch(() => {}); // Still applies to this song.
  };

  // --- Font ---
  let mono = false;
  let monoChosen = false;
  const showFont = () => {
    viewer.classList.toggle('mono', mono);
    monoButton.setAttribute('aria-pressed', String(mono));
  };
  const toggleMono = () => {
    mono = !mono;
    monoChosen = true;
    showFont();
    remeasure(); // Every width has changed.
    chrome.storage.local.set({ mono }).catch(() => {}); // Still applies to this song.
  };

  const smaller = addButton('smaller', 'A−', 'Smaller text (-)', () => changeSize(-1));
  const larger = addButton('larger', 'A+', 'Larger text (+)', () => changeSize(1));
  const fit = addButton('fit', 'Fit', 'Fit to screen (0)', fitToScreen);
  const monoButton = addButton('mono', 'Mono', 'Monospace text (m)', toggleMono);
  const themeButton = addButton('theme', '', 'Switch light/dark (d)', toggleTheme);
  addButton('close', '✕', 'Close (Esc)', () => close());

  viewer.append(header, lyrics);
  const restorePage = hidePage();
  const host = createHost(css, 'open', viewer);

  const close = () => {
    events.abort();
    host.remove();
    restorePage();
    globalThis.geniusWrapClose = undefined;
  };
  globalThis.geniusWrapClose = close;

  const keys: Record<string, () => void> = {
    '-': () => changeSize(-1),
    '+': () => changeSize(1),
    '=': () => changeSize(1),
    '0': fitToScreen,
    d: toggleTheme,
    m: toggleMono,
    escape: close,
  };
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (!Object.hasOwn(keys, key)) return;
      event.preventDefault();
      event.stopImmediatePropagation(); // Keep Genius from acting on it too.
      keys[key]?.();
    },
    { capture: true, signal },
  );
  window.addEventListener('resize', render, { signal });
  lyrics.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      if (lyrics.scrollWidth <= lyrics.clientWidth) return;
      event.preventDefault();
      const unit =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? WHEEL_LINE_PX
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? lyrics.clientWidth
            : 1;
      lyrics.scrollLeft += event.deltaY * unit;
    },
    { passive: false, signal },
  );

  showTheme();
  showFont();
  remeasure();
  chrome.storage.local.get(['theme', 'mono']).then(
    (saved) => {
      if (signal.aborted) return;
      if (!themeChosen && (saved.theme === 'light' || saved.theme === 'dark')) {
        theme = saved.theme;
        showTheme();
      }
      if (!monoChosen && saved.mono === true) {
        mono = true;
        showFont();
        remeasure();
      }
    },
    () => {}, // Keep the defaults.
  );
  lyrics.focus({ preventScroll: true });
  document.fonts?.ready.then(() => {
    if (!signal.aborted) remeasure();
  });
}
