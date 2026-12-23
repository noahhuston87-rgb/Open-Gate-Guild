import * as R from '../public/js/rules.js';
import { uid } from '../public/js/layout.js';
import { REGIONS, DISTRICTS } from '../public/js/regions.js';
import { decideEvent, gameNow } from './sim.js';

const COLORS = ['#c0392b', '#2e86c1', '#28b463', '#d68910', '#8e44ad', '#16a085', '#cb4335', '#2471a3', '#b9770e', '#7d3c98'];

export function log(state, text, kind = 'info') {
  state.log.push({ t: Date.now(), day: state.clock.day, minute: state.clock.minute, text, kind });
  if (state.log.length > 300) state.log.splice(0, state.log.length - 300);
}

export function refreshTier(state) {
  const inn = state.inn;
  const t = R.computeTier(inn);
  if (t > (inn.peakTier || 1)) {
    inn.peakTier = t;
    log(state, `The Inn rises to Tier ${['I', 'II', 'III', 'IV', 'V'][t - 1]} — ${R.tierInfo(t).name}!`, 'tier');
  }
  // Tier V can be lost: peakTier stays capped at what's actually met for V.
  if (inn.peakTier === 5 && !(inn.level >= 20 && inn.lifetime >= 25000)) inn.peakTier = 4;
}

const usedUnits = (state) => state.rooms.filter(R.countsTowardCap).reduce((a, r) => a + R.roomUnits(r), 0);
const usedSlots = (state) => state.rooms.filter((r) => r.facility && r.facility.kind === 'advanced').length;

export function addPlayerToken(state, playerId) {
  const p = state.players[playerId];
  if (!p || state.tokens.some((t) => t.owner === playerId)) return;
  const hall = state.rooms.find((r) => r.type === 'hall') || state.rooms[0];
  state.tokens.push({ id: uid('t'), floor: hall.floor, x: hall.x + 2.5 + Math.random() * 3, y: hall.y + hall.h - 2.5, name: p.name, color: p.color, owner: playerId, kind: 'player' });
}

export function newPlayer(state, name) {
  const id = uid('p');
  state.players[id] = { id, name: String(name || 'Traveler').slice(0, 32), color: COLORS[Object.keys(state.players).length % COLORS.length] };
  addPlayerToken(state, id);
  log(state, `${state.players[id].name} walks through the Open Gate.`, 'join');
  return id;
}

// Each handler: (state, data, ctx) => error string | undefined. ctx = {role, playerId}
const ownerOnly = new Set(['setInn', 'feed', 'buy', 'newDay', 'room.add', 'room.update', 'room.delete', 'floor.add', 'floor.rename', 'floor.delete',
  'facility.install', 'facility.remove', 'facility.furnish', 'resident.add', 'resident.remove', 'resident.host', 'item.link', 'item.mode', 'item.remove',
  'tavern.set', 'coin.adjust', 'tab.settle', 'token.add', 'token.remove', 'revive', 'reset', 'player.kick', 'npc.comp', 'npc.out', 'event.decide']);

export const handlers = {
  setInn(s, { field, value }) {
    const num = ['level', 'conMod', 'classLevel', 'pb'];
    const big = ['bank', 'lifetime', 'fedToday', 'coin', 'reagents', 'mendingPool'];
    if (num.includes(field)) s.inn[field] = Math.max(field === 'conMod' ? -5 : 1, Math.min(30, Number(value) || 0));
    else if (big.includes(field)) s.inn[field] = Math.max(0, Number(value) || 0);
    else if (field === 'day') s.clock.day = Math.max(1, Math.floor(Number(value) || 1));
    else if (field === 'hour') s.clock.minute = Math.max(0, Math.min(1439, Math.round((Number(value) || 0) * 60)));
    else if (['served', 'nightsRented', 'revenueToday'].includes(field)) s.stats[field] = Math.max(0, Math.floor(Number(value) || 0));
    else if (['name', 'ownerName'].includes(field)) s.inn[field] = String(value).slice(0, 60);
    else return 'Unknown field';
    refreshTier(s);
  },
  feed(s, { sourceId, qty = 1, cr = 10 }) {
    if (s.inn.dead) return 'The hearth is cold — the owner is dead.';
    const src = R.SOURCES.find((x) => x.id === sourceId);
    if (!src) return 'Unknown source';
    qty = Math.max(1, Math.min(999, Math.floor(qty)));
    const per = src.value === 'cr' ? Math.floor(Math.max(10, cr) / 2) : src.value;
    const raw = per * qty;
    const res = R.feed(s.inn, raw, !!src.artifact);
    if (!src.artifact) s.inn.fedToday = res.fedAfter;
    s.inn.bank += res.gained; s.inn.lifetime += res.gained;
    const before = s.inn.lifetime - res.gained;
    for (const m of R.MILESTONES) if (before < m.at && s.inn.lifetime >= m.at) log(s, `Legend milestone reached: ${m.title}! ${m.reward}`, 'tier');
    log(s, `Fed the hearth ${qty} × ${src.label}: +${res.gained} Embers${res.gained < raw ? ` (${raw} raw, past the limit counts half)` : ''}.`, 'ember');
    if (res.death) { s.inn.dead = true; log(s, 'OVERLOAD. The mana floods back through the brand. The owner is dead.', 'danger'); }
    else if (res.strain && !s.inn.strain) { s.inn.strain = true; log(s, 'The hearth strains. Feeding is past twice the limit — one more push could kill the owner.', 'danger'); }
    refreshTier(s);
  },
  newDay(s) { s.inn.fedToday = 0; s.inn.strain = false; log(s, 'A new day dawns. The hearth is ready to be fed again.', 'info'); },
  buy(s, { id }) {
    const u = R.UPGRADES.find((x) => x.id === id);
    if (!u) return 'Unknown upgrade';
    const tier = R.computeTier(s.inn);
    if (u.minTier && tier < u.minTier) return `Needs Tier ${u.minTier}+`;
    if (u.max && (s.inn.bought[id] || 0) >= u.max) return 'Already at max rank';
    const cost = u.cost(s.inn);
    if (s.inn.bank < cost) return `Needs ${cost} Embers (bank has ${s.inn.bank})`;
    s.inn.bank -= cost; s.inn.bought[id] = (s.inn.bought[id] || 0) + 1;
    log(s, `Bought ${u.name} for ${cost} Embers.`, 'ember');
  },
  revive(s) { s.inn.dead = false; s.inn.strain = false; log(s, 'The owner returns. The hearth flickers back to life.', 'tier'); },
  'room.add'(s, { floor, type = 'guest', x = 2, y = 2, w = 6, h = 6, name, grand = false }) {
    const room = { id: uid('r'), floor, x, y, w, h, name: name || R.ROOM_TYPES[type]?.label || 'Room', type, grand: !!grand, door: 'bottom' };
    if (R.countsTowardCap(room) && usedUnits(s) + R.roomUnits(room) > R.roomCap(s.inn)) return `Room cap reached (${R.roomCap(s.inn)}). Buy extra rooms or a wing with Embers.`;
    s.rooms.push(room);
    return { roomId: room.id };
  },
  'room.update'(s, { id, patch }) {
    const r = s.rooms.find((x) => x.id === id); if (!r) return 'No such room';
    const allowed = ['x', 'y', 'w', 'h', 'name', 'type', 'grand', 'door', 'quality', 'floor', 'wings'];
    const next = { ...r };
    for (const k of allowed) if (k in patch) next[k] = patch[k];
    for (const k of ['x', 'y', 'w', 'h']) next[k] = Math.max(k === 'w' || k === 'h' ? 2 : 0, Math.round(next[k]));
    // extra wings (L, T and U shaped rooms): rectangles placed relative to the room's corner
    if (Array.isArray(next.wings)) next.wings = next.wings.slice(0, 6).map((w) => ({ dx: Math.round(+w.dx || 0), dy: Math.round(+w.dy || 0), w: Math.max(1, Math.min(20, Math.round(+w.w || 2))), h: Math.max(1, Math.min(20, Math.round(+w.h || 2))) }));
    else delete next.wings;
    if ((next.grand || next.units > 1) ? (next.w > 20 || next.h > 20) : (next.w > 6 || next.h > 6)) {
      if (!['hallway', 'cellar', 'resident'].includes(next.type)) return next.grand ? 'Grand rooms are at most 100 × 100 ft (20 × 20 squares).' : 'Rooms are at most 30 × 30 ft (6 × 6 squares). Make it a grand room to go bigger.';
    }
    const delta = (R.countsTowardCap(next) ? R.roomUnits(next) : 0) - (R.countsTowardCap(r) ? R.roomUnits(r) : 0);
    if (delta > 0 && usedUnits(s) + delta > R.roomCap(s.inn)) return 'Room cap reached.';
    Object.assign(r, next);
  },
  'room.delete'(s, { id }) { s.rooms = s.rooms.filter((r) => r.id !== id); },
  'floor.add'(s, { name }) { const f = { id: uid('f'), name: name || 'New floor' }; s.floors.push(f); return { floorId: f.id }; },
  'floor.rename'(s, { id, name }) { const f = s.floors.find((x) => x.id === id); if (f) f.name = String(name).slice(0, 40); },
  'floor.delete'(s, { id }) {
    if (s.floors.length <= 1) return 'The Inn needs at least one floor';
    s.floors = s.floors.filter((f) => f.id !== id); s.rooms = s.rooms.filter((r) => r.floor !== id);
    s.tokens.forEach((t) => { if (t.floor === id) t.floor = s.floors[0].id; });
  },
  'facility.install'(s, { roomId, name, kind, floor }) {
    const list = kind === 'advanced' ? R.ADVANCED_FACILITIES : R.BASIC_FACILITIES;
    const f = list.find((x) => x.name === name); if (!f) return 'Unknown facility';
    let r = s.rooms.find((x) => x.id === roomId);
    if (roomId === 'new') {
      if (s.inn.bank < f.cost) return `Needs ${f.cost} Embers`;
      if (kind === 'advanced' && usedSlots(s) >= R.facilitySlots(s.inn)) return 'No free facility slots';
      if (usedUnits(s) + f.rooms > R.roomCap(s.inn)) return `Not enough room cap (needs ${f.rooms})`;
      const fl = floor || s.floors[0].id; const on = s.rooms.filter((x) => x.floor === fl);
      const w = f.rooms === 1 ? 6 : 12, h = f.rooms === 3 ? 12 : 6;
      const right = on.length ? Math.max(...on.map((x) => x.x + x.w)) : 0;
      const col = on.filter((x) => x.x >= right - 12 && x.type === 'facility');
      r = { id: uid('r'), floor: fl, x: right + 1, y: 2, w, h, name: f.name, type: 'facility', units: f.rooms, door: 'left' };
      // stack new facilities in a column to the right
      const stackX = s.rooms.filter((x) => x.floor === fl && x.facilityColumn).reduce((m, x) => Math.max(m, x.y + x.h), 1);
      if (s.rooms.some((x) => x.floor === fl && x.facilityColumn)) { const c0 = s.rooms.find((x) => x.floor === fl && x.facilityColumn); r.x = c0.x; r.y = stackX + 1; }
      r.facilityColumn = true;
      s.rooms.push(r);
    }
    if (!r) return 'Pick a room first';
    const upgrading = r.facility && r.facility.kind === 'basic' && kind === 'advanced';
    if (kind === 'advanced' && !upgrading && usedSlots(s) >= R.facilitySlots(s.inn)) return 'No free facility slots';
    if (kind === 'advanced' && upgrading && usedSlots(s) >= R.facilitySlots(s.inn)) return 'No free facility slots';
    if (s.inn.bank < f.cost) return `Needs ${f.cost} Embers`;
    s.inn.bank -= f.cost;
    r.type = 'facility'; r.facility = { name: f.name, kind, furnished: false }; r.name = f.name;
    log(s, `${f.name} built for ${f.cost} Embers. Furnish its stations to use it.`, 'ember');
  },
  'facility.remove'(s, { roomId }) { const r = s.rooms.find((x) => x.id === roomId); if (r) { delete r.facility; r.type = 'storage'; r.name = 'Empty room'; } },
  'facility.furnish'(s, { roomId, furnished }) { const r = s.rooms.find((x) => x.id === roomId); if (r?.facility) r.facility.furnished = !!furnished; },
  'resident.add'(s, { name, needs = '' }) {
    const t = R.tierInfo(R.computeTier(s.inn));
    if (s.residents.length >= t.residents) return `Max ${t.residents} residents at this tier`;
    let floor = s.floors.find((f) => f.id === 'f_res');
    if (!floor) { floor = { id: 'f_res', name: 'Resident wing' }; s.floors.push(floor); }
    const n = s.rooms.filter((r) => r.floor === 'f_res').length;
    const res = { id: uid('res'), name: String(name || 'Resident').slice(0, 40), needs: String(needs).slice(0, 80), host: false };
    s.rooms.push({ id: uid('r'), floor: 'f_res', x: 2 + (n % 6) * 6, y: 2 + Math.floor(n / 6) * 7, w: 6, h: 6, name: res.name + '\'s room', type: 'resident', residentId: res.id, door: 'bottom' });
    s.residents.push(res);
    log(s, `${res.name} is marked as a resident. Their room shapes itself around them.`, 'join');
  },
  'resident.remove'(s, { id }) { s.residents = s.residents.filter((r) => r.id !== id); s.rooms = s.rooms.filter((r) => r.residentId !== id); },
  'resident.host'(s, { id, host }) {
    const t = R.tierInfo(R.computeTier(s.inn));
    if (host && s.residents.filter((r) => r.host).length >= t.hosts) return `Max ${t.hosts} Hosts at this tier`;
    const r = s.residents.find((x) => x.id === id); if (r) r.host = !!host;
  },
  'item.link'(s, { name, mode = 'inn' }) {
    const tier = R.computeTier(s.inn);
    if (s.items.length >= tier) return `Only ${tier} linked item(s) at this tier`;
    s.items.push({ id: uid('mi'), name: String(name).slice(0, 60), mode });
    log(s, `${name} is fed into the hearth and becomes part of the Inn (${mode === 'inn' ? 'Inn' : 'Occupant'} mode).`, 'ember');
  },
  'item.mode'(s, { id, mode }) { const it = s.items.find((x) => x.id === id); if (it) it.mode = mode; },
  'item.remove'(s, { id }) { s.items = s.items.filter((x) => x.id !== id); },
  'tavern.set'(s, patch) {
    for (const k of ['open', 'rate', 'speed', 'drinkMax', 'paused', 'region', 'district']) if (k in patch) s.tavern[k] = patch[k];
    for (const k of ['rateMin', 'rateMax', 'stayMin', 'stayMax', 'purse']) if (k in patch) { s.tavern[k] = Math.max(0, Number(patch[k]) || 0); s.tavern.crowdHour = null; }
    if (patch.region && REGIONS[patch.region]) log(s, `The Inn now opens onto ${REGIONS[patch.region].name.toLowerCase()}. ${REGIONS[patch.region].note}`, 'info');
    if (patch.district && DISTRICTS[patch.district]) log(s, `The front door faces the ${DISTRICTS[patch.district].name.toLowerCase()}.`, 'info');
    if ('open' in patch) log(s, patch.open ? 'The sign flips to OPEN. The doors swing wide.' : 'The sign flips to CLOSED.', 'info');
  },
  'coin.adjust'(s, { cp }) { s.inn.coin = Math.max(0, s.inn.coin + Math.round(cp)); },
  'tab.settle'(s, { playerId }) {
    const owed = s.tabs[playerId] || 0; s.inn.coin += owed; delete s.tabs[playerId];
    log(s, `${s.players[playerId]?.name || 'A guest'} settles their tab: ${R.money(owed)}.`, 'coin');
  },
  'token.add'(s, { floor, x, y, name, color = '#888' }) { s.tokens.push({ id: uid('t'), floor, x, y, name: String(name || 'Token').slice(0, 30), color, owner: null, kind: 'gm' }); },
  'token.remove'(s, { id }) { s.tokens = s.tokens.filter((t) => t.id !== id); },
  'token.move'(s, { id, x, y, floor }, ctx) {
    const t = s.tokens.find((k) => k.id === id); if (!t) return;
    if (ctx.role !== 'owner' && t.owner !== ctx.playerId) return 'You can only move your own token';
    t.x = Number(x); t.y = Number(y); if (floor) t.floor = floor;
    if (t.kind === 'npc') t.npc.state = 'held';
    return 'silent';
  },
  'token.image'(s, { id, image }, ctx) {
    const t = s.tokens.find((k) => k.id === id); if (!t) return 'No such token';
    if (ctx.role !== 'owner' && t.owner !== ctx.playerId) return 'You can only change your own token';
    if (image && (!/^data:image\/(png|jpeg|webp);base64,/.test(image) || image.length > 120000)) return 'That picture is too big. Try a smaller image.';
    t.image = image || null;
  },
  'quest.post'(s, { title, body, reward }, ctx) {
    s.quests.push({ id: uid('q'), title: String(title || 'A job').slice(0, 80), body: String(body || '').slice(0, 600), reward: String(reward || '').slice(0, 80),
      poster: ctx.role === 'owner' ? 'The Owner' : s.players[ctx.playerId]?.name, posterId: ctx.playerId || 'owner', status: 'open', taker: null, color: Math.floor(Math.random() * 4) });
    log(s, `A new notice is pinned to the quest board: “${title}”.`, 'quest');
  },
  'quest.take'(s, { id }, ctx) {
    const q = s.quests.find((x) => x.id === id); if (!q || q.status !== 'open') return 'Already taken';
    q.status = 'taken'; q.taker = ctx.role === 'owner' ? 'The Owner' : s.players[ctx.playerId]?.name;
    log(s, `${q.taker} takes the job “${q.title}”.`, 'quest');
  },
  'quest.done'(s, { id }, ctx) {
    const q = s.quests.find((x) => x.id === id); if (!q) return;
    q.status = 'done'; log(s, `“${q.title}” is marked complete.`, 'quest');
  },
  'quest.remove'(s, { id }, ctx) {
    const q = s.quests.find((x) => x.id === id); if (!q) return;
    if (ctx.role !== 'owner' && q.posterId !== ctx.playerId) return 'Only the poster or the owner can take this down';
    s.quests = s.quests.filter((x) => x.id !== id);
  },
  order(s, { kind, index, qty = 1 }, ctx) {
    let item;
    if (kind === 'food') item = R.FOOD[index] && { name: R.FOOD[index].name, cp: R.FOOD[index].cp };
    if (kind === 'glass' || kind === 'bottle') {
      const d = R.DRINKS[index]; if (!d) return 'Unknown drink';
      if (d.rank > s.tavern.drinkMax) return `The Inn isn't serving ${d.tier} drinks right now`;
      item = { name: `${d.tier} ${kind === 'glass' ? 'mug' : 'bottle'}`, cp: kind === 'glass' ? d.glass : d.bottle };
    }
    let room = null;
    if (kind === 'room') {
      item = R.ROOM_RATES[index] && { name: R.ROOM_RATES[index].name + ' (1 night)', cp: R.ROOM_RATES[index].cp };
      const q = Math.min(2, index | 0), who0 = ctx.role === 'owner' ? (s.inn.ownerName || 'The Owner') : s.players[ctx.playerId]?.name;
      if (s.rooms.some((r) => r.occupant && r.occupant.player && r.occupant.player === (ctx.playerId || 'owner'))) return 'You already have a room for tonight.';
      room = s.rooms.find((r) => r.type === 'guest' && (r.quality || 0) === q && !r.occupant);
      if (!room) return `No ${R.ROOM_RATES[index]?.name.toLowerCase() || 'room'}s are free tonight.`;
      const now = gameNow(s), checkout = s.clock.day * 1440 + 8 * 60 + (s.clock.minute < 8 * 60 ? -1440 : 0);
      const tok = s.tokens.find((t) => t.owner === (ctx.playerId || 'owner'));
      room.occupant = { name: who0, until: Math.max(checkout, now + 60), token: tok?.id || null, player: ctx.playerId || 'owner' };
      if (tok) Object.assign(tok, { floor: room.floor, x: room.x + room.w / 2, y: room.y + room.h / 2 });
      s.stats.nightsRented++; s.stats.nightsToday = (s.stats.nightsToday || 0) + 1;
      log(s, `${who0} takes ${room.name} for the night. A Hearthkin carries the bags up.`, 'coin');
    }
    if (!item) return 'Unknown item';
    qty = Math.max(1, Math.min(20, qty | 0));
    const who = ctx.role === 'owner' ? (s.inn.ownerName || 'The Owner') : s.players[ctx.playerId]?.name;
    s.orders.push({ id: uid('o'), who, by: ctx.playerId || 'owner', name: item.name, qty, cp: item.cp * qty, status: 'brewing', at: Date.now() });
    if (s.orders.length > 60) s.orders.splice(0, s.orders.length - 60);
    if (ctx.playerId) s.tabs[ctx.playerId] = (s.tabs[ctx.playerId] || 0) + item.cp * qty;
    log(s, `${who} orders ${qty} × ${item.name}. A menu flickers and fades.`, 'order');
  },
  // Guest cards (owner): a meal on the house, or shown the door
  'npc.comp'(s, { id }) {
    const t = s.tokens.find((k) => k.id === id && k.npc); if (!t) return 'They have already gone.';
    const back = Math.min(t.npc.spent, s.inn.coin); s.inn.coin -= back; s.stats.revenueToday = Math.max(0, s.stats.revenueToday - back); t.npc.spent -= back; t.npc.comped = true;
    log(s, `${t.name}'s bill is on the house (${R.money(back)} handed back). They raise a mug to the owner.`, 'coin');
  },
  'npc.out'(s, { id }) {
    const t = s.tokens.find((k) => k.id === id && k.npc); if (!t) return 'They have already gone.';
    t.npc.thrownOut = true; if (t.npc.state === 'resting') { t.npc.state = 'leaving'; const r = s.rooms.find((x) => x.occupant?.token === id); if (r) delete r.occupant; }
    log(s, `The owner shows ${t.name} the door.`, 'npc');
  },
  'event.decide'(s, { id, yes }) { return decideEvent(s, id, !!yes); },
  // Shared dice: "2d6+3", or one of the Inn's own checks with the owner's Hearth Mastery bonus
  roll(s, { expr = '1d20', label = '' }, ctx) {
    const who = ctx.role === 'owner' ? (s.inn.ownerName || 'The Owner') : s.players[ctx.playerId]?.name;
    const preset = { inn: ['Inn check', 'mastery'], brew: ['Brewing check', 'mastery'], mastery: ['Hearth Mastery', 'mastery'] }[expr];
    let n = 1, d = 20, k = 0, name = String(label).slice(0, 40);
    if (preset) { if (ctx.role !== 'owner') return 'Only the owner rolls the Inn\u2019s checks.'; name = preset[0]; k = R.tierInfo(R.computeTier(s.inn)).mastery; }
    else { const m = /^\s*(\d{0,2})d(\d{1,3})\s*([+-]\s*\d{1,3})?\s*$/i.exec(String(expr)); if (!m) return 'Write a roll like 1d20+5 or 2d6.'; n = Math.max(1, Math.min(20, +(m[1] || 1))); d = Math.max(2, Math.min(100, +m[2])); k = m[3] ? +m[3].replace(/\s/g, '') : 0; }
    const rolls = Array.from({ length: n }, () => 1 + Math.floor(Math.random() * d)), total = rolls.reduce((a, b) => a + b, 0) + k;
    const crit = n === 1 && d === 20 ? (rolls[0] === 20 ? ' Natural 20!' : rolls[0] === 1 ? ' Natural 1.' : '') : '';
    log(s, `${who} rolls ${name ? name + ' ' : ''}${n}d${d}${k ? (k > 0 ? '+' : '') + k : ''}: [${rolls.join(', ')}]${k ? ` ${k > 0 ? '+' : '−'} ${Math.abs(k)}` : ''} = ${total}.${crit}`, 'roll');
  },
  chat(s, { text }, ctx) {
    const who = ctx.role === 'owner' ? (s.inn.ownerName || 'The Owner') : s.players[ctx.playerId]?.name;
    const m = /^\/(?:r|roll)\s+(.+)$/i.exec(String(text).trim()); if (m) return handlers.roll(s, { expr: m[1] }, ctx);
    log(s, `${who}: ${String(text).slice(0, 300)}`, 'chat');
  },
  'player.kick'(s, { id }) { delete s.players[id]; s.tokens = s.tokens.filter((t) => t.owner !== id); },
  reset(s) { return 'reset'; },
};

export function dispatch(state, action, data, ctx) {
  const h = handlers[action];
  if (!h) return { error: 'Unknown action' };
  if (ownerOnly.has(action) && ctx.role !== 'owner') return { error: 'Only the owner can do that' };
  const out = h(state, data || {}, ctx);
  if (typeof out === 'string' && out !== 'silent' && out !== 'reset') return { error: out };
  return { ok: true, silent: out === 'silent', reset: out === 'reset', result: typeof out === 'object' ? out : undefined };
}
