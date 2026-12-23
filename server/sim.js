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
    npc: { ...id, look, portrait: pickPortrait(state, look.kin), wealth: wealth.id, hostile, state: 'arriving', seat, target: { x: door.x, y: door.y }, spent: 0, arrived: gameNow(state),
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
  (tok.npc.orders ||= []).push({ what: item, cp, at: gameNow(state) }); if (tok.npc.orders.length > 8) tok.npc.orders.shift();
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

export const gameNow = (s) => (s.clock.day - 1) * 1440 + s.clock.minute;

// ---- Inn events: now and then something comes up while the Inn is open. The owner says yes or no first. ----
export const EVENTS = {
  bard: { title: 'A bard asks to play', text: 'A travelling bard offers a night of songs for 5 sp and a hot meal. Music draws a crowd.', yes: 'Let them play (5 sp)', no: 'Not tonight' },
  festival: { title: 'Festival in the street', text: 'A festival spills down the street outside. Open the doors wide and the revellers will pour in for the next few hours.', yes: 'Throw the doors open', no: 'Keep it quiet' },
  brawl: { title: 'Trouble at a table', text: 'Two caravan guards are squaring up over a dice game. Let it play out and it will be the talk of the town, but chairs will break.', yes: 'Let them settle it', no: 'Hearthkin step in' },
  inspector: { title: 'A Guild inspector at the door', text: 'An inspector from the Innkeepers\u2019 Guild asks to tour the kitchens. Pass and the Guild pays and talks you up; fail and you pay a fine.', yes: 'Show them round (Inn check, DC 15)', no: 'Turn them away' },
  noble: { title: 'A noble\u2019s retinue', text: 'A minor noble and two attendants want your best rooms tonight and pay up front.', yes: 'Give them the rooms', no: 'We\u2019re full' },
};
function maybeEvent(state, now) {
  const ev = (state.events ||= { pending: null, active: [], lastHour: 0 });
  const hourKey = Math.floor(now / 60);
  if (ev.pending || ev.lastHour === hourKey) return;
  ev.lastHour = hourKey;
  if (Math.random() > 0.1) return; // about one every ten open hours
  const kinds = Object.keys(EVENTS).filter((k) => k !== 'noble' || state.rooms.some((r) => r.type === 'guest' && !r.occupant));
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  ev.pending = { id: uid('e'), kind, ...EVENTS[kind], until: now + 120, realUntil: Date.now() + 180000 }; // waits 2 game hours and at least 3 real minutes
  log(state, `${EVENTS[kind].title}. The owner has a choice to make.`, 'event');
}
function expireEvents(state, now) {
  const ev = state.events; if (!ev) return;
  if (ev.pending && now > ev.pending.until && Date.now() > (ev.pending.realUntil || 0)) { log(state, `${ev.pending.title}: the moment passes.`, 'event'); ev.pending = null; }
  ev.active = (ev.active || []).filter((a) => a.until > now);
}
function crowdBoost(state, now) { return (state.events?.active || []).reduce((m, a) => (a.until > now ? m * (a.crowd || 1) : m), 1); }
export function decideEvent(state, id, yes) {
  const ev = state.events; const e = ev?.pending; if (!e || e.id !== id) return 'That moment has passed.';
  ev.pending = null; const now = gameNow(state); const t = state.tavern;
  if (!yes) { log(state, `${e.title}: ${e.no.toLowerCase()}.`, 'event'); return; }
  if (e.kind === 'bard') {
    state.inn.coin = Math.max(0, state.inn.coin - 50); ev.active.push({ kind: 'bard', label: 'Bard playing', crowd: 1.6, until: now + 180 });
    log(state, 'A bard tunes up by the hearth. Word spreads and the room fills for the next three hours. (5 sp paid)', 'event');
  } else if (e.kind === 'festival') {
    ev.active.push({ kind: 'festival', label: 'Festival crowd', crowd: 2.2, until: now + 240 });
    log(state, 'The doors swing wide and festival-goers pour in. Expect a packed house for four hours.', 'event');
  } else if (e.kind === 'brawl') {
    const repair = 50 + Math.floor(Math.random() * 151); const fromPool = Math.min(state.inn.mendingPool, repair);
    state.inn.mendingPool -= fromPool;
    const npcs = state.tokens.filter((k) => k.kind === 'npc' && k.npc && k.npc.state === 'seated');
    npcs.filter(() => Math.random() < 0.4).forEach((k) => { k.npc.thrownOut = true; });
    ev.active.push({ kind: 'brawl', label: 'Talk of the town', crowd: 1.3, until: now + 1440 });
    log(state, `Fists fly over the dice. Two chairs and a table don't survive; the Inn mends itself (${fromPool} mending used). Some guests leave, but the story draws a crowd tomorrow.`, 'event');
  } else if (e.kind === 'inspector') {
    const bonus = R.tierInfo(R.computeTier(state.inn)).mastery; const roll = 1 + Math.floor(Math.random() * 20), total = roll + bonus;
    if (total >= 15) { state.inn.coin += 1000; ev.active.push({ kind: 'guild', label: 'Guild recommended', crowd: 1.25, until: now + 1440 * 2 }); log(state, `The inspector leaves impressed (Inn check ${roll} + ${bonus} = ${total} vs DC 15). The Guild pays 10 gp and recommends the Inn for two days.`, 'event'); }
    else { state.inn.coin = Math.max(0, state.inn.coin - 500); log(state, `The inspector frowns at the larder (Inn check ${roll} + ${bonus} = ${total} vs DC 15) and fines the Inn 5 gp.`, 'event'); }
  } else if (e.kind === 'noble') {
    const rooms = state.rooms.filter((r) => r.type === 'guest' && !r.occupant).sort((a, b) => (b.quality || 0) - (a.quality || 0)).slice(0, 3);
    const checkout = state.clock.day * 1440 + 8 * 60 + (state.clock.minute < 8 * 60 ? -1440 : 0); let paid = 0;
    rooms.forEach((r, i) => { const rate = R.ROOM_RATES[Math.min(3, (r.quality || 0) + 1)].cp; paid += rate; r.occupant = { name: i ? 'Noble\u2019s attendant' : 'A visiting noble', until: Math.max(checkout, now + 60), token: null }; });
    state.inn.coin += paid; state.stats.revenueToday += paid; state.stats.nightsToday = (state.stats.nightsToday || 0) + rooms.length;
    log(state, `The noble's party takes ${rooms.length} room(s) and pays ${R.money(paid)} up front.`, 'event');
  }
}

export function tick(state, dtSec) {
  if (state.tavern.paused) return;
  const t = state.tavern;
  const gm = dtSec * t.speed; // game minutes passed
  const prevDay = state.clock.day;
  state.clock.minute += gm;
  while (state.clock.minute >= 1440) { state.clock.minute -= 1440; state.clock.day++; }
  if (state.clock.day !== prevDay) {
    if (state.stats.served || state.stats.revenueToday) log(state, `Day ${prevDay} closes: ${state.stats.served} orders served, ${R.money(state.stats.revenueToday)} taken.`, 'coin'); // quiet days leave no line
    (state.stats.history ||= []).push({ day: prevDay, cp: state.stats.revenueToday, served: state.stats.served, nights: state.stats.nightsToday || 0 });
    if (state.stats.history.length > 90) state.stats.history.splice(0, state.stats.history.length - 90);
    state.stats.revenueToday = 0; state.stats.served = 0; state.stats.nightsToday = 0;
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
    if (r.occupant.player) { const hall = state.rooms.find((x) => x.type === 'hall'); const tk = state.tokens.find((k) => k.id === r.occupant.token); if (tk && hall) Object.assign(tk, { floor: hall.floor, x: hall.x + 2 + Math.random() * 3, y: hall.y + hall.h - 2 }); }
    else state.tokens = state.tokens.filter((k) => k.id !== r.occupant.token);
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
    maybeEvent(state, now);
    if (Math.random() < ((t.crowd ?? t.rate) * night * crowdBoost(state, now) * gm) / 60) {
      spawn(state);
      if (Math.random() < 0.25) for (let i = Math.floor(rnd(1, 3.99)); i > 0; i--) spawn(state); // groups arrive together
    }
  }

  expireEvents(state, now);
  // NPC movement and behaviour
  const speed = 2.5 * Math.min(4, Math.max(1, t.speed)) * dtSec;
  const door = entrance(state.rooms);
  for (const tok of [...state.tokens]) {
    if (tok.kind !== 'npc' || !tok.npc) continue;
    const n = tok.npc;
    if (n.state === 'held' || n.state === 'resting') continue;
    if (n.thrownOut && n.state !== 'leaving') { n.state = 'leaving'; n.target = door ? { x: door.x, y: door.y + 1.5 } : null; }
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
          state.inn.coin += rate.cp; state.stats.revenueToday += rate.cp; state.stats.nightsRented++; state.stats.nightsToday = (state.stats.nightsToday || 0) + 1; n.spent += rate.cp;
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
