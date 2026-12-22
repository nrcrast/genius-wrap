const BADGE_MS = 2000;

export function isGeniusUrl(url: string | undefined): boolean {
  if (!url || !URL.canParse(url)) return false;
  const { protocol, hostname } = new URL(url);
  return protocol === 'https:' && (hostname === 'genius.com' || hostname.endsWith('.genius.com'));
}

async function flashBadge(tabId: number, text: string): Promise<void> {
  await chrome.action.setBadgeText({ tabId, text });
  setTimeout(() => {
    chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {}); // The tab may be gone.
  }, BADGE_MS);
}

chrome.action.onClicked.addListener(async (tab) => {
  if (tab.id === undefined) return;
  try {
    if (!isGeniusUrl(tab.url)) {
      await flashBadge(tab.id, 'n/a');
      return;
    }
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['viewer.js'] });
  } catch (error) {
    console.error('Genius Wrap could not open:', error);
    await flashBadge(tab.id, '!').catch(() => {});
  }
});
