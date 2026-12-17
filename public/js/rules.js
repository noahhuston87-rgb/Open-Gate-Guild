// Hearthbound Inn rules, shared by the server and the browser.
// Money is kept in copper pieces (cp). 1 gp = 100 cp, 1 sp = 10 cp.

export const TIERS = [
  { n: 1, name: 'Kindled', minLevel: 1, minEmbers: 0, roomCap: 30, footprint: '200 × 200 ft, 4 stories', hearthkin: 8, slots: 3,
    ac: 18, hp: 500, threshold: 10, reagents: 10, mending: 100, refillHours: 24, mastery: 2, residents: 10, range: '30 ft', hosts: 1,
    tempHpMult: 1, extraHD: '1', crush: '6d10', feastSeats: 12, cellar: '10,000 cu ft' },
  { n: 2, name: 'Banked', minLevel: 5, minEmbers: 1000, roomCap: 80, footprint: '400 × 400 ft, 6 stories', hearthkin: 24, slots: 6,
    ac: 20, hp: 2000, threshold: 20, reagents: 50, mending: 500, refillHours: 16, mastery: 4, residents: 25, range: '60 ft', hosts: 1,
    tempHpMult: 2, extraHD: '2', crush: '10d10', feastSeats: 25, cellar: '100,000 cu ft' },
  { n: 3, name: 'Roaring', minLevel: 11, minEmbers: 5000, roomCap: 200, footprint: '800 × 800 ft, 10 stories', hearthkin: 60, slots: 10,
    ac: 22, hp: 6000, threshold: 30, reagents: 300, mending: 2000, refillHours: 12, mastery: 6, residents: 50, range: '120 ft', hosts: 2,
    tempHpMult: 3, extraHD: 'Half', crush: '15d10', feastSeats: 50, cellar: '1,000,000 cu ft' },
  { n: 4, name: 'Eternal', minLevel: 17, minEmbers: 12000, roomCap: 500, footprint: '1,600 × 1,600 ft, 15 stories', hearthkin: 150, slots: 15,
    ac: 24, hp: 15000, threshold: 40, reagents: 1500, mending: 8000, refillHours: 8, mastery: 8, residents: 100, range: '500 ft', hosts: 3,
    tempHpMult: 4, extraHD: 'All', crush: '20d10', feastSeats: 100, cellar: '10,000,000 cu ft' },
  { n: 5, name: 'Mythic', minLevel: 20, minEmbers: 25000, roomCap: 1250, footprint: '1 mile square, 25 stories', hearthkin: 400, slots: Infinity,
    ac: 26, hp: 50000, threshold: 50, reagents: 5000, mending: 30000, refillHours: 4, mastery: 10, residents: 250, range: '1 mile', hosts: 5,
    tempHpMult: 5, extraHD: 'All', crush: '30d10', feastSeats: 250, cellar: 'Unlimited' },
];

export const MILESTONES = [
  { at: 1000, title: 'Hearthfire', reward: 'Anyone who ate an Inn meal in the last 8 hours has temp HP equal to 10 × tier. Owner gets +1 AC within 1 mile.' },
  { at: 5000, title: 'Beacon', reward: 'Once per refill, a meal for up to 12 guests acts as heroes\' feast. Hearthkin gain the owner\'s save proficiencies. 3 legendary resistances per day.' },
  { at: 15000, title: 'Bastion', reward: '4 Hearth Wardens guard the Inn. Owner regains one slot of 5th level or lower after each long rest in the Inn.' },
  { at: 25000, title: 'Mythic', reward: 'Unlocks Tier V once the owner is 20th level.' },
  { at: 50000, title: 'Sovereign Hearth', reward: 'If the Inn is destroyed, the owner drops to 0 HP instead of dying; it reforms after 30 days. Up to 3 permanent doors.' },
  { at: 100000, title: 'World Hearth', reward: 'Base room cap and Hearthkin ×10. An epic boon. The brand can no longer be severed.' },
];

// Tier: highest tier where both level and lifetime Embers are met. Tiers I-IV are kept once reached.
export function computeTier(inn) {
  let best = 1;
  for (const t of TIERS) if (inn.level >= t.minLevel && inn.lifetime >= t.minEmbers) best = t.n;
  const kept = Math.min(inn.peakTier || 1, 4);
  return Math.max(best, kept);
}
export const tierInfo = (n) => TIERS[n - 1];

export function absorptionLimit(inn) {
  return computeTier(inn) === 5 ? 150 : 5 * inn.level;
}

// Ember sources
export const SOURCES = [
  { id: 'slot1', label: 'Spell slot, 1st level', value: 1 },
  { id: 'slot2', label: 'Spell slot, 2nd level', value: 2 },
  { id: 'slot3', label: 'Spell slot, 3rd level', value: 3 },
  { id: 'slot4', label: 'Spell slot, 4th level', value: 4 },
  { id: 'slot5', label: 'Spell slot, 5th level', value: 5 },
  { id: 'slot6', label: 'Spell slot, 6th level', value: 12 },
  { id: 'slot7', label: 'Spell slot, 7th level', value: 14 },
  { id: 'slot8', label: 'Spell slot, 8th level', value: 16 },
  { id: 'slot9', label: 'Spell slot, 9th level', value: 18 },
  { id: 'points', label: '2 sorcery / ki / focus points', value: 1 },
  { id: 'hd', label: '1 Hit Die', value: 1 },
  { id: 'gems', label: '500 gp of gems or precious metal', value: 1 },
  { id: 'heart', label: 'Heart of a CR 10+ creature (enter CR)', value: 'cr' },
  { id: 'uncommon', label: 'Magic item, uncommon', value: 10 },
  { id: 'rare', label: 'Magic item, rare', value: 40 },
  { id: 'veryrare', label: 'Magic item, very rare', value: 150 },
  { id: 'legendary', label: 'Magic item, legendary', value: 600 },
  { id: 'artifact', label: 'Artifact (ignores limit)', value: 2500, artifact: true },
];

// Feed raw embers. Returns {gained, death, strain, newFedToday}
export function feed(inn, raw, artifact = false) {
  if (artifact) return { gained: raw, death: false, strain: false };
  const limit = absorptionLimit(inn);
  const before = inn.fedToday || 0;
  const after = before + raw;
  const fullPart = Math.max(0, Math.min(after, limit) - Math.min(before, limit));
  const halfPart = raw - fullPart;
  const gained = fullPart + Math.floor(halfPart / 2);
  return { gained, death: after > 3 * limit, strain: after > 2 * limit, fedAfter: after, limit };
}

export const UPGRADES = [
  { id: 'room', name: 'Extra room', cost: (s) => 20 * ((s.bought.room || 0) + 1), mats: '100 gp building stock (suite 250 gp, grand room 1,000 gp)', req: 'Per long rest: 1 at I–II, 3 at III, 5 at IV, 10 at V', effect: '+1 room cap' },
  { id: 'wing', name: 'Wing', cost: () => 1000, minTier: 3, mats: '2,000 gp stone, timber and glass', req: 'Tier III+; 5th-level conjuration spell', effect: '+10 room cap' },
  { id: 'reagent', name: 'Reagent rank', max: 5, cost: (s) => [100, 250, 500, 1000, 2000][s.bought.reagent || 0], mats: '200 gp seed, livestock or barrels', req: 'Rank 3+: create food and water; rank 5: heroes\' feast', effect: '+50% Reagents per refill' },
  { id: 'mendrank', name: 'Mending rank', max: 5, cost: (s) => [100, 250, 500, 1000, 2000][s.bought.mendrank || 0], mats: '200 gp metals and lumber', req: 'Rank 3+: fabricate', effect: '+50% Mending pool' },
  { id: 'quick', name: 'Quickening rank', max: 3, cost: (s) => [300, 900, 2700][s.bought.quick || 0], mats: '1,000 / 5,000 / 25,000 gp gems', req: 'haste / 6th-level transmutation / time stop', effect: 'Refill period −25%' },
  { id: 'kin', name: 'Extra Hearthkin (+5)', cost: (s) => 150 * ((s.bought.kin || 0) + 1), mats: 'None', req: 'None', effect: '+5 Hearthkin' },
  { id: 'slot', name: 'Extra facility slot', minTier: 2, cost: (s) => 1500 * ((s.bought.slot || 0) + 1), mats: '5,000 gp rare wood and gems', req: 'Tier II+', effect: '+1 facility slot' },
  { id: 'stasis', name: 'Stasis Shelves', max: 1, cost: () => 400, mats: '1,000 gp silvered shelving', req: 'A 5th-level spell', effect: 'Cellar contents never age or spoil' },
  { id: 'recall', name: 'Instant Recall', max: 1, minTier: 3, cost: () => 1000, mats: '3,000 gp matched gems', req: 'Tier III+; teleport', effect: 'Owner\'s reach works within 1 mile' },
];

export const BASIC_FACILITIES = [
  ['Armory', 1, 'Stored gear is cleaned, oiled and kept battle-ready'],
  ['Bakery', 1, 'Bread, pies and pastries; travel rations at 2× speed'],
  ['Bathhouse', 1, 'Removes grime, smell and nonmagical poisons on the skin'],
  ['Butchery and Smokehouse', 1, 'Game dressed and preserved within an hour'],
  ['Carpenter\'s Shop', 1, 'Wooden goods and furniture at 2× speed'],
  ['Chapel', 1, 'A short rest here also ends the frightened condition'],
  ['Game Room', 1, 'House games earn 1 gp per guest per night'],
  ['Garden', 1, 'Common herbs and vegetables for the kitchen'],
  ['Glass and Pottery Studio', 1, 'Bottles, mugs and vials at 2× speed'],
  ['Gym', 1, 'Advantage on Athletics for 8 hours; long rest here gives temp HP = level'],
  ['Jeweler\'s Bench', 1, 'Gem cutting and appraisal at 2× speed'],
  ['Kennel and Aviary', 1, 'Houses pets, hounds and messenger birds'],
  ['Leatherworker\'s Shop', 1, 'Leather goods and armor at 2× speed'],
  ['Mason\'s Yard', 2, 'Stonework at 2× speed'],
  ['Reading Room', 1, 'Advantage on lore checks after an hour of reading'],
  ['Smithy', 1, 'Metalwork and repairs at 2× speed'],
  ['Stables', 2, 'Mounts fed and groomed daily'],
  ['Stage and Music Hall', 1, 'Double tips; guests pay 10% more'],
  ['Tailor and Laundry', 1, 'Clothes made and mended at 2× speed'],
  ['Training Yard', 2, 'Weapon practice with Hearthkin sparring partners'],
].map(([name, rooms, benefit]) => ({ name, rooms, benefit, cost: 25, kind: 'basic' }));

export const ADVANCED_FACILITIES = [
  ['Alchemist\'s Laboratory', 1, 150, 'A 3rd-level transmutation spell', 'Potions at half cost and 5× speed'],
  ['Arcane Greenhouse', 2, 200, 'plant growth', '50 gp of rare components per refill (250 gp from Tier IV)'],
  ['Artisan\'s Hall', 2, 100, 'fabricate, or mending at 3rd level', 'Any artisan\'s crafting at 5× speed'],
  ['Brewery and Distillery', 1, 100, 'create food and water', 'Magic ales: 1st-level potion effect, 10 doses per refill'],
  ['Enchanting Sanctum', 2, 500, 'A 6th-level spell', 'Magic items at half cost and 1/4 time'],
  ['Infirmary and Bathhouse', 2, 150, 'mass cure wounds', 'Long rest ends exhaustion and disease, restores all Hit Dice'],
  ['Library and Scriptorium', 2, 200, 'legend lore', 'Scrolls at half cost; advantage on research'],
  ['Magical Engineering Workshop', 3, 300, '4th-level lightning spell + fabricate', 'Constructs and magic devices'],
  ['Shrine', 1, 300, 'A 5th-level divine spell', 'Commune once per refill'],
  ['Smithy (advanced)', 2, 150, 'A 3rd-level fire spell', 'Weapons and armor at 5× speed; +1/+2 with expertise'],
  ['Stables and Menagerie', 2, 150, 'conjure animals', 'Beasts healed and fed each refill'],
  ['Training Hall and Armory', 3, 200, 'A 4th-level abjuration spell', 'Learn skills in 1/5 the downtime'],
  ['Vault of Stillness', 1, 400, 'haste or slow at 5th level', 'Contents can\'t be scried or teleported out'],
  ['War Room and Scrying Hall', 1, 400, 'scrying', 'Scrying once per refill without a slot'],
  ['Waystone Gate', 1, 1000, 'teleportation circle (3 long rests)', 'Permanent teleportation circle'],
].map(([name, rooms, cost, mana, benefit]) => ({ name, rooms, cost, mana, benefit, kind: 'advanced' }));

export const FOOD = [
  ['Bread, loaf', 2], ['Pie or pastry', 4], ['Soup or stew, bowl', 5], ['Cheese, wedge', 10], ['Breakfast', 20],
  ['Roast meat, plate', 30], ['Modest meal', 30], ['Comfortable meal', 50], ['Packed travel rations', 50],
  ['Wealthy meal', 80], ['Aristocratic meal', 200], ['Feast, per head', 500],
].map(([name, cp]) => ({ name, cp }));

export const DRINKS = [
  ['Common', '10 or lower', 4, 20], ['Fine', '11–15', 20, 100], ['Superior', '16–20', 100, 500],
  ['Masterwork', '21–25', 500, 2500], ['Exotic', '26–30', 2500, 15000], ['Legendary', '31–40', 10000, 75000],
  ['Hearthbound', '41+', 50000, 500000],
].map(([tier, check, glass, bottle], i) => ({ tier, check, glass, bottle, rank: i }));

export const ROOM_RATES = [
  ['Modest room', 50], ['Comfortable room', 80], ['Wealthy suite', 200], ['Aristocratic suite', 400],
].map(([name, cp]) => ({ name, cp }));

export function money(cp) {
  cp = Math.round(cp);
  const gp = Math.floor(cp / 100), sp = Math.floor((cp % 100) / 10), c = cp % 10;
  const parts = [];
  if (gp) parts.push(gp.toLocaleString() + ' gp');
  if (sp) parts.push(sp + ' sp');
  if (c || !parts.length) parts.push(c + ' cp');
  return parts.join(' ');
}

export function wardDC(inn) {
  return (inn.conMod || 0) + (inn.classLevel || inn.level) + (inn.pb || profBonus(inn.level));
}
export function profBonus(level) { return 2 + Math.floor((Math.max(1, level) - 1) / 4); }

export const ROOM_TYPES = {
  hall: { label: 'Common hall', color: '#7a4a24' },
  bar: { label: 'Bar', color: '#6b3d1c' },
  kitchen: { label: 'Kitchen', color: '#7d5a2c' },
  guest: { label: 'Guest room', color: '#6d5136' },
  suite: { label: 'Owner\'s suite', color: '#5a4a6a' },
  cellar: { label: 'Bottomless Cellar', color: '#4f4a40' },
  storage: { label: 'Storage', color: '#5d5040' },
  facility: { label: 'Facility', color: '#3f5a6a' },
  resident: { label: 'Resident room', color: '#4a6a5a' },
  hallway: { label: 'Hallway', color: '#6a5a44' },
  guild: { label: 'Guild hall', color: '#5a3a2a' },
};
// Rooms that count toward the cap. Resident rooms, cellar and hallways don't.
export const countsTowardCap = (r) => !['resident', 'cellar', 'hallway'].includes(r.type);
export const roomUnits = (r) => r.units || (r.grand ? 3 : 1);

export function roomCap(inn) {
  const t = tierInfo(computeTier(inn));
  return t.roomCap + (inn.bought.room || 0) + 10 * (inn.bought.wing || 0);
}
export function facilitySlots(inn) {
  const t = tierInfo(computeTier(inn));
  return t.slots + (inn.bought.slot || 0);
}
export function hearthkinCount(inn) {
  return tierInfo(computeTier(inn)).hearthkin + 5 * (inn.bought.kin || 0);
}
