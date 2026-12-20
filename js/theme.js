// Applies a theme from data/site.json: colors become CSS variables,
// fonts are loaded from Google Fonts.

export const DEFAULT_THEME = {
  colors: {
    ground: '#121211', bar: '#0B0B0A', panel: '#1A1917', panel2: '#1E1D1B', line: '#3A3834',
    ink: '#EDE8DD', ink2: '#D6D0C4', muted: '#A39E93', accent: '#F0A63A', accentInk: '#131312', done: '#6FB7D9'
  },
  fonts: { head: 'Teko', body: 'Chakra Petch', mono: 'Share Tech Mono' },
  headCase: 'uppercase',
  pattern: 'hatch',
  patternStrength: 1
};

// Fonts offered in the admin page. Any Google Fonts family name also works.
export const FONT_CHOICES = {
  head: ['Teko', 'Oswald', 'Bebas Neue', 'Anton', 'Big Shoulders Display', 'Saira Condensed', 'Barlow Condensed', 'Rajdhani', 'Black Ops One', 'Russo One', 'Staatliches', 'Archivo Narrow', 'Special Elite', 'Creepster', 'Nosifer'],
  body: ['Chakra Petch', 'Rajdhani', 'Saira', 'Barlow', 'Exo 2', 'Titillium Web', 'Inter', 'IBM Plex Sans', 'Roboto Condensed', 'Archivo', 'Oxanium', 'Kanit'],
  mono: ['Share Tech Mono', 'JetBrains Mono', 'IBM Plex Mono', 'Space Mono', 'VT323', 'Major Mono Display', 'Courier Prime']
};

const WEIGHTS = { head: '400;500;600;700', body: '400;500;600;700', mono: '400' };

function loadFonts(fonts) {
  // A family that lacks one of the weights makes Google reject the whole request,
  // so each family gets its own stylesheet and falls back to its default weights.
  document.querySelectorAll('link[data-theme-font]').forEach((l) => l.remove());
  for (const k of ['head', 'body', 'mono']) {
    const f = (fonts[k] || '').trim();
    if (!f) continue;
    const fam = encodeURIComponent(f).replace(/%20/g, '+');
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.dataset.themeFont = k;
    link.href = `https://fonts.googleapis.com/css2?family=${fam}:wght@${WEIGHTS[k]}&display=swap`;
    link.onerror = () => { link.href = `https://fonts.googleapis.com/css2?family=${fam}&display=swap`; };
    document.head.appendChild(link);
  }
}

const quote = (f) => `'${String(f).replace(/['\\]/g, '')}'`;

export function applyTheme(theme) {
  const t = {
    ...DEFAULT_THEME, ...(theme || {}),
    colors: { ...DEFAULT_THEME.colors, ...((theme || {}).colors || {}) },
    fonts: { ...DEFAULT_THEME.fonts, ...((theme || {}).fonts || {}) }
  };
  const s = document.documentElement.style;
  const c = t.colors;
  s.setProperty('--ground', c.ground);
  s.setProperty('--bar', c.bar);
  s.setProperty('--panel', c.panel);
  s.setProperty('--panel-2', c.panel2);
  s.setProperty('--line', c.line);
  s.setProperty('--ink', c.ink);
  s.setProperty('--ink-2', c.ink2);
  s.setProperty('--muted', c.muted);
  s.setProperty('--amber', c.accent);
  s.setProperty('--on-amber', c.accentInk);
  s.setProperty('--blue', c.done);
  s.setProperty('--head', `${quote(t.fonts.head)}, 'Arial Narrow', sans-serif`);
  s.setProperty('--body', `${quote(t.fonts.body)}, system-ui, sans-serif`);
  s.setProperty('--mono', `${quote(t.fonts.mono)}, ui-monospace, monospace`);
  s.setProperty('--head-case', t.headCase === 'none' ? 'none' : 'uppercase');
  const k = Math.max(0, Math.min(3, Number(t.patternStrength) || 0));
  s.setProperty('--pat', String(k));
  document.documentElement.dataset.pattern = t.pattern || 'none';
  loadFonts(t.fonts);
  return t;
}

