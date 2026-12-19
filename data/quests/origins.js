// Origins (Black Ops II), main quest "Little Lost Girl".
// Sources: Accelerated Ideas and SegmentNext walkthroughs. They disagree on several
// details, so this guide is marked as a draft until it has been checked in game.
//
// Tracks: every track except "main" is drawn as a row on the quest map, and can be
// worked on in any order. "main" is drawn as the final chain.

const STAFF = (el, riddle, upgrade) => [
  { id: el + '-build', track: el, title: 'Build', after: ['power'], actions: [
    { where: 'Around the map', text: '[Where this staff\u2019s parts are]' },
    { where: 'Gramophone', text: 'Use the gramophone and record to open the way to the crystal chambers.' },
    { where: 'Excavation site', text: 'Assemble the staff.' } ] },
  { id: el + '-riddle', track: el, title: 'Chamber riddle', actions: [
    { where: 'Crystal chamber', text: riddle } ] },
  { id: el + '-upgrade', track: el, title: 'Map upgrade', actions: [
    { where: 'Main map', text: upgrade } ] },
  { id: el + '-souls', track: el, title: 'Fill with souls', actions: [
    { where: 'Crystal chamber', text: 'Place the upgraded staff and fill it with souls from nearby kills.' } ] }
];

export default {
  id: 'origins',
  game: 'bo2',
  map: 'Origins',
  quest: 'Little Lost Girl',
  ww: 'Elemental staffs',
  draft: true,
  art: null,
  mapImage: null,
  sources: [
    { name: 'Accelerated Ideas', url: 'https://www.accelerated-ideas.com/news/all-easter-egg-steps--black-ops-2-origins-zombies.aspx' },
    { name: 'SegmentNext', url: 'https://segmentnext.com/black-ops-2-origins-little-lost-girl-easter-egg-walkthrough-guide' }
  ],

  tracks: [
    { id: 'power', name: 'Power' },
    { id: 'fire', name: 'Fire' },
    { id: 'ice', name: 'Ice' },
    { id: 'wind', name: 'Wind' },
    { id: 'lightning', name: 'Lightning' },
    { id: 'main', name: 'Main quest' }
  ],
  gate: { label: 'Ultimate staffs', needs: ['fire-souls', 'ice-souls', 'wind-souls', 'lightning-souls'] },

  tracker: [
    { id: 'owners', type: 'owners', label: 'Who\u2019s on which staff', tracks: ['fire', 'ice', 'wind', 'lightning'] }
  ],

  steps: [
    { id: 'power', track: 'power', title: 'Generators on', actions: [
      { where: 'Around the map', text: 'Turn on all the generators.' } ] },

    ...STAFF('fire', 'Fill the four pits by killing zombies on the fire pad.', 'Shoot the church torches that match the wall symbols, set the red dials under the four rings, then shoot the orb.'),
    ...STAFF('ice', 'Solve the tablet puzzle. It is trial and error.', 'Freeze three tombstones, shatter them with a normal weapon, align the blue dials, then shoot the orb.'),
    ...STAFF('wind', 'Align the rings.', 'Redirect the smoke from three stone balls toward the excavation site, align the yellow dials, then shoot the orb.'),
    ...STAFF('lightning', 'Play the musical sequence.', 'Stop the sparking dials on the wall panels, align the purple dials, then shoot the orb.'),

    { id: 'robots', track: 'main', title: 'Staffs into the robots', after: ['fire-souls', 'ice-souls', 'wind-souls', 'lightning-souls'], actions: [
      { where: 'Giant robots', text: 'Put the Wind, Ice and Lightning staffs into the robots. Place the Fire staff on its new stand.' } ] },
    { id: 'buttons', track: 'main', title: 'Red buttons', actions: [
      { where: 'Robot heads', text: 'Take the staffs back, ride inside the robot heads and press the red buttons.' } ] },
    { id: 'airstrike', track: 'main', title: 'Airstrike the seal', actions: [
      { where: 'Downed plane', text: 'Straight after the red button, throw the tactical airstrike on the seal.' },
      { where: 'Seal', text: 'Open the hole and beat the Panzer Soldats.' } ] },
    { id: 'plane', track: 'main', title: 'Bring down the plane', actions: [
      { where: 'Sky', text: 'Shoot down the burning plane.' },
      { where: 'Crash', text: 'Kill the white zombie pilot. It drops the Maxis Drone.' } ] },
    { id: 'fists', track: 'main', title: 'Fists of iron', actions: [
      { where: 'Excavation site', text: 'Punch the white-handed zombies until the upgraded fists drop. Every player needs them.' } ] },
    { id: 'freedom', track: 'main', title: 'Freedom', actions: [
      { where: 'Crazy Place', text: 'Place all four staffs on their altars.' },
      { where: 'Rift', text: 'Fill the rift with punch kills.' },
      { where: 'Portal', text: 'Release the Maxis Drone into the portal to finish.' } ] }
  ]
};
