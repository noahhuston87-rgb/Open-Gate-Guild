// Room dressing with the recolored 2-Minute Tabletop pieces (CC BY-NC 4.0, see CREDITS.md).
// layoutRoom() works for any room size: wall pieces line the walls facing inward, furniture groups
// fill the middle on rugs, corners get barrels, plants or lights, and small things sit on tables.
import { SIZES } from './decor-sizes.js';

// floor: wood | wood2 | stone
// wall: pieces that stand against a wall (cycled until the walls are dressed)
// group: a centre piece with chairs round it, repeated to fill the middle ({ t, seats, top, rug, max })
// center: single showpieces for the middle; corner: corner pieces; top: small things on tables; free: loose things (animals)
const R = {
  hall: { floor: 'wood', hearth: 'long', nook: { seat: 'armchair', table: 'tEnd', clear: 1.5 }, wall: ['fireplace', 'shelfL', 'dresser', 'lampStand', 'cratesbarrels', 'barrel'], group: { t: ['tRound2', 'tRound', 'tRect', 'tRound2', 'dtable', 'tRound2', 'tRound', 'tRect', 'tRound2', 'dtable2'], seats: ['chair', 'chair2', 'stool'], top: ['tankards', 'food', 'cutlery', 'bread', 'candles'], max: 24, aisle: 0.4 }, booths: 'bdtable', lane: 0.85, corner: ['barrel', 'barrel2', 'plant2'], bar: true },
  kitchen: { floor: 'stone', ring: [['oven', 'jOven', 'stove', 'oven2', 'cauldron'], ['mtable', 'tRect', 'tRect2'], ['jshelf', 'shelf', 'barrel', 'sacks', 'barrelsJ', 'mshelf', 'barrel4', 'baskets', 'crateC', 'shelf2'], ['washtub', 'bucket', 'bucket2']], island: ['tLong', 'tRect'], top: ['kpot', 'pan', 'bread', 'veg', 'meat', 'cheese', 'raw', 'fish', 'carrots', 'turnips', 'potatoes', 'garlic', 'pumpkin', 'sausages', 'eggs', 'poultry', 'mushrooms', 'rosemary', 'vegbasket', 'plates', 'tray', 'kettle', 'spatula', 'kcauldron', 'measure'], corner: ['firewood', 'barrel2', 'sacks2', 'pottery', 'gourds'] },
  storage: { floor: 'stone', wall: ['shelfL', 'cratesbarrels', 'shelfN', 'crates', 'keg'], center: ['crates2', 'barrel', 'crate', 'sacks', 'barrel3', 'crate2'], corner: ['barrel', 'barrel2', 'sacks'], fill: true },
  cellar: { floor: 'stone', wall: ['keg', 'shelfL', 'cratesbarrels', 'shelfN', 'crates'], center: ['barrel', 'crates2', 'barrel3', 'crate', 'sacks', 'barrel2', 'crate2'], corner: ['barrel', 'lantern'], fill: true },
  guest: { floor: 'wood2', pattern: 'bedroom', bed: 'bed2', twin: true, stand: 'sidetable', foot: 'lockbox', rug: 'rug2', entry: 'wardrobe', work: 'writing', seat: 'chair', across: 'dresser', wall: ['lampStand'], corner: ['plant', 'lantern'], top: ['candles', 'books'] },
  resident: { floor: 'wood2', pattern: 'bedroom', bed: 'bed2', stand: 'sidetable', foot: 'lockbox2', rug: 'rug2', entry: 'wardrobe', work: 'desk', seat: 'chair2', across: 'bookshelf', wall: ['clothing'], corner: ['lantern', 'plant2'], top: ['books', 'papers', 'inkwell'] },
  // Guild hall: the guild's own meeting room. A long council table in the middle with room behind every chair,
  // trophies, armour and the guild's records round the walls, and a few side tables for members waiting their turn.
  // Adventurers' guild hall (guildhall battle maps and setting guides): reception desk beside the entrance, the job board
  // opposite it where people gather, a big map table as the heart of the room, the fire on the back wall flanked by
  // trophies, the guildmaster's desk in a back corner, and tavern-style tables for members in between.
  guild: { floor: 'wood', pattern: 'guildhall', counter: 'tLong', clerk: 'stool', board: 'questboard', map: 'tGreat', mapTop: 'tmap', hearth: 'fireplace', trophies: ['dskull', 'bigsword', 'kshield', 'banner', 'kshield', 'banner'], boss: { desk: 'writing', seat: 'armchair2', chest: 'chestGold', shelf: 'bookshelf' }, wall: ['bookshelf2', 'armor', 'rack', 'banner', 'armorG', 'rack2', 'lampStand'], group: { t: ['tRound2', 'tRound', 'tRect'], seats: ['chair', 'chair2', 'stool'], top: ['tankards', 'cards', 'papers', 'food', 'candles'], max: 5, aisle: 0.5 }, top: ['papers', 'scroll', 'inkwell', 'scales', 'lockbox'], corner: ['lampStand', 'brazier', 'plant2', 'barrel'] },
  suite: { floor: 'wood2', pattern: 'bedroom', bed: 'bedFancy', stand: 'tEnd', foot: 'chestGold', rug: 'rugBear', entry: 'wardrobe2', work: 'writing', seat: 'chair', across: 'dresser2', tub: 'bathO', lounge: { sofa: 'sofa', side: 'armchair2', table: 'tEnd2', rug: 'rug2' }, hearth: 'lounge', wall: ['bookshelf', 'lampStand'], center: ['chandelier'], corner: ['plant3', 'lampStand'], top: ['candles', 'books', 'inkwell'] },
  'Armory': { floor: 'stone', pattern: 'open', dummies: ['mannequin'], wall: ['sWeapons', 'rack', 'armor', 'sArmor', 'rack2', 'armorG', 'chestSteel', 'shield', 'sArchery'], corner: ['barrel', 'brazier'] },
  'Bakery': { floor: 'stone', ring: [['sacks', 'ksacks', 'shelf'], ['tRect', 'mtable', 'tRect2'], ['jOven', 'oven', 'ovenS'], ['jshelf2', 'shelf2', 'baskets', 'sProduce']], island: ['tRect'], top: ['bread', 'bread2', 'croissants', 'cake', 'eggs', 'honeyB', 'plates', 'tray', 'measure', 'spatula'], corner: ['firewood', 'sacks2', 'ksacks'] },
  'Bathhouse': { floor: 'stone', wall: ['bathS', 'washtub', 'bathS', 'tub', 'shelf'], center: ['bathL'], corner: ['brazier', 'plant', 'bucket'] },
  'Butchery and Smokehouse': { floor: 'stone', ring: [['barrel3', 'shelf', 'barrel4'], ['sButcher', 'tRect2'], ['sFish', 'stove', 'cookpit'], ['bucket', 'bucket2', 'barrelsJ']], island: ['tRect4'], top: ['raw', 'meat', 'poultry', 'roast', 'sausages', 'fish'], corner: ['firewood', 'sacks2'] },
  "Carpenter's Shop": { floor: 'wood', ring: [['planks', 'planks2', 'boards'], ['tRect4', 'tRect2'], ['shelf', 'grind', 'crate', 'toolbox', 'crate3', 'jshelf2']], island: ['tLong'], top: ['hammer', 'papers', 'toolbox'], corner: ['firewood', 'crate2', 'wheelbarrow'] },
  'Chapel': { floor: 'stone', pattern: 'nave', focus: 'altar', flank: 'candleStand', pew: 'bench', wall: ['saint', 'goddess', 'paladin'], corner: ['candleStand', 'plant2'] },
  'Game Room': { floor: 'wood', pattern: 'centerpiece', piece: 'billiards', clear: 1.0, wall: ['shelf', 'keg', 'dresser', 'lampStand'], group: { t: ['tRound2'], seats: ['chair', 'chair2'], top: ['cards', 'tankards'], max: 3 }, corner: ['barrel', 'plant'] },
  'Garden': { floor: 'stone', pattern: 'peninsula', bench: 'thTable', top: ['plant', 'plant2', 'plant3', 'flowers', 'pot2', 'pot3'], center: ['statue2'], corner: ['plant3', 'pot2', 'wheelbarrow', 'baskets'], free: ['goose'] },
  'Glass and Pottery Studio': { floor: 'stone', ring: [['shelf', 'jars', 'jshelf'], ['tRect', 'pottery'], ['tRect2', 'stoolC'], ['ovenS', 'jOven']], island: ['tRect4'], top: ['jars', 'vase', 'pot3', 'pottery', 'gourds'], corner: ['pot2', 'bucket', 'pottery'] },
  'Gym': { floor: 'wood', pattern: 'open', dummies: ['mannequin'], wall: ['rack', 'barrel', 'rack2', 'bench2', 'bucket', 'sWeapons'], corner: ['barrel2', 'bucket', 'lantern'] },
  "Jeweler's Bench": { floor: 'wood2', ring: [['shelf', 'lockbox', 'jshelf'], ['writing', 'tCover', 'sCrystals'], ['chestGold', 'tchest']], island: ['tRect4'], top: ['scales', 'crystal', 'candles', 'gems', 'ingots', 'goblet', 'crown'], corner: ['candleStand', 'plant'] },
  'Kennel and Aviary': { floor: 'stone', pattern: 'stalls', stall: 1.3, animals: ['dog', 'dog2', 'puppy', 'chicken', 'goose'], trough: 'bucket', wall: ['sacks', 'wicker'], corner: ['sacks'] },
  "Leatherworker's Shop": { floor: 'wood', ring: [['canvas', 'wicker', 'bundles'], ['sFurs', 'tRect'], ['shelf', 'clothing', 'sBoots']], island: ['tLong'], top: ['hammer', 'papers', 'fabrics'], corner: ['barrel', 'bundles'] },
  "Mason's Yard": { floor: 'stone', pattern: 'open', wall: ['rubble', 'statue2', 'rubble2', 'grind', 'crate', 'statuePlat', 'toolbox', 'grind2'], corner: ['rubble', 'bucket', 'wheelbarrow'] },
  'Reading Room': { floor: 'wood2', hearth: 'top', nook: { rug: 'rug', seat: 'armchair', table: 'tEnd' }, wall: ['bookshelf', 'bookshelf2', 'fireplace', 'bookshelf3', 'bookshelf'], group: { t: ['tEnd'], seats: ['armchair', 'armchair2'], top: ['books', 'candles', 'inkwell'], rug: 'rug', max: 3 }, corner: ['lampStand', 'plant3', 'globeS'] },
  'Smithy': { floor: 'stone', pattern: 'forge', wall: ['sSmith', 'rack', 'sWeapons', 'shelf', 'armor', 'forgeFuel', 'barrel3', 'toolbox', 'anvil2'], corner: ['firewood', 'barrel', 'forgeFuel'] },
  'Stables': { floor: 'stone', pattern: 'stalls', stall: 2.4, animals: ['horse', 'horse2', 'foal'], trough: 'bucket', wall: ['sacks', 'wicker', 'barrel', 'baskets'], corner: ['sacks', 'wheelbarrow'] },
  'Stage and Music Hall': { floor: 'wood', pattern: 'nave', focus: 'piano', flank: 'lampStand', pew: 'chair', wall: ['shelf', 'keg'], corner: ['candleStand', 'plant2'] },
  'Tailor and Laundry': { floor: 'wood2', ring: [['canvas', 'wicker', 'bundles'], ['loom', 'spinning'], ['sTailor', 'tCover'], ['washtub', 'tub']], island: ['tCover'], top: ['papers', 'scroll', 'fabrics'], corner: ['wicker', 'bundles'], free: ['mannequin', 'mannequin'] },
  'Training Yard': { floor: 'stone', pattern: 'open', dummies: ['mannequin'], wall: ['rack', 'sArchery', 'rack2', 'barrel', 'armor', 'bench', 'sWeapons'], corner: ['barrel2', 'bucket', 'fighter'] },
  "Alchemist's Laboratory": { floor: 'stone', ring: [['shelf', 'shelf2', 'jars', 'jshelf'], ['sPotions', 'tRect', 'tRect2'], ['cauldron', 'brazier', 'sCrystals']], island: ['tRect'], top: ['jars', 'crystal', 'skull', 'skullG', 'candles', 'scroll', 'books3', 'writingC', 'mushrooms'], corner: ['pot2', 'candleStand', 'pottery'] },
  'Arcane Greenhouse': { floor: 'stone', pattern: 'peninsula', bench: 'tRect', top: ['plant', 'plant2', 'plant3', 'flowers2', 'pot3', 'jars'], center: ['armillary'], corner: ['brazier', 'plant3'] },
  'Brewery and Distillery': { floor: 'stone', ring: [['sacks', 'ksacks'], ['cauldron', 'kcauldron'], ['barrel', 'barrel2', 'barrelsJ', 'barrel3', 'barrel4'], ['shelfL']], island: ['keg'], top: ['bottle'], corner: ['barrel', 'kegcart', 'sacks2'] },
  'Enchanting Sanctum': { floor: 'wood2', pattern: 'centerpiece', piece: 'orrery', clear: 1.0, wall: ['bookshelf2', 'sMagic', 'shelf', 'candleStand', 'sCrystals', 'chestGold', 'bookshelf3'], corner: ['candleStand', 'lampStand', 'elemental'] },
  'Infirmary and Bathhouse': { floor: 'wood2', pattern: 'ward', bed: 'cot', between: 'sidetable', wall: ['shelf', 'bathS'], center: ['tRect'], top: ['jars', 'bottle', 'papers'], corner: ['bucket', 'lantern'] },
  'Library and Scriptorium': { floor: 'wood2', pattern: 'ranges', shelf: 'bookshelf', shelf2: 'bookshelf2', wall: ['writing', 'bookshelf3', 'sTomes', 'sScrolls'], group: { t: ['tRect', 'tRect2'], seats: ['chair', 'chair2'], top: ['books', 'books3', 'inkwell', 'scrolls', 'papers', 'candles', 'writingC'], max: 4 }, corner: ['globe', 'lampStand'] },
  'Magical Engineering Workshop': { floor: 'stone', pattern: 'centerpiece', piece: 'orreryL', clear: 0.6, wall: ['shelf', 'telescope', 'tRect4', 'anvil2', 'crate', 'tLong', 'toolbox', 'jshelf2'], top: ['hammer', 'papers', 'globeS', 'toolbox', 'writingC'], corner: ['brazier', 'crate2', 'crate7'] },
  'Shrine': { floor: 'stone', pattern: 'nave', focus: 'thShrine', flank: 'thCandle', pew: 'thCushion', wall: ['plant2', 'idol'], corner: ['thCandle', 'plant'] },
  'Smithy (advanced)': { floor: 'stone', pattern: 'forge', wall: ['sSmith', 'rack', 'sArmor', 'armorG', 'rack2', 'forgeFuel', 'grind2', 'sWeapons', 'anvil2'], corner: ['barrel', 'brazier', 'forgeFuel'] },
  'Stables and Menagerie': { floor: 'stone', pattern: 'stalls', stall: 3.2, animals: ['griffon', 'horse', 'wyvern', 'cockatrice'], trough: 'bucket', wall: ['sacks', 'wicker', 'baskets'], corner: ['sacks', 'wheelbarrow'] },
  'Training Hall and Armory': { floor: 'wood', pattern: 'open', dummies: ['mannequin'], wall: ['rack', 'armor', 'sWeapons', 'rack2', 'armorG', 'sArmor', 'chestSteel', 'bench'], corner: ['barrel', 'brazier', 'hero'] },
  'Vault of Stillness': { floor: 'stone', pattern: 'hoard', wall: ['tchest', 'chestGold', 'chestSteel', 'tchest2', 'lockbox', 'shelf', 'art', 'shelfL'], hoard: ['gold', 'gold2', 'goldS', 'goldSacks', 'ingots', 'goldSacks', 'tchest'], corner: ['candleStand', 'goldSacks'] },
  'War Room and Scrying Hall': { floor: 'wood2', pattern: 'centerpiece', piece: 'tLong', clear: 0.95, seatRing: true, ringSeat: 'chair', wall: ['bookshelf', 'telescope', 'armor', 'shelf', 'chestSteel'], top: ['papers', 'crystal', 'scroll', 'candles'], corner: ['lampStand', 'globe'] },
  'Waystone Gate': { floor: 'stone', pattern: 'centerpiece', piece: 'statuePlat', clear: 1.4, wall: ['candleStand', 'swordStatue', 'elemental', 'candleStand'], corner: ['brazier', 'brazier2'] },
  'Artisan\'s Hall': { floor: 'wood', wall: ['loom', 'shelf', 'ovenS', 'canvas', 'spinning', 'grind'], center: ['tLong', 'tRect'], top: ['hammer', 'jars', 'papers'], corner: ['crate', 'barrel'] },
};
const ALIAS = { 'Infirmary': 'Infirmary and Bathhouse', 'Library': 'Library and Scriptorium' };

export function recipeFor(room) {
  if (room.type === 'facility') { const n = room.facility?.name || room.name; return R[n] || R[ALIAS[n]] || R["Artisan's Hall"]; }
  return R[room.type] || null;
}

function rng(seed) { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// pieces drawn sideways in the packs (their back is on the left): turned a quarter so the back is up like the rest
const SIDEWAYS = { wardrobe: 90, wardrobe2: 90 };
const UPRIGHT = /^(statue|saint|goddess|paladin|hero|fighter|mannequin|elemental|angel|fountain|gold|ingots|gems|goblet|crown|pottery|gourds|soup|baskets|barrelsJ|toolbox|forgeFuel|wheelbarrow|kegcart|candle|lamp|lantern|brazier|plant|pot|barrel|keg|bucket|flowers|vase|globe|armillary|thCandle|idol|crystal|chandelier|jars|sacks|firewood)/;
const size = (id, rot) => { const s = SIZES[id] || [1, 1]; return (rot + (SIDEWAYS[id] || 0)) % 180 ? [s[1], s[0]] : [s[0], s[1]]; };

export function layoutRoom(room) {
  const rec = recipeFor(room); if (!rec) return null;
  const { w: W, h: H } = room, r = rng(room.id + W + 'x' + H);
  const items = [], seats = [], tables = [];
  // occupancy on a quarter-cell grid
  const Q = 4, gw = Math.round(W * Q), gh = Math.round(H * Q), occ = new Uint8Array(gw * gh);
  const free = (x, y, w, h) => { if (x < 0 || y < 0 || x + w > W + 1e-6 || y + h > H + 1e-6) return false; for (let j = Math.floor(y * Q); j < Math.ceil((y + h) * Q); j++) for (let i = Math.floor(x * Q); i < Math.ceil((x + w) * Q); i++) if (occ[j * gw + i]) return false; return true; };
  const mark = (x, y, w, h, v = 1) => { for (let j = Math.max(0, Math.floor(y * Q)); j < Math.min(gh, Math.ceil((y + h) * Q)); j++) for (let i = Math.max(0, Math.floor(x * Q)); i < Math.min(gw, Math.ceil((x + w) * Q)); i++) occ[j * gw + i] = v; };
  const put = (id, x, y, rot = 0, layer = 1, block = true) => { const [w, h] = size(id, rot); items.push({ id, x: room.x + x, y: room.y + y, w, h, rot: (rot + (SIDEWAYS[id] || 0)) % 360, layer }); if (block) mark(x, y, w, h); return { x, y, w, h }; };
  // keep the doorway and a path in front of it clear
  const door = room.door || 'bottom', D = 1.6, DZ = 1.1;
  if (door === 'bottom') mark(W / 2 - D / 2 - 0.3, H - DZ, D + 0.6, DZ);
  if (door === 'top') mark(W / 2 - D / 2 - 0.3, 0, D + 0.6, DZ);
  if (door === 'left') mark(0, H / 2 - D / 2 - 0.3, DZ, D + 0.6);
  if (door === 'right') mark(W - DZ, H / 2 - D / 2 - 0.3, DZ, D + 0.6);
  // Restaurant layout rules (gofoodservice seating guide, 1 square = 5 ft):
  //  main walkway 48-60" -> 0.85 sq from the door to the middle of the room; 36" kept clear to exits;
  //  42-60" between parallel tables -> 0.75 sq aisle; chairs sit 18-24" off the table edge -> 0.28 sq;
  //  booths line the walls (no chair pulled out on the wall side); party mix 40/30/20 two/four/six-tops.
  if (rec.lane) {
    const L = rec.lane;
    if (door === 'bottom') mark(W / 2 - L / 2, H / 2, L, H / 2); if (door === 'top') mark(W / 2 - L / 2, 0, L, H / 2);
    if (door === 'left') mark(0, H / 2 - L / 2, W / 2, L); if (door === 'right') mark(W / 2, H / 2 - L / 2, W / 2, L);
    // the busiest path (bar/kitchen side to the far tables) gets a 54" cross aisle
    if (W >= 10 && H >= 8) { if (door === 'top' || door === 'bottom') mark(4.8, H / 2 - 0.45, W - 7.6, 0.9); else mark(W / 2 - 0.45, 4.8, 0.9, H - 7.6); }
  }
  for (const o of room.openings || []) { // where a wing joins, keep a walkway clear
    const a = Math.max(0, o.from - 0.2), b = o.to + 0.2;
    if (o.side === 'top') mark(a, 0, b - a, DZ); if (o.side === 'bottom') mark(a, H - DZ, b - a, DZ);
    if (o.side === 'left') mark(0, a, DZ, b - a); if (o.side === 'right') mark(W - DZ, a, DZ, b - a);
  }

  // the hall's bar runs along the right wall
  let barRect = null;
  if (rec.bar && W >= 8 && !room.wingPart) {
    // the L-shaped bar (stools drawn in) goes in a back corner, never on the door's wall
    const corner = { bottom: [0, 'tr'], left: [0, 'tr'], top: [180, 'bl'], right: [270, 'tl'], none: [0, 'tr'] }[door] || [0, 'tr'];
    const [brot, where] = corner, [bw, bh] = size('bar', brot);
    const bx = where === 'tr' ? W - bw - 0.1 : 0.1, by = where === 'bl' ? H - bh - 0.1 : 0.1;
    const p = put('bar', bx, by, brot); barRect = p;
    mark(p.x - 0.9, p.y - (where === 'bl' ? 0.9 : 0), p.w + 1.0, p.h + 0.9); // 30" customer traffic beyond the stools
    if (where === 'tr') { const [kw, kh] = size('keg', 90), kx = W - kw - 0.1, ky = p.h + 0.9; if (free(kx, ky, kw, kh)) put('keg', kx, ky, 90); }
  }


  // Kitchens (webstaurant/rti/starcraft guides): a zone layout. Starting at the door to the hall and going round the walls:
  // the cooking line (grouped under one hood) nearest the service door, then prep counters as landing space beside it,
  // then dry and cold storage, then washing back by the entrance. Zones touch so the work triangle stays short
  // (each leg 4-9 ft, total under 26 ft); a 42-48" work aisle (0.8 sq) runs round a centre island in bigger kitchens.
  if (rec.ring) {
    const per = 2 * (W + H);
    const sideOf = (pp) => { pp = ((pp % per) + per) % per; if (pp < W) return ['top', pp, 0]; if (pp < W + H) return ['right', pp - W, 90]; if (pp < 2 * W + H) return ['bottom', pp - W - H, 180]; return ['left', pp - 2 * W - H, 270]; };
    const doorP = { top: W / 2, right: W + H / 2, bottom: W + H + W / 2, left: 2 * W + H + H / 2, none: 0.3 }[door] ?? 0.3;
    let pp = doorP + 1.1, guard = 0;
    // after the first lap, keep going round with storage and counters only (one cook line, one of each feature)
    const ONE = /^(oven|jOven|stove|cauldron|loom|spinning|s[A-Z]|washtub|tub$|writing|chestGold|tchest)/;
    const laps = [rec.ring, rec.ring.map((z) => z.filter((id) => !ONE.test(id))).filter((z) => z.length), rec.ring.map((z) => z.filter((id) => !ONE.test(id))).filter((z) => z.length)];
    for (const lap of laps) for (const zone of lap) {
      for (const id of zone) {
        let placedOne = false;
        while (!placedOne && guard++ < 400 && pp < doorP + per - 1.1) {
          const [side, along, r0] = sideOf(pp); const rot = UPRIGHT.test(id) ? 0 : r0; const [w, h] = size(id, rot);
          const len = side === 'top' || side === 'bottom' ? W : H, alen = side === 'top' || side === 'bottom' ? w : h, depth = side === 'top' || side === 'bottom' ? h : w;
          if (along + alen > len - 0.05) { pp += len - along + 0.05; continue; } // turn the corner
          let x, y;
          if (side === 'top') { x = along; y = 0.08; } else if (side === 'right') { x = W - depth - 0.08; y = along; }
          else if (side === 'bottom') { x = W - along - alen; y = H - depth - 0.08; } else { x = 0.08; y = H - along - alen; }
          if (free(x, y, w, h)) { const p0 = put(id, x, y, rot); if (/^t[A-Z]/.test(id)) tables.push(p0); pp += alen + 0.08; placedOne = true; }
          else pp += 0.25;
        }
      }
      pp += 0.6; // a short gap between work zones
    }
    // centre island with a work aisle all round it
    const m2 = 0.8 + 0.95;
    // work islands: as many benches as fit in the middle, each with a work aisle all round it
    const isl = rec.island || [];
    if (isl.length) {
      const id0 = isl.find((id) => { const [w, h] = size(id, 0); return w <= W - 2 * m2 && h <= H - 2 * m2; });
      if (id0) {
        const [w, h] = size(id0, 0), gx = w + 0.9, gy = h + 1.1;
        const nx = Math.max(1, Math.floor((W - 2 * m2 + 0.9) / gx)), ny = Math.max(1, Math.floor((H - 2 * m2 + 1.1) / gy));
        const x0 = (W - (nx * gx - 0.9)) / 2, y0 = (H - (ny * gy - 1.1)) / 2;
        let cap = rec.islands ?? (W * H >= 120 ? 4 : 2), cnt = 0;
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          if (nx * ny > cap && ((j * nx + i) % Math.ceil(nx * ny / cap)) || cnt >= cap) continue;
          const id = isl[(i + j) % isl.length], [iw, ih] = size(id, 0), x = x0 + i * gx + (w - iw) / 2, y = y0 + j * gy + (h - ih) / 2;
          if (free(x - 0.4, y - 0.4, iw + 0.8, ih + 0.8)) { tables.push(put(id, x, y, 0)); cnt++; }
        }
      }
    }
  }


  // ---------- facility layout patterns (see LAYOUT-RULES.md for the sources) ----------
  // A local frame along one wall: u runs along the wall, v goes out into the room.
  const frame = (side) => {
    const L = side === 'top' || side === 'bottom' ? W : H, Dp = side === 'top' || side === 'bottom' ? H : W;
    const wallRot0 = { top: 0, bottom: 180, left: 270, right: 90 }[side]; // back to this wall
    const faceRot = { top: 180, bottom: 0, left: 90, right: 270 }[side];  // front toward this wall
    const toRoom = (u, v, a, d) => side === 'top' ? [u, v, a, d] : side === 'bottom' ? [W - u - a, H - v - d, a, d] : side === 'left' ? [v, u, d, a] : [W - v - d, u, d, a];
    const dims = (id, rot) => { const [rw, rh] = size(id, rot); return side === 'top' || side === 'bottom' ? [rw, rh] : [rh, rw]; };
    const place = (id, u, v, rot, { block = true, layer = 1, center = false } = {}) => {
      const [a, d] = dims(id, rot); const uu = center ? u - a / 2 : u, vv = center ? v - d / 2 : v;
      const [x, y, w, h] = toRoom(uu, vv, a, d);
      if (x < -0.01 || y < -0.01 || x + w > W + 0.01 || y + h > H + 0.01) return null;
      if (block && !free(x, y, w, h)) return null;
      return block ? put(id, x, y, rot, layer) : (items.push({ id, x: room.x + x, y: room.y + y, w, h, rot: (rot + (SIDEWAYS[id] || 0)) % 360, layer }), { x, y, w, h });
    };
    const clear = (u, v, a, d) => { const [x, y, w, h] = toRoom(u, v, a, d); mark(x, y, w, h); };
    return { L, D: Dp, wallRot0, faceRot, place, clear, dims };
  };
  const opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left', none: 'top' };
  const longSides = W >= H ? ['top', 'bottom'] : ['left', 'right'];
  const pat = room.wingPart ? null : rec.pattern;

  // Chapel / shrine / stage (church seating guides): the focus on the wall facing the door, pews in two blocks
  // either side of a 5 ft centre aisle, 36" from pew to pew, 3 ft side aisles, every seat turned to the focus.
  if (pat === 'nave') {
    const f = frame(opposite[door] || 'top');
    const [fa] = f.dims(rec.focus, f.wallRot0);
    f.place(rec.focus, (f.L - fa) / 2, 0.1, f.wallRot0);
    for (const s of [-1, 1]) if (rec.flank) f.place(rec.flank, f.L / 2 + s * (fa / 2 + 0.5), 0.25, 0, { center: false });
    f.clear(f.L / 2 - 0.5, 1.2, 1.0, f.D - 1.2); // centre aisle
    const [pa, pd] = f.dims(rec.pew, f.faceRot), pitch = Math.max(pd + 0.25, 0.6);
    for (let v = 1.7; v + pd < f.D - 1.1; v += pitch) for (const s of [-1, 1]) {
      const start = s < 0 ? 0.6 : f.L / 2 + 0.5, end = s < 0 ? f.L / 2 - 0.5 : f.L - 0.6;
      for (let u = start; u + pa <= end + 0.01; u += pa + 0.05) { const p0 = f.place(rec.pew, u, v, f.faceRot); if (p0) seats.push({ x: room.x + p0.x + p0.w / 2, y: room.y + p0.y + p0.h / 2 }); }
    }
  }

  // Infirmary (Nightingale ward): beds head-on to both long walls, a cabinet between each pair, the middle left open.
  if (pat === 'ward') {
    for (const side of longSides) {
      const f = frame(side); const [ba] = f.dims(rec.bed, f.wallRot0);
      for (let u = 0.6; u + ba < f.L - 0.5; u += ba + 0.9) { if (f.place(rec.bed, u, 0.1, f.wallRot0)) f.place(rec.between, u + ba + 0.2, 0.1, f.wallRot0); }
    }
  }

  // Stables / kennels (barn design guides): stalls along both long walls with low partitions, a 12 ft centre aisle,
  // feed and tack kept together at the far end so the middle stays clean.
  if (pat === 'stalls') {
    const [cw] = [rec.stall || 2.4];
    for (const side of longSides) {
      const f = frame(side), depth = Math.min(rec.stall || 2.4, (f.D - 1.6) / 2);
      if (depth < 1) continue;
      let k2 = 0;
      for (let u = 0.6; u + cw <= f.L - 0.4; u += cw) {
        // a low partition between stalls, stretched to the stall depth
        const [px, py, pw, ph] = (() => { const t = side === 'top' ? [u - 0.07, 0.1, 0.14, depth] : side === 'bottom' ? [W - u - 0.07, H - 0.1 - depth, 0.14, depth] : side === 'left' ? [0.1, u - 0.07, depth, 0.14] : [W - 0.1 - depth, u - 0.07, depth, 0.14]; return t; })();
        if (!free(px, py, pw, ph)) continue;
        const vert = side === 'top' || side === 'bottom';
        items.push({ id: 'lowwall', x: room.x + px, y: room.y + py, w: pw, h: ph, rot: vert ? 90 : 0, layer: 1 }); mark(px, py, pw, ph);
        const an = rec.animals[k2 % rec.animals.length];
        if (f.place(an, u + cw / 2, depth / 2 + 0.15, f.wallRot0, { center: true })) k2++;
        f.place(rec.trough || 'bucket', u + 0.25, 0.2, 0);
      }
      f.clear(0, depth + 0.1, f.L, 0.1);
    }
  }

  // Greenhouse / garden (peninsular benches): benches run out from the side walls with 18" work aisles,
  // and one wide centre aisle carries the traffic.
  if (pat === 'peninsula') {
    const along = W >= H ? 'left' : 'top'; // the centre aisle runs the long way
    for (const side of longSides) {
      const f = frame(side), reach = (f.D - 1.1) / 2;
      const [ba, bd] = f.dims(rec.bench, side === 'top' || side === 'bottom' ? 90 : 0);
      for (let u = 0.6; u + ba < f.L - 0.4; u += ba + 0.35) {
        const p0 = f.place(rec.bench, u, 0.1, side === 'top' || side === 'bottom' ? 90 : 0);
        if (p0) tables.push(p0);
      }
    }
  }

  // Library (stack layout): double-faced shelf ranges in the far half with 42" aisles between them,
  // reading tables in the quieter half near the door.
  if (pat === 'ranges') {
    const f = frame(opposite[door] || 'top');
    const [sa, sd] = f.dims(rec.shelf, 90);
    const rows = Math.max(1, Math.floor((f.D * 0.5) / (2 * sd + 0.7)));
    for (let r0 = 0; r0 < rows; r0++) {
      const v = 0.3 + r0 * (2 * sd + 0.7);
      for (let u = 1.0; u + sa <= f.L - 1.0; u += sa) { f.place(rec.shelf, u, v, 180); f.place(rec.shelf2 || rec.shelf, u, v + sd, 0); }
    }
  }

  // Smithy (smithing guides): forge on the back wall, anvil one pace from its mouth, quench tub beside the anvil,
  // grindstone/vise within two paces to close the triangle; racks and stock kept to the side walls.
  if (pat === 'forge') {
    const f = frame(opposite[door] || 'top');
    const [fa, fd] = f.dims('firepit', 0);
    const fp = f.place('firepit', f.L / 2 - fa / 2, 0.7, 0); // 3 ft off the wall
    if (fp) {
      f.place('anvil', f.L / 2, 0.7 + fd + 0.75, f.wallRot0, { center: true });
      f.place('bucket', f.L / 2 + 0.95, 0.7 + fd + 0.75, 0, { center: true });
      f.place('grind', f.L / 2 - 1.2, 0.7 + fd + 0.6, 0, { center: true });
      f.clear(f.L / 2 - 1.5, 0.7 + fd + 0.2, 3.0, 1.6);
    }
  }

  // Showpieces that need room round them: billiards (5 ft for the cue), a council table (36-48" behind every chair),
  // an orrery, a summoning circle or the waystone.
  if (pat === 'centerpiece') {
    const [cw, ch] = size(rec.piece, 0), cl = rec.clear ?? 1.0;
    const x = (W - cw) / 2, y = (H - ch) / 2;
    if (free(x - cl, y - cl, cw + 2 * cl, ch + 2 * cl)) {
      const p0 = put(rec.piece, x, y, 0); if (/^t[A-Z]/.test(rec.piece)) tables.push(p0);
      if (rec.seatRing) {
        // seats round the council table, chair backs 18" off the edge
        for (const [dx, dy, rot] of [[0, -1, 0], [0, 1, 180], [-1, 0, 270], [1, 0, 90]]) {
          const n = dx === 0 ? Math.max(1, Math.floor(cw / 0.7)) : 1;
          for (let j = 0; j < n; j++) {
            const seat = rec.ringSeat || 'chair', [sw, sh] = size(seat, rot), o = n === 1 ? 0 : -cw / 2 + cw * (j + 0.5) / n;
            const sx = dx === 1 ? x + cw + 0.3 - sw : dx === -1 ? x - 0.3 : x + cw / 2 + o - sw / 2, sy = dy === 1 ? y + ch + 0.3 - sh : dy === -1 ? y - 0.3 : y + ch / 2 - sh / 2;
            put(seat, sx, sy, rot, 0.5, false); seats.push({ x: room.x + sx + sw / 2, y: room.y + sy + sh / 2 });
          }
        }
      }
      mark(x - cl, y - cl, cw + 2 * cl, ch + 2 * cl);
    }
  }

  // Training rooms and the gym (strength-room guides): racks on the walls 36" apart, the middle a clear lifting floor.
  // Training floors: a row of practice dummies across the far third, a full lunge (1.6 sq) apart, with the
  // middle left open for sparring.
  if (pat === 'open' && rec.dummies && W >= 5 && H >= 5) {
    const f = frame(opposite[door] || 'top'), v = Math.min(1.7, f.D * 0.28);
    for (let u = 1.8, k = 0; u < f.L - 1.4 && k < 4; u += 2.3, k++) f.place(rec.dummies[k % rec.dummies.length], u, v, 0, { center: true });
  }
  if (pat === 'open') mark(W * 0.25, H * 0.25, W * 0.5, H * 0.5);
  // Vault: the treasure heaped in the middle, a walkway kept round it
  if (pat === 'hoard') {
    const cx = W / 2, cy = H / 2, rx = Math.max(0.6, W / 2 - 2.1), ry = Math.max(0.6, H / 2 - 2.1);
    for (let k = 0; k < 40; k++) {
      const id = rec.hoard[k % rec.hoard.length]; const [w, h] = size(id, 0);
      const x = cx + (r() * 2 - 1) * rx - w / 2, y = cy + (r() * 2 - 1) * ry - h / 2;
      if (x > 1.2 && y > 1.2 && x + w < W - 1.2 && y + h < H - 1.2 && free(x, y, w, h)) put(id, x, y, 0);
    }
  }


  // Bedrooms (roomsketcher / dimensions.com / censo hotel room guides): you come in past the wardrobe, the bed is
  // the centrepiece, headboard centred on the wall facing the door with a bedside table each side (twin rooms get two
  // matching beds sharing the table between them), a clear walk round the foot of the bed with the dresser across
  // that aisle, a desk and chair as the work zone, a trunk at the foot for luggage and a rug to anchor the bed.
  // Suites add a lounge by the door: sofa, side chair and low table round the fire, and a tub in the sleeping zone.
  if (pat === 'bedroom') {
    const doorPt = { bottom: [W / 2, H], top: [W / 2, 0], left: [0, H / 2], right: [W, H / 2] }[door] || [W / 2, H];
    const dist = (p) => Math.hypot(p.x + p.w / 2 - doorPt[0], p.y + p.h / 2 - doorPt[1]);
    const [ba0, bd0] = size(rec.bed, 0), [sa0] = size(rec.stand, 0);
    let head = opposite[door] || 'top';
    const lenOf = (sd) => (sd === 'top' || sd === 'bottom' ? W : H);
    if (lenOf(head) < ba0 + 2 * sa0 + 0.3) { const alt = (head === 'top' || head === 'bottom' ? ['left', 'right'] : ['top', 'bottom']).filter((sd) => sd !== door).sort((a, b) => lenOf(b) - lenOf(a))[0]; if (alt && lenOf(alt) > lenOf(head)) head = alt; }
    const f = frame(head), sides = (head === 'top' || head === 'bottom' ? ['left', 'right'] : ['top', 'bottom']).filter((sd) => sd !== door);
    const suite = !!rec.lounge, depthBed = suite ? Math.min(f.D * 0.55, bd0 + 2.4) : f.D;
    // place against a wall, trying spots from one end; nearDoor picks which end to try first
    const headGap = (bx) => head === 'top' ? bx.y : head === 'bottom' ? H - bx.y - bx.h : head === 'left' ? bx.x : W - bx.x - bx.w;
    const atWall = (side, id, nearDoor, opts = {}) => {
      const g = frame(side), [a, dd] = g.dims(id, g.wallRot0), [rw, rh] = size(id, g.wallRot0), cand = [];
      for (let u = 0.15; u + a < g.L - 0.1; u += 0.25) {
        const bx = side === 'top' ? { x: u, y: 0.08 } : side === 'bottom' ? { x: W - u - a, y: H - dd - 0.08 } : side === 'left' ? { x: 0.08, y: u } : { x: W - rw - 0.08, y: u };
        bx.w = rw; bx.h = rh; cand.push({ u, bx, d: dist(bx) });
      }
      cand.sort((p, q) => (nearDoor ? p.d - q.d : q.d - p.d));
      for (const c of cand) { if (opts.minHead && side !== head && headGap(c.bx) < opts.minHead) continue; const p0 = g.place(id, c.u, 0.08, g.wallRot0); if (p0) return { p: p0, g, u: c.u, a }; }
      return null;
    };
    // the bed (or a matching pair) centred on the headboard wall, bedside tables touching
    const twin = rec.twin && f.L >= 2 * ba0 + 3 * sa0 + 0.6 && f.D >= 4.5;
    const beds = twin ? 2 : 1, span = beds * ba0 + (beds + 1) * (sa0 + 0.27);
    let u = Math.max(0.1, (f.L - span) / 2), STAND0 = null;
    const fit = f.L >= span + 0.2;
    if (!fit) u = Math.max(0.1, (f.L - ba0) / 2);
    if (fit) { STAND0 = u; u += sa0 + 0.27; }
    const stand = (uu) => { if (f.place(rec.stand, uu, 0.08, f.wallRot0)) f.clear(uu - 0.1, 0.6, sa0 + 0.2, 0.7); }; // you can reach a bedside table
    const bedU = [];
    for (let k = 0; k < beds; k++) { if (f.place(rec.bed, u, 0.06, f.wallRot0)) bedU.push(u); u += ba0 + 0.27; if (fit) { stand(u); u += sa0 + 0.27; } }
    if (STAND0 !== null) stand(STAND0);
    for (const bu of bedU) {
      // anchor rug under the lower two thirds of the bed, trunk at the foot, then a 3 ft walk kept clear
      if (rec.rug) { const [ra, rd] = f.dims(rec.rug, 0); f.place(rec.rug, bu + ba0 / 2, Math.max(rd / 2 + 0.05, bd0 * 0.62), 0, { block: false, layer: 0, center: true }); }
      let v = bd0 + 0.3;
      if (rec.foot && !twin) { const [fa, fd] = f.dims(rec.foot, f.faceRot); if (f.place(rec.foot, bu + (ba0 - fa) / 2, v, f.faceRot)) v += fd + 0.02; }
      f.clear(bu - 0.35, 0.06, 0.3, bd0); f.clear(bu + ba0 + 0.05, 0.06, 0.3, bd0 * 0.6); // reach the bed from both sides
      f.clear(bu - 0.4, v, ba0 + 0.8, 0.65);
    }
    // entry zone: the wardrobe is the first thing past the door
    const ent = sides.length ? atWall(sides[0], rec.entry, true) : null;
    // the dresser faces the foot of the bed across the aisle (on the door wall in a deep room, otherwise a side wall)
    if (rec.across) { const opp = opposite[head]; (opp !== door ? atWall(opp, rec.across, false) : null) || atWall(opp, rec.across, false) || (sides[1] && atWall(sides[1], rec.across, true)); }
    // work zone: desk and chair on the other side wall, toward the window end, the chair turned to the desk
    if (rec.work) {
      const ws = sides[1] || sides[0];
      if (ws) { const d = atWall(ws, rec.work, false, { minHead: 1.25 }) || atWall(ws, rec.work, true, { minHead: 1.25 }); if (d) { const [ca, cd] = d.g.dims(rec.seat, d.g.faceRot), [, dd] = d.g.dims(rec.work, d.g.wallRot0); const pc = d.g.place(rec.seat, d.u + (d.a - ca) / 2, 0.08 + dd + 0.27, d.g.faceRot); d.g.clear(d.u - 0.2, 0.08 + dd + 0.27 + cd, d.a + 0.4, 0.7); /* room to pull the chair out */ if (pc) seats.push({ x: room.x + pc.x + pc.w / 2, y: room.y + pc.y + pc.h / 2 }); tables.push(d.p); } }
    }
    // suite: a tub in the sleeping zone and a lounge round the fire by the door
    if (rec.tub && sides[0]) atWall(sides[0], rec.tub, false);
    if (suite) {
      const lf = frame(opposite[head]);
      const L = rec.lounge, [sw, sd] = lf.dims(L.sofa, lf.faceRot);
      const vC = Math.max(1.3, (f.D - depthBed) / 2 + 0.4), uC = lf.L * 0.5 + (door === opposite[head] ? lf.L * 0.22 : 0);
      if (L.rug) lf.place(L.rug, uC, vC, 0, { block: false, layer: 0, center: true });
      const tb = lf.place(L.table, uC, vC, 0, { center: true });
      // each seat turned to the low table
      const faceTable = (pp) => { if (!pp) return; const it = items[items.length - 1], cx = pp.x + pp.w / 2, cy = pp.y + pp.h / 2, tx = tb.x + tb.w / 2, ty = tb.y + tb.h / 2;
        it.rot = Math.abs(cx - tx) > Math.abs(cy - ty) ? (cx < tx ? 270 : 90) : (cy < ty ? 0 : 180); seats.push({ x: room.x + cx, y: room.y + cy }); };
      if (tb) { tables.push(tb); faceTable(lf.place(L.sofa, uC, vC + 0.35 + sd / 2 + 0.25, lf.faceRot, { center: true })); faceTable(lf.place(L.side, uC + 1.15, vC, (lf.faceRot + 90) % 360, { center: true })); }
      if (rec.hearth === 'lounge') { const side = sides[sides.length - 1]; if (side) atWall(side, 'fireplace', true); }
    }
  }


  // Adventurers' guild hall
  if (pat === 'guildhall') {
    const back = opposite[door] || 'top', sides = (back === 'top' || back === 'bottom' ? ['left', 'right'] : ['top', 'bottom']);
    const doorPt = { bottom: [W / 2, H], top: [W / 2, 0], left: [0, H / 2], right: [W, H / 2] }[door] || [W / 2, H];
    // u along a side wall at the end nearest (or furthest from) the door
    const endU = (side, a, near) => { const g = frame(side), u1 = 0.4, u2 = g.L - a - 0.4;
      const pos = (u) => side === 'top' ? [u + a / 2, 0] : side === 'bottom' ? [W - u - a / 2, H] : side === 'left' ? [0, u + a / 2] : [W, u + a / 2];
      const d = (u) => Math.hypot(pos(u)[0] - doorPt[0], pos(u)[1] - doorPt[1]); return (d(u1) < d(u2)) === near ? u1 : u2; };
    // the fire in the middle of the back wall with its hearth kept clear, trophies hung either side
    const fb = frame(back), [fa, fd] = fb.dims(rec.hearth, fb.wallRot0);
    if (fb.place(rec.hearth, (fb.L - fa) / 2, 0.08, fb.wallRot0)) fb.clear((fb.L - fa) / 2 - 0.5, fd, fa + 1.0, 1.1);
    { let l = (fb.L - fa) / 2 - 0.4, rgt = (fb.L + fa) / 2 + 0.4, k = 0;
      for (const id of rec.trophies) { const [ta] = fb.dims(id, fb.wallRot0); const left = k % 2 === 0; const uu = left ? l - ta : rgt;
        if (uu > 0.2 && uu + ta < fb.L - 0.2 && fb.place(id, uu, 0.06, fb.wallRot0)) { if (left) l -= ta + 0.35; else rgt += ta + 0.35; } k++; } }
    // reception: a long counter out from the side wall by the door, the clerk's stool behind it, a queue space in front
    { const g = frame(sides[0]), rot = g.faceRot, [ca, cd] = g.dims(rec.counter, rot), u0 = endU(sides[0], ca, true) + (endU(sides[0], ca, true) < 1 ? 0.9 : -0.9);
      const pc = g.place(rec.counter, Math.max(0.3, Math.min(g.L - ca - 0.3, u0)), 1.15, rot);
      if (pc) { tables.push(pc); const [sa] = g.dims(rec.clerk, g.wallRot0); const uC = Math.max(0.3, Math.min(g.L - ca - 0.3, u0));
        for (const k of [0.3, 0.7]) g.place(rec.clerk, uC + ca * k - sa / 2, 0.3, g.faceRot); g.clear(uC - 0.2, 1.15 + cd, ca + 0.4, 1.2); } }
    // the job board where everyone gathers, with standing room in front
    { const g = frame(sides[1]), [ba] = g.dims(rec.board, g.wallRot0), u0 = endU(sides[1], ba, true) + (endU(sides[1], ba, true) < 1 ? 0.9 : -0.9);
      const uB = Math.max(0.3, Math.min(g.L - ba - 0.3, u0)); if (g.place(rec.board, uB, 0.04, g.wallRot0)) g.clear(uB - 0.3, 0.7, ba + 0.6, 1.5); }
    // guildmaster's corner: desk and chair, strongbox and records at the back of the board's side
    { const g = frame(sides[1]), B = rec.boss, [da, dd] = g.dims(B.desk, g.wallRot0), uD = endU(sides[1], da, false);
      const pd = g.place(B.desk, uD, 1.3, g.wallRot0);
      if (pd) { tables.push(pd); const [ca2] = g.dims(B.seat, g.faceRot); const ps = g.place(B.seat, uD + (da - ca2) / 2, 0.1, g.wallRot0);
        const [sa2] = g.dims(B.shelf, g.wallRot0); g.place(B.shelf, uD < g.L / 2 ? uD + da + 0.3 : uD - sa2 - 0.3, 0.06, g.wallRot0);
        g.place(B.chest, uD < g.L / 2 ? uD + da + 0.3 : uD - 1.0, 0.85, g.wallRot0); g.clear(uD - 0.2, 1.3 + dd, da + 0.4, 0.8); } }
    // the map table: the heart of the room, chairs all round and the realm's map spread on it
    { const [ma, md] = size(rec.map, 0), y = (H - md) / 2 + (back === 'top' ? -0.3 : back === 'bottom' ? 0.3 : 0), xs = (W - ma) / 2 + (back === 'left' ? -0.3 : back === 'right' ? 0.3 : 0);
      let x = xs, y2 = y; const spots = [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.2], [0, -1.2], [2.5, 0], [-2.5, 0]];
      const hit = spots.find(([ox, oy]) => free(xs + ox - 0.9, y + oy - 0.9, ma + 1.8, md + 1.8)); if (hit) { x = xs + hit[0]; y2 = y + hit[1]; }
      if (hit) { const y = y2;
        const pm = put(rec.map, x, y, 0, 1, false); // marked after the chairs: they tuck under the round edge
        const [tw, th] = size(rec.mapTop, 0); items.push({ id: rec.mapTop, x: room.x + x + (ma - tw) / 2, y: room.y + y + (md - th) / 2, w: tw, h: th, rot: 0, layer: 2 });
        for (const [dx, dy, rot, off] of [[0, -1, 0, -0.5], [0, -1, 0, 0.5], [0, 1, 180, -0.5], [0, 1, 180, 0.5], [-1, 0, 270, 0], [1, 0, 90, 0]]) { const [cw, ch] = size('chair', rot); const cx = x + ma / 2 - cw / 2 + dx * (ma / 2 + cw / 2 + 0.05) + (dy ? off : 0), cy = y + md / 2 - ch / 2 + dy * (md / 2 + ch / 2 - 0.12); /* tucked in: a round table's edge curves away */ if (free(cx, cy, cw, ch)) { put('chair', cx, cy, rot); seats.push({ x: room.x + cx + cw / 2, y: room.y + cy + ch / 2 }); } }
        mark(x + 0.35, y + 0.35, ma - 0.7, md - 0.7); mark(x - 1.2, y - 1.2, ma + 2.4, md + 2.4); // walk all round the map table
      } }
  }

  // walls: one-of-a-kind pieces (hearth, bed, altar...) go first, centred on a wall away from the door;
  // the rest are cycled along every wall, flush and facing into the room
  const ONCE = /^(fireplace|firepit|oven$|bed|bunk|cot$|piano|thShrine|altar|loom|spinning|bathO|bathL|cauldron|orrery|billiards|idol|telescope|desk|writing|cage)/;
  const wallList = rec.wall || [];
  const wallRot = (id, rot) => (UPRIGHT.test(id) ? 0 : rot);
  const anchors = wallList.filter((id) => ONCE.test(id) && !/^cot$/.test(id));
  const fillers = wallList.filter((id) => !anchors.includes(id));
  const walls = [['top', 0], ['left', 270], ['right', 90], ['bottom', 180]].filter(([sd]) => sd !== door);
  const wallBox = (side, rot, id, pos) => {
    const [w, h] = size(id, rot);
    if (side === 'top') return [pos, 0.08, w, h]; if (side === 'bottom') return [pos, H - h - 0.08, w, h];
    if (side === 'left') return [0.08, pos, w, h]; return [W - w - 0.08, pos, w, h];
  };
  // the hearth goes on the wall facing away from the bar/door, with a clear hearth and a cosy nook in front of it
  const HEARTH = /^(fireplace)/;
  // 'long': the longest wall without the door, so the fire can be seen from most tables (shineflame guide: check sight lines from every table)
  const pickHearth = () => rec.hearth === 'long' ? [...walls].sort((a, b) => ((b[0] === 'top' || b[0] === 'bottom') ? W : H) - ((a[0] === 'top' || a[0] === 'bottom') ? W : H))[0]?.[0] : rec.hearth;
  const order = (id) => { if (HEARTH.test(id) && rec.hearth) { const pref = walls.find(([sd]) => sd === pickHearth()); if (pref) return [pref, ...walls.filter((w0) => w0 !== pref)]; } return walls; };
  const barW = rec.bar && W >= 8 && !room.wingPart && (door === 'bottom' || door === 'left') ? size('bar', 0)[0] + 1 : 0;
  if (!room.wingPart) anchors.forEach((id, i) => {
    const ws = order(id);
    for (let k = 0; k < ws.length; k++) {
      const [side, r0] = ws[(HEARTH.test(id) && rec.hearth ? k : i + k) % ws.length]; const rot = wallRot(id, r0); const [w, h] = size(id, rot);
      const len = side === 'top' || side === 'bottom' ? W : H, along = side === 'top' || side === 'bottom' ? w : h;
      // on the bar's wall, centre the hearth in the stretch the bar leaves free
      let lo = 0, hi = len;
      if (barRect) {
        const horiz = side === 'top' || side === 'bottom';
        const touches = side === 'top' ? barRect.y < 0.5 : side === 'bottom' ? barRect.y + barRect.h > H - 0.5 : side === 'left' ? barRect.x < 0.5 : barRect.x + barRect.w > W - 0.5;
        if (touches) { const a = (horiz ? barRect.x : barRect.y) - 1, b = (horiz ? barRect.x + barRect.w : barRect.y + barRect.h) + 1; if (a > len - b) hi = a; else lo = b; }
      }
      const [x, y] = wallBox(side, rot, id, lo + (hi - lo - along) / 2);
      if (!free(x, y, w, h)) continue;
      put(id, x, y, rot);
      if (HEARTH.test(id) && rec.nook) {
        // hearth stone kept clear, then a rug with two chairs turned to the fire
        const out = { top: [0, 1], bottom: [0, -1], left: [1, 0], right: [-1, 0] }[side];
        const fx = x + w / 2, fy = y + h / 2, depth = (out[0] ? w : h) / 2;
        // Fireplace guide (shineflame): a protected zone kept free of chairs, carts and clutter by the layout itself,
        // service routes kept out of it, and seats near the fire set back so guests who don't want the heat aren't crowded in.
        const nx = fx + out[0] * (depth + 1.9), ny = fy + out[1] * (depth + 1.9);
        const keepOut = () => mark(Math.min(fx, nx) - (out[0] ? 0 : 1.6), Math.min(fy, ny) - (out[1] ? 0 : 1.6), out[0] ? Math.abs(nx - fx) + 0.9 : 3.2, out[1] ? Math.abs(ny - fy) + 0.9 : 3.2);
        const hx = fx + out[0] * (depth + 1.0), hy = fy + out[1] * (depth + 1.0); // protected hearth zone
        mark(Math.min(fx, hx) - (out[0] ? 0 : 1.1), Math.min(fy, hy) - (out[1] ? 0 : 1.1), out[0] ? Math.abs(hx - fx) : 2.2, out[1] ? Math.abs(hy - fy) : 2.2);
        if (rec.nook.rug) { const [rw, rh] = size(rec.nook.rug, out[0] ? 90 : 0); items.push({ id: rec.nook.rug, x: room.x + nx - rw / 2, y: room.y + ny - rh / 2, w: rw, h: rh, rot: out[0] ? 90 : 0, layer: 0 }); }
        const face = { top: 180, bottom: 0, left: 90, right: 270 }[side];
        for (const off of [-0.85, 0.85]) {
          const seat = rec.nook.seat, [sw, sh] = size(seat, face);
          const sx = nx + out[0] * 0.35 + (out[0] ? 0 : off) - sw / 2, sy = ny + out[1] * 0.35 + (out[1] ? 0 : off) - sh / 2;
          if (free(sx, sy, sw, sh)) { put(seat, sx, sy, face); seats.push({ x: room.x + sx + sw / 2, y: room.y + sy + sh / 2 }); }
        }
        if (rec.nook.table) { const [tw, th] = size(rec.nook.table, 0); const tx = nx + out[0] * 0.35 - tw / 2, ty = ny + out[1] * 0.35 - th / 2; if (free(tx, ty, tw, th)) put(rec.nook.table, tx, ty, 0); }
        if (rec.nook.clear) keepOut(); // the whole fireside stays a lounge: dining tables keep their distance
        // keep dining tables a step back from the nook so the fire stays in view and nobody is wedged against the heat
        const bx = nx + out[0] * 0.35, by = ny + out[1] * 0.35;
        mark(bx - (out[0] ? 0.6 : 1.9), by - (out[1] ? 0.6 : 1.9), out[0] ? 1.6 : 3.8, out[1] ? 1.6 : 3.8);
      }
      break;
    }
  });
  // booths: bench tables set end-on against the side walls, an aisle apart
  if (rec.booths && !room.wingPart) {
    for (const [side] of walls.filter(([sd]) => sd === 'left' || (sd === 'right' && !rec.bar))) {
      const [bw, bh] = size(rec.booths, 0);
      for (let y = 1.2; y + bh < H - 1.2; y += bh + 0.75) {
        const x = side === 'left' ? 0.08 : W - bw - 0.08;
        if (free(x, y - 0.2, bw + 0.3, bh + 0.4)) { const p = put(rec.booths, x, y, 0); seats.push({ x: room.x + x + 0.15, y: room.y + y + bh / 2 }, { x: room.x + x + bw - 0.15, y: room.y + y + bh / 2 }); }
      }
    }
  }
  let wi = 0; const used = {};
  for (const [side, r0] of walls) {
    const len = side === 'top' || side === 'bottom' ? W : H;
    let pos = 0.2 + r() * 0.3, tries = 0;
    while (pos < len - 0.5 && tries++ < 60 && fillers.length) {
      const id = fillers[wi % fillers.length];
      if ((used[id] || 0) >= Math.max(2, Math.round((W + H) / 8))) { wi++; if (tries > 50) break; continue; }
      const rot = wallRot(id, r0); const [x, y, w, h] = wallBox(side, rot, id, pos);
      const along = side === 'top' || side === 'bottom' ? w : h;
      if (pos + along > len - 0.1) { wi++; if (tries > 50) break; continue; }
      if (free(x, y, w, h)) { put(id, x, y, rot); used[id] = (used[id] || 0) + 1; wi++; pos += along + 0.5 + r() * 1.2; } else pos += 0.25;
    }
  }

  // corners
  for (const [cx, cy] of [[0.1, 0.1], [W - 0.1, 0.1], [0.1, H - 0.1], [W - 0.1, H - 0.1]]) {
    if (!rec.corner?.length) break;
    const id = rec.corner[Math.floor(r() * rec.corner.length)]; const [w, h] = size(id, 0);
    const x = cx < W / 2 ? cx : cx - w, y = cy < H / 2 ? cy : cy - h;
    if (free(x, y, w, h)) put(id, x, y, 0);
  }

  // middle: inner box away from walls
  const m = Math.min(1.4, Math.min(W, H) * 0.2), ix = m, iy = m, iw = W - 2 * m , ih = H - 2 * m;
  if (iw > 0.8 && ih > 0.8) {
    // rows of benches / chairs / cushions facing the top wall (chapel, stage, shrine)
    if (rec.rows && !rec.pattern) {
      const piece = rec.center[0], [pw, ph] = size(piece, 180);
      for (let y = iy + 0.4; y + ph <= iy + ih; y += ph + 0.7) for (let x = ix; x + pw <= ix + iw; x += pw + 0.5) { if (free(x, y, pw, ph)) { const p = put(rec.center[Math.floor(r() * rec.center.length)], x, y, 180); seats.push({ x: room.x + p.x + p.w / 2, y: room.y + p.y + p.h / 2 }); } }
    } else {
      // furniture groups: tables packed over the free middle with an even aisle between them.
      // Tables drawn with their own benches or chairs get no extra seats and keep their own dishes.
      const gp = rec.group;
      if (gp) {
        const SEATED = /^(bdtable|dtable)/;
        const aisle0 = gp.aisle ?? 0.35;
        let aisle = aisle0;
        const foot = (t) => { const [tw, th] = size(t, 0); const ring = SEATED.test(t) ? 0.05 : 0.3; return [tw, th, ring]; }; // 18" chair zone off each table edge
        let placed = 0, k = 0;
        const placeGroup = (tt, fx, y, fw, fh) => {
          const [tw2, th2] = size(tt, 0);
          const cx = fx + fw / 2, cy = y + fh / 2, tx = cx - tw2 / 2, ty = cy - th2 / 2;
            if (gp.rug) { const [rw, rh] = size(gp.rug, 0); items.push({ id: gp.rug, x: room.x + cx - rw / 2, y: room.y + cy - rh / 2, w: rw, h: rh, rot: 0, layer: 0 }); }
            const tp = put(tt, tx, ty, 0); placed++; k++;
            if (SEATED.test(tt)) { tp.seated = true; seats.push({ x: room.x + tx + 0.15, y: room.y + cy }, { x: room.x + tx + tw2 - 0.15, y: room.y + cy }); return; }
            tables.push(tp);
            const seatStart = Math.floor(r() * gp.seats.length);
            // every piece is drawn back-up/front-down: seats turn so their front faces the table
            // two-tops get a chair each side, square/round four-tops one per side, long tables a chair every 30"
            const two = tw2 < 1 && th2 < 1;
            const ringSpots = two ? [[-1, 0, 270], [1, 0, 90]] : [[0, -1, 0], [0, 1, 180], [-1, 0, 270], [1, 0, 90]];
            for (const [dx, dy, rot] of ringSpots) {
              const n = dx === 0 ? Math.max(1, Math.floor(tw2 / 0.7)) : 1;
              const spots = Array.from({ length: n }, (_, j) => (n === 1 ? 0 : -tw2 / 2 + tw2 * (j + 0.5) / n));
              for (const o of spots) {
                for (let q = 0; q < gp.seats.length; q++) {
                  const seat = gp.seats[(seatStart + q) % gp.seats.length]; const [sw, sh] = size(seat, rot);
                  // chair back sits 18" (0.3 sq) out from the table edge; the front tucks under the table
                  const sx = dx === 1 ? tx + tw2 + 0.3 - sw : dx === -1 ? tx - 0.3 : cx + o - sw / 2;
                  const sy = dy === 1 ? ty + th2 + 0.3 - sh : dy === -1 ? ty - 0.3 : cy - sh / 2;
                  // test only the outer edge of the chair zone (the inner part shares grid cells with the table)
                  const ox = dx === 1 ? tx + tw2 + 0.26 : dx === -1 ? tx - 0.3 : sx, oy = dy === 1 ? ty + th2 + 0.26 : dy === -1 ? ty - 0.3 : sy;
                  const ow = dx ? 0.04 : sw, oh = dy ? 0.04 : sh;
                  if (free(ox, oy, ow, oh)) { put(seat, sx, sy, rot, 0.5, false); mark(dx === 1 ? tx + tw2 : dx === -1 ? tx - 0.3 : sx, dy === 1 ? ty + th2 : dy === -1 ? ty - 0.3 : sy, dx ? 0.3 : sw, dy ? 0.3 : sh); seats.push({ x: room.x + sx + sw / 2, y: room.y + sy + sh / 2 }); break; }
                }
              }
            }
        };

        // scan rows across the middle; each row is centred on what fits
        for (let y = iy; y < iy + ih && placed < (gp.max || 99); y += 0.25) {
          let t = gp.t[k % gp.t.length], fw, fh, xs = [];
          // if the next table in the mix can't fit on this row, fall back to the smallest one so space isn't wasted
          aisle = aisle0;
          for (const cand of [t, ...[...gp.t].sort((a, b) => size(a, 0)[0] * size(a, 0)[1] - size(b, 0)[0] * size(b, 0)[1])]) {
            const [tw, th, ring] = foot(cand); fw = tw + 2 * ring; fh = th + 2 * ring; xs = []; aisle = /^tRound/.test(cand) ? aisle0 + 0.12 : aisle0;
            if (y + fh > iy + ih + 0.3) continue;
            for (let x = ix; x + fw <= ix + iw + 0.3; x += 0.25) if (free(x - aisle / 2, y - aisle / 2, fw + aisle, fh + aisle)) { xs.push(x); x += fw + aisle - 0.25; }
            if (xs.length) { t = cand; break; }
          }
          if (!xs.length) continue;
          // spread the tables of this row evenly instead of bunching them to the left
          const span = ix + iw - (xs.length * fw);
          const step = xs.length > 1 ? Math.min((iw - fw) / (xs.length - 1), fw + aisle * 2.2) : 0;
          const start = xs.length > 1 ? ix + (iw - (step * (xs.length - 1) + fw)) / 2 : xs[0];
          let rowPlaced = 0;
          for (let i = 0; i < xs.length && placed < (gp.max || 99); i++) {
            const tt = i === 0 ? t : (foot(gp.t[k % gp.t.length])[0] <= foot(t)[0] && foot(gp.t[k % gp.t.length])[1] <= foot(t)[1] ? gp.t[k % gp.t.length] : t); const [tw2, th2, ring2] = foot(tt);
            let fx = xs[i];
            if (!free(fx - aisle / 2, y - aisle / 2, fw + aisle, fh + aisle)) continue;
            placeGroup(tt, fx, y, fw, fh); rowPlaced++;
          }
          if (rowPlaced) y += fh + aisle - 0.25;
        }
        // second pass: fill any gap that is still big enough with the smallest table
        const small = [...gp.t].sort((a, b) => size(a, 0)[0] * size(a, 0)[1] - size(b, 0)[0] * size(b, 0)[1])[0];
        { const [tw, th, ring] = foot(small), fw = tw + 2 * ring, fh = th + 2 * ring;
          for (let y = iy; y + fh <= iy + ih + 0.3; y += 0.25) for (let x = ix; x + fw <= ix + iw + 0.3; x += 0.25)
            if (placed < (gp.max || 99) && free(x - aisle / 2, y - aisle / 2, fw + aisle, fh + aisle)) placeGroup(small, x, y, fw, fh); }
      }
      // single showpieces, spread across the middle
      let singles = (rec.center || []).slice();
      // bigger rooms get more of the working pieces (not rugs or chandeliers)
      const extra = Math.max(0, Math.round((iw * ih) / 16) - singles.length);
      for (let k = 0; k < extra; k++) { const pool = singles.filter((id) => !/^rug|chandelier|orreryL|armillary|statuePlat|billiards|bathL/.test(id)); if (pool.length) singles.push(pool[k % pool.length]); }
      if (rec.fill) { // storage: stack the floor with goods in loose rows
        for (let y = iy - 0.4; y < iy + ih; y += 0.9) for (let x = ix - 0.4; x < ix + iw; x += 0.9 + r() * 0.3) { const id = singles[Math.floor(r() * singles.length)]; const [w, h] = size(id, 0); if (r() < 0.85 && free(x, y, w, h)) put(id, x, y, [0, 90][Math.floor(r() * 2)] && 0); }
      } else if (singles.length) {
        const n = singles.length, cols = Math.min(n, Math.max(1, Math.floor(iw / 2.2)));
        singles.forEach((id, i) => {
          const [w, h] = size(id, 0); const col = i % cols, row = Math.floor(i / cols), rows = Math.ceil(n / cols);
          const x = ix + (col + 0.5) * iw / cols - w / 2, y = iy + (row + 0.5) * ih / rows - h / 2;
          const big = w * h > 2 || /^rug|chandelier/.test(id);
          if (/^rug/.test(id)) items.push({ id, x: room.x + x, y: room.y + y, w, h, rot: 0, layer: 0 });
          else if (/chandelier/.test(id)) items.push({ id, x: room.x + x, y: room.y + y, w, h, rot: 0, layer: 3 });
          else {
            for (const [ox, oy] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1], [0, -1], [1.6, 1.2], [-1.6, 1.2], [1.6, -1.2], [-1.6, -1.2], [2.4, 0], [-2.4, 0]]) {
              if (free(x + ox, y + oy, w, h)) { const p = put(id, x + ox, y + oy, 0); if (/^t[A-Z]|thTable|billiards/.test(id)) tables.push(p); break; }
            }
          }
        });
      }
    }
  }

  // small things on tables and counters
  const top = rec.top || rec.group?.top || [];
  for (const t of tables) for (let k = 0; k < Math.max(1, Math.round(t.w * t.h * 1.2)); k++) {
    if (!top.length) break; const id = top[Math.floor(r() * top.length)]; const [w, h] = size(id, 0);
    if (w > t.w * 0.9 || h > t.h * 0.9) continue;
    items.push({ id, x: room.x + t.x + 0.05 + r() * (t.w - w - 0.1), y: room.y + t.y + 0.05 + r() * (t.h - h - 0.1), w, h, rot: 0, layer: 2 });
  }
  // loose animals and the like
  for (const id of rec.free || []) {
    for (let k = 0; k < 12; k++) { const rot = [0, 90, 180, 270][Math.floor(r() * 4)]; const [w, h] = size(id, rot); const x = 0.6 + r() * (W - w - 1.2), y = 0.6 + r() * (H - h - 1.2); if (free(x, y, w, h)) { put(id, x, y, rot); break; } }
  }
  const out = pat === 'bedroom' ? items : items.filter((i) => !/^rug/.test(i.id)); // rugs only anchor beds; none in the hall
  out.sort((a, b) => a.layer - b.layer);
  return { floor: rec.floor, items: out, seats };
}

// ---- drawing ----
const IMG = {}; let loading = null;
export function decorImage(id) {
  if (typeof Image === 'undefined') return null;
  if (!IMG[id]) { const im = new Image(); im.src = `/assets/decor/${id}.webp`; im.onload = () => { im.ready = true; DecorEvents.onload?.(); }; IMG[id] = im; }
  return IMG[id].ready ? IMG[id] : null;
}
export const DecorEvents = { onload: null };
const PAT = {};
export function drawDecorFloor(g, room, floor, cell) {
  const im = decorImage('floor-' + floor); if (!im) return false;
  const tiles = SIZES['floor-' + floor][0];
  if (!PAT[floor]) PAT[floor] = g.createPattern(im, 'repeat');
  const pat = PAT[floor], k = (cell * tiles) / im.width;
  pat.setTransform?.(new DOMMatrix([k, 0, 0, k, room.x * cell, room.y * cell]));
  g.fillStyle = pat; g.fillRect(room.x * cell, room.y * cell, room.w * cell, room.h * cell);
  return true;
}
export function drawDecorItems(g, layout, cell) {
  for (const it of layout.items) {
    const im = decorImage(it.id); if (!im) continue;
    const x = it.x * cell, y = it.y * cell, w = it.w * cell, h = it.h * cell;
    if (!it.rot) { g.drawImage(im, x, y, w, h); continue; }
    g.save(); g.translate(x + w / 2, y + h / 2); g.rotate((it.rot * Math.PI) / 180);
    const [iw, ih] = it.rot % 180 ? [h, w] : [w, h]; g.drawImage(im, -iw / 2, -ih / 2, iw, ih); g.restore();
  }
}

// ---- walls: timber or stone wall strips with posts, plus a framed door ----
export function drawWallRun(g, x0, y0, x1, y1, cell, mat = 'wood', posts = true) {
  const im = decorImage('wall-' + mat); if (!im) return false;
  const len = Math.hypot(x1 - x0, y1 - y0); if (len < 0.05) return true;
  const T = 0.5 * cell, tile = (im.width / 64) * cell * (0.5 / 0.36);
  g.save(); g.translate(x0 * cell, y0 * cell); g.rotate(Math.atan2(y1 - y0, x1 - x0));
  // dark timber edge under the planks so the wall reads at any zoom
  g.fillStyle = '#24140a'; g.fillRect(-T * 0.1, -T / 2 - 1.5, len * cell + T * 0.2, T + 3);
  g.shadowColor = 'rgba(20,10,4,.5)'; g.shadowBlur = cell * 0.18;
  for (let t = 0; t < len * cell - 0.5; t += tile) {
    const wpx = Math.min(tile, len * cell - t);
    g.drawImage(im, 0, 0, im.width * (wpx / tile), im.height, t, -T / 2, wpx, T);
  }
  g.shadowColor = 'transparent';
  if (posts) {
    const pim = decorImage('pillar-' + mat);
    if (pim) {
      const P = 0.62 * cell, n = Math.max(1, Math.round(len / 3));
      for (let i = 0; i <= n; i++) g.drawImage(pim, (len * cell * i) / n - P / 2, -P / 2, P, P);
    }
  }
  g.restore(); return true;
}
// a door: wooden frame across the gap and the leaf swung open into the room
export function drawDoor(g, cx, cy, horiz, inward, cell) {
  const fr = decorImage('doorframe'), lf = decorImage('doorleaf'); if (!fr) return false;
  g.save(); g.translate(cx * cell, cy * cell); if (!horiz) g.rotate(Math.PI / 2);
  const fw = 1.9 * cell, fh = fw * (fr.height / fr.width); g.drawImage(fr, -fw / 2, -fh / 2, fw, fh);
  if (lf) { const lw = 0.95 * cell, lh = lw * (lf.height / lf.width); g.save(); g.translate(-0.6 * cell, 0); g.rotate((inward ? 1 : -1) * Math.PI / 2.6); g.drawImage(lf, 0, -lh / 2, lw, lh); g.restore(); }
  g.restore(); return true;
}
