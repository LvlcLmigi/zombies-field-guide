# Zombies Field Guide

Step-by-step Call of Duty Zombies Easter Egg guides, built to sit on a second monitor while you play.
Live at https://zombies.volbeat.vip

- Keyboard first: `J` / `K` step, `Space` done, `X` tick the next action, `1`–`9` jump, `M` map, `G` glance mode, `Q` quest map, `/` search, `Esc` back to maps.
- Progress, ticked actions and the random parts of your run are saved in your browser.
- Branching quests (like Origins) get a quest map with parallel tracks and an "Open now" list.

## Editing guides

Open `/admin/` (https://zombies.volbeat.vip/admin/) to:

- add games and maps, and link each map to a guide
- write guides: steps, actions, map pins, screenshots, timers, shortcuts, the "this run" tracker, and branching tracks
- change the site name, colors, fonts and background pattern

Changes save in your browser as you go. **Preview** opens the site with your unpublished changes. **Publish** commits everything to this repo through the GitHub API, and GitHub Pages updates the site about a minute later. Publishing needs a fine-grained GitHub token limited to this repo with Contents set to Read and write (the admin page walks you through it).

## How it's built

Plain HTML, CSS and JavaScript modules. No build step: GitHub Pages serves the repo as is.

```
index.html            the guide site
admin/                the admin page
css/site.css          site styles (colors and fonts come from the theme)
js/app.js             views, keyboard and clicks
js/data.js            loads data/site.json and the guides
js/theme.js           applies the theme
js/model.js           quest graph: tracks, prerequisites, step status
js/store.js           players' saved progress (localStorage)
data/site.json        site name, theme, games and maps, list of guides
data/quests/*.json    one file per guide
img/                  uploaded images
CNAME                 custom domain for GitHub Pages
```

## Running it locally

```
python3 -m http.server 8000
```

Then open http://localhost:8000 and http://localhost:8000/admin/.
