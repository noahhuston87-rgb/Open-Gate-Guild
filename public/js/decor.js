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
  kitchen: { floor: 'stone', ring: [['oven', 'stove', 'cauldron'], ['tRect', 'tRect2'], ['shelf', 'barrel', 'sacks', 'shelf2', 'barrel2'], ['washtub', 'bucket']], island: ['tLong', 'tRect'], top: ['kpot', 'bread', 'veg', 'meat', 'cheese', 'pan', 'raw', 'fish'], corner: ['firewood', 'barrel2'] },
  storage: { floor: 'stone', wall: ['shelfL', 'cratesbarrels', 'shelfN', 'crates', 'keg'], center: ['crates2', 'barrel', 'crate', 'sacks', 'barrel3', 'crate2'], corner: ['barrel', 'barrel2', 'sacks'], fill: true },
  cellar: { floor: 'stone', wall: ['keg', 'shelfL', 'cratesbarrels', 'shelfN', 'crates'], center: ['barrel', 'crates2', 'barrel3', 'crate', 'sacks', 'barrel2', 'crate2'], corner: ['barrel', 'lantern'], fill: true },
  guest: { floor: 'wood2', wall: ['bed2', 'sidetable', 'wardrobe', 'dresser'], center: ['rug2'], corner: ['lantern', 'plant'], top: ['candles', 'books'] },
  resident: { floor: 'wood2', wall: ['bed2', 'sidetable', 'wardrobe', 'desk'], center: ['rug2'], corner: ['lantern'], top: ['books', 'papers'] },
  suite: { floor: 'wood2', hearth: 'right', nook: { rug: 'rug3', seat: 'armchair2' }, wall: ['bedFancy', 'fireplace', 'bathO', 'writing', 'sidetable', 'bookshelf', 'dresser2', 'wardrobe2', 'lampStand'], group: { t: ['tRound', 'tEnd'], seats: ['armchair', 'sofa', 'armchair2'], top: ['candles', 'books'], rug: 'rugBear', max: 2, gap: 2.4 }, center: ['chandelier', 'rug3'], corner: ['plant3', 'lampStand', 'chestGold'] },
  'Armory': { floor: 'stone', wall: ['rack', 'armor', 'rack2', 'armorG', 'chestSteel', 'shield'], center: ['tRect2'], top: ['sword', 'axe', 'shield'], corner: ['barrel', 'brazier'] },
  'Bakery': { floor: 'stone', wall: ['oven', 'ovenS', 'shelf', 'sacks', 'ovenS', 'shelf2'], center: ['tRect', 'tRect2'], top: ['bread', 'bread2', 'croissants', 'cake'], corner: ['firewood', 'sacks', 'barrel'] },
  'Bathhouse': { floor: 'stone', wall: ['bathS', 'washtub', 'bathS', 'tub', 'shelf'], center: ['bathL'], corner: ['brazier', 'plant', 'bucket'] },
  'Butchery and Smokehouse': { floor: 'stone', wall: ['stove', 'shelf', 'oven', 'barrel3', 'firewood'], center: ['tRect2', 'tRect'], top: ['raw', 'meat', 'poultry', 'roast'], corner: ['bucket', 'firewood', 'barrel'] },
  "Carpenter's Shop": { floor: 'wood', wall: ['planks', 'shelf', 'planks2', 'crate', 'grind'], center: ['tLong', 'tRect2'], top: ['hammer', 'papers'], corner: ['firewood', 'crate2', 'barrel'] },
  'Chapel': { floor: 'stone', wall: ['statue', 'altar', 'candleStand', 'statue3', 'candleStand'], center: ['bench', 'bench', 'bench', 'bench', 'bench', 'bench'], rows: true, corner: ['candleStand', 'plant2'] },
  'Game Room': { floor: 'wood', wall: ['shelf', 'keg', 'dresser', 'lampStand'], center: ['billiards'], group: { t: ['tRound2'], seats: ['chair', 'chair2'], top: ['cards', 'tankards'], max: 3 }, corner: ['barrel', 'plant'] },
  'Garden': { floor: 'stone', wall: ['plant3', 'pot2', 'plant', 'pot3', 'flowers', 'plant2'], center: ['statue2', 'bench'], corner: ['plant3', 'pot2', 'flowers2'], free: ['goose', 'chicken'] },
  'Glass and Pottery Studio': { floor: 'stone', wall: ['ovenS', 'shelf', 'jars', 'vase', 'shelf2', 'pot2'], center: ['tRect'], top: ['jars', 'vase', 'pot3'], corner: ['firewood', 'pot2', 'bucket'] },
  'Gym': { floor: 'wood', wall: ['rack', 'barrel', 'rack2', 'bench2', 'bucket'], center: ['rug', 'rug2'], corner: ['barrel2', 'bucket', 'lantern'] },
  "Jeweler's Bench": { floor: 'wood2', wall: ['writing', 'lockbox', 'shelf', 'chestGold', 'dresser'], center: ['tCover'], top: ['scales', 'crystal', 'candles'], corner: ['candleStand', 'lockbox2', 'plant'] },
  'Kennel and Aviary': { floor: 'stone', wall: ['cage', 'sacks', 'bucket', 'cage', 'wicker'], corner: ['sacks', 'bucket'], free: ['dog', 'dog2', 'puppy', 'chicken', 'goose'] },
  "Leatherworker's Shop": { floor: 'wood', wall: ['shelf', 'clothing', 'canvas', 'wicker', 'dresser'], center: ['rugAnimal', 'tLong'], top: ['hammer', 'papers'], corner: ['barrel', 'crate'] },
  "Mason's Yard": { floor: 'stone', wall: ['rubble', 'statue2', 'rubble2', 'grind', 'crate'], center: ['statuePlat'], corner: ['rubble', 'bucket'] },
  'Reading Room': { floor: 'wood2', hearth: 'top', nook: { rug: 'rug', seat: 'armchair', table: 'tEnd' }, wall: ['bookshelf', 'bookshelf2', 'fireplace', 'bookshelf3', 'bookshelf'], group: { t: ['tEnd'], seats: ['armchair', 'armchair2'], top: ['books', 'candles', 'inkwell'], rug: 'rug', max: 3 }, corner: ['lampStand', 'plant3', 'globeS'] },
  'Smithy': { floor: 'stone', wall: ['firepit', 'rack', 'shelf', 'armor', 'firewood', 'barrel3'], center: ['anvil', 'grind'], corner: ['bucket', 'firewood', 'barrel'] },
  'Stables': { floor: 'stone', wall: ['sacks', 'bucket', 'wicker', 'barrel'], corner: ['sacks', 'bucket'], free: ['horse', 'horse2', 'foal', 'goat'] },
  'Stage and Music Hall': { floor: 'wood', wall: ['piano', 'lampStand', 'shelf', 'lampStand', 'keg'], center: ['chair', 'chair2', 'chair', 'chair2', 'chair', 'chair', 'chair2', 'chair'], rows: true, corner: ['candleStand', 'plant2'] },
  'Tailor and Laundry': { floor: 'wood2', wall: ['loom', 'spinning', 'washtub', 'clothing', 'canvas', 'tub', 'wardrobe'], center: ['tCover'], top: ['papers', 'scroll'], corner: ['wicker', 'bucket'] },
  'Training Yard': { floor: 'stone', wall: ['rack', 'rack2', 'barrel', 'armor', 'bench'], center: ['rug3'], corner: ['barrel2', 'bucket'] },
  "Alchemist's Laboratory": { floor: 'stone', wall: ['shelf', 'cauldron', 'bookshelf', 'shelf2', 'jars', 'brazier'], center: ['tRect', 'tRect2'], top: ['jars', 'crystal', 'skull', 'candles', 'scroll'], corner: ['barrel', 'pot2', 'candleStand'] },
  'Arcane Greenhouse': { floor: 'stone', wall: ['plant3', 'pot3', 'plant', 'pot2', 'plant2', 'flowers2'], center: ['armillary', 'thTable'], top: ['flowers', 'jars'], corner: ['brazier', 'plant3'] },
  'Brewery and Distillery': { floor: 'stone', wall: ['keg', 'cratesbarrels', 'shelfL', 'keg', 'sacks'], center: ['cauldron', 'barrel', 'barrel2', 'barrel3'], top: ['bottle'], corner: ['barrel', 'sacks', 'firewood'] },
  'Enchanting Sanctum': { floor: 'wood2', wall: ['bookshelf2', 'shelf', 'candleStand', 'chestGold', 'bookshelf3'], center: ['orrery'], group: { t: ['tRound2'], seats: ['stoolC'], top: ['crystal', 'scroll', 'candles'], rug: 'rug3', max: 1 }, corner: ['candleStand', 'lampStand'] },
  'Infirmary and Bathhouse': { floor: 'wood2', wall: ['cot', 'sidetable', 'cot', 'shelf', 'cot', 'bathS'], center: ['tRect'], top: ['jars', 'bottle', 'papers'], corner: ['bucket', 'lantern', 'plant'] },
  'Library and Scriptorium': { floor: 'wood2', wall: ['bookshelf', 'bookshelf2', 'bookshelf3', 'bookshelf', 'writing'], group: { t: ['tRect', 'desk'], seats: ['chair', 'chair2'], top: ['books', 'inkwell', 'scrolls', 'papers', 'candles'], rug: 'rug2', max: 4 }, corner: ['globe', 'lampStand'] },
  'Magical Engineering Workshop': { floor: 'stone', wall: ['shelf', 'telescope', 'shelf2', 'anvil', 'crate'], center: ['orreryL', 'tLong'], top: ['hammer', 'papers', 'globeS'], corner: ['brazier', 'crate2'] },
  'Shrine': { floor: 'stone', wall: ['thShrine', 'candleStand', 'idol', 'candleStand', 'plant2'], center: ['thCushion', 'thCushion2', 'thCushion', 'thCushion2'], rows: true, corner: ['thCandle', 'plant'] },
  'Smithy (advanced)': { floor: 'stone', wall: ['firepit', 'rack', 'armorG', 'rack2', 'shelf', 'firewood'], center: ['anvil', 'grind', 'anvil'], corner: ['bucket', 'barrel', 'brazier'] },
  'Stables and Menagerie': { floor: 'stone', wall: ['cage', 'sacks', 'bucket', 'wicker'], corner: ['sacks'], free: ['griffon', 'horse', 'wyvern', 'cockatrice', 'horse2'] },
  'Training Hall and Armory': { floor: 'wood', wall: ['rack', 'armor', 'rack2', 'armorG', 'chestSteel', 'bench'], center: ['rug', 'rug2'], corner: ['barrel', 'brazier'] },
  'Vault of Stillness': { floor: 'stone', wall: ['chestGold', 'chestSteel', 'lockbox', 'shelf', 'chestGold'], center: ['statuePlat'], corner: ['candleStand'] },
  'War Room and Scrying Hall': { floor: 'wood2', wall: ['bookshelf', 'telescope', 'armor', 'shelf', 'chestSteel'], group: { t: ['tCover2'], seats: ['chair', 'throne'], top: ['papers', 'crystal', 'scroll', 'candles'], rug: 'rug', max: 1 }, center: ['crystalBall'], corner: ['lampStand', 'globe'] },
  'Waystone Gate': { floor: 'stone', wall: ['candleStand', 'statue', 'candleStand'], center: ['statuePlat'], corner: ['brazier'] },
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
const UPRIGHT = /^(statue|candle|lamp|lantern|brazier|plant|pot|barrel|keg|bucket|flowers|vase|globe|armillary|thCandle|idol|crystal|chandelier|jars|sacks|firewood)/;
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
    for (const zone of rec.ring) {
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
    for (const id of rec.island || []) {
      const [w, h] = size(id, 0), iw2 = W - 2 * m2, ih2 = H - 2 * m2;
      if (w > iw2 || h > ih2) continue;
      const x = (W - w) / 2, y = (H - h) / 2;
      if (free(x - 0.8, y - 0.8, w + 1.6, h + 1.6)) { tables.push(put(id, x, y, 0)); break; }
    }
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
    if (rec.rows) {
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
  const out = items.filter((i) => !/^rug/.test(i.id)); // no rugs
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
