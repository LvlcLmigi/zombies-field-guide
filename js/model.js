// Turns a quest file into a graph: each step knows its track and what must be done first.
import { DATA } from './data.js';
import { questState } from './store.js';

let cache = {};
export function clearCache() { cache = {}; }

export function getQuest(id) {
  if (cache[id]) return cache[id];
  const q = DATA.quests[id];
  if (!q) return null;
  const lastInTrack = {};
  const steps = (q.steps || []).map((s, i) => {
    const track = s.track || 'main';
    const after = s.after || (lastInTrack[track] ? [lastInTrack[track]] : []);
    lastInTrack[track] = s.id;
    return { ...s, track, after, index: i, actions: s.actions || [], images: s.images || [] };
  });
  const byId = Object.fromEntries(steps.map((s) => [s.id, s]));
  const tracks = q.tracks && q.tracks.length ? q.tracks : [{ id: 'main', name: q.quest || 'Main quest' }];
  const branching = tracks.length > 1;
  cache[id] = { ...q, steps, byId, tracks, branching };
  return cache[id];
}

export function status(q, step) {
  const st = questState(q.id);
  if (st.done[step.id]) return 'done';
  return step.after.every((a) => st.done[a]) ? 'open' : 'locked';
}

export function openSteps(q) {
  return q.steps.filter((s) => status(q, s) === 'open');
}

export function doneCount(q) {
  const st = questState(q.id);
  return q.steps.filter((s) => st.done[s.id]).length;
}

// The step the quest view shows: the saved one, else the first open step.
export function currentStep(q) {
  const st = questState(q.id);
  if (st.cur && q.byId[st.cur]) return q.byId[st.cur];
  return openSteps(q)[0] || q.steps[q.steps.length - 1];
}

// After marking a step done: the next open step after it in the list, else the first open one.
export function nextOpen(q, from) {
  const open = openSteps(q);
  return open.find((s) => s.index > from.index) || open[0] || null;
}

export function stepsInTrack(q, trackId) {
  return q.steps.filter((s) => s.track === trackId);
}

export function trackName(q, trackId) {
  const t = q.tracks.find((x) => x.id === trackId);
  return t ? t.name : trackId;
}
