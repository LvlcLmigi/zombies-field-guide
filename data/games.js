// The game and map list shown in the library.
// A map with a `quest` id opens that guide (see data/quests/index.js).
// A map without one is listed as "Guide coming".
// `art` and `logo` are optional image paths, such as "img/maps/terminus.jpg".

export const GAMES = [
  {
    id: 'bo7',
    name: 'Black Ops 7',
    logo: null,
    maps: [
      { name: 'Ashes of the Damned', ww: 'Necrofluid Gauntlet', quest: null },
      { name: 'Paradox Junction', ww: 'Blundergat', quest: null },
      { name: 'Totenreich', ww: 'Jotunn Star', quest: null },
      { name: 'Astra Malorum', ww: 'LGM-1', quest: null },
      { name: 'Kowakujo', ww: 'Nekomancer', quest: null },
      { name: 'Rex Infernus', ww: 'Warden\u2019s Blight', quest: null }
    ]
  },
  {
    id: 'bo6',
    name: 'Black Ops 6',
    logo: null,
    maps: [
      { name: 'Terminus', ww: 'Beamsmasher', quest: 'terminus' },
      { name: 'Liberty Falls', ww: 'Jet Gun', quest: null },
      { name: 'Citadelle des Morts', ww: null, quest: null },
      { name: 'The Tomb', ww: null, quest: null },
      { name: 'Shattered Veil', ww: null, quest: null },
      { name: 'Reckoning', ww: null, quest: null }
    ]
  },
  {
    id: 'bo2',
    name: 'Black Ops II',
    logo: null,
    maps: [
      { name: 'Origins', ww: 'Elemental staffs', quest: 'origins' }
    ]
  }
];
