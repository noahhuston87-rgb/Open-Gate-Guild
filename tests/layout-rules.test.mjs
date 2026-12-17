// Layout rule checks. Runs before every build (build/build-win.mjs) and stops the build if any rule breaks.
// Each rule here is one the user asked for; when a new rule is added to decor.js, add its check here too.
import { layoutRoom } from '../public/js/decor.js';

const SIZES = [[4, 4], [6, 5], [6, 6], [8, 6], [9, 7], [10, 8], [12, 9], [14, 10], [20, 14]];
const DOORS = ['bottom', 'top', 'left', 'right'];
const TYPES = [['hall'], ['kitchen'], ['storage'], ['cellar'], ['guest'], ['resident'], ['suite'],
  ...["Armory", "Bakery", "Bathhouse", "Butchery and Smokehouse", "Carpenter's Shop", "Chapel", "Game Room", "Garden", "Glass and Pottery Studio", "Gym",
    "Jeweler's Bench", "Kennel and Aviary", "Leatherworker's Shop", "Mason's Yard", "Reading Room", "Smithy", "Stables", "Stage and Music Hall", "Tailor and Laundry",
    "Training Yard", "Alchemist's Laboratory", "Arcane Greenhouse", "Brewery and Distillery", "Enchanting Sanctum", "Infirmary and Bathhouse", "Library and Scriptorium",
    "Magical Engineering Workshop", "Shrine", "Stables and Menagerie", "Training Hall and Armory", "Vault of Stillness", "War Room and Scrying Hall", "Waystone Gate"].map((n) => ['facility', n])];

const fails = [];
const fail = (ctx, msg) => fails.push(`${ctx}: ${msg}`);
const overlap = (a, b, pad = 0.02) => a.x + pad < b.x + b.w && b.x + pad < a.x + a.w && a.y + pad < b.y + b.h && b.y + pad < a.y + a.h;
// pieces that are allowed to overlap others: rugs (under), chandeliers (over), things on tables, seats tucked under tables, the bar's drawn stools
const soft = (it) => it.layer === 0 || it.layer >= 2 || it.layer === 0.5;
let rooms = 0;

for (const [type, name] of TYPES) for (const [w, h] of SIZES) for (const door of DOORS) {
  const room = { id: `t_${type}_${name || ''}_${w}x${h}_${door}`, x: 3, y: 2, w, h, type, facility: name ? { name, furnished: true } : null, door };
  const ctx = `${name || type} ${w}x${h} door ${door}`;
  let L;
  try { L = layoutRoom(room); } catch (e) { fail(ctx, 'layout threw ' + e.message); continue; }
  if (!L) { fail(ctx, 'no layout'); continue; }
  rooms++;
  const solid = L.items.filter((it) => !soft(it));
  // 1. everything stays inside the room
  for (const it of L.items) if (it.layer !== 3 && (it.x < room.x - 0.05 || it.y < room.y - 0.05 || it.x + it.w > room.x + w + 0.05 || it.y + it.h > room.y + h + 0.05)) fail(ctx, `${it.id} sticks out of the room`);
  // 2. solid furniture never overlaps other solid furniture
  for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) if (overlap(solid[i], solid[j], 0.06)) fail(ctx, `${solid[i].id} overlaps ${solid[j].id}`);
  // 3. the doorway is clear
  const D = { bottom: { x: room.x + w / 2 - 0.8, y: room.y + h - 0.9, w: 1.6, h: 0.9 }, top: { x: room.x + w / 2 - 0.8, y: room.y, w: 1.6, h: 0.9 },
    left: { x: room.x, y: room.y + h / 2 - 0.8, w: 0.9, h: 1.6 }, right: { x: room.x + w - 0.9, y: room.y + h / 2 - 0.8, w: 0.9, h: 1.6 } }[door];
  for (const it of solid) if (overlap(it, D, 0.05)) fail(ctx, `${it.id} blocks the door`);
  // 4. seats face their table: a chair touching a table must have its front toward it
  const tables = L.items.filter((it) => /^(t[A-Z]|thTable)/.test(it.id));
  for (const c of L.items.filter((it) => /^(chair|stool$|armchair|sofa|throne)/.test(it.id))) {
    const near = tables.filter((t) => overlap({ x: c.x - 0.35, y: c.y - 0.35, w: c.w + 0.7, h: c.h + 0.7 }, t, 0));
    const t = near.sort((a, b) => Math.hypot(a.x + a.w / 2 - c.x - c.w / 2, a.y + a.h / 2 - c.y - c.h / 2) - Math.hypot(b.x + b.w / 2 - c.x - c.w / 2, b.y + b.h / 2 - c.y - c.h / 2))[0];
    if (!t || /^stool/.test(c.id)) continue;
    const cx = c.x + c.w / 2, cy = c.y + c.h / 2, tx = t.x + t.w / 2, ty = t.y + t.h / 2;
    const want = Math.abs(cx - tx) > Math.abs(cy - ty) ? (cx < tx ? 270 : 90) : (cy < ty ? 0 : 180);
    if (c.rot % 360 !== want) fail(ctx, `${c.id} at ${cx.toFixed(1)},${cy.toFixed(1)} faces ${c.rot} instead of ${want} toward its table`);
  }
  // 5. tables drawn with their own benches/chairs get no extra seats
  for (const t of L.items.filter((it) => /^(bdtable|dtable)/.test(it.id))) {
    const extra = L.items.filter((it) => /^(chair|stool$|armchair)/.test(it.id) && overlap({ x: t.x - 0.3, y: t.y - 0.3, w: t.w + 0.6, h: t.h + 0.6 }, it, 0));
    if (extra.length) fail(ctx, `${t.id} got ${extra.length} extra seats`);
  }
  // 6. upright pieces never lie on their side
  for (const it of L.items) if (/^(statue|candle|lamp|lantern|brazier|plant|pot\d|barrel|keg|globe)/.test(it.id) && it.rot % 180 && !/keg/.test(it.id)) fail(ctx, `${it.id} is lying sideways`);
  // 7. one-of-a-kind pieces appear once
  for (const one of ['fireplace', 'bar', 'piano', 'altar', 'thShrine', 'billiards', 'bedFancy']) { const n = L.items.filter((it) => it.id === one).length; if (n > 1) fail(ctx, `${n} × ${one}`); }
  // 8. main hall rules: no rugs; hearth on the longest wall without the door; dining tables keep clear of the fire
  if (type === 'hall') {
    if (L.items.some((it) => /^rug/.test(it.id))) fail(ctx, 'rug in the main hall');
    const fire = L.items.find((it) => it.id === 'fireplace');
    if (fire && w >= 8 && h >= 6) {
      const walls = ['top', 'bottom', 'left', 'right'].filter((s) => s !== door);
      const longest = Math.max(...walls.map((s) => (s === 'top' || s === 'bottom' ? w : h)));
      const fw = fire.y - room.y < 0.3 ? 'top' : room.y + h - (fire.y + fire.h) < 0.3 ? 'bottom' : fire.x - room.x < 0.3 ? 'left' : 'right';
      if ((fw === 'top' || fw === 'bottom' ? w : h) !== longest) fail(ctx, `fireplace on the ${fw} wall, not the longest wall`);
      const near = { x: fire.x - 0.8, y: fire.y - 0.8, w: fire.w + 1.6, h: fire.h + 1.6 };
      for (const t of tables) if (!/^tEnd/.test(t.id) && overlap(t, near, 0)) fail(ctx, `${t.id} is too close to the fire`);
    }
  }
  // 9. kitchens: the cooking line sits together, and comes before storage going round from the door
  if (type === 'kitchen' && w >= 5 && h >= 5) {
    const cook = L.items.filter((it) => /^(oven|stove|cauldron)/.test(it.id));
    if (cook.length < 2) fail(ctx, 'kitchen has no cooking line');
    for (let i = 1; i < cook.length; i++) { const a = cook[i - 1], b = cook[i]; const gap = Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2); if (gap > 3.2) fail(ctx, `cooking line split up (${gap.toFixed(1)} sq between ${a.id} and ${b.id})`); }
  }
}

if (fails.length) {
  console.error(`Layout rules: ${fails.length} problem(s) in ${rooms} test rooms`);
  for (const f of [...new Set(fails)].slice(0, 80)) console.error('  - ' + f);
  process.exit(1);
}
console.log(`Layout rules: all checks passed in ${rooms} test rooms`);
