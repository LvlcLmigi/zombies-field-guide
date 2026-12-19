// Progress is kept in this browser only (localStorage), so nothing needs an account.
const KEY = 'zfg:v1';

function read() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

let data = read();
if (!data.quests) data.quests = {};

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private mode or full: keep going in memory */ }
}

export function questState(id) {
  if (!data.quests[id]) data.quests[id] = { done: {}, checked: {}, tracker: {}, cur: null, sel: null, updated: 0 };
  return data.quests[id];
}

export function touch(id) {
  questState(id).updated = Date.now();
  data.last = id;
  save();
}

export function markLast(id) {
  if (data.last !== id) { data.last = id; save(); }
}

export function resetQuest(id) {
  delete data.quests[id];
  if (data.last === id) data.last = null;
  save();
}

export function getPref(k, d) { return k in data ? data[k] : d; }
export function setPref(k, v) { data[k] = v; save(); }
export function lastQuest() { return data.last || null; }
export function anyState(id) { return data.quests[id] || null; }

// Keep tabs in step: another tab saving progress updates this one.
window.addEventListener('storage', (e) => {
  if (e.key === KEY) { data = read(); if (!data.quests) data.quests = {}; window.dispatchEvent(new Event('zfg:sync')); }
});
