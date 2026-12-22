import { afterEach, beforeEach, expect, it, vi } from 'vitest';

type Tab = { id?: number; url?: string };
let onClick: (tab: Tab) => Promise<void>;
let isGeniusUrl: (url: string | undefined) => boolean;
const executeScript = vi.fn();
const setBadgeText = vi.fn();

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  executeScript.mockReset().mockResolvedValue([]);
  setBadgeText.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal('chrome', {
    action: { onClicked: { addListener: (fn: typeof onClick) => (onClick = fn) }, setBadgeText },
    scripting: { executeScript },
  });
  ({ isGeniusUrl } = await import('../src/background'));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each([
  ['https://genius.com/A-song-lyrics', true],
  ['https://www.genius.com/A-song-lyrics', true],
  ['http://genius.com/', false],
  ['https://notgenius.com/', false],
  ['https://genius.com.example.org/', false],
  ['https://www.google.com/search?q=genius.com', false],
  ['not a url', false],
  ['', false],
  [undefined, false],
])('isGeniusUrl(%s) is %s', (url, expected) => expect(isGeniusUrl(url)).toBe(expected));

it('opens the viewer on Genius', async () => {
  await onClick({ id: 7, url: 'https://genius.com/A-song-lyrics' });
  expect(executeScript).toHaveBeenCalledWith({ target: { tabId: 7 }, files: ['viewer.js'] });
  expect(setBadgeText).not.toHaveBeenCalled();
});

it.each(['https://example.com/', undefined])('briefly shows a badge on %s', async (url) => {
  await onClick({ id: 7, url });
  expect(executeScript).not.toHaveBeenCalled();
  expect(setBadgeText).toHaveBeenLastCalledWith({ tabId: 7, text: 'n/a' });
  vi.runAllTimers();
  expect(setBadgeText).toHaveBeenLastCalledWith({ tabId: 7, text: '' });
});

it('shows an error badge when injection fails', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  executeScript.mockRejectedValue(new Error('blocked'));
  await onClick({ id: 7, url: 'https://genius.com/A-song-lyrics' });
  expect(setBadgeText).toHaveBeenLastCalledWith({ tabId: 7, text: '!' });
  expect(log).toHaveBeenCalled();
});

it('survives the tab closing', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  setBadgeText.mockRejectedValue(new Error('No tab'));
  await expect(onClick({ id: 7, url: 'https://example.com/' })).resolves.toBeUndefined();
});

it('ignores a tab without an id', async () => {
  await onClick({ url: 'https://genius.com/' });
  expect(executeScript).not.toHaveBeenCalled();
});
