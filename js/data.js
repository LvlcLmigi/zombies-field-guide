// Loads the site's data: data/site.json (title, theme, games, list of guides)
// and one data/quests/<id>.json per guide.
// With ?preview in the URL, the admin page's unpublished draft is used instead.

export const DATA = { site: null, quests: {} };

const DRAFT_KEY = 'zfg:admin-draft';

export function isPreview() {
  return new URLSearchParams(location.search).has('preview');
}

export async function loadData(base = '') {
  if (isPreview()) {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY));
      if (d && d.site) { DATA.site = d.site; DATA.quests = d.quests || {}; return DATA; }
    } catch { /* fall through to the published data */ }
  }
  const get = (p) => fetch(base + p, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); });
  DATA.site = await get('data/site.json');
  const ids = DATA.site.quests || [];
  const list = await Promise.all(ids.map((id) => get(`data/quests/${id}.json`).catch(() => null)));
  DATA.quests = {};
  ids.forEach((id, i) => { if (list[i]) DATA.quests[id] = list[i]; });
  return DATA;
}
