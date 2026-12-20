// Admin page: edit the theme, games, maps and guides, preview them, and publish
// them to the GitHub repo that hosts the site.
import { applyTheme, DEFAULT_THEME, FONT_CHOICES } from '../js/theme.js';

const DRAFT_KEY = 'zfg:admin-draft';
const CONN_KEY = 'zfg:admin-github';
const TOKEN_SESSION_KEY = 'zfg:admin-token';
const DEFAULT_CONN = { owner: 'LvlcLmigi', repo: 'zombies-field-guide', branch: 'main' };

const $main = document.getElementById('main');
const $nav = document.getElementById('nav');
const $status = document.getElementById('status');
const $modal = document.getElementById('modal');

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
const clone = (o) => JSON.parse(JSON.stringify(o));
const pad = (n) => (n < 10 ? '0' : '') + n;

// ---------- state ----------
let site = null;          // working copy of data/site.json
let quests = {};          // working copy of data/quests/<id>.json, by id
let published = null;     // { site, quests } as last loaded or published
let uploads = {};         // path -> { file, url } images waiting to be published
let view = { section: 'guides', guide: null };
let conn = { ...DEFAULT_CONN, ...(JSON.parse(localStorage.getItem(CONN_KEY) || 'null') || {}) };

function token() {
  return sessionStorage.getItem(TOKEN_SESSION_KEY) || localStorage.getItem(TOKEN_SESSION_KEY) || '';
}

function isDirty() {
  return JSON.stringify({ site, quests }) !== JSON.stringify(published) || Object.keys(uploads).length > 0;
}

function saveDraft() {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ site, quests, savedAt: Date.now() })); } catch { /* storage full */ }
  updateStatus();
}

function updateStatus(msg, cls) {
  if (msg) { $status.textContent = msg; $status.className = 'status ' + (cls || ''); return; }
  const n = Object.keys(uploads).length;
  if (isDirty()) {
    $status.textContent = 'Unpublished changes' + (n ? `, ${n} image${n > 1 ? 's' : ''} to upload` : '');
    $status.className = 'status dirty';
  } else {
    $status.textContent = 'Everything is published';
    $status.className = 'status';
  }
  document.getElementById('brand').textContent = (site && site.title) || 'Zombies Field Guide';
}

function toast(msg, ms = 4000) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

// ---------- paths ----------
function getAt(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
}
function setAt(obj, path, value) {
  const ks = path.split('.');
  let o = obj;
  for (let i = 0; i < ks.length - 1; i++) {
    if (o[ks[i]] == null) o[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {};
    o = o[ks[i]];
  }
  o[ks[ks.length - 1]] = value;
}
const root = () => ({ site, quests });

// ---------- loading ----------
async function gh(path, opts = {}) {
  const r = await fetch(`https://api.github.com/repos/${conn.owner}/${conn.repo}${path}`, {
    ...opts,
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token()}`, 'X-GitHub-Api-Version': '2022-11-28', ...(opts.headers || {}) }
  });
  if (!r.ok) {
    let detail = '';
    try { detail = (await r.json()).message || ''; } catch { /* no body */ }
    throw new Error(`GitHub said ${r.status}${detail ? ': ' + detail : ''}`);
  }
  return r.status === 204 ? null : r.json();
}

async function ghRawJson(path) {
  const r = await fetch(`https://api.github.com/repos/${conn.owner}/${conn.repo}/contents/${path}?ref=${encodeURIComponent(conn.branch)}`, {
    headers: { Accept: 'application/vnd.github.raw+json', Authorization: `Bearer ${token()}` }, cache: 'no-store'
  });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

async function loadPublished() {
  let s;
  let fromGitHub = false;
  if (token()) {
    try { s = await ghRawJson('data/site.json'); fromGitHub = true; } catch { s = null; }
  }
  if (!s) s = await fetch('../data/site.json', { cache: 'no-cache' }).then((r) => r.json());
  const q = {};
  for (const id of s.quests || []) {
    try {
      q[id] = fromGitHub ? await ghRawJson(`data/quests/${id}.json`) : await fetch(`../data/quests/${id}.json`, { cache: 'no-cache' }).then((r) => r.json());
    } catch { /* a missing file is dropped from the list */ }
  }
  s.quests = Object.keys(q);
  s.games = s.games || [];
  s.theme = s.theme || clone(DEFAULT_THEME);
  return { site: s, quests: q };
}

async function start() {
  try {
    published = await loadPublished();
  } catch (e) {
    $main.innerHTML = `<h1 class="head">Could not load the site data</h1><p class="note">${esc(e.message)}</p>`;
    return;
  }
  site = clone(published.site);
  quests = clone(published.quests);
  let draft = null;
  try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY)); } catch { draft = null; }
  if (draft && draft.site && JSON.stringify({ site: draft.site, quests: draft.quests }) !== JSON.stringify(published)) {
    const when = draft.savedAt ? new Date(draft.savedAt).toLocaleString() : 'earlier';
    const keep = await confirmBox('Unpublished changes found', `You have changes from ${when} that were never published. Keep working on them, or start again from the live site?`, 'Keep my changes', 'Discard them');
    if (keep) { site = draft.site; quests = draft.quests || {}; } else localStorage.removeItem(DRAFT_KEY);
  }
  applyTheme(site.theme);
  render();
}

// ---------- rendering helpers ----------
function bind(path, value, kind = 'str', attrs = '') {
  return `data-path="${esc(path)}" data-kind="${kind}" ${attrs} value="${esc(value ?? '')}"`;
}
function textField(label, path, value, opts = {}) {
  const id = 'f-' + path.replace(/\W/g, '-');
  const input = opts.area
    ? `<textarea class="in" id="${id}" data-path="${esc(path)}" data-kind="str" ${opts.placeholder ? `placeholder="${esc(opts.placeholder)}"` : ''}>${esc(value ?? '')}</textarea>`
    : `<input class="in" id="${id}" type="${opts.type || 'text'}" ${bind(path, value, opts.kind || 'str')} ${opts.placeholder ? `placeholder="${esc(opts.placeholder)}"` : ''} ${opts.list ? `list="${opts.list}"` : ''}>`;
  return `<div class="f"><label for="${id}">${esc(label)}</label>${input}${opts.hint ? `<small>${esc(opts.hint)}</small>` : ''}</div>`;
}
function checkField(label, path, value) {
  return `<label class="check-row"><input type="checkbox" data-path="${esc(path)}" data-kind="bool" ${value ? 'checked' : ''}> ${esc(label)}</label>`;
}
function selectField(label, path, value, options, kind = 'str') {
  const id = 'f-' + path.replace(/\W/g, '-');
  return `<div class="f"><label for="${id}">${esc(label)}</label><select class="in" id="${id}" data-path="${esc(path)}" data-kind="${kind}">${options.map((o) => {
    const [v, t] = Array.isArray(o) ? o : [o, o];
    return `<option value="${esc(v)}" ${String(v) === String(value ?? '') ? 'selected' : ''}>${esc(t)}</option>`;
  }).join('')}</select></div>`;
}
function imgSrc(path) {
  if (!path) return '';
  if (uploads[path]) return uploads[path].url;
  return /^https?:/.test(path) ? path : '../' + path;
}
function imageField(label, path, value, folder) {
  const src = imgSrc(value);
  return `<div class="f"><span>${esc(label)}</span><div class="img-field">
    <span class="thumb-prev" ${src ? `style="background-image:url('${esc(src)}')"` : ''}></span>
    <label class="btn sm">${value ? 'Replace' : 'Upload'}<input type="file" accept="image/*" hidden data-upload="${esc(path)}" data-folder="${esc(folder)}"></label>
    ${value ? `<button type="button" class="btn sm" data-do="clearImg" data-path="${esc(path)}">Remove</button><span class="muted" style="font-size:13px">${esc(value)}</span>` : ''}
  </div></div>`;
}

// ---------- nav ----------
function renderNav() {
  const b = (sec, label, extra = '', guide = null) => {
    const on = view.section === sec && (guide === null || view.guide === guide);
    return `<button type="button" class="${extra} ${on ? 'on' : ''}" data-nav="${sec}" ${guide ? `data-guide="${esc(guide)}"` : ''}>${esc(label)}</button>`;
  };
  const guides = Object.keys(quests).map((id) => b('guide', quests[id].map || id, 'sub', id)).join('');
  $nav.innerHTML = `${b('guides', 'Guides')}${guides}${b('games', 'Games and maps')}${b('look', 'Look and feel')}${b('connect', 'GitHub connection')}`;
}

// ---------- sections ----------
function guidesHtml() {
  const ids = Object.keys(quests);
  const rows = ids.map((id) => {
    const q = quests[id];
    const g = site.games.find((x) => x.id === q.game);
    const used = site.games.some((x) => (x.maps || []).some((m) => m.quest === id));
    return `<div class="card inner"><div class="card-top">
      <span class="head" style="font-size:30px">${esc(q.map || id)}</span><span class="muted">${esc(q.quest || '')}${g ? ' · ' + esc(g.name) : ''} · ${(q.steps || []).length} steps${q.draft ? ' · Draft' : ''}${used ? '' : ' · Not on a map yet'}</span>
      <span class="grow"></span><button type="button" class="btn sm" data-nav="guide" data-guide="${esc(id)}">Edit</button></div></div>`;
  }).join('');
  return `<h1 class="head">Guides</h1>
    <p class="note">Each guide is one map's Easter Egg quest. Add steps, and each step's actions, screenshots and map pins. Then link the guide to a map under <b>Games and maps</b> so it shows up in the library.</p>
    <div class="row"><button type="button" class="btn primary" data-do="newGuide">New guide</button></div>
    <div class="list">${rows || '<p class="note">No guides yet.</p>'}</div>`;
}

function gamesHtml() {
  const guideOpts = [['', 'No guide yet'], ...Object.keys(quests).map((id) => [id, quests[id].map || id])];
  const games = site.games.map((g, gi) => {
    const maps = (g.maps || []).map((m, mi) => `<div class="card inner">
      <div class="grid3">
        ${textField('Map name', `site.games.${gi}.maps.${mi}.name`, m.name)}
        ${textField('Wonder weapon', `site.games.${gi}.maps.${mi}.ww`, m.ww)}
        ${selectField('Guide', `site.games.${gi}.maps.${mi}.quest`, m.quest || '', guideOpts, 'strnull')}
      </div>
      <div class="row">${imageField('Map art (used when the guide has none)', `site.games.${gi}.maps.${mi}.art`, m.art, 'img/maps')}<span class="spacer"></span>
        <button type="button" class="btn sm" data-do="move" data-path="site.games.${gi}.maps" data-i="${mi}" data-d="-1" aria-label="Move map up">Up</button>
        <button type="button" class="btn sm" data-do="move" data-path="site.games.${gi}.maps" data-i="${mi}" data-d="1" aria-label="Move map down">Down</button>
        <button type="button" class="btn sm danger" data-do="remove" data-path="site.games.${gi}.maps" data-i="${mi}">Remove map</button></div>
    </div>`).join('');
    return `<div class="card">
      <div class="card-top"><span class="head grow" style="font-size:34px">${esc(g.name || 'New game')}</span>
        <button type="button" class="btn sm" data-do="move" data-path="site.games" data-i="${gi}" data-d="-1">Up</button>
        <button type="button" class="btn sm" data-do="move" data-path="site.games" data-i="${gi}" data-d="1">Down</button>
        <button type="button" class="btn sm danger" data-do="remove" data-path="site.games" data-i="${gi}">Remove game</button></div>
      <div class="grid2">${textField('Game name', `site.games.${gi}.name`, g.name)}${imageField('Logo (optional)', `site.games.${gi}.logo`, g.logo, 'img/logos')}</div>
      <div class="list">${maps}</div>
      <div class="row"><button type="button" class="btn sm" data-do="addMap" data-i="${gi}">Add map</button></div>
    </div>`;
  }).join('');
  return `<h1 class="head">Games and maps</h1>
    <p class="note">Games become the tabs in the library, in this order. Maps without a guide are listed as "Guide coming".</p>
    <div class="list">${games}</div>
    <div class="row"><button type="button" class="btn primary" data-do="addGame">Add game</button></div>`;
}

function lookHtml() {
  const t = site.theme;
  const c = t.colors;
  const colorRow = (key, label, hint) => `<div class="f"><label for="c-${key}">${esc(label)}</label><div class="color-row">
    <input type="color" id="c-${key}" data-path="site.theme.colors.${key}" data-kind="color" value="${esc(c[key])}" aria-label="${esc(label)} color picker">
    <input class="in" type="text" data-path="site.theme.colors.${key}" data-kind="hex" value="${esc(c[key])}" aria-label="${esc(label)} hex value" maxlength="7"></div>${hint ? `<small>${esc(hint)}</small>` : ''}</div>`;
  const fontRow = (key, label) => `${textField(label, `site.theme.fonts.${key}`, t.fonts[key], { list: `fonts-${key}`, hint: 'Pick one or type any Google Fonts name' })}
    <datalist id="fonts-${key}">${FONT_CHOICES[key].map((f) => `<option value="${esc(f)}">`).join('')}</datalist>`;
  return `<h1 class="head">Look and feel</h1>
    <div class="card"><h2 class="head">Site</h2><div class="grid2">${textField('Site name', 'site.title', site.title)}</div></div>
    <div class="card"><h2 class="head">Colors</h2>
      <div class="swatches">
        ${colorRow('ground', 'Background')}
        ${colorRow('bar', 'Top and bottom bars')}
        ${colorRow('panel', 'Panels')}
        ${colorRow('panel2', 'Side panel')}
        ${colorRow('line', 'Borders')}
        ${colorRow('ink', 'Main text')}
        ${colorRow('ink2', 'Secondary text')}
        ${colorRow('muted', 'Labels')}
        ${colorRow('accent', 'Accent', 'Step numbers, locations, buttons')}
        ${colorRow('accentInk', 'Text on accent')}
        ${colorRow('done', 'Done and shortcuts')}
      </div>
      <div class="row"><button type="button" class="btn sm" data-do="resetColors">Reset colors to default</button></div>
    </div>
    <div class="card"><h2 class="head">Fonts</h2>
      <div class="grid3">${fontRow('head', 'Headings and numbers')}${fontRow('body', 'Body text')}${fontRow('mono', 'Keys and timers')}</div>
      <div class="grid3">${selectField('Heading letters', 'site.theme.headCase', t.headCase, [['uppercase', 'ALL CAPS'], ['none', 'As typed']])}</div>
    </div>
    <div class="card"><h2 class="head">Background</h2>
      <div class="grid3">
        ${selectField('Pattern', 'site.theme.pattern', t.pattern, [['hatch', 'Diagonal hatch and grid'], ['grid', 'Fine grid'], ['dots', 'Dots'], ['none', 'None']])}
        <div class="f"><label for="pat-k">Pattern strength</label><input id="pat-k" type="range" min="0" max="3" step="0.25" data-path="site.theme.patternStrength" data-kind="num" value="${esc(t.patternStrength)}"></div>
      </div>
    </div>
    <div class="card"><h2 class="head">Sample</h2>
      <div class="preview-strip"><span class="head" style="color:var(--amber)">04</span><span class="head">Nathan's code</span>
        <span class="where">Mess Hall</span><span>Playing card on the corkboard</span><span class="btn primary">Done <kbd>Space</kbd></span><span style="color:var(--blue)">Or skip it</span></div>
      <p class="note">This page uses your theme as you edit it. Press <b>Preview</b> to see the whole site with your changes.</p>
    </div>`;
}

function connectHtml() {
  const has = !!token();
  return `<h1 class="head">GitHub connection</h1>
    <p class="note">Publishing saves your changes straight into the site's GitHub repo, and GitHub Pages updates the live site about a minute later. For that, this page needs a GitHub token.</p>
    <div class="card">
      <ol class="note" style="padding-left:20px;margin:0">
        <li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub's new fine-grained token page</a>.</li>
        <li>Under <b>Repository access</b>, pick <b>Only select repositories</b> and choose <b>${esc(conn.repo)}</b>.</li>
        <li>Under <b>Permissions</b>, set <b>Contents</b> to <b>Read and write</b>. Nothing else is needed.</li>
        <li>Generate it and paste it below.</li>
      </ol>
      <div class="grid3">
        ${textField('Owner', 'conn.owner', conn.owner)}
        ${textField('Repository', 'conn.repo', conn.repo)}
        ${textField('Branch', 'conn.branch', conn.branch)}
      </div>
      <div class="grid2"><div class="f"><label for="tok">Token</label><input class="in" id="tok" type="password" autocomplete="off" placeholder="${has ? 'Saved. Paste a new one to replace it.' : 'github_pat_...'}"></div></div>
      <label class="check-row"><input type="checkbox" id="tok-remember" ${localStorage.getItem(TOKEN_SESSION_KEY) ? 'checked' : ''}> Remember on this computer (otherwise it's forgotten when you close the tab)</label>
      <div class="row"><button type="button" class="btn primary" data-do="saveToken">Save and test</button>${has ? '<button type="button" class="btn danger" data-do="forgetToken">Forget token</button>' : ''}</div>
      <p class="note">The token stays in this browser and is only sent to GitHub. Anyone with it can change this one repo, so don't share it.</p>
    </div>`;
}

function guideHtml(id) {
  const q = quests[id];
  if (!q) return guidesHtml();
  const P = `quests.${id}`;
  const branching = Array.isArray(q.tracks) && q.tracks.length > 0;
  const tracks = branching ? q.tracks : [];
  const gameOpts = [['', 'No game'], ...site.games.map((g) => [g.id, g.name || g.id])];
  const trackOpts = tracks.map((t) => [t.id, t.name || t.id]);
  const stepLabel = (s, i) => `${pad(i + 1)} ${s.title || 'Untitled'}${branching ? ' (' + ((tracks.find((t) => t.id === s.track) || {}).name || s.track || '') + ')' : ''}`;

  const basics = `<div class="card"><h2 class="head">Basics</h2>
    <div class="grid2">
      ${textField('Map name', `${P}.map`, q.map)}
      ${textField('Quest name', `${P}.quest`, q.quest, { placeholder: 'Main quest' })}
      ${selectField('Game', `${P}.game`, q.game || '', gameOpts)}
      ${textField('Wonder weapon', `${P}.ww`, q.ww)}
    </div>
    ${checkField('Mark as a draft (shows a "Draft" badge)', `${P}.draft`, q.draft)}
    <div class="grid2">${imageField('Key art (library card)', `${P}.art`, q.art, `img/${id}`)}${imageField('Overhead map (square works best)', `${P}.mapImage`, q.mapImage, `img/${id}`)}</div>
    <div class="f"><span>Sources</span><div class="list">${(q.sources || []).map((s, i) => `<div class="action-row">
      <input class="in" ${bind(`${P}.sources.${i}.name`, s.name)} placeholder="Name" aria-label="Source name">
      <input class="in" ${bind(`${P}.sources.${i}.url`, s.url)} placeholder="https://..." aria-label="Source link">
      <button type="button" class="btn sm danger" data-do="remove" data-path="${P}.sources" data-i="${i}">Remove</button></div>`).join('')}</div>
      <div class="row"><button type="button" class="btn sm" data-do="push" data-path="${P}.sources" data-tpl="source">Add source</button></div></div>
    <div class="row"><span class="muted" style="font-size:14px">Guide id: ${esc(id)}</span><span class="spacer"></span><button type="button" class="btn sm danger" data-do="deleteGuide" data-id="${esc(id)}">Delete guide</button></div>
  </div>`;

  const structure = `<div class="card"><h2 class="head">Structure</h2>
    ${checkField('Branching quest: parallel tracks that can be done in any order, like the Origins staffs', `${P}.__branching`, branching)}
    ${branching ? `<p class="note">Steps in each track unlock one after another. The track with id <b>main</b> is drawn as the final chain on the quest map. A step can also wait on steps from other tracks (set under its <b>Unlocks after</b>).</p>
      <div class="list">${tracks.map((t, i) => `<div class="action-row">
        <input class="in" ${bind(`${P}.tracks.${i}.name`, t.name)} placeholder="Track name" aria-label="Track name">
        <input class="in" ${bind(`${P}.tracks.${i}.id`, t.id, 'slug')} placeholder="track-id" aria-label="Track id">
        <button type="button" class="btn sm danger" data-do="remove" data-path="${P}.tracks" data-i="${i}">Remove</button></div>`).join('')}</div>
      <div class="row"><button type="button" class="btn sm" data-do="push" data-path="${P}.tracks" data-tpl="track">Add track</button></div>
      <div class="card inner"><span class="muted">Gate counter (optional), shown above the main chain, e.g. "Ultimate staffs 2/4"</span>
        <div class="grid2">${textField('Counter label', `${P}.gate.label`, (q.gate || {}).label)}</div>
        <div class="f"><span>Counts these steps</span><div class="chips-in">${(q.steps || []).map((s, i) => `<label><input type="checkbox" data-toggle-in="${P}.gate.needs" value="${esc(s.id)}" ${((q.gate || {}).needs || []).includes(s.id) ? 'checked' : ''}>${esc(stepLabel(s, i))}</label>`).join('') || '<span class="muted">Add steps first</span>'}</div></div>
      </div>` : ''}
  </div>`;

  const trackerTypes = [['choice', 'Pick one'], ['multi', 'Pick several'], ['digits', 'Digit boxes'], ['symbols', 'Symbol picker'], ['text', 'Free text'], ['owners', 'Who\u2019s on which track']];
  const tracker = `<div class="card"><h2 class="head">This run tracker</h2>
    <p class="note">Boxes in the side panel where players note the random parts of their game, like which island lit up or a code.</p>
    <div class="list">${(q.tracker || []).map((f, i) => {
      const fp = `${P}.tracker.${i}`;
      let extra = '';
      if (f.type === 'choice' || f.type === 'multi') extra = textField('Options, separated by commas', `${fp}.options`, (f.options || []).join(', '), { kind: 'csv' }) + (f.type === 'multi' ? textField('Most that can be picked', `${fp}.max`, f.max, { type: 'number', kind: 'int' }) : '');
      if (f.type === 'digits') extra = textField('How many digits', `${fp}.count`, f.count, { type: 'number', kind: 'int' }) + textField('Digit names, separated by commas', `${fp}.names`, (f.names || []).join(', '), { kind: 'csv' });
      if (f.type === 'symbols') extra = textField('How many slots', `${fp}.count`, f.count, { type: 'number', kind: 'int' }) + `<div class="f"><span>Symbol images</span><small>${(f.glyphs || []).length ? (f.glyphs.length + ' uploaded') : 'Using stand-in symbols'}</small><label class="btn sm" style="align-self:flex-start">Upload symbol images<input type="file" accept="image/*" multiple hidden data-upload-glyphs="${esc(fp)}" data-folder="img/${esc(id)}/symbols"></label>${(f.glyphs || []).length ? `<button type="button" class="btn sm" style="align-self:flex-start" data-do="clearGlyphs" data-path="${esc(fp)}">Use stand-ins instead</button>` : ''}</div>`;
      if (f.type === 'owners') extra = `<div class="f"><span>Tracks</span><div class="chips-in">${tracks.filter((t) => t.id !== 'main').map((t) => `<label><input type="checkbox" data-toggle-in="${fp}.tracks" value="${esc(t.id)}" ${(f.tracks || []).includes(t.id) ? 'checked' : ''}>${esc(t.name || t.id)}</label>`).join('') || '<span class="muted">Needs a branching quest</span>'}</div></div>`;
      return `<div class="card inner"><div class="grid3">
        ${textField('Label', `${fp}.label`, f.label)}
        ${selectField('Type', `${fp}.type`, f.type, trackerTypes, 'retype')}
        ${extra}</div>
        <div class="row end">
          <button type="button" class="btn sm" data-do="move" data-path="${P}.tracker" data-i="${i}" data-d="-1">Up</button>
          <button type="button" class="btn sm" data-do="move" data-path="${P}.tracker" data-i="${i}" data-d="1">Down</button>
          <button type="button" class="btn sm danger" data-do="remove" data-path="${P}.tracker" data-i="${i}">Remove</button></div></div>`;
    }).join('')}</div>
    <div class="row"><button type="button" class="btn sm" data-do="push" data-path="${P}.tracker" data-tpl="field">Add a tracker box</button></div>
  </div>`;

  const steps = (q.steps || []).map((s, i) => {
    const sp = `${P}.steps.${i}`;
    const customAfter = Array.isArray(s.after);
    const actions = (s.actions || []).map((a, j) => `<div class="action-row">
      <input class="in" ${bind(`${sp}.actions.${j}.where`, a.where)} placeholder="Where (e.g. Mess Hall)" aria-label="Action ${j + 1} location">
      <textarea class="in" data-path="${esc(`${sp}.actions.${j}.text`)}" data-kind="str" placeholder="What to do" aria-label="Action ${j + 1} instruction">${esc(a.text || '')}</textarea>
      <div class="row">
        <button type="button" class="btn sm" data-do="pin" data-path="${esc(`${sp}.actions.${j}`)}" data-guide="${esc(id)}">${a.pin ? 'Move pin' : 'Add map pin'}</button>
        ${a.pin ? `<button type="button" class="btn sm" data-do="unpin" data-path="${esc(`${sp}.actions.${j}`)}">Clear pin</button>` : ''}
        <button type="button" class="btn sm" data-do="move" data-path="${sp}.actions" data-i="${j}" data-d="-1" aria-label="Move action up">Up</button>
        <button type="button" class="btn sm danger" data-do="remove" data-path="${sp}.actions" data-i="${j}" aria-label="Remove action">Remove</button>
      </div></div>`).join('');
    const images = (s.images || []).map((im, k) => `<div class="action-row">
      <span class="img-field"><span class="thumb-prev" style="background-image:url('${esc(imgSrc(im.src))}')"></span></span>
      <input class="in" ${bind(`${sp}.images.${k}.caption`, im.caption)} placeholder="Caption" aria-label="Screenshot caption">
      <div class="row"><button type="button" class="btn sm" data-do="move" data-path="${sp}.images" data-i="${k}" data-d="-1">Up</button>
      <button type="button" class="btn sm danger" data-do="remove" data-path="${sp}.images" data-i="${k}">Remove</button></div></div>`).join('');
    const others = (q.steps || []).filter((o) => o.id !== s.id);
    return `<details class="card step-card" ${view.open && view.open[s.id] ? 'open' : ''} data-step-id="${esc(s.id)}">
      <summary><span class="num">${pad(i + 1)}</span><span class="t">${esc(s.title || 'Untitled step')}</span><span class="muted">${(s.actions || []).length} action${(s.actions || []).length === 1 ? '' : 's'}${s.timer ? ' · ' + esc(s.timer) : ''}</span></summary>
      <div class="grid3">
        ${textField('Step title', `${sp}.title`, s.title)}
        ${branching ? selectField('Track', `${sp}.track`, s.track || '', trackOpts) : ''}
        ${textField('Timer (optional)', `${sp}.timer`, s.timer, { placeholder: '2:00' })}
      </div>
      ${textField('Shortcut (optional), shown as "Or skip it"', `${sp}.tip`, s.tip, { area: true })}
      <div class="f"><span>Unlocks after</span>
        <label class="check-row"><input type="checkbox" data-do="afterMode" data-path="${esc(sp)}" ${customAfter ? '' : 'checked'}> The step before it${branching ? ' in the same track' : ''}</label>
        ${customAfter ? `<div class="chips-in">${others.map((o) => `<label><input type="checkbox" data-toggle-in="${sp}.after" value="${esc(o.id)}" ${s.after.includes(o.id) ? 'checked' : ''}>${esc(stepLabel(o, q.steps.indexOf(o)))}</label>`).join('')}</div><small>None ticked means it's open from the start.</small>` : ''}
      </div>
      <div class="f"><span>Actions</span><div class="list">${actions}</div>
        <div class="row"><button type="button" class="btn sm" data-do="push" data-path="${sp}.actions" data-tpl="action">Add action</button></div></div>
      <div class="f"><span>Screenshots</span><div class="list">${images}</div>
        <div class="row"><label class="btn sm">Upload screenshots<input type="file" accept="image/*" multiple hidden data-upload-shots="${esc(sp)}" data-folder="img/${esc(id)}"></label></div></div>
      <div class="row end">
        <button type="button" class="btn sm" data-do="move" data-path="${P}.steps" data-i="${i}" data-d="-1">Move up</button>
        <button type="button" class="btn sm" data-do="move" data-path="${P}.steps" data-i="${i}" data-d="1">Move down</button>
        <button type="button" class="btn sm" data-do="dupStep" data-i="${i}" data-guide="${esc(id)}">Duplicate</button>
        <button type="button" class="btn sm danger" data-do="removeStep" data-i="${i}" data-guide="${esc(id)}">Delete step</button>
      </div>
    </details>`;
  }).join('');

  return `<div class="row"><h1 class="head" style="flex:1">${esc(q.map || 'New guide')}</h1>
      <a class="btn" href="../?preview#/q/${esc(id)}" target="_blank" rel="noopener">Preview this guide</a></div>
    ${basics}${structure}${tracker}
    <div class="card" style="background:transparent;border:0;padding:0"><div class="card-top"><h2 class="head grow">Steps</h2>
      <button type="button" class="btn sm" data-do="openAll" data-guide="${esc(id)}">Open all</button>
      <button type="button" class="btn sm" data-do="closeAll">Close all</button></div>
      <div class="list">${steps || '<p class="note">No steps yet.</p>'}</div>
      <div class="row"><button type="button" class="btn primary" data-do="addStep" data-guide="${esc(id)}">Add step</button></div></div>`;
}

function render() {
  renderNav();
  let html;
  if (view.section === 'games') html = gamesHtml();
  else if (view.section === 'look') html = lookHtml();
  else if (view.section === 'connect') html = connectHtml();
  else if (view.section === 'guide') html = guideHtml(view.guide);
  else html = guidesHtml();
  const y = window.scrollY;
  $main.innerHTML = html;
  window.scrollTo(0, y);
  updateStatus();
}

// ---------- edits ----------
const TEMPLATES = {
  source: () => ({ name: '', url: '' }),
  track: () => ({ id: '', name: '' }),
  field: () => ({ id: 'f' + Date.now().toString(36), type: 'choice', label: 'New box', options: [] }),
  action: () => ({ where: '', text: '' })
};

function uniqueId(base, taken) {
  let id = base || 'item';
  let n = 2;
  while (taken.includes(id)) id = `${base}-${n++}`;
  return id;
}

function stepIdFor(q, title) {
  return uniqueId(slug(title) || 'step', (q.steps || []).map((s) => s.id));
}

function onEdit(el) {
  const path = el.dataset.path;
  const kind = el.dataset.kind;
  if (path.startsWith('conn.')) {
    conn[path.slice(5)] = el.value.trim();
    localStorage.setItem(CONN_KEY, JSON.stringify(conn));
    return;
  }
  if (path.endsWith('.__branching')) {
    const qp = path.slice(0, -'.__branching'.length);
    const q = getAt(root(), qp);
    if (el.checked) {
      q.tracks = [{ id: 'main', name: 'Main quest' }];
      (q.steps || []).forEach((s) => { s.track = s.track || 'main'; });
    } else {
      delete q.tracks; delete q.gate;
      (q.steps || []).forEach((s) => { delete s.track; });
    }
    saveDraft(); render(); return;
  }
  let v;
  if (kind === 'bool') v = el.checked;
  else if (kind === 'num') v = Number(el.value);
  else if (kind === 'int') v = el.value === '' ? undefined : Math.max(0, parseInt(el.value, 10) || 0);
  else if (kind === 'csv') v = el.value.split(',').map((x) => x.trim()).filter(Boolean);
  else if (kind === 'slug') { v = slug(el.value); }
  else if (kind === 'strnull') v = el.value || null;
  else if (kind === 'color') v = el.value.toUpperCase();
  else if (kind === 'hex') { if (!/^#[0-9a-fA-F]{6}$/.test(el.value.trim())) return; v = el.value.trim().toUpperCase(); }
  else if (kind === 'retype') v = el.value;
  else v = el.value;
  if (v === undefined || v === '') {
    const ks = path.split('.'); const last = ks.pop(); const parent = getAt(root(), ks.join('.'));
    if (parent && !Array.isArray(parent)) delete parent[last]; else setAt(root(), path, v);
  } else setAt(root(), path, v);

  // keep things in step
  if (path.startsWith('site.games.') && path.endsWith('.name') && path.split('.').length === 4) {
    const g = getAt(root(), path.split('.').slice(0, 3).join('.'));
    const oldId = g.id;
    g.id = uniqueId(slug(v) || 'game', site.games.filter((x) => x !== g).map((x) => x.id));
    if (oldId !== g.id) Object.values(quests).forEach((q) => { if (q.game === oldId) q.game = g.id; });
  }
  if (/^quests\.[^.]+\.tracks\.\d+\.id$/.test(path)) { /* step track selects refresh on render */ }
  if (path.startsWith('site.theme.')) applyTheme(site.theme);
  if (kind === 'color' || kind === 'hex') {
    document.querySelectorAll(`[data-path="${CSS.escape(path)}"]`).forEach((x) => { if (x !== el) x.value = v; });
  }
  saveDraft();
  if (['retype', 'strnull', 'bool'].includes(kind) || (el.tagName === 'SELECT' && kind === 'str') || path.endsWith('.map') && path.split('.').length === 3) {
    if (el.tagName === 'SELECT' || kind === 'bool') render(); else renderNav();
  }
  if (/\.steps\.\d+\.title$/.test(path)) {
    const card = el.closest('details');
    if (card) card.querySelector('summary .t').textContent = v || 'Untitled step';
  }
}

async function onDo(el) {
  const d = el.dataset.do;
  const path = el.dataset.path;
  const i = el.dataset.i !== undefined ? +el.dataset.i : null;
  if (d === 'newGuide') {
    const name = await promptBox('New guide', 'Map name', '');
    if (!name) return;
    const id = uniqueId(slug(name) || 'guide', Object.keys(quests));
    quests[id] = { id, game: (site.games[0] || {}).id || '', map: name, quest: 'Main quest', ww: '', steps: [], tracker: [] };
    site.quests = Object.keys(quests);
    view = { section: 'guide', guide: id, open: {} };
    saveDraft(); render(); return;
  }
  if (d === 'deleteGuide') {
    const id = el.dataset.id;
    if (!(await confirmBox('Delete guide?', `This removes the ${quests[id].map || id} guide and all its steps when you publish.`, 'Delete guide', 'Cancel'))) return;
    delete quests[id];
    site.quests = Object.keys(quests);
    site.games.forEach((g) => (g.maps || []).forEach((m) => { if (m.quest === id) m.quest = null; }));
    view = { section: 'guides', guide: null };
    saveDraft(); render(); return;
  }
  if (d === 'addGame') {
    site.games.push({ id: uniqueId('game', site.games.map((g) => g.id)), name: '', logo: null, maps: [] });
    saveDraft(); render(); return;
  }
  if (d === 'addMap') {
    site.games[i].maps = site.games[i].maps || [];
    site.games[i].maps.push({ name: '', ww: '', quest: null });
    saveDraft(); render(); return;
  }
  if (d === 'remove') {
    const arr = getAt(root(), path);
    const what = path.endsWith('games') ? 'this game and its maps' : path.endsWith('maps') ? 'this map' : null;
    if (what && !(await confirmBox('Remove?', `Remove ${what}?`, 'Remove', 'Cancel'))) return;
    arr.splice(i, 1);
    saveDraft(); render(); return;
  }
  if (d === 'move') {
    const arr = getAt(root(), path);
    const j = i + +el.dataset.d;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    saveDraft(); render(); return;
  }
  if (d === 'push') {
    let arr = getAt(root(), path);
    if (!arr) { setAt(root(), path, []); arr = getAt(root(), path); }
    arr.push(TEMPLATES[el.dataset.tpl]());
    saveDraft(); render(); return;
  }
  if (d === 'addStep') {
    const q = quests[el.dataset.guide];
    q.steps = q.steps || [];
    const s = { id: stepIdFor(q, 'step-' + (q.steps.length + 1)), title: '', actions: [{ where: '', text: '' }] };
    if (q.tracks && q.tracks.length) s.track = (q.steps[q.steps.length - 1] || {}).track || q.tracks[0].id;
    q.steps.push(s);
    view.open = { ...(view.open || {}), [s.id]: true };
    saveDraft(); render();
    const card = document.querySelector(`[data-step-id="${CSS.escape(s.id)}"]`);
    if (card) { card.scrollIntoView({ block: 'center' }); const t = card.querySelector('input'); if (t) t.focus(); }
    return;
  }
  if (d === 'dupStep') {
    const q = quests[el.dataset.guide];
    const s = clone(q.steps[i]);
    s.id = stepIdFor(q, s.id);
    s.title = (s.title || '') + ' (copy)';
    q.steps.splice(i + 1, 0, s);
    view.open = { ...(view.open || {}), [s.id]: true };
    saveDraft(); render(); return;
  }
  if (d === 'removeStep') {
    const q = quests[el.dataset.guide];
    const s = q.steps[i];
    if (!(await confirmBox('Delete step?', `Delete "${s.title || 'Untitled step'}"?`, 'Delete step', 'Cancel'))) return;
    q.steps.splice(i, 1);
    q.steps.forEach((o) => { if (Array.isArray(o.after)) o.after = o.after.filter((x) => x !== s.id); });
    if (q.gate && q.gate.needs) q.gate.needs = q.gate.needs.filter((x) => x !== s.id);
    saveDraft(); render(); return;
  }
  if (d === 'afterMode') {
    const s = getAt(root(), path);
    if (el.checked) delete s.after; else s.after = [];
    saveDraft(); render(); return;
  }
  if (d === 'openAll') { view.open = Object.fromEntries((quests[el.dataset.guide].steps || []).map((s) => [s.id, true])); render(); return; }
  if (d === 'closeAll') { view.open = {}; render(); return; }
  if (d === 'clearImg') { setAt(root(), path, null); saveDraft(); render(); return; }
  if (d === 'clearGlyphs') { delete getAt(root(), path).glyphs; saveDraft(); render(); return; }
  if (d === 'unpin') { delete getAt(root(), path).pin; saveDraft(); render(); return; }
  if (d === 'pin') { pinPicker(path, el.dataset.guide); return; }
  if (d === 'resetColors') { site.theme.colors = clone(DEFAULT_THEME.colors); applyTheme(site.theme); saveDraft(); render(); return; }
  if (d === 'saveToken') { await saveToken(); return; }
  if (d === 'forgetToken') {
    sessionStorage.removeItem(TOKEN_SESSION_KEY); localStorage.removeItem(TOKEN_SESSION_KEY);
    toast('Token forgotten.'); render(); return;
  }
}

// ---------- uploads ----------
function safeName(name) {
  const m = String(name).toLowerCase().match(/^(.*?)(\.[a-z0-9]+)?$/);
  return `${slug(m[1]) || 'image'}-${Date.now().toString(36)}${(m[2] || '.png').replace('.jpeg', '.jpg')}`;
}
function addUpload(file, folder) {
  const p = `${folder}/${safeName(file.name)}`;
  uploads[p] = { file, url: URL.createObjectURL(file) };
  return p;
}

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.upload !== undefined && el.files[0]) {
    setAt(root(), el.dataset.upload, addUpload(el.files[0], el.dataset.folder));
    saveDraft(); render(); return;
  }
  if (el.dataset.uploadShots !== undefined && el.files.length) {
    const s = getAt(root(), el.dataset.uploadShots);
    s.images = s.images || [];
    for (const f of el.files) s.images.push({ src: addUpload(f, el.dataset.folder), caption: '' });
    saveDraft(); render(); return;
  }
  if (el.dataset.uploadGlyphs !== undefined && el.files.length) {
    const f = getAt(root(), el.dataset.uploadGlyphs);
    f.glyphs = [...el.files].map((file) => ({ src: addUpload(file, el.dataset.folder), name: file.name.replace(/\.[^.]+$/, '') }));
    saveDraft(); render(); return;
  }
  if (el.dataset.toggleIn) {
    let arr = getAt(root(), el.dataset.toggleIn);
    if (!Array.isArray(arr)) { setAt(root(), el.dataset.toggleIn, []); arr = getAt(root(), el.dataset.toggleIn); }
    const idx = arr.indexOf(el.value);
    if (el.checked && idx < 0) arr.push(el.value);
    if (!el.checked && idx >= 0) arr.splice(idx, 1);
    saveDraft(); return;
  }
  if (el.dataset.do === 'afterMode') { onDo(el); return; }
  if (el.dataset.path && (el.type === 'checkbox' || el.tagName === 'SELECT' || el.type === 'range' || el.type === 'color')) onEdit(el);
});

document.addEventListener('input', (e) => {
  const el = e.target;
  if (!el.dataset.path || el.type === 'checkbox' || el.tagName === 'SELECT') return;
  onEdit(el);
});

document.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-nav]');
  if (nav) {
    view = { section: nav.dataset.nav, guide: nav.dataset.guide || null, open: {} };
    render();
    $main.focus();
    window.scrollTo(0, 0);
    return;
  }
  const b = e.target.closest('button[data-do]');
  if (b) onDo(b);
});

document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (d.matches && d.matches('details[data-step-id]')) view.open = { ...(view.open || {}), [d.dataset.stepId]: d.open };
}, true);

// ---------- modals ----------
function closeModal() { $modal.hidden = true; $modal.innerHTML = ''; }
function confirmBox(title, text, yes, no) {
  return new Promise((resolve) => {
    $modal.hidden = false;
    $modal.innerHTML = `<div class="modal-box" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h2 class="head">${esc(title)}</h2><p class="note">${esc(text)}</p>
      <div class="row end"><button type="button" class="btn" data-a="no">${esc(no)}</button><button type="button" class="btn primary" data-a="yes">${esc(yes)}</button></div></div>`;
    $modal.querySelector('[data-a="yes"]').focus();
    const done = (v) => { closeModal(); resolve(v); };
    $modal.onclick = (ev) => { const a = ev.target.closest('[data-a]'); if (a) done(a.dataset.a === 'yes'); else if (ev.target === $modal) done(false); };
    $modal.onkeydown = (ev) => { if (ev.key === 'Escape') done(false); };
  });
}
function promptBox(title, label, value) {
  return new Promise((resolve) => {
    $modal.hidden = false;
    $modal.innerHTML = `<form class="modal-box" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h2 class="head">${esc(title)}</h2>
      <div class="f"><label for="pb">${esc(label)}</label><input class="in" id="pb" value="${esc(value)}" required></div>
      <div class="row end"><button type="button" class="btn" data-a="no">Cancel</button><button type="submit" class="btn primary">Create</button></div></form>`;
    const input = $modal.querySelector('#pb');
    input.focus();
    const done = (v) => { closeModal(); resolve(v); };
    $modal.querySelector('form').onsubmit = (ev) => { ev.preventDefault(); done(input.value.trim()); };
    $modal.onclick = (ev) => { if (ev.target.closest('[data-a="no"]') || ev.target === $modal) done(null); };
    $modal.onkeydown = (ev) => { if (ev.key === 'Escape') done(null); };
  });
}
function pinPicker(actionPath, guideId) {
  const q = quests[guideId];
  const a = getAt(root(), actionPath);
  if (!q.mapImage) { toast('Upload an overhead map under Basics first.'); return; }
  $modal.hidden = false;
  const pinHtml = (p) => (p ? `<span class="pin" style="left:${p[0]}%;top:${p[1]}%">+</span>` : '');
  $modal.innerHTML = `<div class="modal-box" role="dialog" aria-modal="true" aria-label="Place map pin"><h2 class="head">Click where this happens</h2>
    <p class="note">${esc(a.where || '')} ${esc(a.text || '')}</p>
    <div class="pinpick" id="pinpick"><img src="${esc(imgSrc(q.mapImage))}" alt="">${pinHtml(a.pin)}</div>
    <div class="row end"><button type="button" class="btn" data-a="no">Done</button></div></div>`;
  const box = $modal.querySelector('#pinpick');
  box.onclick = (ev) => {
    const r = box.getBoundingClientRect();
    a.pin = [Math.round(((ev.clientX - r.left) / r.width) * 1000) / 10, Math.round(((ev.clientY - r.top) / r.height) * 1000) / 10];
    box.querySelectorAll('.pin').forEach((x) => x.remove());
    box.insertAdjacentHTML('beforeend', pinHtml(a.pin));
    saveDraft();
  };
  $modal.onclick = (ev) => { if (ev.target.closest('[data-a]') || ev.target === $modal) { closeModal(); render(); } };
  $modal.onkeydown = (ev) => { if (ev.key === 'Escape') { closeModal(); render(); } };
}

// ---------- GitHub ----------
async function saveToken() {
  const v = document.getElementById('tok').value.trim();
  const remember = document.getElementById('tok-remember').checked;
  if (v) {
    sessionStorage.setItem(TOKEN_SESSION_KEY, v);
    if (remember) localStorage.setItem(TOKEN_SESSION_KEY, v); else localStorage.removeItem(TOKEN_SESSION_KEY);
  } else if (token()) {
    if (remember) localStorage.setItem(TOKEN_SESSION_KEY, token()); else localStorage.removeItem(TOKEN_SESSION_KEY);
  }
  if (!token()) { toast('Paste a token first.'); return; }
  try {
    const r = await gh('');
    if (!r.permissions || !r.permissions.push) throw new Error('This token can read the repo but not write to it. Set Contents to Read and write.');
    toast(`Connected to ${r.full_name}. You can publish now.`);
    render();
  } catch (e) {
    toast(`That didn't work. ${e.message}`, 7000);
  }
}

function b64FromText(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function b64FromFile(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function validate() {
  const problems = [];
  for (const [id, q] of Object.entries(quests)) {
    if (!q.map) problems.push(`A guide (${id}) has no map name.`);
    const ids = new Set();
    for (const s of q.steps || []) {
      if (ids.has(s.id)) problems.push(`${q.map}: two steps share the id ${s.id}.`);
      ids.add(s.id);
    }
    if (q.tracks) {
      const tids = q.tracks.map((t) => t.id);
      if (tids.some((t) => !t)) problems.push(`${q.map}: a track has no id.`);
      for (const s of q.steps || []) if (!tids.includes(s.track)) problems.push(`${q.map}: step "${s.title || s.id}" is in a track that doesn't exist.`);
    }
  }
  return problems;
}

function cleanQuest(q) {
  const c = clone(q);
  (c.steps || []).forEach((s) => {
    if (!s.timer) delete s.timer;
    if (!s.tip) delete s.tip;
    if (s.images && !s.images.length) delete s.images;
  });
  if (c.gate && !c.gate.label && !(c.gate.needs || []).length) delete c.gate;
  return c;
}

async function publish() {
  if (!token()) { view = { section: 'connect' }; render(); toast('Connect GitHub first, then press Publish again.'); return; }
  if (!isDirty()) { toast('Nothing new to publish.'); return; }
  const problems = validate();
  if (problems.length) { await confirmBox('Fix these first', problems.join(' '), 'OK', 'Close'); return; }
  const btn = document.getElementById('publish-btn');
  btn.disabled = true;
  updateStatus('Publishing...', 'dirty');
  try {
    site.quests = Object.keys(quests);
    const files = [];
    files.push({ path: 'data/site.json', content: JSON.stringify(site, null, 2) + '\n' });
    for (const [id, q] of Object.entries(quests)) {
      const text = JSON.stringify(cleanQuest(q), null, 2) + '\n';
      if (!published.quests[id] || JSON.stringify(published.quests[id]) !== JSON.stringify(q)) files.push({ path: `data/quests/${id}.json`, content: text });
    }
    const removed = Object.keys(published.quests).filter((id) => !quests[id]).map((id) => `data/quests/${id}.json`);

    const ref = await gh(`/git/ref/heads/${encodeURIComponent(conn.branch)}`);
    const head = await gh(`/git/commits/${ref.object.sha}`);
    const tree = [];
    for (const f of files) {
      const blob = await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: b64FromText(f.content), encoding: 'base64' }) });
      tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const json = JSON.stringify({ site, quests });
    for (const [p, u] of Object.entries(uploads)) {
      if (!json.includes(`"${p}"`)) continue; // uploaded then removed again
      const blob = await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: await b64FromFile(u.file), encoding: 'base64' }) });
      tree.push({ path: p, mode: '100644', type: 'blob', sha: blob.sha });
    }
    for (const p of removed) tree.push({ path: p, mode: '100644', type: 'blob', sha: null });
    const newTree = await gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: head.tree.sha, tree }) });
    const commit = await gh('/git/commits', { method: 'POST', body: JSON.stringify({ message: 'Update guides from the admin page', tree: newTree.sha, parents: [ref.object.sha] }) });
    await gh(`/git/refs/heads/${encodeURIComponent(conn.branch)}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha }) });

    published = clone({ site, quests });
    uploads = {};
    localStorage.removeItem(DRAFT_KEY);
    render();
    toast('Published. The live site updates in about a minute.', 6000);
  } catch (e) {
    updateStatus('Publish failed', 'err');
    toast(`Publish failed. ${e.message}`, 8000);
  } finally {
    btn.disabled = false;
  }
}

document.getElementById('publish-btn').addEventListener('click', publish);
document.getElementById('preview-btn').addEventListener('click', () => {
  saveDraft();
  if (Object.keys(uploads).length) toast('Images you haven\u2019t published yet won\u2019t show in the preview.', 5000);
});
window.addEventListener('beforeunload', (e) => {
  if (Object.keys(uploads).length) { e.preventDefault(); e.returnValue = ''; }
});

start();
