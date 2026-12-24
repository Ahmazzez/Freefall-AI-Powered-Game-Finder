// Checks for free games a few times a day and shows how many are new on the toolbar icon.
import { fetchFree } from './lib/free.js';
import { arrange } from './lib/filter.js';
import { cleanSettings } from './lib/stores.js';

const EVERY_MINUTES = 240;

async function check() {
  let result;
  try { result = await fetchFree(); } catch (err) { console.warn(err.message); return; }
  const saved = await chrome.storage.local.get(['settings', 'ai', 'seen', 'told']);
  const settings = cleanSettings(saved.settings);
  await chrome.storage.local.set({ free: { at: Date.now(), ...result } });

  const { games } = arrange(result.offers, settings, saved.ai);
  const fresh = games.filter((g) => !(saved.seen ?? []).includes(g.id));
  await chrome.action.setBadgeText({ text: fresh.length ? String(fresh.length) : '' });

  // The first run would announce everything at once, so only remember what's there.
  const untold = games.filter((g) => !(saved.told ?? []).includes(g.id));
  await chrome.storage.local.set({ told: games.map((g) => g.id) });
  if (settings.notify && saved.told && untold.length) {
    const [first] = untold;
    chrome.notifications.create('free-games', {
      type: 'basic', iconUrl: 'icons/128.png',
      title: untold.length === 1 ? `${first.title} is free` : `${untold.length} new free games`,
      message: untold.length === 1 ? 'Open Freefall to claim it.' : untold.slice(0, 3).map((g) => g.title).join(', '),
    });
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.action.setBadgeBackgroundColor({ color: '#2b1240' });
  chrome.action.setBadgeTextColor?.({ color: '#ffffff' });
  chrome.alarms.create('check', { periodInMinutes: EVERY_MINUTES });
  check();
});
// Alarms can be lost when Chrome updates or restarts, so make sure one exists.
chrome.runtime.onStartup.addListener(async () => {
  if (!(await chrome.alarms.get('check'))) chrome.alarms.create('check', { periodInMinutes: EVERY_MINUTES });
  check();
});
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'check') check(); });
chrome.notifications.onClicked.addListener(() => chrome.action.openPopup?.().catch(() => {}));
