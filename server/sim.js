import * as R from '../public/js/rules.js';
import { furnish, entrance, uid } from '../public/js/layout.js';
import { layoutRoom } from '../public/js/decor.js';
import { npcIdentity } from './names.js';
import { rollLook, pickWealth } from '../public/js/regions.js';
import { log, refreshTier } from './actions.js';

// Guests order cheaper than their class allows and carry a purse (copper) they never spend past.
const WEALTH = [
  { id: 'poor', w: 22, food: [0, 1], drink: 0, room: -1, purse: [3, 15] },
  { id: 'modest', w: 34, food: [0, 1, 2], drink: 0, room: 0, purse: [15, 70] },
  { id: 'comfortable', w: 24, food: [2, 4, 6], drink: 1, room: 0, purse: [50, 180] },
  { id: 'wealthy', w: 14, food: [5, 6, 7], drink: 1, room: 1, purse: [150, 600] },
  { id: 'aristocratic', w: 6, food: [7, 9], drink: 2, room: 2, purse: [500, 2000] },
];
const rnd = (a, b) => a + Math.random() * (b - a);
let PORTRAITS = {};
export function setPortraits(m) { PORTRAITS = m || {}; }
function pickPortrait(state, kin) {
  const list = PORTRAITS[kin]; if (!list || !list.length) return null;
  const used = new Set(state.tokens.map((t) => t.npc?.portrait).filter(Boolean));
  const free = list.filter((f) => !used.has('/portraits/' + f));
  const pool = free.length ? free : list;
  return '/portraits/' + pool[Math.floor(Math.random() * pool.length)];
}
const d20 = () => 1 + Math.floor(Math.random() * 20);
const NPC_COLORS = ['#8d6e63', '#7e8f6a', '#6b7f99', '#9a7b5f', '#857090', '#6f8a86'];

function freeSeats(state) {
  const hall = state.rooms.find((r) => r.type === 'hall');
  if (!hall) return [];
  const taken = state.tokens.filter((t) => t.floor === hall.floor);
  const L = layoutRoom(hall); return ((L && L.seats.length ? L.seats : furnish(hall).seats)).filter((s) => !taken.some((t) => Math.hypot(t.x - s.x, t.y - s.y) < 0.6 || (t.npc && t.npc.seat && t.npc.seat.x === s.x && t.npc.seat.y === s.y)));
}

function spawn(state) {
  const door = entrance(state.rooms); if (!door) return;
  const seats = freeSeats(state); if (!seats.length) return;
  const wid = pickWealth(state.tavern.district);
  const wealth = WEALTH.find((w) => w.id === wid) || WEALTH[1];
  const look = rollLook(state.tavern.region, wealth.id);
  const id = { ...npcIdentity(), kin: look.kin, job: look.job };
  const hostile = Math.random() < 0.06;
  const seat = seats[Math.floor(Math.random() * seats.length)];
  const tok = { id: uid('n'), floor: door.floor, x: door.x, y: door.y + 1.5, name: id.name, color: NPC_COLORS[Math.floor(Math.random() * NPC_COLORS.length)], owner: null, kind: 'npc',
    npc: { ...id, look, portrait: pickPortrait(state, look.kin), wealth: wealth.id, hostile, state: 'arriving', seat, target: { x: door.x, y: door.y }, spent: 0,
      purse: Math.round(rnd(wealth.purse[0], wealth.purse[1]) * (state.tavern.purse ?? 1)) } };
  if (hostile) {
    const dc = R.wardDC(state.inn), save = d20() + Math.floor(Math.random() * 4) - 1;
    if (save < dc) { log(state, `The Hearth Ward turns away ${tok.name} (${id.kin} ${id.job}), who meant the Inn harm. Wisdom save ${save} vs DC ${dc}.`, 'ward'); return; }
    const con = d20() + Math.floor(Math.random() * 4);
    if (con < dc) { tok.npc.marked = true; log(state, `${tok.name} slips past the Ward (Wis ${save}) but fails the Constitution save (${con} vs DC ${dc}). A glowing Criminal's Mark burns onto their hands.`, 'ward'); }
    else log(state, `${tok.name} enters with ill intent and passes both Ward saves. Keep an eye on them.`, 'ward');
  } else log(state, `${tok.name}, a ${wealth.id} ${id.kin} ${id.job}, comes in from the road.`, 'npc');
  state.tokens.push(tok);
}

function pay(state, tok, item, cp) {
  state.inn.coin += cp; state.stats.revenueToday += cp; state.stats.served++; tok.npc.spent += cp;
  log(state, `${tok.name} orders ${item} and pays ${R.money(cp)}.`, 'coin');
}

function order(state, tok) {
  const w = WEALTH.find((x) => x.id === tok.npc.wealth);
  const left = (tok.npc.purse ?? Infinity) - tok.npc.spent;
  const food = R.FOOD[w.food[Math.floor(Math.random() * w.food.length)]];
  const drink = R.DRINKS[Math.max(0, Math.min(w.drink, state.tavern.drinkMax))];
  const wantFood = Math.random() < 0.6;
  // Cheapest sensible order that fits what's left in the purse.
  const options = [
    wantFood && { what: `${food.name.toLowerCase()} and a ${drink.tier.toLowerCase()} mug`, cp: food.cp + drink.glass },
    wantFood && { what: food.name.toLowerCase(), cp: food.cp },
    { what: `a ${drink.tier.toLowerCase()} mug`, cp: drink.glass },
    { what: 'a common mug', cp: R.DRINKS[0].glass },
  ].filter((o) => o && o.cp <= left);
  if (!options.length) { tok.npc.orderAt = null; tok.npc.leaveAt = Math.min(tok.npc.leaveAt, gameNow(state) + 5); return; }
  const o = options[0]; pay(state, tok, o.what, o.cp);
}

function freeRoom(state, quality) {
  return state.rooms.find((r) => r.type === 'guest' && (r.quality || 0) === quality && !r.occupant);
}

const gameNow = (s) => (s.clock.day - 1) * 1440 + s.clock.minute;

export function tick(state, dtSec) {
  if (state.tavern.paused) return;
  const t = state.tavern;
  const gm = dtSec * t.speed; // game minutes passed
  const prevDay = state.clock.day;
  state.clock.minute += gm;
  while (state.clock.minute >= 1440) { state.clock.minute -= 1440; state.clock.day++; }
  if (state.clock.day !== prevDay) {
    if (state.stats.served || state.stats.revenueToday) log(state, `Day ${prevDay} closes: ${state.stats.served} orders served, ${R.money(state.stats.revenueToday)} taken.`, 'coin'); // quiet days leave no line
    state.stats.revenueToday = 0; state.stats.served = 0;
    state.inn.fedToday = 0; state.inn.strain = false;
  }
  // Refill pools
  const tier = R.tierInfo(R.computeTier(state.inn));
  const quick = 1 - 0.25 * (state.inn.bought.quick || 0);
  const maxRe = tier.reagents * (1 + 0.5 * (state.inn.bought.reagent || 0));
  const maxMe = tier.mending * (1 + 0.5 * (state.inn.bought.mendrank || 0));
  const per = gm / (tier.refillHours * quick * 60);
  state.inn.reagents = Math.min(maxRe, state.inn.reagents + maxRe * per);
  state.inn.mendingPool = Math.min(maxMe, state.inn.mendingPool + maxMe * per);
  state.inn.maxReagents = maxRe; state.inn.maxMending = maxMe;
  refreshTier(state);

  // Player orders get served by Hearthkin
  for (const o of state.orders) if (o.status === 'brewing' && Date.now() - o.at > 4000) { o.status = 'served'; log(state, `A Hearthkin sets ${o.qty} × ${o.name} in front of ${o.who}.`, 'order'); }

  const now = gameNow(state);
  // Checkouts
  for (const r of state.rooms) if (r.occupant && now >= r.occupant.until) {
    log(state, `${r.occupant.name} checks out of ${r.name}.`, 'npc');
    state.tokens = state.tokens.filter((k) => k.id !== r.occupant.token);
    delete r.occupant;
  }

  // Arrivals
  if (t.open && !state.inn.dead) {
    const hour = state.clock.minute / 60;
    const night = hour >= 23 || hour < 7 ? 0.2 : (hour >= 17 && hour < 22 ? 1.6 : 1);
    // Random crowd: every in-game hour roll a new pace between the DM's min and max, with the odd rush or dead hour.
    const hourKey = Math.floor(gameNow(state) / 60);
    if (t.crowdHour !== hourKey) {
      t.crowdHour = hourKey;
      const lo = t.rateMin ?? 0, hi = Math.max(lo, t.rateMax ?? t.rate ?? 4), roll = Math.random();
      t.crowd = roll < 0.1 ? 0 : roll > 0.88 ? hi * 2 : rnd(lo, hi);
      t.crowdNote = roll < 0.1 ? 'dead quiet' : roll > 0.88 ? 'a rush' : 'normal';
    }
    if (Math.random() < ((t.crowd ?? t.rate) * night * gm) / 60) {
      spawn(state);
      if (Math.random() < 0.25) for (let i = Math.floor(rnd(1, 3.99)); i > 0; i--) spawn(state); // groups arrive together
    }
  }

  // NPC movement and behaviour
  const speed = 2.5 * Math.min(4, Math.max(1, t.speed)) * dtSec;
  const door = entrance(state.rooms);
  for (const tok of [...state.tokens]) {
    if (tok.kind !== 'npc' || !tok.npc) continue;
    const n = tok.npc;
    if (n.state === 'held' || n.state === 'resting') continue;
    if (n.target) {
      const dx = n.target.x - tok.x, dy = n.target.y - tok.y, d = Math.hypot(dx, dy);
      if (d > 0.05) { const s = Math.min(speed, d); tok.x += (dx / d) * s; tok.y += (dy / d) * s; continue; }
      n.target = null;
    }
    if (n.state === 'arriving') { n.state = 'toSeat'; n.target = n.seat; }
    else if (n.state === 'toSeat') { n.state = 'seated'; n.orderAt = now + 2 + Math.random() * 8; n.leaveAt = now + rnd(t.stayMin ?? 30, Math.max(t.stayMin ?? 30, t.stayMax ?? 120)); }
    else if (n.state === 'seated') {
      if (n.orderAt && now >= n.orderAt) { order(state, tok); n.orderAt = Math.random() < 0.35 ? now + 20 + Math.random() * 30 : null; }
      if (now >= n.leaveAt) {
        const w = WEALTH.find((x) => x.id === n.wealth);
        const late = state.clock.minute >= 19 * 60 || state.clock.minute < 6 * 60;
        const canPay = w.room >= 0 && (n.purse ?? Infinity) - n.spent >= R.ROOM_RATES[Math.min(3, w.room)].cp;
        const room = canPay && Math.random() < (late ? 0.6 : 0.2) ? freeRoom(state, Math.min(2, w.room)) : null;
        if (room) {
          const rate = R.ROOM_RATES[Math.min(3, w.room)];
          state.inn.coin += rate.cp; state.stats.revenueToday += rate.cp; state.stats.nightsRented++; n.spent += rate.cp;
          const checkout = (state.clock.day) * 1440 + 8 * 60 + (state.clock.minute < 8 * 60 ? -1440 : 0);
          room.occupant = { name: tok.name, until: Math.max(checkout, now + 60), token: tok.id };
          log(state, `${tok.name} rents ${room.name} for the night and pays ${R.money(rate.cp)}.`, 'coin');
          n.state = 'toStairs'; n.target = door ? { x: door.x, y: door.y } : null; n.room = room.id;
        } else { n.state = 'leaving'; n.target = door ? { x: door.x, y: door.y + 1.5 } : null; }
      }
    } else if (n.state === 'toStairs') {
      const room = state.rooms.find((r) => r.id === n.room);
      if (room) { tok.floor = room.floor; tok.x = room.x + room.w / 2; tok.y = room.y + room.h / 2; n.state = 'resting'; }
      else state.tokens = state.tokens.filter((k) => k !== tok);
    } else if (n.state === 'leaving') {
      log(state, `${tok.name} heads back out onto the road${n.spent ? `, ${R.money(n.spent)} lighter` : ''}.`, 'npc');
      state.tokens = state.tokens.filter((k) => k !== tok);
    }
  }
}
