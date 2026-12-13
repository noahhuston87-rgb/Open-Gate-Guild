// Where the Inn is parked decides who walks in and how they look.

const SKIN = {
  pale: ['#f3d9c4', '#eccab0', '#e9c3a6'], fair: ['#e8bf9b', '#ddb08a', '#d9a882'], tan: ['#c98f63', '#b97f55', '#a8734c'],
  brown: ['#8d5a3b', '#7a4b30', '#6b4029'], deep: ['#5a3624', '#4a2c1e', '#3d2418'],
};
export const KIN_LOOK = {
  human: { skin: ['pale', 'fair', 'tan', 'brown', 'deep'] },
  dwarf: { skin: ['fair', 'tan', 'brown'], beard: 0.9, short: true },
  elf: { skin: ['pale', 'fair', 'tan', 'brown'], ears: 'elf' },
  drow: { skinHex: ['#5b5770', '#4a4760', '#3d3a52'], ears: 'elf', hairHex: ['#e8e8ef', '#d9d6e6'] },
  halfling: { skin: ['fair', 'tan', 'brown'], short: true },
  gnome: { skin: ['fair', 'tan'], ears: 'small', short: true, hairHex: ['#d24f3a', '#e8e0d0', '#7a5ad0', '#3aa0a0'] },
  'half-orc': { skinHex: ['#7f9a62', '#6c8a55', '#8aa070'], tusks: true },
  tiefling: { skinHex: ['#b2443a', '#8a3a5a', '#6a4a8a', '#c26a5a'], horns: true },
  dragonborn: { skinHex: ['#b88a2e', '#9aa6b2', '#3f7a4f', '#8a2f2a', '#2f5a8a', '#c9c2b0'], snout: true },
  goliath: { skinHex: ['#9a9a92', '#8a8a86', '#a8a49a'], marks: true, bald: 0.7 },
  tabaxi: { skinHex: ['#c9883e', '#3a3530', '#d8d0c0', '#9a6a3a'], cat: true },
  warforged: { skinHex: ['#7d7a72', '#6a6e74', '#8a7a62'], construct: true },
  vedalken: { skinHex: ['#7fa2c9', '#6a8fbf', '#93b0d4'], bald: 0.8 },
  genasi: { skinHex: ['#4f8fb0', '#c2683a', '#8a8a96', '#5a7a4a'], glow: true },
  lizardfolk: { skinHex: ['#5a7a3a', '#4a6a4a', '#6a7a3a'], snout: true },
  goblin: { skinHex: ['#7a9a4a', '#8aa05a', '#6a8a3a'], ears: 'elf', short: true },
  undead: { skinHex: ['#b8b8a8', '#9aa09a', '#c8c2b0'], bald: 0.8 },
  firbolg: { skinHex: ['#9aa6c9', '#a8b0c2', '#8f9db8'], ears: 'small', beard: 0.6 },
};

export const REGIONS = {
  crossroads: { name: 'Crossroads town', note: 'A bit of everyone off the trade road.',
    kin: { human: 40, dwarf: 10, elf: 10, halfling: 10, gnome: 6, 'half-orc': 6, tiefling: 5, dragonborn: 5, tabaxi: 3, warforged: 3, goliath: 2, goblin: 2 },
    jobs: { merchant: 18, sellsword: 12, pilgrim: 8, bard: 8, farmer: 12, courier: 10, smith: 6, hunter: 8, guard: 8, thief: 5, priest: 5 },
    cloth: ['#6b4a2c', '#4f5d3a', '#7a3b2e', '#3e4f6a', '#8a7a5a'], hats: ['none', 'none', 'hood', 'cap', 'straw'] },
  north: { name: 'Northern holds', note: 'Snowbound clans, miners and hunters in heavy furs.',
    kin: { human: 35, dwarf: 30, goliath: 15, firbolg: 6, 'half-orc': 8, dragonborn: 6 },
    jobs: { miner: 20, hunter: 20, sellsword: 15, smith: 15, guard: 10, merchant: 8, priest: 6, courier: 6 },
    skinBias: ['pale', 'fair'], cloth: ['#5a4a3a', '#3a4a5a', '#6a5a4a', '#4a3a2a', '#7a6a5a'], hats: ['fur', 'fur', 'helm', 'none', 'hood'], fur: true },
  port: { name: 'Port city', note: 'Sailors, smugglers and traders from every shore.',
    kin: { human: 40, 'half-orc': 8, tiefling: 8, dragonborn: 6, tabaxi: 8, elf: 8, genasi: 8, dwarf: 6, halfling: 8 },
    jobs: { sailor: 30, merchant: 20, thief: 10, sellsword: 10, courier: 10, bard: 8, guard: 7, priest: 5 },
    cloth: ['#2f4a6a', '#e0d8c0', '#7a2f2a', '#3a5a5a', '#c9a24a'], hats: ['tricorn', 'bandana', 'bandana', 'none', 'cap'] },
  desert: { name: 'Desert oasis', note: 'Caravan riders and spice traders out of the dunes.',
    kin: { human: 40, tabaxi: 15, dragonborn: 15, genasi: 10, tiefling: 8, 'half-orc': 6, dwarf: 6 },
    jobs: { merchant: 30, courier: 15, sellsword: 15, pilgrim: 10, priest: 8, thief: 8, bard: 6, scholar: 8 },
    skinBias: ['tan', 'brown', 'deep'], cloth: ['#e3d2a8', '#c9783a', '#8a3a2a', '#2f6a7a', '#f0e6d0'], hats: ['turban', 'turban', 'wrap', 'wrap', 'none'] },
  forest: { name: 'Elven woodlands', note: 'Rangers, druids and quiet folk under old trees.',
    kin: { elf: 45, halfling: 15, gnome: 12, firbolg: 10, human: 18 },
    jobs: { hunter: 25, scholar: 12, bard: 15, pilgrim: 10, priest: 10, courier: 10, farmer: 10, merchant: 8 },
    skinBias: ['pale', 'fair', 'tan'], cloth: ['#3f5a2f', '#5a6a3a', '#6a4a2a', '#2f4a3a', '#8a9a5a'], hats: ['hood', 'hood', 'circlet', 'none', 'leafcap'] },
  underdark: { name: 'Underdark gate', note: 'Deep-road miners and stranger things from below.',
    kin: { dwarf: 30, drow: 20, gnome: 12, tiefling: 12, 'half-orc': 10, warforged: 6, human: 10, goblin: 8, undead: 3 },
    jobs: { miner: 25, sellsword: 20, thief: 15, merchant: 15, smith: 10, scholar: 8, priest: 7 },
    cloth: ['#2a2a30', '#3a2a3a', '#4a3a2a', '#2a3a3a', '#5a5a6a'], hats: ['hood', 'helm', 'none', 'hood', 'none'], dark: true },
  capital: { name: 'Capital city', note: 'Courtiers, clerics, scholars and the city watch.',
    kin: { human: 45, elf: 12, dwarf: 8, halfling: 8, tiefling: 6, dragonborn: 6, gnome: 6, vedalken: 5, warforged: 4 },
    jobs: { noble: 18, scholar: 14, priest: 12, guard: 14, merchant: 16, bard: 10, courier: 8, thief: 8 },
    cloth: ['#5a2a6a', '#2a3a7a', '#7a1f2a', '#c9a24a', '#1f5a4a'], hats: ['feather', 'none', 'circlet', 'helm', 'cap'] },
  frontier: { name: 'Frontier village', note: 'Farmers, trappers and the odd adventurer.',
    kin: { human: 50, halfling: 20, dwarf: 10, 'half-orc': 8, gnome: 6, firbolg: 6, goblin: 3 },
    jobs: { farmer: 35, hunter: 20, smith: 8, sellsword: 10, courier: 7, pilgrim: 8, merchant: 7, priest: 5 },
    cloth: ['#7a6a4a', '#5a4a2a', '#6a3a2a', '#4a5a3a', '#9a8a6a'], hats: ['straw', 'none', 'cap', 'none', 'hood'] },
  swamp: { name: 'Marsh crossing', note: 'Boatmen, herbalists and lizardfolk traders.',
    kin: { human: 35, lizardfolk: 20, halfling: 12, 'half-orc': 10, tiefling: 8, genasi: 8, gnome: 7, goblin: 6, undead: 2 },
    jobs: { hunter: 20, merchant: 15, priest: 10, scholar: 10, thief: 12, courier: 10, farmer: 13, sailor: 10 },
    cloth: ['#4a5a3a', '#3a4a3a', '#6a5a3a', '#5a4a4a', '#7a7a5a'], hats: ['hood', 'straw', 'none', 'wrap', 'none'] },
};

export const DISTRICTS = {
  slums: { name: 'Poor quarter', weights: { poor: 55, modest: 35, comfortable: 8, wealthy: 2, aristocratic: 0 } },
  common: { name: 'Common streets', weights: { poor: 22, modest: 34, comfortable: 24, wealthy: 14, aristocratic: 6 } },
  prosperous: { name: 'Merchant district', weights: { poor: 8, modest: 25, comfortable: 37, wealthy: 22, aristocratic: 8 } },
  noble: { name: 'Noble quarter', weights: { poor: 2, modest: 10, comfortable: 30, wealthy: 35, aristocratic: 23 } },
};

const HAIR = ['#1f1a16', '#3a2618', '#5a3a22', '#8a5a2a', '#b8843a', '#d8b86a', '#9a3a1f', '#7a7a7a', '#d8d4cc'];
const pickW = (obj) => { const e = Object.entries(obj); let r = Math.random() * e.reduce((a, [, w]) => a + w, 0); for (const [k, w] of e) { if ((r -= w) <= 0) return k; } return e[0][0]; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function pickWealth(district) { return pickW((DISTRICTS[district] || DISTRICTS.common).weights); }

// A look the browser can draw. Wealth changes cloth trim and hats.
export function rollLook(regionId, wealth) {
  const reg = REGIONS[regionId] || REGIONS.crossroads;
  const kin = pickW(reg.kin), job = pickW(reg.jobs), k = KIN_LOOK[kin] || KIN_LOOK.human;
  let skin;
  if (k.skinHex) skin = pick(k.skinHex);
  else { const tones = reg.skinBias ? k.skin.filter((t) => reg.skinBias.includes(t)) : k.skin; skin = pick(SKIN[pick(tones.length ? tones : k.skin)]); }
  const rich = wealth === 'wealthy' || wealth === 'aristocratic';
  let hat = pick(reg.hats);
  if (job === 'guard' || (job === 'sellsword' && Math.random() < 0.4)) hat = 'helm';
  if (job === 'noble' && rich) hat = Math.random() < 0.5 ? 'crown' : 'feather';
  if (job === 'priest') hat = Math.random() < 0.6 ? 'cowl' : hat;
  if (job === 'sailor' && hat === 'none') hat = 'bandana';
  if (k.construct || k.cat) hat = Math.random() < 0.6 ? 'none' : hat;
  return {
    kin, job, skin, hat,
    hair: k.hairHex ? pick(k.hairHex) : pick(HAIR),
    hairStyle: (k.bald && Math.random() < k.bald) || k.construct ? 'bald' : pick(['short', 'long', 'braid', 'topknot', 'short', 'long']),
    beard: (k.beard && Math.random() < k.beard) || (kin === 'human' && Math.random() < 0.25),
    cloth: pick(reg.cloth), trim: rich ? (wealth === 'aristocratic' ? '#e3c25a' : '#cdd8e4') : wealth === 'poor' ? '#5a4a3a' : '#a07a4a',
    fur: !!reg.fur, dark: !!reg.dark, eye: k.construct ? '#9ccdf5' : kin === 'drow' ? '#e05a5a' : k.cat ? '#d8c43a' : '#2a1f16',
    seed: Math.floor(Math.random() * 1e6),
  };
}
