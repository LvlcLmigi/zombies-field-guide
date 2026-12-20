import { DATA, loadData, isPreview } from './data.js';
import { applyTheme } from './theme.js';
import { questState, touch, markLast, resetQuest, getPref, setPref, lastQuest, anyState } from './store.js';
import { clearCache, getQuest, status, openSteps, doneCount, currentStep, nextOpen, stepsInTrack, trackName } from './model.js';
import { GLYPHS } from './glyphs.js';

const $app = document.getElementById('app');
const $bar = document.getElementById('bar');
const $keys = document.getElementById('keys');
const $overlay = document.getElementById('overlay');

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => (n < 10 ? '0' : '') + n;
const CHECK = (c = 'var(--blue)', s = 16) => `<svg class="check" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.6" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>`;
const LOCK = '<svg class="check" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const SEARCH_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
const glyphSvg = (d, s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${esc(d)}"/></svg>`;
const OWNERS = ['Anyone', 'P1', 'P2', 'P3', 'P4'];

let route = {};
const games = () => (DATA.site && DATA.site.games) || [];
const siteTitle = () => (DATA.site && DATA.site.title) || 'Zombies Field Guide';
let overlay = null; // { kind: 'search' | 'map' | 'shot', ... }

// ---------- routing ----------
function parse() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'q' && DATA.quests[parts[1]]) {
    const q = getQuest(parts[1]);
    if (parts[2] === 'map' && q.branching) return { view: 'qmap', q };
    if (parts[2] === 's' && q.byId[parts[3]]) {
      questState(q.id).cur = parts[3];
      return { view: 'quest', q };
    }
    return { view: 'quest', q };
  }
  return { view: 'library', game: parts[0] === 'g' ? parts[1] : null };
}
const go = (hash) => { if (location.hash === hash) render(); else location.hash = hash; };
const stepHash = (q, s) => `#/q/${q.id}/s/${s.id}`;

// ---------- top bar and key strip ----------
function barHtml() {
  let mid = '';
  let right = `<button type="button" class="btn search" data-act="search" aria-label="Search">${SEARCH_ICON}<span class="hide-sm">Search</span> <kbd>/</kbd></button>`;
  if (route.view !== 'library') {
    const q = route.q;
    const game = games().find((g) => g.id === q.game);
    const st = questState(q.id);
    const cur = currentStep(q);
    const ticks = q.steps.map((s) => `<i class="${st.done[s.id] ? 'done' : (s.id === cur.id && route.view === 'quest' ? 'cur' : '')}"></i>`).join('');
    mid = `<nav class="crumbs" aria-label="Breadcrumb"><a href="#/g/${esc(q.game)}">${esc(game ? game.name : q.game)}</a><span aria-hidden="true">/</span><b>${esc(q.map)}</b></nav>
      <div class="ticks" aria-label="${doneCount(q)} of ${q.steps.length} steps done"><div class="ticks-row" aria-hidden="true">${ticks}</div><span class="mono label">${doneCount(q)}/${q.steps.length}</span></div>`;
    if (q.branching) {
      right += `<a class="btn ${route.view === 'qmap' ? 'on' : ''}" href="#/q/${q.id}/map">Quest map <kbd>Q</kbd></a>`;
    }
    const glance = getPref('glance', false);
    right += `<button type="button" class="btn ${glance ? 'on' : ''}" data-act="glance" aria-pressed="${glance}">Glance <kbd>G</kbd></button>`;
  } else {
    mid = '<span class="spacer"></span>';
  }
  return `<a class="brand" href="#/">${esc(siteTitle())}</a>${mid}${right}`;
}

function keysHtml() {
  const k = (keys, label) => `<span>${keys.map((x) => `<kbd>${x}</kbd>`).join(' ')} ${label}</span>`;
  if (route.view === 'library') return [k(['Enter'], 'resume'), k(['1', '9'], 'open map'), k(['/'], 'search')].join('');
  if (route.view === 'qmap') return [k(['A', 'D'], 'open now'), k(['Enter'], 'open step'), k(['Q'], 'step view'), k(['/'], 'search'), k(['Esc'], 'maps')].join('');
  const parts = [k(['J', 'K'], 'step'), k(['Space'], 'done'), k(['X'], 'tick'), k(['1', '9'], 'jump'), k(['M'], 'map'), k(['G'], 'glance')];
  if (route.q.branching) parts.push(k(['Q'], 'quest map'));
  parts.push(k(['/'], 'search'), k(['Esc'], 'maps'));
  return parts.join('');
}

// ---------- library ----------
function progressText(q) {
  const st = anyState(q.id);
  if (!st || !Object.keys(st.done).length) return ['Not started', 'prog-none'];
  const n = doneCount(q);
  if (n === q.steps.length) return ['Completed', 'prog-done'];
  return [`${n} of ${q.steps.length} done`, 'prog-active'];
}

function libraryHtml() {
  const lastId = lastQuest();
  let resume = '';
  if (lastId && DATA.quests[lastId]) {
    const q = getQuest(lastId);
    const cur = currentStep(q);
    if (doneCount(q) < q.steps.length) {
      const art = q.art ? ` style="background-image:url('${esc(q.art)}')"` : '';
      resume = `<a class="resume" href="${stepHash(q, cur)}" data-resume>
        <span class="art"${art} aria-hidden="true"></span>
        <span class="body">
          <span class="head num">${pad(cur.index + 1)}</span>
          <span style="flex:1; min-width:200px"><span class="head title" style="display:block">${q.branching ? esc(trackName(q, cur.track)) + ': ' : ''}${esc(cur.title)}</span>
          <span class="meta"><span>${esc(q.map)}</span><span class="mono">${doneCount(q)}/${q.steps.length}</span></span></span>
          <span class="btn primary big">Resume <kbd>Enter</kbd></span>
        </span></a>`;
    }
  }
  if (!games().length) {
    return `<div class="lib">${resume}<div class="empty-state"><h1 class="head">No guides yet</h1><p>Guides added on the admin page show up here.</p></div></div>`;
  }
  const gid = route.game && games().some((g) => g.id === route.game) ? route.game : getPref('game', (lastId && DATA.quests[lastId] && DATA.quests[lastId].game) || games()[0].id);
  const game = games().find((g) => g.id === gid) || games()[0];
  const tabs = games().map((g) => `<a class="btn ${g.id === game.id ? 'on' : ''}" href="#/g/${g.id}" role="tab" aria-selected="${g.id === game.id}">${esc(g.name)}</a>`).join('');
  const rows = game.maps.map((m, i) => {
    const q = m.quest && DATA.quests[m.quest] ? getQuest(m.quest) : null;
    const art = (q && q.art) || m.art;
    const thumb = `<span class="thumb-img"${art ? ` style="background-image:url('${esc(art)}')"` : ''} aria-hidden="true"></span>`;
    let name, length, prog;
    if (q) {
      const [t, c] = progressText(q);
      name = `<a class="map-link" href="#/q/${q.id}" data-num="${i + 1}">${esc(m.name)}</a>${q.draft ? '<span class="draft">Draft</span>' : ''}`;
      length = q.branching ? `${q.tracks.length - 1} tracks, ${q.steps.length} steps` : `${q.steps.length} steps`;
      prog = `<span class="${c}">${t}</span>`;
    } else {
      name = `<span class="map-name soon">${esc(m.name)}</span>`;
      length = '<span class="prog-none">Guide coming</span>';
      prog = '';
    }
    return `<tr><td class="n">${i + 1}</td><td class="thumb">${thumb}</td><td>${name}</td><td>${esc(m.ww || '')}</td><td>${length}</td><td>${prog}</td></tr>`;
  }).join('');
  const logo = game.logo ? `<img class="logo" src="${esc(game.logo)}" alt="${esc(game.name)}">` : `<h1 class="head logo-text" style="margin:0">${esc(game.name)}</h1>`;
  return `<div class="lib">${resume}
    <section style="display:flex; flex-direction:column; gap:16px">
      <div class="lib-top">${logo}<div class="tabs" role="tablist" aria-label="Game">${tabs}</div></div>
      <div class="table-box"><table>
        <thead><tr><th scope="col">#</th><th scope="col"><span class="skip">Art</span></th><th scope="col">Map</th><th scope="col">Wonder weapon</th><th scope="col">Quest</th><th scope="col">You</th></tr></thead>
        <tbody>${rows}</tbody></table></div>
    </section></div>`;
}

// ---------- quest view ----------
function railHtml(q, cur) {
  const st = questState(q.id);
  const item = (s) => {
    const stt = status(q, s);
    const cls = [stt === 'done' ? 'done' : '', stt === 'locked' ? 'locked' : '', s.id === cur.id ? 'cur' : ''].join(' ');
    const mark = stt === 'done' ? CHECK() : (stt === 'locked' ? LOCK : '');
    return `<li><button type="button" class="${cls}" data-step="${s.id}" ${s.id === cur.id ? 'aria-current="step"' : ''}>
      <span class="n">${pad(s.index + 1)}</span><span class="t">${esc(s.title)}</span>${s.timer ? `<span class="timer">${esc(s.timer)}</span>` : ''}${mark}</button></li>`;
  };
  if (!q.branching) return `<nav class="rail" aria-label="Steps"><ol>${q.steps.map(item).join('')}</ol></nav>`;
  return `<nav class="rail" aria-label="Steps">${q.tracks.map((t) => {
    const ss = stepsInTrack(q, t.id);
    const owner = (st.tracker.owners || {})[t.id];
    return `<h3>${esc(t.name)}${owner ? ` <span class="mono label" style="font-family:var(--mono);font-size:12px">${esc(OWNERS[owner])}</span>` : ''}</h3><ol>${ss.map(item).join('')}</ol>`;
  }).join('')}</nav>`;
}

function trackerHtml(q) {
  const st = questState(q.id);
  const v = st.tracker;
  const fields = (q.tracker || []).map((f) => {
    const val = v[f.id];
    if (f.type === 'choice') {
      return `<div class="field"><span class="label">${esc(f.label)}</span><div class="chips">${f.options.map((o) =>
        `<button type="button" class="chip ${val === o ? 'on' : ''}" aria-pressed="${val === o}" data-tk="${f.id}" data-val="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>`;
    }
    if (f.type === 'multi') {
      const on = val || [];
      return `<div class="field"><span class="label">${esc(f.label)} <span class="mono" style="color:var(--ink-2)">${on.length}/${f.max || f.options.length}</span></span><div class="chips col">${f.options.map((o) =>
        `<button type="button" class="chip ${on.includes(o) ? 'on' : ''}" aria-pressed="${on.includes(o)}" data-tk="${f.id}" data-multi="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>`;
    }
    if (f.type === 'digits') {
      const d = val || [];
      return `<div class="field"><span class="label">${esc(f.label)}</span><div class="digits">${Array.from({ length: f.count }, (_, i) =>
        `<input type="text" inputmode="numeric" maxlength="1" aria-label="${esc((f.names || [])[i] || 'Digit ' + (i + 1))}" value="${esc(d[i] || '')}" data-tk="${f.id}" data-i="${i}">`).join('')}</div></div>`;
    }
    if (f.type === 'text') {
      return `<div class="field"><label class="label" for="tk-${f.id}">${esc(f.label)}</label><input id="tk-${f.id}" class="text-in" type="text" value="${esc(val || '')}" data-tk="${f.id}"></div>`;
    }
    if (f.type === 'symbols') {
      const set = f.glyphs || GLYPHS.map((d) => ({ d }));
      const picked = val || [];
      const draw = (g, s) => (g.src ? `<img src="${esc(g.src)}" alt="">` : glyphSvg(g.d, s));
      const slots = Array.from({ length: f.count }, (_, i) => {
        const g = set[picked[i]];
        return `<button type="button" class="symslot" data-tk="${f.id}" data-clear="${i}" aria-label="Slot ${i + 1}${g ? ', clear' : ', empty'}">${g ? draw(g, 34) : '<span class="label">' + (i + 1) + '</span>'}</button>`;
      }).join('');
      const grid = set.map((g, i) => `<button type="button" class="glyph" data-tk="${f.id}" data-glyph="${i}" aria-label="${esc(g.name || 'Symbol ' + (i + 1))}">${draw(g, 22)}</button>`).join('');
      return `<div class="field"><span class="label">${esc(f.label)}</span><div class="symslots">${slots}</div><div class="glyphs">${grid}</div></div>`;
    }
    if (f.type === 'owners') {
      const o = val || {};
      return `<div class="field"><span class="label">${esc(f.label)}</span><div class="chips col">${f.tracks.map((t) =>
        `<button type="button" class="chip" data-tk="${f.id}" data-owner="${t}"><span style="display:flex;justify-content:space-between;gap:12px"><span>${esc(trackName(q, t))}</span><span class="mono">${OWNERS[o[t] || 0]}</span></span></button>`).join('')}</div></div>`;
    }
    return '';
  }).join('');
  return fields;
}

function pinsHtml(q, step) {
  const st = questState(q.id);
  return step.actions.map((a, j) => (a.pin ? `<span class="pin ${st.checked[step.id + ':' + j] ? 'on' : ''}" style="left:${+a.pin[0]}%;top:${+a.pin[1]}%">${pinNumber(step, j)}</span>` : '')).join('');
}
function pinNumber(step, j) { return step.actions.slice(0, j + 1).filter((a) => a.pin).length; }

function minimapHtml(q, step) {
  const img = q.mapImage ? `<img src="${esc(q.mapImage)}" alt="">` : '<span class="empty">No map image for this guide yet</span>';
  return `<div class="field"><div class="field-top"><span class="label">Map</span><button type="button" class="btn" style="height:32px;font-size:13px" data-act="map">Full map <kbd>M</kbd></button></div>
    <button type="button" class="minimap" data-act="map" aria-label="Open the full map">${img}${pinsHtml(q, step)}</button></div>`;
}

function actionsHtml(q, step) {
  const st = questState(q.id);
  const rows = step.actions.map((a, j) => {
    const on = !!st.checked[step.id + ':' + j];
    return `<li><button type="button" class="act ${on ? 'on' : ''}" aria-pressed="${on}" data-tick="${j}">
      <span class="box">${on ? CHECK('#131312', 14) : ''}</span>
      <span class="where">${a.pin ? `<span class="pin-n">${pinNumber(step, j)}</span>` : ''}${esc(a.where)}</span>
      <span class="what">${esc(a.text)}</span></button></li>`;
  }).join('');
  const tip = step.tip ? `<li class="tip"><span></span><span class="where">Or skip it</span><span class="what">${esc(step.tip)}</span></li>` : '';
  return `<ol class="actions">${rows}${tip}</ol>`;
}

function shotsHtml(step) {
  if (!step.images.length) return '';
  return `<div class="shots">${step.images.map((im, i) => `<figure><img src="${esc(im.src)}" alt="${esc(im.caption || '')}" data-shot="${i}" loading="lazy">${im.caption ? `<figcaption>${esc(im.caption)}</figcaption>` : ''}</figure>`).join('')}</div>`;
}

function lockedHtml(q, step) {
  if (status(q, step) !== 'locked') return '';
  const need = step.after.filter((a) => !questState(q.id).done[a]).map((a) => q.byId[a]);
  return `<p class="locked-note">Locked until ${need.map((s) => `<b>${esc(q.branching ? trackName(q, s.track) + ': ' : '')}${esc(s.title)}</b>`).join(', ')} ${need.length > 1 ? 'are' : 'is'} done. You can still read ahead, or mark it done if you already did it.</p>`;
}

function questHtml(q) {
  const cur = currentStep(q);
  const st = questState(q.id);
  const done = !!st.done[cur.id];
  const stt = status(q, cur);
  const trackLabel = q.branching ? `<span class="pill-state">${esc(trackName(q, cur.track))}</span>` : '';
  const stage = `<main class="stage" aria-live="polite">
    <div class="step-head"><span class="head num">${pad(cur.index + 1)}</span><h1 class="head">${esc(cur.title)}</h1>
      ${cur.timer ? `<span class="pill-timer">${esc(cur.timer)}</span>` : ''}${trackLabel}${q.draft ? '<span class="draft">Draft guide</span>' : ''}</div>
    ${lockedHtml(q, cur)}
    ${actionsHtml(q, cur)}
    ${shotsHtml(cur)}
    <div class="nav-row">
      <button type="button" class="btn big" data-act="prev"><kbd>K</kbd> Back</button>
      <button type="button" class="btn big primary" data-act="done">${done ? 'Undo done' : 'Done'} <kbd>Space</kbd></button>
      <button type="button" class="btn big" data-act="next">Next <kbd>J</kbd></button>
    </div></main>`;
  const sources = (q.sources || []).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join(', ');
  const side = `<aside class="side" aria-label="This run">
    ${minimapHtml(q, cur)}
    ${trackerHtml(q)}
    <div class="side-foot">${sources ? `<span class="label">Sources: ${sources}</span>` : ''}<button type="button" class="link-btn" data-act="reset">Reset progress</button></div>
  </aside>`;
  return `<div class="quest">${railHtml(q, cur)}${stage}${side}</div>`;
}

// ---------- glance ----------
function glanceHtml(q) {
  const cur = currentStep(q);
  const st = questState(q.id);
  const rows = cur.actions.map((a, j) => `<li class="${st.checked[cur.id + ':' + j] ? 'on' : ''}"><div class="where">${esc(a.where)}</div><div class="what">${esc(a.text)}</div></li>`).join('');
  const tip = cur.tip ? `<li><div class="where" style="color:var(--blue)">Or skip it</div><div class="what" style="color:var(--ink-2)">${esc(cur.tip)}</div></li>` : '';
  return `<main class="glance" aria-live="polite">
    <div><span class="head num">${pad(cur.index + 1)}</span>${cur.timer ? ` <span class="pill-timer">${esc(cur.timer)}</span>` : ''}
    <h1 class="head">${esc(cur.title)}</h1>${q.branching ? `<div class="label" style="font-size:18px;margin-top:6px">${esc(trackName(q, cur.track))}</div>` : ''}</div>
    <ol>${rows}${tip}</ol>
    <div class="nav-row" style="margin-top:auto">
      <button type="button" class="btn" data-act="prev"><kbd>K</kbd> Back</button>
      <button type="button" class="btn primary" data-act="done">${st.done[cur.id] ? 'Undo done' : 'Done, next'} <kbd>Space</kbd></button>
    </div></main>`;
}

// ---------- quest map ----------
function qmapHtml(q) {
  const st = questState(q.id);
  const open = openSteps(q).filter((s) => s.track !== 'main' || true);
  const openItems = open.slice(0, 4).map((s, i) => `<button type="button" class="open-item" data-sel="${s.id}" data-open-key="${i}">
    <span class="k">${'ABCD'[i]}</span><span class="tr">${esc(trackName(q, s.track))}</span><span class="st">${esc(s.title)}</span></button>`).join('');
  if (!st.sel || !q.byId[st.sel]) st.sel = (open[0] || q.steps[0]).id;
  const sel = q.byId[st.sel];
  const node = (s) => {
    const stt = status(q, s);
    return `<button type="button" class="node ${stt} ${s.id === sel.id ? 'sel' : ''}" data-sel="${s.id}" aria-pressed="${s.id === sel.id}">${stt === 'done' ? CHECK() : (stt === 'locked' ? LOCK : '')}<span>${esc(s.title)}</span></button>`;
  };
  const owners = st.tracker.owners || {};
  const ownerTracker = (q.tracker || []).find((f) => f.type === 'owners');
  const lanes = q.tracks.filter((t) => t.id !== 'main').map((t) => {
    const ss = stepsInTrack(q, t.id);
    const canOwn = ownerTracker && ownerTracker.tracks.includes(t.id);
    return `<div class="lane"><span class="lane-name"><span class="head">${esc(t.name)}</span>${canOwn ? `<button type="button" class="owner" data-tk="owners" data-owner="${t.id}" aria-label="${esc(t.name)}: ${OWNERS[owners[t.id] || 0]}">${OWNERS[owners[t.id] || 0]}</button>` : ''}</span>
      <div class="lane-steps" style="grid-template-columns:repeat(${ss.length}, minmax(0, 1fr))">${ss.map(node).join('')}</div>
      <span class="lane-count">${ss.filter((s) => st.done[s.id]).length}/${ss.length}</span></div>`;
  }).join('');
  const selStt = status(q, sel);
  const detail = `<div class="detail"><div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:14px"><span class="head">${esc(trackName(q, sel.track))}: ${esc(sel.title)}</span>
    <span style="color:${selStt === 'open' ? 'var(--amber)' : selStt === 'done' ? 'var(--blue)' : 'var(--muted)'}">${selStt === 'open' ? 'Open now' : selStt === 'done' ? 'Done' : 'Locked'}</span></div>
    <ul>${sel.actions.map((a) => `<li><b style="color:var(--amber);font-weight:600">${esc(a.where)}:</b> ${esc(a.text)}</li>`).join('')}</ul>
    <a class="btn primary" style="align-self:flex-start" href="${stepHash(q, sel)}" data-open-step>Open step <kbd>Enter</kbd></a></div>`;
  const main = stepsInTrack(q, 'main');
  const gate = q.gate ? `<div class="gate"><span>${esc(q.gate.label)}</span><b>${q.gate.needs.filter((id) => st.done[id]).length}/${q.gate.needs.length}</b></div>` : '';
  const chain = `<aside class="mainline" aria-label="${esc(trackName(q, 'main'))}">${gate}<ol class="chain">${main.map((s) => {
    const stt = status(q, s);
    return `<li class="${stt}"><span class="rule" aria-hidden="true"><span class="dot"></span><span class="line"></span></span>
      <button type="button" data-sel="${s.id}"><span class="head">${esc(s.title)}</span><span class="sub">${stt === 'locked' ? 'Locked' : stt === 'done' ? 'Done' : 'Open now'}</span></button></li>`;
  }).join('')}</ol></aside>`;
  return `<section class="openbar" aria-label="Open now"><span class="head">Open now</span>${openItems || '<span class="label">Nothing open. The quest is complete.</span>'}${q.draft ? '<span class="draft">Draft guide</span>' : ''}</section>
    <div class="qmap"><div class="lanes">${lanes}${detail}</div>${chain}</div>`;
}

// ---------- overlays ----------
function searchIndex() {
  const out = [];
  for (const id of Object.keys(DATA.quests)) {
    const q = getQuest(id);
    out.push({ title: q.map, sub: `${q.quest}, start`, href: `#/q/${q.id}`, text: `${q.map} ${q.quest} ${q.ww || ''}`.toLowerCase() });
    for (const s of q.steps) {
      out.push({ title: `${q.map}: ${s.title}`, sub: s.actions.map((a) => a.where).join(', '), href: stepHash(q, s),
        text: `${q.map} ${s.title} ${trackName(q, s.track)} ${s.actions.map((a) => a.where + ' ' + a.text).join(' ')}`.toLowerCase() });
    }
  }
  return out;
}

function renderOverlay() {
  if (!overlay) { $overlay.hidden = true; $overlay.innerHTML = ''; return; }
  $overlay.hidden = false;
  const close = '<button type="button" class="btn overlay-close" data-act="close">Close <kbd>Esc</kbd></button>';
  if (overlay.kind === 'search') {
    $overlay.innerHTML = `${close}<div class="sheet" role="dialog" aria-label="Search"><input type="search" id="search-in" placeholder="Search maps, steps, locations" autocomplete="off" value="${esc(overlay.term || '')}"><ul class="results" id="search-out"></ul></div>`;
    const input = document.getElementById('search-in');
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
    drawResults();
  } else if (overlay.kind === 'map') {
    const q = route.q;
    const cur = currentStep(q);
    $overlay.innerHTML = `${close}<div class="bigmap" role="dialog" aria-label="Map">${q.mapImage ? `<img src="${esc(q.mapImage)}" alt="${esc(q.map)} map">` : '<span class="empty" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--faint)">No map image for this guide yet</span>'}${pinsHtml(q, cur)}</div>`;
  } else if (overlay.kind === 'shot') {
    $overlay.innerHTML = `${close}<img class="shot-big" src="${esc(overlay.src)}" alt="${esc(overlay.alt || '')}">`;
  }
}

function drawResults() {
  const out = document.getElementById('search-out');
  if (!out) return;
  const term = (overlay.term || '').trim().toLowerCase();
  const words = term.split(/\s+/).filter(Boolean);
  const hits = words.length ? searchIndex().filter((r) => words.every((w) => r.text.includes(w))).slice(0, 30) : [];
  overlay.hits = hits;
  overlay.idx = Math.min(overlay.idx || 0, Math.max(0, hits.length - 1));
  out.innerHTML = hits.length
    ? hits.map((h, i) => `<li><a href="${esc(h.href)}" class="${i === overlay.idx ? 'sel' : ''}" data-close>${esc(h.title)}<span class="r-sub">${esc(h.sub)}</span></a></li>`).join('')
    : `<li class="none">${words.length ? 'No matches.' : 'Type to search every guide.'}</li>`;
}

// ---------- actions ----------
function setCur(q, step) {
  questState(q.id).cur = step.id;
  touch(q.id);
  history.replaceState(null, '', stepHash(q, step));
  render();
}

function moveStep(dir) {
  const q = route.q;
  const cur = currentStep(q);
  const n = q.steps[cur.index + dir];
  if (n) setCur(q, n);
}

function toggleDone() {
  const q = route.q;
  const cur = currentStep(q);
  const st = questState(q.id);
  if (st.done[cur.id]) {
    delete st.done[cur.id];
    touch(q.id);
    render();
    return;
  }
  st.done[cur.id] = true;
  cur.actions.forEach((_, j) => { st.checked[cur.id + ':' + j] = true; });
  const nx = nextOpen(q, cur);
  if (nx) setCur(q, nx); else { touch(q.id); render(); }
}

function tick(j) {
  const q = route.q;
  const cur = currentStep(q);
  const st = questState(q.id);
  const k = cur.id + ':' + j;
  if (st.checked[k]) delete st.checked[k]; else st.checked[k] = true;
  touch(q.id);
  render();
}

function tickNext() {
  const q = route.q;
  const cur = currentStep(q);
  const st = questState(q.id);
  const j = cur.actions.findIndex((_, i) => !st.checked[cur.id + ':' + i]);
  if (j >= 0) tick(j);
}

function setTracker(id, value) {
  const q = route.q;
  questState(q.id).tracker[id] = value;
  touch(q.id);
  render();
}

// ---------- render ----------
function render() {
  route = parse();
  document.body.dataset.view = route.view;
  $bar.innerHTML = barHtml();
  $keys.innerHTML = keysHtml();
  if (route.view === 'library') {
    document.title = siteTitle();
    $app.innerHTML = libraryHtml();
  } else {
    const q = route.q;
    markLast(q.id);
    if (route.view === 'qmap') {
      document.title = `${q.map} quest map | ${siteTitle()}`;
      $app.innerHTML = qmapHtml(q);
    } else {
      const cur = currentStep(q);
      document.title = `${pad(cur.index + 1)} ${cur.title} | ${q.map}`;
      $app.innerHTML = getPref('glance', false) ? glanceHtml(q) : questHtml(q);
    }
  }
  renderOverlay();
}

// clicks
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act],[data-step],[data-tick],[data-tk],[data-sel],[data-shot],[data-close]');
  if (!t) { if (e.target === $overlay) { overlay = null; renderOverlay(); } return; }
  const q = route.q;
  if (t.dataset.close !== undefined) { overlay = null; renderOverlay(); return; }
  if (t.dataset.act) {
    const a = t.dataset.act;
    if (a === 'search') { overlay = { kind: 'search' }; renderOverlay(); }
    else if (a === 'close') { overlay = null; renderOverlay(); }
    else if (a === 'glance') { setPref('glance', !getPref('glance', false)); render(); }
    else if (a === 'map') { overlay = { kind: 'map' }; renderOverlay(); }
    else if (a === 'prev') moveStep(-1);
    else if (a === 'next') moveStep(1);
    else if (a === 'done') toggleDone();
    else if (a === 'reset' && q && window.confirm(`Reset all progress for ${q.map}?`)) { resetQuest(q.id); render(); }
    return;
  }
  if (t.dataset.step) { setCur(q, q.byId[t.dataset.step]); return; }
  if (t.dataset.tick !== undefined) { tick(+t.dataset.tick); return; }
  if (t.dataset.sel) {
    questState(q.id).sel = t.dataset.sel;
    if (route.view === 'qmap') render(); else setCur(q, q.byId[t.dataset.sel]);
    return;
  }
  if (t.dataset.shot !== undefined) { overlay = { kind: 'shot', src: t.getAttribute('src'), alt: t.getAttribute('alt') }; renderOverlay(); return; }
  if (t.dataset.tk) {
    const id = t.dataset.tk;
    const v = questState(q.id).tracker[id];
    if (t.dataset.val !== undefined) setTracker(id, v === t.dataset.val ? null : t.dataset.val);
    else if (t.dataset.multi !== undefined) {
      const f = q.tracker.find((x) => x.id === id);
      let on = (v || []).slice();
      on = on.includes(t.dataset.multi) ? on.filter((x) => x !== t.dataset.multi) : on.concat(t.dataset.multi);
      if (f.max && on.length > f.max) on = on.slice(on.length - f.max);
      setTracker(id, on);
    } else if (t.dataset.glyph !== undefined) {
      const f = q.tracker.find((x) => x.id === id);
      const arr = Array.from({ length: f.count }, (_, i) => (v || [])[i] ?? null);
      const empty = arr.findIndex((x) => x === null);
      arr[empty < 0 ? f.count - 1 : empty] = +t.dataset.glyph;
      setTracker(id, arr);
    } else if (t.dataset.clear !== undefined) {
      const arr = (v || []).slice();
      arr[+t.dataset.clear] = null;
      setTracker(id, arr);
    } else if (t.dataset.owner) {
      const o = { ...(v || {}) };
      o[t.dataset.owner] = ((o[t.dataset.owner] || 0) + 1) % OWNERS.length;
      setTracker(id, o);
    }
  }
});

// typed tracker fields
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'search-in') { overlay.term = t.value; overlay.idx = 0; drawResults(); return; }
  if (!t.dataset.tk || !route.q) return;
  const st = questState(route.q.id);
  if (t.dataset.i !== undefined) {
    const d = (st.tracker[t.dataset.tk] || []).slice();
    t.value = t.value.slice(-1);
    d[+t.dataset.i] = t.value;
    st.tracker[t.dataset.tk] = d;
    touch(route.q.id);
    if (t.value) { const nx = t.parentElement.querySelectorAll('input')[+t.dataset.i + 1]; if (nx) nx.focus(); }
  } else {
    st.tracker[t.dataset.tk] = t.value;
    touch(route.q.id);
  }
});

// keyboard
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (overlay) {
    if (k === 'Escape') { e.preventDefault(); overlay = null; renderOverlay(); return; }
    if (overlay.kind === 'search') {
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        const n = (overlay.hits || []).length;
        if (n) { overlay.idx = (overlay.idx + (k === 'ArrowDown' ? 1 : n - 1)) % n; drawResults(); }
      } else if (k === 'Enter' && overlay.hits && overlay.hits[overlay.idx]) {
        e.preventDefault();
        const href = overlay.hits[overlay.idx].href;
        overlay = null;
        go(href);
      }
    }
    return;
  }
  const typing = e.target.matches('input, textarea, select, [contenteditable]');
  if (typing) { if (k === 'Escape') e.target.blur(); return; }
  const onButton = e.target.matches('button, a');

  if (k === '/') { e.preventDefault(); overlay = { kind: 'search' }; renderOverlay(); return; }
  if (route.view === 'library') {
    if (k === 'Enter' && !onButton) { const r = document.querySelector('[data-resume]'); if (r) { e.preventDefault(); location.hash = r.getAttribute('href'); } }
    else if (/^[1-9]$/.test(k)) { const a = document.querySelector(`[data-num="${k}"]`); if (a) location.hash = a.getAttribute('href'); }
    return;
  }
  const q = route.q;
  if (k === 'Escape') { go('#/'); return; }
  if ((k === 'q' || k === 'Q') && q.branching) { go(route.view === 'qmap' ? `#/q/${q.id}` : `#/q/${q.id}/map`); return; }
  if (route.view === 'qmap') {
    const i = 'abcd'.indexOf(k.toLowerCase());
    if (i >= 0) { const b = document.querySelector(`[data-open-key="${i}"]`); if (b) b.click(); return; }
    if (k === 'Enter' && !onButton) { const a = document.querySelector('[data-open-step]'); if (a) location.hash = a.getAttribute('href'); }
    return;
  }
  if (k === 'j' || k === 'J' || k === 'ArrowRight') { e.preventDefault(); moveStep(1); }
  else if (k === 'k' || k === 'K' || k === 'ArrowLeft') { e.preventDefault(); moveStep(-1); }
  else if (k === ' ' && !onButton) { e.preventDefault(); toggleDone(); }
  else if (k === 'x' || k === 'X') tickNext();
  else if (k === 'g' || k === 'G') { setPref('glance', !getPref('glance', false)); render(); }
  else if (k === 'm' || k === 'M') { overlay = { kind: 'map' }; renderOverlay(); }
  else if (/^[1-9]$/.test(k)) { const s = q.steps[+k - 1]; if (s) setCur(q, s); }
});

window.addEventListener('hashchange', () => { overlay = null; render(); window.scrollTo(0, 0); });
window.addEventListener('zfg:sync', render);

// remember the last game tab picked
window.addEventListener('hashchange', () => { const m = location.hash.match(/^#\/g\/([\w-]+)/); if (m) setPref('game', m[1]); });

async function start() {
  try {
    await loadData();
  } catch (err) {
    $app.innerHTML = '<div class="lib"><div class="empty-state"><h1 class="head">Could not load the guides</h1><p>Refresh the page to try again.</p></div></div>';
    return;
  }
  applyTheme(DATA.site.theme);
  clearCache();
  if (isPreview()) document.body.classList.add('is-preview');
  render();
}
start();
