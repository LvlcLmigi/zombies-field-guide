// Terminus (Black Ops 6), main quest.
// Source: PC Gamer, "How to complete the Zombies easter eggs in Black Ops 6".
//
// Step fields:
//   id, title          required
//   track              optional, defaults to "main"
//   after              ids that must be done first; defaults to the previous step in the same track
//   timer              shown as a countdown badge, e.g. "2:00"
//   tip                a shortcut, shown as an "Or skip it" row
//   actions            [{ where, text, pin: [x%, y%] }]  pin places a marker on the map image
//   images             [{ src, caption }]

export default {
  id: 'terminus',
  game: 'bo6',
  map: 'Terminus',
  quest: 'Main quest',
  ww: 'Beamsmasher',
  art: null,        // e.g. 'img/terminus/art.jpg'
  mapImage: null,   // e.g. 'img/terminus/map.jpg', square works best
  sources: [
    { name: 'PC Gamer', url: 'https://www.pcgamer.com/games/fps/call-of-duty/black-ops-6-zombies-easter-eggs' }
  ],

  tracker: [
    { id: 'island', type: 'choice', label: 'Island the computer picked', options: ['Castle Rock', 'Crab', 'Temple'] },
    { id: 'symbols', type: 'symbols', label: 'Laptop symbols', count: 3 },
    { id: 'code', type: 'digits', label: 'Nathan\u2019s code', count: 3, names: ['Digit 1, clock', 'Digit 2, card', 'Digit 3, poster'] },
    { id: 'nodes', type: 'multi', label: 'Node spots that worked', options: ['Crab Island, west', 'Docks beach', 'Sea Caves'], max: 2 }
  ],

  steps: [
    { id: 'power', title: 'Power on', actions: [
      { where: 'Across the base', text: 'Activate all three AMP Generators.' },
      { where: 'Bio Lab', text: 'Follow the power down to Bio Lab.' } ] },

    { id: 'beamsmasher', title: 'Beamsmasher', actions: [
      { where: 'Research Office', text: 'Buy Dead Wire. Shoot 3 electrical boxes on the Inclined Lift ride, 1 by the Living Quarters generator, 1 in the courtyard. Kill the trapped zombie for the EMF Fob.' },
      { where: 'Comms, Storage, Docks', text: 'Activate the three laptops. Note each symbol and letter.' },
      { where: 'Sea Tower', text: 'Open the briefcase on the desk with the fob. Enter the code at the Research Office computer and take the Multiphasic Resonator from on top of it.' },
      { where: 'Your island', text: 'Raft to the island the computer highlights. Kill the glowing zombie each wave and run its orb into the blue orb, three times. Do all three islands: blue, green, purple. Purple drops the AMP Munition.' },
      { where: 'Engineering', text: 'Battery on the desk in the middle of the room.' },
      { where: 'Research Office', text: 'Craft the Beamsmasher at the workbench.' } ] },

    { id: 'drive', title: 'Hard drive', actions: [
      { where: 'Bio Lab', text: 'Find the Tentacle Trap under a broken vent. Which trap is random.' },
      { where: 'Bio Lab', text: 'Fire the Beamsmasher at the tentacles until the drive drops.' },
      { where: 'Peck', text: 'Deposit the drive in Peck\u2019s box.' } ] },

    { id: 'code', title: 'Nathan\u2019s code',
      tip: 'Pay Peck $5,000 at the Guard Station. The code shows on the screen to his left.',
      actions: [
      { where: 'Interrogation Rooms', text: 'Digit 1: the clock\u2019s hour hand. Between numbers? Round using the minute hand.' },
      { where: 'Mess Hall', text: 'Digit 2: the playing card on the corkboard by the window.' },
      { where: 'Engineering', text: 'Digit 3: the poster by the crafting table, days since the last injury.' } ] },

    { id: 'chamber', title: 'Nathan\u2019s chamber', actions: [
      { where: 'Chamber', text: 'Activate the four levers. All at once in co-op, one at a time solo.' },
      { where: 'Arena', text: 'Fight the Amalgam. Run a loop of the arena.' },
      { where: 'Water', text: 'Dive for the gold keycard. Its spot is random.' } ] },

    { id: 'nodes', title: 'Node Connectors', actions: [
      { where: 'West shipwreck', text: 'Use the keycard on the hatch under the large shipwreck.' },
      { where: 'Workshop', text: 'Take both Node Connectors. Survive the lock-in.' },
      { where: '2 of 3 spots', text: 'Fit them where a pipe is missing a piece: Crab Island west side, Docks beach under Sea Tower, or Sea Caves.' },
      { where: 'Peck', text: 'Return to Peck for the Hacking Device.' } ] },

    { id: 'buoys', title: 'Buoys', timer: '2:00', actions: [
      { where: 'East of Castle Rock', text: 'Buoy 1. Look for the satellite dish and flashing light.' },
      { where: 'Crab to shipwreck', text: 'Buoy 2, between Crab Island and the shipwreck.' },
      { where: 'Temple to Castle Rock', text: 'Buoy 3, north between Temple and Castle Rock. Hacking pins you in place for several seconds.' } ] },

    { id: 'bombs', title: 'Bombs', timer: '5:00', actions: [
      { where: 'Bio Lab, bottom floor', text: 'Two bombs, one at each end of the room. Hold interact.' },
      { where: 'Bio Lab, main floor', text: 'Under the raised area leading to the S.A.M. Trial machine.' } ] },

    { id: 'boss', title: 'Patient 13', actions: [
      { where: 'Bring', text: 'Tier 3 armor, legendary Pack-a-Punch weapons, a self-revive.' },
      { where: 'Lower Bio Lab', text: 'Enter the white door with the green light.' },
      { where: 'Phase 1', text: 'Shoot the glowing pustules.' },
      { where: 'Phase 2', text: 'Shoot the chest and tentacles. Track it to dodge the slam.' },
      { where: 'Water', text: 'Stay in too long and a poison cloud spawns.' },
      { where: 'Phase 3', text: 'The arena splits. Water is the only route between sections. Take cover by the entrance for the electric charge.' } ] }
  ]
};
