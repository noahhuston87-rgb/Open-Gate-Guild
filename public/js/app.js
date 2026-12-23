import * as R from './rules.js';
import { sound } from './sound.js';
import { InnMap } from './map.js';
import { REGIONS, DISTRICTS } from './regions.js';
import { portrait, fileToPortrait } from './portrait.js';
const faceURL = new Map();
const face = (look) => { if (!faceURL.has(look.seed)) faceURL.set(look.seed, portrait(look, 96).toDataURL()); return faceURL.get(look.seed); };

const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const EMBLEM = await fetch('/img/emblem.svg').then((r) => r.text()).catch(() => '');

const ui = { view: 'map', drawer: 'inn', selectedRoom: null, invite: false, facKind: 'basic', open: new Set(JSON.parse(localStorage.getItem('ogg_open') || '[]')) };
// A folded section that remembers whether it was left open
const fold = (key, title, body, hint = '') => `<details class="fold" data-fold="${key}" ${ui.open.has(key) ? 'open' : ''}><summary><span>${title}</span>${hint ? `<small>${hint}</small>` : ''}</summary><div class="fold-body">${body}</div></details>`;
// A figure with a label and an optional gauge
const tile = (label, value, of, cls = '') => `<div class="tile ${cls}"><b>${value}</b><span>${label}</span>${of ? `<div class="bar"><i style="width:${pct(...of)}%"></i></div>` : ''}</div>`;
let S = null, role = 'player', playerId = null, ws = null, map = null, msgId = 0;
const waiting = new Map();

// ---------- Connection ----------
const params = new URLSearchParams(location.search);
if (params.get('key')) { localStorage.setItem('ogg_key', params.get('key')); history.replaceState(null, '', '/'); }
const key = localStorage.getItem('ogg_key');

function connect(name) {
  const q = new URLSearchParams();
  if (key) q.set('key', key);
  else if (localStorage.getItem('ogg_pid')) q.set('pid', localStorage.getItem('ogg_pid'));
  if (name) q.set('name', name);
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?${q}`);
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.type === 'needName') { localStorage.removeItem('ogg_pid'); return showGate(m.innName); }
    if (m.type === 'hello') { role = m.role; playerId = m.playerId; if (playerId) localStorage.setItem('ogg_pid', playerId); S = m.state; boot(); if (role === 'owner') boardPicture(); }
    if (m.type === 'state') { S = m.state; map?.setState(S, role, playerId); queueRender(); if (role === 'owner') boardPicture(); }
    if (m.type === 'error') { toast(m.error, true); waiting.get(m.id)?.(null); waiting.delete(m.id); }
    if (m.type === 'ok') { waiting.get(m.id)?.(m.result || {}); waiting.delete(m.id); }
  };
  ws.onclose = () => { if (S) setTimeout(() => connect(), 1500); };
}
function send(action, data = {}) {
  const id = ++msgId;
  if (ws?.readyState === 1) ws.send(JSON.stringify({ type: 'action', action, data, id }));
  return new Promise((res) => waiting.set(id, res));
}

function showGate(innName = 'The Hearthbound Inn') {
  const el = document.createElement('div'); el.className = 'gate';
  el.innerHTML = `<form class="gate-card parchment">${EMBLEM}<h1>${esc(innName)}</h1>
    <p>The Open Gate stands wide. Tell the innkeeper your name.</p>
    <input type="text" name="n" placeholder="Your character's name" maxlength="32" required autofocus>
    <p></p><button class="btn mithril" type="submit">Step inside</button></form>`;
  document.body.append(el);
  el.querySelector('form').onsubmit = (e) => { e.preventDefault(); const n = e.target.n.value.trim(); if (!n) return; el.remove(); connect(n); };
}

let toastTimer;
function toast(text, err) {
  let t = $('.toast'); if (!t) { t = document.createElement('div'); document.body.append(t); }
  t.className = 'toast ' + (err ? 'err' : 'ok'); t.textContent = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 3500);
}

// ---------- Helpers ----------
const owner = () => role === 'owner';
const tierN = () => R.computeTier(S.inn);
const tier = () => R.tierInfo(tierN());
const clockText = () => { const m = Math.floor(S.clock.minute); return `Day ${S.clock.day}, ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const usedUnits = () => S.rooms.filter(R.countsTowardCap).reduce((a, r) => a + R.roomUnits(r), 0);
const usedSlots = () => S.rooms.filter((r) => r.facility?.kind === 'advanced').length;
const pct = (a, b) => Math.max(0, Math.min(100, (a / Math.max(1, b)) * 100));

// ---------- Layout ----------
function boot() {
  $('#app').innerHTML = `
  <div class="app">
    <header class="beam wood">
      <div class="sign">${EMBLEM}<div><h1 id="innName"></h1><small id="innSub"></small></div></div>
      <div class="spacer"></div>
      <div class="status" role="group" aria-label="The Inn right now">
        <button class="open-sign" id="openSign"></button>
        <div class="plaque hide-sm"><b id="clock"></b><span>Inn time</span></div>
        <div class="plaque"><b id="tierP"></b><span>Tier</span></div>
        <div class="plaque ember"><b id="embersP"></b><span>Embers</span></div>
        <div class="plaque"><b id="coinP"></b><span>Coin purse</span></div>
      </div>
      <div class="actions">
        ${owner() ? '<span id="updateSlot"></span><button class="btn mithril" id="inviteBtn">Invite players</button>' : ''}
        <div class="who" id="who"></div>
      </div>
    </header>
    <div class="scales"></div>
    <div class="main">
      <nav class="rail wood" aria-label="Views and floors">
        <div><h2>Views</h2><div class="tabs-v" id="views"></div></div>
        <div id="floorsBox"><h2>Floors</h2><div id="floors"></div></div>
        <div class="rail-foot"><div id="undoSlot"></div><button class="btn small" id="soundBtn" data-act="sound"></button></div>
      </nav>
      <section class="stage">
        <div class="frame mithril-frame wood">
          <div class="scales top"></div><div class="scales bottom"></div>
          <div class="frame-inner" id="frameInner">
            <canvas class="map" id="map" aria-label="Parchment map of the Inn"></canvas>
            <div class="map-tools" id="mapTools"></div>
            <div id="inspector"></div>
            <div class="map-hint" id="mapHint"></div>
            <div id="otherView"></div>
          </div>
        </div>
      </section>
      <aside class="ledger wood">
        <div class="drawers" id="drawers" role="tablist"></div>
        <div class="sheet parchment" id="sheet"></div>
      </aside>
    </div>
  </div>
  <div id="popover"></div><div id="guestCard"></div><div id="eventCard"></div>`;
  map = new InnMap($('#map'), { send, onSelect: (r) => { ui.selectedRoom = r?.id || null; renderInspector(); }, onPick: (t) => { ui.guest = t.id; renderGuest(); } });
  map.setState(S, role, playerId);
  window.__innMap = map;
  setTimeout(() => map.centerOn(map.floor), 50);
  bindGlobal();
  render(true);
}

function bindGlobal() {
  // note the change on the click itself, so a redraw in between can't fold it back
  document.addEventListener('click', (e) => { const d = e.target.closest?.('summary')?.parentElement; const k = d?.dataset?.fold; if (k) { if (d.open) ui.open.delete(k); else ui.open.add(k); } }, true);
  document.addEventListener('toggle', (e) => {
    const k = e.target?.dataset?.fold; if (!k) return;
    if (e.target.open) ui.open.add(k); else ui.open.delete(k);
    try { localStorage.setItem('ogg_open', JSON.stringify([...ui.open])); } catch {}
  }, true);
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act, d = b.dataset;
    const form = b.closest('form');
    switch (a) {
      case 'view': ui.view = d.v; render(true); break;
      case 'drawer': ui.drawer = d.v; render(true); break;
      case 'floor': map.floor = d.v; map.centerOn(d.v); render(true); break;
      case 'floor.add': { const n = prompt('Name the new floor', 'New floor'); if (n) { const r = await send('floor.add', { name: n }); if (r?.floorId) { map.floor = r.floorId; } } break; }
      case 'floor.rename': { const f = S.floors.find((x) => x.id === map.floor); const n = prompt('Rename floor', f?.name); if (n) send('floor.rename', { id: map.floor, name: n }); break; }
      case 'floor.delete': if (confirm('Delete this floor and every room on it?')) send('floor.delete', { id: map.floor }); break;
      case 'edit': map.edit = !map.edit; map.selected = null; ui.selectedRoom = null; render(true); break;
      case 'center': map.centerOn(map.floor); break;
      case 'sound': sound.toggle(S); render(true); break;
      case 'guest.close': ui.guest = null; renderGuest(); break;
      case 'npc.comp': send('npc.comp', { id: d.id }); break;
      case 'npc.out': send('npc.out', { id: d.id }); ui.guest = null; renderGuest(); break;
      case 'event.yes': send('event.decide', { id: d.id, yes: true }); break;
      case 'event.no': send('event.decide', { id: d.id, yes: false }); break;
      case 'roll': send('roll', { expr: d.expr }); break;
      case 'undo': send('undo'); break;
      case 'lamp': localStorage.setItem('ogg_light', localStorage.getItem('ogg_light') === 'off' ? 'on' : 'off'); render(true); break;
      case 'room.add': {
        const type = $('#newRoomType').value; const grand = type === 'hall';
        const p = map.toCell(map.w / 2, map.h / 2);
        const r = await send('room.add', { floor: map.floor, type, grand, x: Math.round(p.x - 3), y: Math.round(p.y - 3), w: grand ? 10 : 6, h: grand ? 8 : 6 });
        if (r?.roomId) { map.edit = true; map.selected = r.roomId; ui.selectedRoom = r.roomId; render(true); }
        break;
      }
      case 'token.add': { const n = prompt('Name this token (an NPC, monster or object)'); if (n) { const p = map.toCell(map.w / 2, map.h / 2); send('token.add', { floor: map.floor, x: p.x, y: p.y, name: n, color: '#6e5a8a' }); } break; }
      case 'room.delete': if (confirm('Delete this room?')) { send('room.delete', { id: d.id }); ui.selectedRoom = null; map.selected = null; renderInspector(); } break;
      case 'feed': send('feed', { sourceId: $('#feedSrc').value, qty: +$('#feedQty').value, cr: +($('#feedCr')?.value || 10) }); break;
      case 'buy': send('buy', { id: d.id }); break;
      case 'newDay': send('newDay'); break;
      case 'revive': send('revive'); break;
      case 'fac.install': send('facility.install', { roomId: $('#facRoom').value, name: $('#facName').value, kind: ui.facKind, floor: map.floor }); break;
      case 'fac.kind': ui.facKind = d.v; render(true); break;
      case 'fac.remove': send('facility.remove', { roomId: d.id }); break;
      case 'res.add': { const n = $('#resName').value.trim(); if (n) send('resident.add', { name: n, needs: $('#resNeeds').value }); break; }
      case 'res.remove': send('resident.remove', { id: d.id }); break;
      case 'res.host': send('resident.host', { id: d.id, host: d.on === '1' }); break;
      case 'item.link': { const n = $('#itemName').value.trim(); if (n) send('item.link', { name: n, mode: $('#itemMode').value }); break; }
      case 'item.mode': send('item.mode', { id: d.id, mode: d.mode }); break;
      case 'item.remove': send('item.remove', { id: d.id }); break;
      case 'tav.open': send('tavern.set', { open: !S.tavern.open }); break;
      case 'tav.speed': send('tavern.set', { speed: +d.v, paused: false }); break;
      case 'tav.pause': send('tavern.set', { paused: !S.tavern.paused }); break;
      case 'coin': { const v = prompt('Add or remove coin (e.g. 25gp, -3sp, 120cp)'); if (v) { const m = v.trim().match(/^(-?\d+(?:\.\d+)?)\s*(gp|sp|cp)?$/i); if (!m) return toast('Write it like 25gp or -3sp', true); send('coin.adjust', { cp: +m[1] * ({ gp: 100, sp: 10, cp: 1 }[(m[2] || 'gp').toLowerCase()]) }); } break; }
      case 'tab.settle': send('tab.settle', { playerId: d.id }); break;
      case 'kick': if (confirm('Remove this player and their token?')) send('player.kick', { id: d.id }); break;
      case 'order': send('order', { kind: d.kind, index: +d.i }); toast('Order placed. A Hearthkin is on it.'); break;
      case 'quest.take': send('quest.take', { id: d.id }); break;
      case 'quest.done': send('quest.done', { id: d.id }); break;
      case 'quest.remove': send('quest.remove', { id: d.id }); break;
      case 'invite': ui.invite = !ui.invite; renderInvite(); break;
      case 'invite.start': send('invite.start'); break;
      case 'wing.add': {
        const r = S.rooms.find((x) => x.id === ui.selectedRoom); if (!r) break;
        const side = el.dataset.side, ww = Math.max(2, Math.min(4, Math.floor(r.w / 2))), wh = Math.max(2, Math.min(4, Math.floor(r.h / 2)));
        const wing = side === 'right' ? { dx: r.w, dy: r.h - wh, w: 4, h: wh } : side === 'left' ? { dx: -4, dy: r.h - wh, w: 4, h: wh }
          : side === 'top' ? { dx: 0, dy: -4, w: ww, h: 4 } : { dx: 0, dy: r.h, w: ww, h: 4 };
        send('room.update', { id: r.id, patch: { wings: [...(r.wings || []), wing] } }); break;
      }
      case 'wing.remove': { const r = S.rooms.find((x) => x.id === ui.selectedRoom); if (!r) break; send('room.update', { id: r.id, patch: { wings: (r.wings || []).filter((_, i) => i !== +el.dataset.i) } }); break; }
      case 'board.share':
        if (S.invite?.status === 'on' && S.invite.url) { navigator.clipboard?.writeText(boardUrl()); toast('Quest board link copied. Paste it in Discord.'); }
        else { ui.invite = true; renderInvite(); if (!S.invite || S.invite.status === 'off' || S.invite.status === 'error') send('invite.start'); toast('Making a public link first. The board link appears in the invite panel.'); }
        break;
      case 'copyBoard': navigator.clipboard?.writeText($('#boardUrl').value); toast('Quest board link copied. Paste it in Discord.'); break;
      case 'invite.stop': send('invite.stop'); break;
      case 'copy': navigator.clipboard?.writeText($('#inviteUrl').value); toast('Invite link copied.'); break;
      case 'update.check': send('update.check'); break;
      case 'update.install': if (confirm(`Install version ${S.update.latest}? The Inn closes for a moment and reopens by itself. Everything is saved.`)) send('update.install'); break;
      case 'quit': if (confirm('Close the Inn app? Players will be disconnected. Everything is saved.')) send('app.quit'); break;
      case 'reset': if (confirm('Rebuild the Inn from scratch? This wipes all progress.') && confirm('Really wipe everything?')) send('reset'); break;
    }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target; e.preventDefault();
    if (f.id === 'questForm') { send('quest.post', { title: f.title.value, body: f.body.value, reward: f.reward.value }); f.reset(); }
    if (f.id === 'chatForm') { const t = f.text.value.trim(); if (t) send('chat', { text: t }); f.reset(); }
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.inn) send('setInn', { field: el.dataset.inn, value: el.type === 'number' ? +el.value : el.value });
    if (el.id === 'tavRate') send('tavern.set', { rate: +el.value });
    if (el.dataset.tav) send('tavern.set', { [el.dataset.tav]: +el.value });
    if (el.id === 'tavDrink') send('tavern.set', { drinkMax: +el.value });
    if (el.id === 'tavRegion') send('tavern.set', { region: el.value });
    if (el.id === 'tavDistrict') send('tavern.set', { district: el.value });
    if (el.dataset.portrait) { const f = el.files?.[0]; if (f) fileToPortrait(f).then((img) => send('token.image', { id: el.dataset.portrait, image: img })).catch(() => toast('Could not read that picture', true)); }
    if (el.id === 'feedSrc') render(true);
    if (el.dataset.room) {
      const patch = {}; const k = el.dataset.room;
      patch[k] = el.type === 'checkbox' ? el.checked : (el.type === 'number' || k === 'quality') ? +el.value : el.value;
      send('room.update', { id: ui.selectedRoom, patch });
    }
    if (el.dataset.wing) {
      const r = S.rooms.find((x) => x.id === ui.selectedRoom); const [i, k] = el.dataset.wing.split(':');
      const wings = (r.wings || []).map((w) => ({ ...w })); wings[+i][k] = +el.value; send('room.update', { id: r.id, patch: { wings } });
    }
    if (el.dataset.furnish) send('facility.furnish', { roomId: el.dataset.furnish, furnished: el.checked });
  });
  $('#openSign').onclick = () => owner() && send('tavern.set', { open: !S.tavern.open });
  $('#inviteBtn')?.addEventListener('click', () => { ui.invite = !ui.invite; renderInvite(); });
  document.addEventListener('focusout', () => setTimeout(() => { if (pendingSheet) render(); }, 0));
  // Shortcuts: M map · B board · N menu · F fit · E edit (owner) · L lamplight · 1–9 floors · O open or close (owner)
  window.addEventListener('keydown', (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && owner()) { e.preventDefault(); send('undo'); return; }
    if (e.key === 'Escape' && ui.guest) { ui.guest = null; renderGuest(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase(); let hit = true;
    if (k === 'm') { ui.view = 'map'; } else if (k === 'b') { ui.view = 'board'; } else if (k === 'n') { ui.view = 'menu'; }
    else if (k === 'f' && ui.view === 'map') map.centerOn(map.floor);
    else if (k === 'e' && owner() && ui.view === 'map') { map.edit = !map.edit; map.selected = null; ui.selectedRoom = null; }
    else if (k === 'l') localStorage.setItem('ogg_light', localStorage.getItem('ogg_light') === 'off' ? 'on' : 'off');
    else if (k === 'o' && owner()) send('tavern.set', { open: !S.tavern.open });
    else if (/^[1-9]$/.test(k) && S.floors[+k - 1]) { ui.view = 'map'; map.floor = S.floors[+k - 1].id; map.centerOn(map.floor); }
    else hit = false;
    if (hit) { e.preventDefault(); render(true); }
  });
}


// ---------- Steady redraws ----------
// The Inn sends its state 20 times a second. The map takes every update; the panels redraw at most 5 times a
// second, and only the parts that changed are touched, so buttons stay put under the cursor and boxes keep focus.
let renderTimer = 0, lastRender = 0;
function queueRender() {
  if (renderTimer) return;
  const wait = Math.max(0, 200 - (performance.now() - lastRender));
  renderTimer = setTimeout(() => { renderTimer = 0; lastRender = performance.now(); render(); }, wait);
}
function morph(el, html) {
  if (!el || el._html === html) return;
  el._html = html;
  const t = document.createElement('template'); t.innerHTML = html;
  patchKids(el, t.content);
}
function patchKids(a, b) {
  const an = [...a.childNodes], bn = [...b.childNodes];
  bn.forEach((n, i) => { if (i >= an.length) a.appendChild(n.cloneNode(true)); else patchNode(an[i], n); });
  for (let i = bn.length; i < an.length; i++) an[i].remove();
}
function patchNode(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { a.replaceWith(b.cloneNode(true)); return; }
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  const focused = a === document.activeElement;
  if (a.tagName === 'TEXTAREA') { if (!focused && a.value !== b.textContent) a.value = b.textContent; return; }
  if (a.tagName === 'INPUT') {
    if (!focused) { const v = b.getAttribute('value') ?? ''; if (a.type === 'checkbox' || a.type === 'radio') a.checked = b.hasAttribute('checked'); else if (a.value !== v) a.value = v; }
    return;
  }
  patchKids(a, b);
  if (a.tagName === 'SELECT' && !focused) { const sel = [...b.options].findIndex((o) => o.hasAttribute('selected')); if (sel >= 0 && a.selectedIndex !== sel) a.selectedIndex = sel; }
}

// ---------- Render ----------
let pendingSheet = false;
function render(force) {
  if (!S || !map) return;
  map.setState(S, role, playerId);
  const t = tier();
  $('#innName').textContent = S.inn.name;
  $('#innSub').textContent = owner() ? `Kept by ${S.inn.ownerName}` : `Hosted by ${S.inn.ownerName}`;
  $('#clock').textContent = clockText() + (S.tavern.paused ? ' · paused' : '');
  $('#tierP').textContent = `${ROMAN[t.n - 1]} · ${t.name}`;
  $('#embersP').textContent = Math.floor(S.inn.bank).toLocaleString();
  $('#coinP').textContent = R.money(S.inn.coin);
  const sign = $('#openSign'); sign.className = 'open-sign ' + (S.tavern.open ? 'open' : 'closed'); sign.textContent = S.tavern.open ? 'Open' : 'Closed';
  sign.title = owner() ? 'Flip the sign' : '';
  const nP = Object.keys(S.players).length;
  morph($('#who'), owner() ? `<b>Owner</b>${nP ? `<br>${nP} player${nP > 1 ? 's' : ''} here` : '<br>No players yet'}` : `<b>${esc(S.players[playerId]?.name)}</b><br>Guest`);
  morph($('#undoSlot'), owner() ? undoBtn() : '');
  morph($('#views'), [['map', 'Inn map'], ['board', 'Quest board'], ['menu', 'Living menu']].map(([v, l]) => `<button data-act="view" data-v="${v}" aria-pressed="${ui.view === v}">${l}</button>`).join(''));
  $('#floorsBox').style.display = ui.view === 'map' ? '' : 'none';
  morph($('#floors'), S.floors.map((f) => `<button class="waydoor" data-act="floor" data-v="${f.id}" aria-pressed="${map.floor === f.id}">${esc(f.name)}</button>`).join('')
    + (owner() ? `<div class="row" style="margin-top:8px"><button class="btn small" data-act="floor.add">Add</button><button class="btn small" data-act="floor.rename">Rename</button></div>` : ''));
  renderStage(force);
  const sheet = $('#sheet');
  renderLedger();
  if (ui.invite) renderInvite();
  renderGuest(); renderEvent(); sound.update(S); map.pinned = ui.guest;
  const sb = $('#soundBtn'); if (sb) { sb.textContent = sound.on ? 'Sound on' : 'Sound off'; sb.setAttribute('aria-pressed', sound.on); }
  const us = $('#updateSlot');
  if (us) {
    const u = S.update || {};
    const html = u.status === 'downloading' ? `<span class="plaque"><b>${u.progress || 0}%</b><span>Downloading update</span></span>`
      : u.status === 'installing' ? '<span class="plaque"><b>Installing…</b><span>Back in a moment</span></span>'
      : u.available ? `<button class="btn ember" data-act="update.install">Update to ${esc(u.latest)}</button>` : '';
    morph(us, html);
  }
}

const lampBtn = () => `<button class="btn small" data-act="lamp" title="Night falls on the map with the Inn's clock">Lamplight: ${localStorage.getItem('ogg_light') === 'off' ? 'off' : 'on'}</button>`;
let lastOther = '';
function renderStage(force) {
  const isMap = ui.view === 'map';
  $('#map').style.visibility = isMap ? 'visible' : 'hidden';
  $('#mapHint').style.display = isMap ? '' : 'none';
  const viewTools = `<div class="toolgroup right"><button class="btn small" data-act="center" title="F">Fit floor</button>${lampBtn()}</div>`;
  morph($('#mapTools'), isMap ? (owner() ? `<div class="toolgroup">
    <button class="btn small ${map.edit ? 'mithril' : ''}" data-act="edit" title="E">${map.edit ? 'Done editing' : 'Edit layout'}</button>
    ${map.edit ? `<select id="newRoomType" style="width:auto">${Object.entries(R.ROOM_TYPES).filter(([k]) => k !== 'resident').map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select>
    <button class="btn small" data-act="room.add">Add room</button>` : `<button class="btn small" data-act="token.add">Place token</button>`}</div>${viewTools}` : viewTools) : '');
  $('#mapHint').textContent = map.edit ? `Drag rooms to move them, drag the silver knob to resize. Rooms used: ${usedUnits()} of ${R.roomCap(S.inn)}.`
    : owner() ? 'Click a guest to see who they are. Drag tokens to move them, scroll to zoom.' : 'Drag your token (the one with the blue halo). Scroll to zoom.';
  renderInspector();
  const other = $('#otherView');
  if (isMap) { morph(other, ''); lastOther = ''; return; }
  const html = ui.view === 'board' ? boardHTML() : menuHTML();
  morph(other, html); lastOther = html;
}

function renderInspector() {
  const box = $('#inspector'); if (!box) return;
  const r = S.rooms.find((x) => x.id === ui.selectedRoom);
  if (!map.edit || !r || ui.view !== 'map') { morph(box, ''); return; }
  morph(box, `<div class="inspector parchment">
    <h3>${esc(r.name)}</h3>
    <label>Name<input type="text" data-room="name" value="${esc(r.name)}"></label>
    <label>Kind<select data-room="type">${Object.entries(R.ROOM_TYPES).map(([k, v]) => `<option value="${k}" ${r.type === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
    <div class="row"><label>Width (5 ft)<input type="number" data-room="w" value="${r.w}" min="2"></label><label>Depth (5 ft)<input type="number" data-room="h" value="${r.h}" min="2"></label></div>
    <label><span><input type="checkbox" data-room="grand" ${r.grand ? 'checked' : ''}> Grand room (up to 100 × 100 ft, counts as 3)</span></label>
    <label>Door<select data-room="door">${['top', 'bottom', 'left', 'right', 'none'].map((d) => `<option ${r.door === d ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
    ${r.type === 'guest' ? `<label>Room quality<select data-room="quality">${R.ROOM_RATES.slice(0, 3).map((q, i) => `<option value="${i}" ${(r.quality || 0) === i ? 'selected' : ''}>${q.name} · ${R.money(q.cp)}/night</option>`).join('')}</select></label>` : ''}
    <h3>Wings</h3>
    <p class="muted">Add a wing to make the room L, T or U shaped. Position is in squares from the room's top-left corner.</p>
    ${(r.wings || []).map((w, i) => `<div class="row wingrow">${['dx', 'dy', 'w', 'h'].map((k) => `<label>${{ dx: 'Across', dy: 'Down', w: 'Width', h: 'Depth' }[k]}<input type="number" data-wing="${i}:${k}" value="${w[k]}"></label>`).join('')}<button class="btn small danger" data-act="wing.remove" data-i="${i}" title="Remove this wing">✕</button></div>`).join('')}
    <div class="row" style="flex-wrap:wrap;gap:6px;margin:6px 0 10px">${['left', 'right', 'top', 'bottom'].map((d) => `<button class="btn small" data-act="wing.add" data-side="${d}">Wing ${d === 'top' ? 'up' : d === 'bottom' ? 'down' : d}</button>`).join('')}</div>
    <button class="btn small danger" data-act="room.delete" data-id="${r.id}">Delete room</button>
  </div>`);
}

function renderLedger() {
  const drawers = owner()
    ? [['inn', 'Inn'], ['tavern', 'Tavern'], ['hearth', 'Hearth'], ['build', 'Build'], ['people', 'People'], ['log', 'Chronicle']]
    : [['inn', 'Inn'], ['tavern', 'My tab'], ['log', 'Chronicle']];
  if (!drawers.some(([k]) => k === ui.drawer)) ui.drawer = 'inn';
  morph($('#drawers'), drawers.map(([k, l]) => `<button role="tab" data-act="drawer" data-v="${k}" aria-pressed="${ui.drawer === k}">${l}</button>`).join(''));
  const sheet = $('#sheet'); const atBottom = sheet.scrollHeight - sheet.scrollTop - sheet.clientHeight < 40;
  if (sheet.dataset.drawer !== ui.drawer) { sheet.dataset.drawer = ui.drawer; sheet._html = null; sheet.innerHTML = ''; sheet.scrollTop = 0; }
  morph(sheet, ({ inn: innHTML, hearth: hearthHTML, build: buildHTML, people: peopleHTML, tavern: owner() ? tavernHTML : tabHTML, log: logHTML })[ui.drawer]());
  if (ui.drawer === 'log' && (atBottom || !sheet._seen)) { sheet.scrollTop = sheet.scrollHeight; sheet._seen = true; }
}

function backupLine() { const b = S.backups || {}; return b.error ? 'Backups failed: ' + esc(b.error) : b.last ? `Daily backup saved ${b.last}, ${b.count} kept` : 'First backup in a moment'; }
function undoBtn() {
  return `<button class="btn small undo" data-act="undo" ${S.undoLabel ? '' : 'disabled'} title="Ctrl+Z. ${backupLine()}">${S.undoLabel ? `Undo ${esc(S.undoLabel)}` : 'Nothing to undo'}</button>`;
}
function deadBanner() { return S.inn.dead ? `<div class="banner">The owner is dead. The hearth is cold.${owner() ? ' <button class="btn small" data-act="revive">They return</button>' : ''}</div>` : ''; }

function innHTML() {
  const n = tierN(), t = tier(), next = R.TIERS[n];
  const items = S.items.length ? S.items.map((i) => `${esc(i.name)} (${i.mode === 'inn' ? 'Inn' : 'Occupant'} mode)`).join(', ') : 'None linked';
  const slots = t.slots === Infinity ? null : R.facilitySlots(S.inn);
  const tk = S.tokens.find((x) => x.owner === 'owner');
  const u = S.update || {};
  return `${deadBanner()}
  <div class="tierbadge"><div class="roman">${ROMAN[n - 1]}</div><div class="grow"><b>${t.name}</b>
    ${next ? `<div class="muted">Tier ${ROMAN[n]} at level ${next.minLevel} and ${next.minEmbers.toLocaleString()} lifetime Embers</div><div class="bar ember"><i style="width:${pct(S.inn.lifetime, next.minEmbers)}%"></i></div><div class="muted small">${Math.floor(S.inn.lifetime).toLocaleString()} of ${next.minEmbers.toLocaleString()}</div>` : '<div class="muted">The highest tier. Keep 25,000 lifetime Embers to hold it.</div>'}</div></div>
  <div class="tiles">
    ${tile('Rooms used', `${usedUnits()} / ${R.roomCap(S.inn)}`, [usedUnits(), R.roomCap(S.inn)])}
    ${tile('Facility slots', `${usedSlots()} / ${slots ?? '∞'}`, slots ? [usedSlots(), slots] : null)}
    ${tile('Residents', `${S.residents.length} / ${t.residents}`, [S.residents.length, t.residents])}
    ${tile('Hearthkin', R.hearthkinCount(S.inn))}
  </div>
  <h3>Pools</h3>
  <div class="pool"><span>Reagents</span><b>${Math.floor(S.inn.reagents)} / ${Math.floor(S.inn.maxReagents || t.reagents)}</b></div>
  <div class="bar"><i style="width:${pct(S.inn.reagents, S.inn.maxReagents || t.reagents)}%"></i></div>
  <p class="muted small">Refills every ${t.refillHours} hours</p>
  <div class="pool"><span>Mending</span><b>${Math.floor(S.inn.mendingPool)} / ${Math.floor(S.inn.maxMending || t.mending)}</b></div>
  <div class="bar"><i style="width:${pct(S.inn.mendingPool, S.inn.maxMending || t.mending)}%"></i></div>
  ${fold('defence', 'Defences and reach', `<dl class="facts">
    <dt>AC / hit points</dt><dd>${t.ac} / ${t.hp.toLocaleString()}</dd>
    <dt>Damage threshold</dt><dd>${t.threshold}</dd>
    <dt>Ward DC</dt><dd>${R.wardDC(S.inn)}</dd>
    <dt>Hearth Mastery</dt><dd>+${t.mastery}</dd>
    <dt>Cellar</dt><dd>${t.cellar}</dd>
    <dt>Outside footprint</dt><dd>${t.footprint}</dd>
    <dt>Linked items</dt><dd>${S.items.length} / ${n}</dd></dl><p class="muted small">Magic items: ${items}</p>`, `AC ${t.ac}, Ward DC ${R.wardDC(S.inn)}`)}
  ${owner() ? `
  ${fold('owner', 'Owner and ward', `<label>Inn name<input type="text" data-inn="name" value="${esc(S.inn.name)}"></label>
  <div class="row"><label>Owner<input type="text" data-inn="ownerName" value="${esc(S.inn.ownerName)}"></label><label>Level<input type="number" data-inn="level" value="${S.inn.level}" min="1" max="30"></label></div>
  <div class="row"><label>Con mod<input type="number" data-inn="conMod" value="${S.inn.conMod}"></label><label>Class level<input type="number" data-inn="classLevel" value="${S.inn.classLevel}"></label><label>Prof. bonus<input type="number" data-inn="pb" value="${S.inn.pb}"></label></div>
  <p class="muted small">Ward DC = Con modifier + level in one class + proficiency bonus.</p>`, `${esc(S.inn.ownerName)}, level ${S.inn.level}`)}
  ${fold('numbers', 'Edit the numbers', `<p class="muted small">Set any count directly. Coin is in copper (100 cp = 1 gp).</p>
  <div class="row"><label>Embers banked<input type="number" min="0" data-inn="bank" value="${Math.floor(S.inn.bank)}"></label><label>Lifetime Embers<input type="number" min="0" data-inn="lifetime" value="${Math.floor(S.inn.lifetime)}"></label></div>
  <div class="row"><label>Fed today<input type="number" min="0" data-inn="fedToday" value="${Math.floor(S.inn.fedToday)}"></label><label>Coin (cp)<input type="number" min="0" data-inn="coin" value="${Math.floor(S.inn.coin)}"></label></div>
  <div class="row"><label>Reagents<input type="number" min="0" data-inn="reagents" value="${Math.floor(S.inn.reagents)}"></label><label>Mending pool<input type="number" min="0" data-inn="mendingPool" value="${Math.floor(S.inn.mendingPool)}"></label></div>
  <div class="row"><label>Day<input type="number" min="1" data-inn="day" value="${S.clock.day}"></label><label>Hour (0–23.9)<input type="number" min="0" max="23.9" step="0.5" data-inn="hour" value="${(S.clock.minute / 60).toFixed(1)}"></label></div>
  <div class="row"><label>Guests served<input type="number" min="0" data-inn="served" value="${S.stats.served}"></label><label>Nights rented<input type="number" min="0" data-inn="nightsRented" value="${S.stats.nightsRented}"></label></div>`, 'Embers, coin, pools, clock')}
  ${tk ? fold('token', 'Your token', `<div class="row"><span style="flex:none">${tk.image ? `<img src="${tk.image}" width="56" height="56" style="border-radius:50%;border:3px solid #8796a8">` : ''}</span><label>Portrait for ${esc(tk.name)}<input type="file" accept="image/*" data-portrait="${tk.id}"></label></div>`, esc(tk.name)) : ''}
  ${fold('app', 'App, backups and credits', `<p>Version <b>${esc(u.current || '?')}</b>${u.available ? `, <b>${esc(u.latest)}</b> is available` : u.latest ? ', up to date' : ''}${u.status === 'checking' ? ', checking…' : ''}${u.error && u.status === 'error' ? `. ${esc(u.error)}` : ''}</p>
  <div class="row"><button class="btn small" data-act="update.check">Check for updates</button>${u.available ? `<button class="btn small ember" data-act="update.install">Install ${esc(u.latest)}</button>` : ''}</div>
  <p class="muted small">${backupLine()}.</p>
  <p class="muted small">Guest portraits: <a href="https://jonaspeheim.itch.io/lemurs-portraits" target="_blank" rel="noopener">Lemur's Fantasy Portraits</a> by Jon Aspeheim and 100 Human, Elf and Dwarf Faces by <a href="https://gatlingart.itch.io/" target="_blank" rel="noopener">GatlingArt</a>, all <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, converted to ink and resized. Races without a drawing get a portrait drawn by the app. Furniture, floors and animals: <a href="https://2minutetabletop.com" target="_blank" rel="noopener">2-Minute Tabletop</a>, <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener">CC BY-NC 4.0</a>, recolored.</p>
  <div class="row danger-zone"><button class="btn small" data-act="quit">Close the Inn app</button><button class="btn small danger" data-act="reset">Rebuild from scratch</button></div>`, `Version ${esc(u.current || '?')}`)}` : ''}`;
}

function hearthHTML() {
  const limit = R.absorptionLimit(S.inn), fed = S.inn.fedToday || 0;
  const src = R.SOURCES.find((x) => x.id === ($('#feedSrc')?.value || 'slot1')) || R.SOURCES[0];
  return `${deadBanner()}
  ${S.inn.strain && !S.inn.dead ? '<div class="banner warn">The hearth strains. Feeding past 3× the limit today will kill the owner.</div>' : ''}
  <h3>Feed the hearth</h3>
  <p class="muted">Today: ${fed} raw Embers fed. Full value up to ${limit}, half value after. Death past ${3 * limit}.</p>
  <div class="bar ember" style="margin:6px 0 12px"><i style="width:${pct(fed, 3 * limit)}%"></i><span class="mark warn" style="left:${100 / 3}%"></span><span class="mark warn" style="left:${200 / 3}%"></span><span class="mark" style="left:99.5%"></span></div>
  <label>Source<select id="feedSrc">${R.SOURCES.map((x) => `<option value="${x.id}" ${x.id === src.id ? 'selected' : ''}>${x.label}${typeof x.value === 'number' ? ` · ${x.value}` : ''}</option>`).join('')}</select></label>
  <div class="row" style="margin-top:6px"><label>How many<input type="number" id="feedQty" value="1" min="1"></label>${src.value === 'cr' ? '<label>CR<input type="number" id="feedCr" value="10" min="10"></label>' : ''}</div>
  <p><button class="btn ember" data-act="feed" ${S.inn.dead ? 'disabled' : ''}>Feed the hearth</button> <button class="btn small" data-act="newDay">New day (resets today's feeding)</button></p>
  <dl class="facts"><dt>Ember bank</dt><dd>${Math.floor(S.inn.bank).toLocaleString()}</dd><dt>Lifetime Embers</dt><dd>${Math.floor(S.inn.lifetime).toLocaleString()}</dd></dl>
  <h3>Legend milestones</h3>
  <ul class="list">${R.MILESTONES.map((m) => `<li class="milestone ${S.inn.lifetime >= m.at ? 'got' : ''}"><div class="grow"><b>${m.title}</b> <span class="muted">${m.at.toLocaleString()}</span><small>${m.reward}</small></div></li>`).join('')}</ul>`;
}

function buildHTML() {
  const n = tierN();
  const ups = R.UPGRADES.map((u) => {
    const have = S.inn.bought[u.id] || 0; const maxed = u.max && have >= u.max; const locked = u.minTier && n < u.minTier;
    const cost = maxed ? null : u.cost(S.inn);
    return `<li><div class="grow"><b>${u.name}</b>${have ? ` <span class="muted">×${have}</span>` : ''}<small>${[u.effect, u.mats, u.req].filter((x) => x && x !== 'None').join('. ')}.</small></div>
      ${maxed ? '<span class="muted">Max</span>' : `<span class="cost">${cost?.toLocaleString()}</span><button class="btn small" data-act="buy" data-id="${u.id}" ${locked || S.inn.bank < cost ? 'disabled' : ''}>${locked ? `Tier ${ROMAN[u.minTier - 1]}` : 'Buy'}</button>`}</li>`;
  }).join('');
  const list = ui.facKind === 'basic' ? R.BASIC_FACILITIES : R.ADVANCED_FACILITIES;
  const rooms = S.rooms.filter((r) => ['storage', 'facility'].includes(r.type) || (r.type === 'guest' && !r.occupant));
  const facs = S.rooms.filter((r) => r.facility);
  return `<h3>Upgrades</h3><p class="muted">Paid from the Ember bank (${Math.floor(S.inn.bank).toLocaleString()}). Feed materials and flavored mana at the same long rest.</p>
  <ul class="list">${ups}</ul>
  <h3>Facilities</h3>
  <div class="row"><button class="btn small ${ui.facKind === 'basic' ? 'mithril' : ''}" data-act="fac.kind" data-v="basic">Basic · 25 Embers, no slot</button><button class="btn small ${ui.facKind === 'advanced' ? 'mithril' : ''}" data-act="fac.kind" data-v="advanced">Advanced · uses a slot</button></div>
  <label style="margin-top:8px;display:block">Facility<select id="facName">${list.map((f) => `<option value="${esc(f.name)}">${esc(f.name)} · ${f.cost} Embers · ${f.rooms} room${f.rooms > 1 ? 's' : ''}</option>`).join('')}</select></label>
  <label style="margin-top:6px;display:block">Build it in<select id="facRoom"><option value="new">A new room on ${esc(S.floors.find((f) => f.id === map.floor)?.name || 'this floor')}</option>${rooms.map((r) => `<option value="${r.id}">${esc(r.name)} (${esc(S.floors.find((f) => f.id === r.floor)?.name)})</option>`).join('')}</select></label>
  <p class="muted">${ui.facKind === 'advanced' ? 'Advanced facilities also need their flavored mana cast into the hearth.' : 'Basic facilities can be upgraded to the advanced version later.'}</p>
  <p><button class="btn" data-act="fac.install">Build facility</button></p>
  <ul class="list">${facs.length ? facs.map((r) => `<li><div class="grow"><b>${esc(r.facility.name)}</b> <span class="muted">${r.facility.kind}</span>
    <small><label><input type="checkbox" data-furnish="${r.id}" ${r.facility.furnished ? 'checked' : ''}> Stations furnished</label> ${esc((r.facility.kind === 'basic' ? R.BASIC_FACILITIES : R.ADVANCED_FACILITIES).find((f) => f.name === r.facility.name)?.benefit)}</small></div>
    <button class="btn small" data-act="fac.remove" data-id="${r.id}">Remove</button></li>`).join('') : '<li class="muted">No facilities yet. Pick a room and build one.</li>'}</ul>`;
}

function peopleHTML() {
  const t = tier(), hosts = S.residents.filter((r) => r.host).length;
  return `<h3>Residents</h3>
  <p class="muted">${S.residents.length} of ${t.residents} residents, ${hosts} of ${t.hosts} Hosts. Range from you or a Host: ${t.range} (or the whole town you're in). Each resident gets a free room on the Resident wing.</p>
  <div class="row"><input type="text" id="resName" placeholder="Name"><input type="text" id="resNeeds" placeholder="Needs (water, charging…)"></div>
  <p><button class="btn" data-act="res.add">Mark as resident</button></p>
  <ul class="list">${S.residents.map((r) => `<li><div class="grow"><b>${esc(r.name)}</b>${r.host ? ' <span class="muted">· Host</span>' : ''}<small>${esc(r.needs || 'Standard room')}</small></div>
    <button class="btn small ${r.host ? 'mithril' : ''}" data-act="res.host" data-id="${r.id}" data-on="${r.host ? 0 : 1}">${r.host ? 'End hosting' : 'Make Host'}</button>
    <button class="btn small" data-act="res.remove" data-id="${r.id}">Unmark</button></li>`).join('') || '<li class="muted">No residents yet.</li>'}</ul>
  <h3>Magic items in the hearth</h3>
  <p class="muted">Up to ${tierN()} at this tier. An item fed in is absorbed until removed, and shows in the Inn's decor.</p>
  <div class="row"><input type="text" id="itemName" placeholder="Ring of Regeneration"><select id="itemMode" style="max-width:130px"><option value="inn">Inn mode</option><option value="occupant">Occupant mode</option></select></div>
  <p><button class="btn" data-act="item.link">Feed item into hearth</button></p>
  <ul class="list">${S.items.map((i) => `<li><div class="grow"><b>${esc(i.name)}</b><small>${i.mode === 'inn' ? 'Powers the Inn itself (×10 × tier)' : 'Affects everyone inside'}</small></div>
    <button class="btn small" data-act="item.mode" data-id="${i.id}" data-mode="${i.mode === 'inn' ? 'occupant' : 'inn'}">Switch mode</button><button class="btn small" data-act="item.remove" data-id="${i.id}">Remove</button></li>`).join('') || '<li class="muted">No items linked.</li>'}</ul>
  <h3>Players at the table</h3>
  <ul class="list">${Object.values(S.players).map((p) => `<li><div class="grow"><b style="color:${p.color}">●</b> ${esc(p.name)}</div><button class="btn small" data-act="kick" data-id="${p.id}">Remove</button></li>`).join('') || '<li class="muted">Nobody has joined yet. Use Invite players.</li>'}</ul>`;
}

function activeEvents() {
  const now = (S.clock.day - 1) * 1440 + S.clock.minute, a = (S.events?.active || []).filter((x) => x.until > now);
  if (!a.length) return '';
  return `<div class="tonight">${a.map((x) => `<span class="chip">${esc(x.label)} · ${Math.ceil((x.until - now) / 60)} h left</span>`).join('')}</div>`;
}
// Takings per day: the last 14 closed days plus today so far
function takingsChart() {
  const hist = (S.stats.history || []).slice(-14), days = [...hist, { day: S.clock.day, cp: S.stats.revenueToday, served: S.stats.served, today: true }];
  const max = Math.max(100, ...days.map((d) => d.cp)), W = 330, H = 130, bw = Math.min(26, (W - 30) / days.length - 4);
  const total = hist.reduce((a, d) => a + d.cp, 0), best = hist.reduce((b, d) => (d.cp > (b?.cp || 0) ? d : b), null);
  const bars = days.map((d, i) => { const h = Math.max(1, (d.cp / max) * (H - 34)), x = 24 + i * ((W - 30) / days.length);
    return `<g><title>Day ${d.day}${d.today ? ' (so far)' : ''}: ${R.money(d.cp)}, ${d.served} orders</title><rect x="${x}" y="${H - 18 - h}" width="${bw}" height="${h}" rx="2" fill="${d.today ? '#c8873a' : '#6b4426'}"/><text x="${x + bw / 2}" y="${H - 5}" font-size="10" text-anchor="middle" fill="#5a4632">${d.day}</text></g>`; }).join('');
  return `<h3>Takings by day</h3>
  <svg class="takings" viewBox="0 0 ${W} ${H}" role="img" aria-label="Takings per day"><line x1="20" y1="${H - 18}" x2="${W}" y2="${H - 18}" stroke="#8a6a48"/>
    <text x="20" y="12" font-size="10" fill="#5a4632">${max >= 100 ? Math.round(max / 100) + ' gp' : R.money(max)}</text>${bars}</svg>
  <p class="muted">${hist.length ? `Last ${hist.length} days: ${R.money(total)} taken${best ? `, best on day ${best.day} (${R.money(best.cp)})` : ''}. Orange is today so far.` : 'Bars fill in as days close. Orange is today so far.'}</p>`;
}
function tavernHTML() {
  const npcs = S.tokens.filter((t) => t.kind === 'npc');
  const tabs = Object.entries(S.tabs).filter(([, v]) => v > 0);
  const let_ = S.rooms.filter((r) => r.occupant).length;
  return `<div class="controlbar">
    <button class="btn ${S.tavern.open ? 'mithril' : ''}" data-act="tav.open">${S.tavern.open ? 'Close the doors' : 'Open the doors'}</button>
    <div class="segmented" role="group" aria-label="Inn time speed">
      <button class="${S.tavern.paused ? 'on' : ''}" data-act="tav.pause" title="${S.tavern.paused ? 'Resume time' : 'Pause time'}">${S.tavern.paused ? '▶' : '❚❚'}</button>
      ${[1, 5, 20, 60].map((v) => `<button class="${S.tavern.speed === v && !S.tavern.paused ? 'on' : ''}" data-act="tav.speed" data-v="${v}" title="${v} inn minute${v > 1 ? 's' : ''} per second">${v}×</button>`).join('')}
    </div>
  </div>
  <p class="muted small">${S.tavern.paused ? 'Time is paused.' : `Inn time runs ${S.tavern.speed} minute${S.tavern.speed > 1 ? 's' : ''} per second.`} About ${(S.tavern.crowd ?? 0).toFixed(1)} travelers an hour (${esc(S.tavern.crowdNote || 'normal')}).</p>
  ${activeEvents()}
  <div class="tiles">
    ${tile('Taken today', R.money(S.stats.revenueToday), null, 'money')}
    ${tile('Orders today', S.stats.served)}
    ${tile('Guests inside', npcs.length)}
    ${tile('Rooms let tonight', let_)}
  </div>
  ${takingsChart()}
  <h3>Guests inside</h3>
  <ul class="list guests">${npcs.slice(-12).reverse().map((t) => `<li><img src="${t.npc.portrait || face(t.npc.look)}" alt="" width="40" height="40"><div class="grow"><b>${esc(t.name)}</b>${t.npc.marked ? ' <span style="color:#b2382b">· Criminal\'s Mark</span>' : ''}<small>${esc(t.npc.wealth)} ${esc(t.npc.kin)} ${esc(t.npc.job)}, spent ${R.money(t.npc.spent)}</small></div></li>`).join('') || `<li class="muted">${S.tavern.open ? 'Nobody yet. Travelers drift in as the hours pass.' : 'Nobody yet. Open the doors to let travelers in.'}</li>`}</ul>
  <h3>Player tabs</h3>
  <ul class="list">${tabs.map(([id, v]) => `<li><div class="grow">${esc(S.players[id]?.name || 'Someone')}</div><span class="cost">${R.money(v)}</span><button class="btn small" data-act="tab.settle" data-id="${id}">Settled</button></li>`).join('') || '<li class="muted">No open tabs.</li>'}</ul>
  <h3>Recent orders</h3>
  <ul class="list">${S.orders.slice(-8).reverse().map((o) => `<li><div class="grow">${esc(o.who)}: ${o.qty} × ${esc(o.name)}<small>${o.status === 'served' ? 'Served' : 'A Hearthkin is preparing it'}</small></div><span class="cost">${R.money(o.cp)}</span></li>`).join('') || '<li class="muted">No player orders yet.</li>'}</ul>
  <div class="pool"><span>Coin purse</span><b>${R.money(S.inn.coin)}</b></div>
  <p><button class="btn small" data-act="coin">Add or spend coin</button></p>
  ${fold('crowd', 'Where the Inn stands', `<label>Region<select id="tavRegion">${Object.entries(REGIONS).map(([k, r]) => `<option value="${k}" ${S.tavern.region === k ? 'selected' : ''}>${r.name}</option>`).join('')}</select></label>
  <p class="muted small">${esc(REGIONS[S.tavern.region]?.note || '')}</p>
  <label>District<select id="tavDistrict">${Object.entries(DISTRICTS).map(([k, d]) => `<option value="${k}" ${S.tavern.district === k ? 'selected' : ''}>${d.name}</option>`).join('')}</select></label>
  <p class="muted small">The district sets how rich the walk-ins are. Richer guests order finer food and drink and take better rooms.</p>
  <label>Finest drink on tap<select id="tavDrink">${R.DRINKS.map((d) => `<option value="${d.rank}" ${S.tavern.drinkMax === d.rank ? 'selected' : ''}>${d.tier} (brewing check ${d.check})</option>`).join('')}</select></label>`, `${esc(REGIONS[S.tavern.region]?.name || '')}, ${esc(DISTRICTS[S.tavern.district]?.name || '')}`)}
  ${fold('traffic', 'Who comes and goes', `<p class="muted small">Each inn hour rolls a random crowd between these. Sometimes it's dead quiet, sometimes there's a rush, and some guests come in groups.</p>
  <div class="row"><label>Fewest per hour<input type="number" min="0" max="60" step="0.5" data-tav="rateMin" value="${S.tavern.rateMin ?? 1}"></label><label>Most per hour<input type="number" min="0" max="60" step="0.5" data-tav="rateMax" value="${S.tavern.rateMax ?? 5}"></label></div>
  <div class="row"><label>Shortest stay (min)<input type="number" min="5" max="600" data-tav="stayMin" value="${S.tavern.stayMin ?? 30}"></label><label>Longest stay (min)<input type="number" min="5" max="600" data-tav="stayMax" value="${S.tavern.stayMax ?? 120}"></label></div>
  <label>Guest purses (1 = normal, 0.5 = half the money)<input type="number" min="0" max="20" step="0.1" data-tav="purse" value="${S.tavern.purse ?? 1}"></label>`, `${S.tavern.rateMin ?? 1} to ${S.tavern.rateMax ?? 5} an hour`)}`;
}

function tabHTML() {
  const mine = S.orders.filter((o) => o.by === playerId);
  const tok = S.tokens.find((t) => t.owner === playerId);
  return `<h3>Your token</h3>${tok ? `<div class="row"><span style="flex:none">${tok.image ? `<img src="${tok.image}" width="56" height="56" style="border-radius:50%;border:3px solid #8796a8">` : ''}</span><label>Pick a portrait<input type="file" accept="image/*" data-portrait="${tok.id}"></label></div>` : ''}
  <h3>Your tab</h3><dl class="facts"><dt>You owe the house</dt><dd>${R.money(S.tabs[playerId] || 0)}</dd></dl>
  <p class="muted">Order from the Living menu. The owner settles tabs.</p>
  <ul class="list">${mine.slice(-10).reverse().map((o) => `<li><div class="grow">${o.qty} × ${esc(o.name)}<small>${o.status === 'served' ? 'Served' : 'On its way'}</small></div><span class="cost">${R.money(o.cp)}</span></li>`).join('') || '<li class="muted">Nothing ordered yet.</li>'}</ul>`;
}

function logHTML() {
  const fmt = (e) => `${String(Math.floor(e.minute / 60)).padStart(2, '0')}:${String(Math.floor(e.minute % 60)).padStart(2, '0')}`;
  return `<div class="chronicle">${S.log.slice(-120).map((e) => `<div class="e ${e.kind}"><time>D${e.day} ${fmt(e)}</time>${esc(e.text)}</div>`).join('')}</div>
  <div class="talkbar"><div class="dicebar">${[['1d20', 'd20'], ['1d12', 'd12'], ['1d10', 'd10'], ['1d8', 'd8'], ['1d6', 'd6'], ['1d4', 'd4']].map(([x, l]) => `<button class="btn small" data-act="roll" data-expr="${x}">${l}</button>`).join('')}
    ${owner() ? `<button class="btn small ember" data-act="roll" data-expr="inn" title="d20 + Hearth Mastery">Inn check</button><button class="btn small ember" data-act="roll" data-expr="brew" title="d20 + Hearth Mastery">Brewing</button>` : ''}</div>
  <form id="chatForm" class="row"><input type="text" name="text" placeholder="Say something, or /roll 2d6+3" maxlength="300"><button class="btn small" style="flex:none">Say</button></form></div>`;
}

// Draws the quest board as a 1200x630 picture for Discord's link preview and sends it to the Inn.
let lastBoardKey = '';
function wrapText(g, text, maxW) { const words = String(text || '').split(/\s+/), lines = []; let line = ''; for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; } if (line) lines.push(line); return lines; }
function boardPicture() {
  const qs = S.quests || []; const key = qs.map((q) => q.id + q.status + q.title + (q.reward || '')).join('|') + (S.inn?.name || '');
  if (key === lastBoardKey) return; lastBoardKey = key;
  setTimeout(() => {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 630; const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, 630); bg.addColorStop(0, '#6b4426'); bg.addColorStop(1, '#4a2e18'); g.fillStyle = bg; g.fillRect(0, 0, 1200, 630);
    g.globalAlpha = 0.18; for (let y = 0; y < 630; y += 6) { g.fillStyle = y % 12 ? '#2a170a' : '#8a5a33'; g.fillRect(0, y, 1200, 2 + (y * 7) % 3); } g.globalAlpha = 1;
    g.fillStyle = '#f3e2c2'; g.font = '700 38px Cinzel, Georgia, serif'; g.fillText(`${S.inn?.name || 'The Hearthbound Inn'} · Guild board`, 36, 62);
    const open = qs.filter((q) => q.status === 'open'), rest = qs.filter((q) => q.status !== 'open');
    const list = [...open, ...rest].slice(0, 8);
    g.font = '20px Alegreya, Georgia, serif'; g.fillStyle = '#e6d5ae'; g.fillText(open.length ? `${open.length} open job${open.length === 1 ? '' : 's'}` : 'No open jobs right now', 38, 96);
    list.forEach((q, i) => {
      const x = 36 + (i % 4) * 288, y = 120 + Math.floor(i / 4) * 250, w = 266, h = 230;
      g.save(); g.translate(x + w / 2, y + h / 2); g.rotate((((i * 37) % 7) - 3) * 0.008); g.translate(-w / 2, -h / 2);
      g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 12; g.shadowOffsetY = 5; g.fillStyle = '#ead9b2'; g.fillRect(0, 0, w, h); g.shadowColor = 'transparent';
      g.fillStyle = '#9aa8b8'; g.beginPath(); g.arc(w / 2, 12, 7, 0, 7); g.fill();
      g.fillStyle = '#2a1f16'; g.font = '700 21px Cinzel, Georgia, serif'; let ty = 44;
      for (const ln of wrapText(g, q.title, w - 28).slice(0, 2)) { g.fillText(ln, 14, ty); ty += 25; }
      g.font = '17px Alegreya, Georgia, serif'; g.fillStyle = '#3a2a1c';
      for (const ln of wrapText(g, q.body, w - 28).slice(0, 4)) { g.fillText(ln, 14, ty + 4); ty += 21; }
      if (q.reward) { g.font = '700 17px Alegreya, Georgia, serif'; g.fillStyle = '#6b3b12'; const rl = wrapText(g, 'Reward: ' + q.reward, w - 28).slice(0, 2); rl.forEach((ln, k) => g.fillText(ln, 14, h - 16 - (rl.length - 1 - k) * 20)); }
      if (q.status !== 'open') { g.rotate(-0.2); g.strokeStyle = g.fillStyle = q.status === 'taken' ? '#9a2b1e' : '#4d6b3a'; g.lineWidth = 3; g.font = '700 26px Cinzel, Georgia, serif'; g.strokeRect(40, 120, 140, 40); g.fillText(q.status === 'taken' ? 'TAKEN' : 'DONE', 58, 150); }
      g.restore();
    });
    if (qs.length > 8) { g.fillStyle = '#e6d5ae'; g.font = 'italic 20px Alegreya, Georgia, serif'; g.fillText(`…and ${qs.length - 8} more on the board`, 38, 612); }
    send('board.image', { png: c.toDataURL('image/png') });
  }, 400);
}

function boardUrl() { try { return new URL('/board', S.invite.url).href; } catch { return ''; } }

function boardHTML() {
  const notes = S.quests.map((q) => {
    const mine = owner() || q.posterId === playerId;
    return `<article class="note parchment" style="transform:rotate(${((q.id.charCodeAt(q.id.length - 1) % 7) - 3) * 0.8}deg)">
      ${q.status !== 'open' ? `<span class="stamp ${q.status}">${q.status === 'taken' ? 'Taken' : 'Done'}</span>` : ''}
      <h4>${esc(q.title)}</h4><p>${esc(q.body)}</p>
      ${q.reward ? `<p class="reward">Reward: ${esc(q.reward)}</p>` : ''}
      <p class="by">Posted by ${esc(q.poster)}${q.taker ? ` · taken by ${esc(q.taker)}` : ''}</p>
      <div class="acts">${q.status === 'open' ? `<button class="btn small" data-act="quest.take" data-id="${q.id}">Take the job</button>` : ''}
      ${q.status === 'taken' ? `<button class="btn small" data-act="quest.done" data-id="${q.id}">Mark done</button>` : ''}
      ${mine ? `<button class="btn small" data-act="quest.remove" data-id="${q.id}">Take down</button>` : ''}</div></article>`;
  }).join('');
  return `<div class="board"><div class="board-head"><h2>Guild board</h2>${owner() ? '<button class="btn mithril" data-act="board.share">Share board link</button>' : ''}</div>
    <div class="notes">${notes}
      <form class="note parchment new" id="questForm"><h4>Pin a notice</h4>
        <input type="text" name="title" placeholder="The job" required maxlength="80" style="margin-bottom:6px">
        <textarea name="body" rows="3" placeholder="What needs doing, and where" style="margin-bottom:6px"></textarea>
        <input type="text" name="reward" placeholder="Reward (25 gp, a favor…)" style="margin-bottom:8px">
        <button class="btn small">Pin it</button></form>
    </div></div>`;
}

function menuHTML() {
  const max = S.tavern.drinkMax;
  return `<div class="menu-wrap"><div class="menu-card parchment">
    <h2>${esc(S.inn.name)}</h2><p class="sub">Tap a dish and a Hearthkin brings it to your table.</p>
    <h3>From the kitchen</h3>
    ${R.FOOD.map((f, i) => `<div class="dish"><span>${f.name}</span><span class="price">${R.money(f.cp)}</span><button class="btn small" data-act="order" data-kind="food" data-i="${i}">Order</button></div>`).join('')}
    <h3>From the cellar</h3>
    <div class="drinkrow" style="font-weight:700"><span>Drink tier</span><span>Mug</span><span>Bottle</span></div>
    ${R.DRINKS.map((d) => `<div class="drinkrow ${d.rank > max ? 'dish off' : ''}"><span>${d.tier}<br><small>${d.rank > max ? 'Not on tap tonight' : `Brewed at check ${d.check}`}</small></span>
      <button class="btn small" data-act="order" data-kind="glass" data-i="${d.rank}" ${d.rank > max ? 'disabled' : ''}>${R.money(d.glass)}</button>
      <button class="btn small" data-act="order" data-kind="bottle" data-i="${d.rank}" ${d.rank > max ? 'disabled' : ''}>${R.money(d.bottle)}</button></div>`).join('')}
    <h3>Rooms for the night</h3>
    ${myRoomLine()}
    ${R.ROOM_RATES.map((r, i) => { const free = S.rooms.filter((x) => x.type === 'guest' && (x.quality || 0) === Math.min(2, i) && !x.occupant).length;
      return `<div class="dish ${free ? '' : 'off'}"><span>${r.name}<br><small>${free ? `${free} free tonight` : 'Full tonight'}</small></span><span class="price">${R.money(r.cp)}</span><button class="btn small" data-act="order" data-kind="room" data-i="${i}" ${free ? '' : 'disabled'}>Rent</button></div>`; }).join('')}
    <p class="sub" style="margin-top:26px;font-size:14px">Guest portraits by <a href="https://jonaspeheim.itch.io/lemurs-portraits" target="_blank" rel="noopener">Jon Aspeheim</a> and <a href="https://gatlingart.itch.io/" target="_blank" rel="noopener">GatlingArt</a>, used under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, converted to ink and resized.</p>
  </div></div>`;
}

function myRoomLine() {
  const me = role === 'owner' ? 'owner' : playerId, r = S.rooms.find((x) => x.occupant && x.occupant.player === me);
  if (!r) return '';
  const h = Math.floor((r.occupant.until % 1440) / 60);
  return `<p class="sub yours">Your room tonight: <b>${esc(r.name)}</b>, until ${String(h).padStart(2, '0')}:00.</p>`;
}
function renderGuest() {
  const box = $('#guestCard'); if (!box) return;
  const t = ui.guest && S.tokens.find((k) => k.id === ui.guest);
  if (!t) { ui.guest = null; morph(box, ''); return; }
  const now = (S.clock.day - 1) * 1440 + S.clock.minute, n = t.npc, pic = n?.portrait || t.image;
  const hm = (m) => `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
  const room = S.rooms.find((r) => r.occupant && r.occupant.token === t.id);
  const doing = !n ? '' : { arriving: 'Coming in from the road', toSeat: 'Finding a seat', seated: 'Sitting at a table', leaving: 'Heading out', toStairs: 'Going up to bed', resting: `Asleep in ${room?.name || 'a room'}` }[n.state] || '';
  const body = n ? `<p class="muted">${esc(n.wealth)} ${esc(n.kin)} ${esc(n.job)}${n.marked ? ' · <b style="color:#b2382b">Criminal\'s Mark</b>' : ''}${n.hostile && !n.marked && owner() ? ' · <b style="color:#b2382b">means harm</b>' : ''}</p>
    <dl class="kv"><dt>Now</dt><dd>${doing}</dd>
    ${n.arrived != null ? `<dt>Came in</dt><dd>${hm(n.arrived)} (${Math.max(0, Math.round(now - n.arrived))} min ago)</dd>` : ''}
    ${n.leaveAt && n.state === 'seated' ? `<dt>Leaves about</dt><dd>${hm(n.leaveAt)}</dd>` : ''}
    <dt>Spent</dt><dd>${R.money(n.spent || 0)}${n.comped ? ' (on the house)' : ''}${owner() && n.purse ? ` of ${R.money(n.purse)}` : ''}</dd></dl>
    ${(n.orders || []).length ? `<h4>Orders</h4><ul class="orders">${n.orders.slice().reverse().map((o) => `<li><span>${esc(o.what)}</span><span>${R.money(o.cp)}</span></li>`).join('')}</ul>` : '<p class="muted">Hasn\'t ordered yet.</p>'}
    ${owner() ? `<div class="row"><button class="btn small" data-act="npc.comp" data-id="${t.id}" ${n.spent ? '' : 'disabled'}>On the house</button><button class="btn small danger" data-act="npc.out" data-id="${t.id}">Show the door</button></div>` : ''}`
    : `<p class="muted">${t.kind === 'player' ? 'Player' : 'Token'}${room ? ` · staying in ${esc(room.name)}` : ''}</p>`;
  morph(box, `<div class="popover parchment guestcard"><button class="x" data-act="guest.close" aria-label="Close">✕</button>
    <div class="gc-head">${pic ? `<img src="${esc(pic)}" alt="">` : ''}<h3>${esc(t.name)}</h3></div>${body}</div>`);
}
function renderEvent() {
  const box = $('#eventCard'); if (!box) return;
  const e = owner() && S.events?.pending;
  if (!e) { morph(box, ''); return; }
  morph(box, `<div class="popover parchment eventcard"><h3>${esc(e.title)}</h3><p>${esc(e.text)}</p>
    <div class="row"><button class="btn small ember" data-act="event.yes" data-id="${e.id}">${esc(e.yes)}</button><button class="btn small" data-act="event.no" data-id="${e.id}">${esc(e.no)}</button></div></div>`);
}
function renderInvite() {
  const box = $('#popover');
  if (!ui.invite || !owner()) { box.innerHTML = ''; return; }
  const inv = S.invite || { status: 'off' };
  const body = {
    off: `<p>Open a private link your friends can use from anywhere. It lasts until you stop it or close the app.</p><button class="btn mithril" data-act="invite.start">Create invite link</button>`,
    downloading: '<p>Fetching the free invite helper (one-time, about 30 MB)…</p>',
    starting: '<p>Opening the gate…</p>',
    on: `<p>Send this link to your players. They pick a name and walk in.</p><div class="link-box"><input type="text" id="inviteUrl" readonly value="${esc(inv.url)}"><button class="btn small" data-act="copy">Copy</button></div><p style="margin-top:10px">Quest board only, read-only. Paste it in Discord to show what's posted.</p><div class="link-box"><input type="text" id="boardUrl" readonly value="${esc(boardUrl())}"><button class="btn small" data-act="copyBoard">Copy</button></div><button class="btn small" data-act="invite.stop">Stop sharing</button>`,
    error: `<p>${esc(inv.error || 'Something went wrong.')}</p><button class="btn" data-act="invite.start">Try again</button>`,
  }[inv.status] || '';
  box.innerHTML = `<div class="popover parchment"><h3>Invite players</h3>${body}<p class="muted" style="margin-top:10px">The Inn runs on this PC, so keep the app open while people play.</p></div>`;
}

connect();
