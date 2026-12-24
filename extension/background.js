// Checks for free games a few times a day, and keeps the number on the toolbar icon equal to
// the free games you haven't seen yet.
import { fetchAnswers } from './lib/answers.js';
import { fetchFree } from './lib/free.js';
import { arrange, remember, unseen } from './lib/filter.js';
import { cleanSettings } from './lib/stores.js';

const EVERY_MINUTES = 240;
const store = chrome.storage.local;

async function current() {
  const saved = await store.get(['free', 'settings', 'ai', 'seenGames', 'toldGames']);
  const settings = cleanSettings(saved.settings);
  return { ...saved, settings, ...arrange(saved.free?.offers ?? [], settings, saved.ai) };
}

async function updateBadge() {
  const { games, settings, seenGames } = await current();
  const n = settings.badge ? unseen(games, seenGames).length : 0;
  await chrome.action.setBadgeBackgroundColor({ color: '#d1003f' });
  await chrome.action.setBadgeTextColor({ color: '#ffffff' });
  await chrome.action.setBadgeText({ text: n > 99 ? '99+' : n ? String(n) : '' });
  await chrome.action.setTitle({ title: n ? `Freefall: ${n} new free game${n === 1 ? '' : 's'}` : 'Freefall' });
}

async function check() {
  try {
    const [free, found] = await Promise.all([fetchFree(), fetchAnswers()]);
    await store.set({ free: { at: Date.now(), ...free }, ...(found && { ai: found.answers, aiUpdated: found.updated }) });
  } catch (err) { console.warn(err.message); return; }
  const { games, next, settings, toldGames } = await current();

  // Look again just after Epic's next free game starts, instead of up to four hours later.
  if (next[0]) chrome.alarms.create('next-game', { when: next[0].startsAt + 2 * 60_000 });

  // The first run would announce everything at once, so it only remembers what's there.
  const news = toldGames ? unseen(games, toldGames) : [];
  await store.set({ toldGames: remember(toldGames, games) });
  if (settings.notify && news.length) {
    const one = news.length === 1;
    chrome.notifications.create('free-games', {
      type: 'basic', iconUrl: 'icons/128.png',
      title: one ? `${news[0].title} is free` : `${news.length} new free games`,
      message: one ? 'Open Freefall to claim it.' : news.slice(0, 3).map((g) => g.title).join(', '),
    });
  }
}

async function start() {
  if (!(await chrome.alarms.get('check'))) await chrome.alarms.create('check', { periodInMinutes: EVERY_MINUTES });
  await updateBadge(); // straight away from saved offers, even with no connection
  await check();
}
chrome.runtime.onInstalled.addListener(start);
chrome.runtime.onStartup.addListener(start);
chrome.alarms.onAlarm.addListener(check);
// Opening the popup, changing a setting or finding new games all end up here.
chrome.storage.onChanged.addListener((c) => { if (c.free || c.settings || c.seenGames || c.ai) updateBadge(); });
chrome.notifications.onClicked.addListener(() => chrome.action.openPopup?.().catch(() => {}));
