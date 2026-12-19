# Zombies Field Guide

Step-by-step Call of Duty Zombies Easter Egg guides, built to sit on a second monitor while you play.
Live at https://zombies.volbeat.vip

- Keyboard first: `J` / `K` step, `Space` done, `X` tick the next action, `1`–`9` jump, `M` map, `G` glance mode, `Q` quest map, `/` search, `Esc` back to maps.
- Progress, ticked actions and the random parts of your run are saved in your browser.
- Branching quests (like Origins) get a quest map with parallel tracks and an "Open now" list.

## How it's built

Plain HTML, CSS and JavaScript modules. No build step: GitHub Pages serves the repo as is.

```
index.html            page shell
css/site.css          all styles
js/app.js             views, keyboard and clicks
js/model.js           quest graph: tracks, prerequisites, step status
js/store.js           saved progress (localStorage)
data/games.js         games and maps shown in the library
data/quests/*.js      one file per guide
img/                  map art, overhead maps, screenshots, symbols
CNAME                 custom domain for GitHub Pages
```

## Adding a guide

1. Copy `data/quests/terminus.js` (a straight-line quest) or `data/quests/origins.js` (a branching one) to a new file.
2. List it in `data/quests/index.js`.
3. Set `quest: '<id>'` on the map in `data/games.js`.

Each step can have `actions` (with an optional `pin: [x%, y%]` on the overhead map), `images`, a `timer`, a `tip`, a `track`, and `after` (the steps that must be done first). Put images under `img/<map>/` and point `art`, `mapImage` or a step's `images` at them.

## Running it locally

```
python3 -m http.server 8000
```

Then open http://localhost:8000.
