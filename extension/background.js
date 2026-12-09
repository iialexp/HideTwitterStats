/* Background: keyboard shortcuts and "Turn on Focus when x.com opens". */
importScripts('shared/settings.js');
const S = self.VeilSettings;

const X_URL = /^https:\/\/(www\.)?(x|twitter)\.com\//;

chrome.runtime.onInstalled.addListener(async () => {
  // Write defaults once so every page reads the same values.
  await S.save({});
});

chrome.commands.onCommand.addListener(async (command) => {
  const s = await S.load();
  if (command === 'toggle-focus') await S.save({ focus: !s.focus });
  if (command === 'toggle-writing') await S.save({ writingMode: !s.writingMode });
});

/* Track open x.com tabs for this browser session. When the first one opens, turn Focus on. */
async function xTabs() {
  const { xTabs = [] } = await chrome.storage.session.get('xTabs');
  return xTabs;
}

chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  if (!info.url && info.status !== 'loading') return;
  const url = info.url || tab.url || '';
  const open = await xTabs();
  const isX = X_URL.test(url);
  const known = open.includes(tabId);
  if (isX && !known) {
    if (open.length === 0) {
      const s = await S.load();
      if (s.focusOnOpen && !s.focus) await S.save({ focus: true });
    }
    await chrome.storage.session.set({ xTabs: [...open, tabId] });
  } else if (!isX && known) {
    await chrome.storage.session.set({ xTabs: open.filter((id) => id !== tabId) });
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const open = await xTabs();
  if (open.includes(tabId)) await chrome.storage.session.set({ xTabs: open.filter((id) => id !== tabId) });
});
