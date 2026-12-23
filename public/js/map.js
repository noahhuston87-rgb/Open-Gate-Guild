// Parchment map: rooms drawn in ink, furniture, tokens, pan/zoom, drag, layout editing.
import { furnish } from './layout.js';
import { layoutRoom, drawDecorFloor, drawDecorItems, drawWallRun, drawDoor, recipeFor } from './decor.js';
const LAYOUTS = new Map();
// a room is its main rectangle plus any wings (relative rectangles)
export function rectsOf(r) { return [{ x: r.x, y: r.y, w: r.w, h: r.h }, ...(r.wings || []).map((w) => ({ x: r.x + w.dx, y: r.y + w.dy, w: w.w, h: w.h }))]; }
function covered(rects, px, py) { return rects.some((q) => px > q.x && px < q.x + q.w && py > q.y && py < q.y + q.h); }
// where a rectangle touches another part of the same room: [{side, from, to}] relative to that rectangle
function openingsOf(rect, rects) {
  const out = [];
  for (const [side, len] of [['top', rect.w], ['bottom', rect.w], ['left', rect.h], ['right', rect.h]]) {
    let start = null;
    for (let t = 0; t <= len; t++) {
      const px = side === 'left' ? rect.x - 0.5 : side === 'right' ? rect.x + rect.w + 0.5 : rect.x + t + 0.5;
      const py = side === 'top' ? rect.y - 0.5 : side === 'bottom' ? rect.y + rect.h + 0.5 : rect.y + t + 0.5;
      const on = t < len && covered(rects, px, py);
      if (on && start === null) start = t; if (!on && start !== null) { out.push({ side, from: start, to: t }); start = null; }
    }
  }
  return out;
}
function partRooms(r) {
  const rects = rectsOf(r); if (rects.length === 1) return [r];
  return rects.map((q, i) => ({ ...r, ...q, id: i ? r.id + '~' + i : r.id, door: i ? 'none' : r.door, wings: undefined, wingPart: i > 0, openings: openingsOf(q, rects) }));
}
// light sources: [what, radius in squares, strength]
const LIGHTS = [[/^(fireplace|hearth)/, 5, 1], [/^(brazier|firepit|forge|ovenF|cookpit|oven|jOven)/, 3.2, 0.9], [/^chandelier/, 4, 0.85], [/^(lampStand|lantern|candleStand|lamp)/, 2.2, 0.8], [/^candles/, 1.3, 0.6], [/^tGreat/, 2.4, 0.5]];
function decorFor(r) { const k = [r.id, r.x, r.y, r.w, r.h, r.type, r.facility?.name, r.door, r.wingPart ? 1 : 0, JSON.stringify(r.openings || [])].join('|'); if (!LAYOUTS.has(k)) LAYOUTS.set(k, layoutRoom(r)); return LAYOUTS.get(k); }
import { ROOM_TYPES } from './rules.js';
import { portrait } from './portrait.js';
const imgCache = new Map();
function tokenImage(t) {
  const src = t.npc?.portrait || t.image;
  if (!src) return t.npc?.look ? portrait(t.npc.look, 128) : null;
  let im = imgCache.get(src); if (!im) { im = new Image(); im.src = src; imgCache.set(src, im); }
  return im.complete && im.naturalWidth ? im : null;
}

const INK = '#2a1f16';
const EMBER = '#e8913c';

function makeParchment() {
  const c = document.createElement('canvas'); c.width = c.height = 768;
  const g = c.getContext('2d');
  g.fillStyle = '#e4d2a6'; g.fillRect(0, 0, 768, 768);
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * 768, y = rnd() * 768, r = 30 + rnd() * 160;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const dark = rnd() < 0.5;
    grd.addColorStop(0, dark ? 'rgba(150,105,50,0.10)' : 'rgba(255,248,225,0.16)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const img = g.getImageData(0, 0, 768, 768);
  for (let i = 0; i < img.data.length; i += 4) { const n = (rnd() - 0.5) * 16; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n * 0.8; }
  g.putImageData(img, 0, 0);
  g.strokeStyle = 'rgba(110,80,40,0.07)'; g.lineWidth = 1;
  for (let i = 0; i < 260; i++) { const x = rnd() * 768, y = rnd() * 768; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 40, y + (rnd() - 0.5) * 8); g.stroke(); }
  return c;
}

export class InnMap {
  constructor(canvas, api) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.api = api;
    this.cell = 30; this.ox = 40; this.oy = 40;
    this.floor = null; this.state = null; this.role = 'player'; this.playerId = null;
    this.edit = false; this.selected = null; this.drag = null; this.disp = new Map();
    this.parch = makeParchment(); this.pattern = this.g.createPattern(this.parch, 'repeat');
    this.hover = null;
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize(); this.bind(); this.loop();
  }
  resize() {
    const r = this.c.parentElement.getBoundingClientRect(), d = devicePixelRatio || 1;
    this.c.width = Math.max(1, r.width * d); this.c.height = Math.max(1, r.height * d); this.w = r.width; this.h = r.height; this.dpr = d;
  }
  setState(state, role, playerId) {
    this.state = state; this.role = role; this.playerId = playerId;
    // A server update mid-drag brings fresh objects: carry the dragged position over so nothing jumps back.
    const d = this.drag;
    if (d?.kind === 'token') { const t = state.tokens?.find((x) => x.id === d.t.id); if (t) { t.x = d.t.x; t.y = d.t.y; d.t = t; } else this.drag = null; }
    if (d?.kind === 'room' || d?.kind === 'resize') { const r = state.rooms?.find((x) => x.id === d.r.id); if (r) { Object.assign(r, { x: d.r.x, y: d.r.y, w: d.r.w, h: d.r.h }); d.r = r; } else this.drag = null; }
    if (!this.floor || !state.floors.some((f) => f.id === this.floor)) this.floor = state.floors[0]?.id;
  }
  toCell(px, py) { return { x: (px - this.ox) / this.cell, y: (py - this.oy) / this.cell }; }
  rooms() { return (this.state?.rooms || []).filter((r) => r.floor === this.floor); }
  tokens() { return (this.state?.tokens || []).filter((t) => t.floor === this.floor); }
  canMove(t) { return this.role === 'owner' || t.owner === this.playerId; }
  centerOn(floorId) {
    const rs = (this.state?.rooms || []).filter((r) => r.floor === floorId); if (!rs.length) return;
    const minX = Math.min(...rs.map((r) => r.x)), minY = Math.min(...rs.map((r) => r.y));
    const maxX = Math.max(...rs.map((r) => r.x + r.w)), maxY = Math.max(...rs.map((r) => r.y + r.h));
    this.cell = Math.max(12, Math.min(48, Math.min((this.w - 80) / (maxX - minX), (this.h - 80) / (maxY - minY))));
    this.ox = (this.w - (maxX - minX) * this.cell) / 2 - minX * this.cell;
    this.oy = (this.h - (maxY - minY) * this.cell) / 2 - minY * this.cell;
  }

  bind() {
    const c = this.c;
    const pos = (e) => { const r = c.getBoundingClientRect(); return { px: e.clientX - r.left, py: e.clientY - r.top }; };
    c.addEventListener('wheel', (e) => {
      e.preventDefault(); const { px, py } = pos(e);
      const k = Math.exp(-e.deltaY * 0.0015), nc = Math.max(8, Math.min(90, this.cell * k));
      this.ox = px - ((px - this.ox) * nc) / this.cell; this.oy = py - ((py - this.oy) * nc) / this.cell; this.cell = nc;
    }, { passive: false });
    c.addEventListener('pointerdown', (e) => {
      const { px, py } = pos(e); const p = this.toCell(px, py); c.setPointerCapture(e.pointerId);
      // tokens first
      const tok = [...this.tokens()].reverse().find((t) => Math.hypot(this.dx(t) - p.x, this.dy(t) - p.y) < 0.55);
      if (tok && this.canMove(tok) && !this.edit) { this.drag = { kind: 'token', t: tok, offx: p.x - this.dx(tok), offy: p.y - this.dy(tok), last: 0, sx: px, sy: py, moved: false }; c.classList.add('dragging'); return; }
      if (tok && !this.edit) { this.drag = { kind: 'pan', sx: px, sy: py, ox: this.ox, oy: this.oy, pick: tok }; c.classList.add('dragging'); return; }
      if (this.edit && this.role === 'owner') {
        const sel = this.rooms().find((r) => r.id === this.selected);
        if (sel && Math.abs(p.x - (sel.x + sel.w)) < 0.5 && Math.abs(p.y - (sel.y + sel.h)) < 0.5) { this.drag = { kind: 'resize', r: sel, ow: sel.w, oh: sel.h, sx: p.x, sy: p.y }; return; }
        const room = [...this.rooms()].reverse().find((r) => rectsOf(r).some((q) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h));
        if (room) { this.selected = room.id; this.api.onSelect(room); this.drag = { kind: 'room', r: room, sx: p.x, sy: p.y, ox: room.x, oy: room.y }; return; }
        this.selected = null; this.api.onSelect(null);
      }
      this.drag = { kind: 'pan', sx: px, sy: py, ox: this.ox, oy: this.oy }; c.classList.add('dragging');
    });
    c.addEventListener('pointermove', (e) => {
      const { px, py } = pos(e); const p = this.toCell(px, py);
      this.hover = this.tokens().find((t) => Math.hypot(this.dx(t) - p.x, this.dy(t) - p.y) < 0.55) || null;
      const d = this.drag; if (!d) return;
      if (d.kind === 'pan') { this.ox = d.ox + px - d.sx; this.oy = d.oy + py - d.sy; }
      if (d.kind === 'token' && !d.moved && Math.hypot(px - d.sx, py - d.sy) < 5) return; // a click, not a drag (yet)
      if (d.kind === 'token') {
        d.moved = true; d.t.x = p.x - d.offx; d.t.y = p.y - d.offy; this.disp.set(d.t.id, { x: d.t.x, y: d.t.y });
        const now = performance.now(); if (now - d.last > 60) { d.last = now; this.api.send('token.move', { id: d.t.id, x: d.t.x, y: d.t.y }); }
      }
      if (d.kind === 'room') { d.r.x = d.ox + p.x - d.sx; d.r.y = d.oy + p.y - d.sy; } // smooth while dragging, snaps on drop
      if (d.kind === 'resize') { d.r.w = Math.max(2, d.ow + p.x - d.sx); d.r.h = Math.max(2, d.oh + p.y - d.sy); }
    });
    const up = (e) => {
      const d = this.drag; this.drag = null; c.classList.remove('dragging'); if (!d) return;
      // a click on a token (no drag) opens its card
      const still = (d.kind === 'token' && !d.moved) || (d.pick && Math.hypot(this.ox - d.ox, this.oy - d.oy) < 5);
      if (still) { this.api.onPick?.(d.t || d.pick); return; }
      if (d.kind === 'token') {
        const x = Math.round(d.t.x * 2) / 2, y = Math.round(d.t.y * 2) / 2;
        this.api.send('token.move', { id: d.t.id, x, y });
        // Hold the dropped token still until the server's echo of the drag has caught up.
        this.settle = { id: d.t.id, x, y, until: performance.now() + 700 };
      }
      if (d.kind === 'room') { d.r.x = Math.round(d.r.x); d.r.y = Math.round(d.r.y); if (d.r.x !== d.ox || d.r.y !== d.oy) this.api.send('room.update', { id: d.r.id, patch: { x: d.r.x, y: d.r.y } }); }
      if (d.kind === 'resize') { d.r.w = Math.round(d.r.w); d.r.h = Math.round(d.r.h); this.api.send('room.update', { id: d.r.id, patch: { w: d.r.w, h: d.r.h } }); }
    };
    // Arrow keys: in edit mode move the selected room (Shift+arrows resizes it); otherwise step your own token.
    window.addEventListener('keydown', (e) => {
      const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!k || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') || !this.state) return;
      if (this.edit && this.role === 'owner') {
        const r = this.rooms().find((x) => x.id === this.selected); if (!r) return;
        e.preventDefault();
        if (e.shiftKey) { r.w = Math.max(2, r.w + k[0]); r.h = Math.max(2, r.h + k[1]); this.api.send('room.update', { id: r.id, patch: { w: r.w, h: r.h } }); }
        else { r.x += k[0]; r.y += k[1]; this.api.send('room.update', { id: r.id, patch: { x: r.x, y: r.y } }); }
        this.api.onSelect(r); return;
      }
      const t = this.tokens().find((x) => (this.role === 'owner' ? x.owner === 'owner' : x.owner === this.playerId)); if (!t) return;
      e.preventDefault(); const step = e.shiftKey ? 2 : 0.5;
      t.x += k[0] * step; t.y += k[1] * step; this.api.send('token.move', { id: t.id, x: t.x, y: t.y });
    });
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  }

  // Smoothed display positions
  dx(t) { return this.disp.get(t.id)?.x ?? t.x; }
  dy(t) { return this.disp.get(t.id)?.y ?? t.y; }

  loop() {
    // the map is drawn at most 25 times a second; easing is time-based so tokens glide at the same speed
    let lastT = 0, next = 0;
    const step = (now) => {
      if (now < next - 2) { requestAnimationFrame(step); return; }
      next = Math.max(next + 40, now - 40); // 25 frames a second on any screen refresh rate
      const ease = 1 - Math.pow(1 - 0.18, Math.min(6, (now - (lastT || now - 40)) / 16.7)); lastT = now;
      for (const t of this.state?.tokens || []) {
        // Match by id: each server update brings new token objects, and easing the one being dragged made it stutter.
        if (this.drag?.kind === 'token' && this.drag.t.id === t.id) continue;
        const st = this.settle;
        if (st && st.id === t.id) {
          if (performance.now() < st.until && (t.x !== st.x || t.y !== st.y)) { this.disp.set(t.id, { x: this.dx(t), y: this.dy(t) }); continue; }
          this.settle = null;
        }
        const d = this.disp.get(t.id);
        if (!d) this.disp.set(t.id, { x: t.x, y: t.y });
        else { d.x += (t.x - d.x) * ease; d.y += (t.y - d.y) * ease; }
      }
      this.draw(); requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  draw() {
    const g = this.g, s = this.cell;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.save(); g.translate(this.ox % 768, this.oy % 768); g.fillStyle = this.pattern; g.fillRect(-768, -768, this.w + 1536, this.h + 1536); g.restore();
    if (!this.state) return;
    g.save(); g.translate(this.ox, this.oy);
    const rooms = this.rooms();
    for (const r of rooms) for (const part of partRooms(r)) this.drawRoomFloor(part);
    for (const r of rooms) for (const part of partRooms(r)) this.drawFurniture(part);
    for (const r of rooms) this.drawWalls(r);
    this.drawLight(rooms);
    for (const r of rooms) this.drawLabel(r);
    for (const t of this.tokens()) this.drawToken(t);
    g.restore();
    this.drawVignette();
    this.drawCompass();
    this.drawCard();
  }

  // Day and night: after sunset the rooms darken and every fire, brazier, lamp, candle and chandelier throws a pool
  // of warm light. Follows the Inn's clock; turned off with the Lamplight button.
  darkness() {
    if (localStorage.getItem('ogg_light') === 'off') return 0;
    const m = this.state.clock?.minute ?? 720, h = m / 60;
    if (h >= 7 && h < 18) return 0;
    if (h >= 18 && h < 21) return 0.62 * (h - 18) / 3;
    if (h >= 5 && h < 7) return 0.62 * (7 - h) / 2;
    return 0.62;
  }
  drawLight(rooms) {
    const a = this.darkness(); if (a <= 0.01) return;
    const s = this.cell, W = Math.round(this.w * this.dpr), H = Math.round(this.h * this.dpr); if (!W || !H) return;
    const c = this._lc || (this._lc = document.createElement('canvas'));
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const lg = c.getContext('2d');
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, W, H);
    lg.setTransform(this.dpr, 0, 0, this.dpr, this.ox * this.dpr, this.oy * this.dpr);
    lg.globalCompositeOperation = 'source-over'; lg.fillStyle = `rgba(14,16,38,${a})`;
    const lights = [];
    for (const r of rooms) for (const part of partRooms(r)) {
      lg.fillRect(part.x * s, part.y * s, part.w * s, part.h * s);
      const L = part.type !== 'hallway' && decorFor(part);
      if (L) for (const it of L.items) { const k = LIGHTS.find(([re]) => re.test(it.id)); if (k) lights.push([(it.x + it.w / 2) * s, (it.y + it.h / 2) * s, k[1] * s, k[2]]); }
      else if (part.type === 'hallway') for (let x = part.x + 2; x < part.x + part.w; x += 5) lights.push([x * s, (part.y + part.h / 2) * s, 1.8 * s, 0.8]);
    }
    lg.globalCompositeOperation = 'destination-out';
    for (const [x, y, rad, k] of lights) { const gr = lg.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(0,0,0,${k})`); gr.addColorStop(0.55, `rgba(0,0,0,${k * 0.55})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); lg.fillStyle = gr; lg.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    const g = this.g; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, 0, 0); g.restore();
    // warm glow on top
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const [x, y, rad, k] of lights) { const gr = g.createRadialGradient(x, y, 0, x, y, rad * 0.7); gr.addColorStop(0, `rgba(255,150,60,${0.22 * k * a / 0.62})`); gr.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    g.restore();
  }
  drawCard() {
    const t = this.hover; if (!t || t.floor !== this.floor || t.id === this.pinned) return;
    const g = this.g, s = this.cell, pic = tokenImage(t);
    const x = Math.min(this.w - 250, this.dx(t) * s + this.ox + 20), y = Math.max(10, Math.min(this.h - 140, this.dy(t) * s + this.oy - 60));
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 14; g.fillStyle = '#e8d6ac'; g.fillRect(x, y, 230, 120); g.restore();
    g.strokeStyle = '#2a1f16'; g.lineWidth = 2; g.strokeRect(x + 0.5, y + 0.5, 229, 119);
    if (pic) { g.fillStyle = '#ead9b2'; g.fillRect(x + 10, y + 10, 100, 100); g.drawImage(pic, x + 10, y + 10, 100, 100); g.strokeRect(x + 10, y + 10, 100, 100); }
    g.fillStyle = '#2a1f16'; g.textAlign = 'left'; g.textBaseline = 'top';
    g.font = '700 15px Alegreya, Georgia, serif';
    const words = t.name.split(' '); g.fillText(words[0], x + 120, y + 14); g.fillText(words.slice(1).join(' '), x + 120, y + 32);
    g.font = 'italic 14px Alegreya, Georgia, serif'; g.fillStyle = '#5a4632';
    if (t.npc) { g.fillText(`${t.npc.wealth}`, x + 120, y + 56); g.fillText(`${t.npc.kin} ${t.npc.job}`, x + 120, y + 74); if (t.npc.marked) { g.fillStyle = '#b2382b'; g.fillText("Criminal's Mark", x + 120, y + 92); } }
    else g.fillText(t.kind === 'player' ? 'Player' : 'Token', x + 120, y + 56);
  }

  jit(seed, i) { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return (v - Math.floor(v) - 0.5); }
  inkLine(x1, y1, x2, y2, seed = 1, w = 2) {
    const g = this.g, s = this.cell;
    g.beginPath(); g.moveTo(x1 * s, y1 * s);
    const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) * 1.5));
    for (let i = 1; i <= n; i++) {
      const t = i / n; const j = i === n ? 0 : this.jit(seed, i) * 0.06 * s;
      g.lineTo((x1 + (x2 - x1) * t) * s + j, (y1 + (y2 - y1) * t) * s + j);
    }
    g.lineWidth = w; g.strokeStyle = INK; g.stroke();
  }
  drawRoomFloor(r) {
    const g = this.g, s = this.cell, t = ROOM_TYPES[r.type] || ROOM_TYPES.storage;
    const L = r.type !== 'hallway' && decorFor(r);
    if (L && drawDecorFloor(g, r, L.floor, s)) {
      g.strokeStyle = 'rgba(42,31,22,0.10)'; g.lineWidth = 1;
      for (let xx = r.x + 1; xx < r.x + r.w; xx++) { g.beginPath(); g.moveTo(xx * s, r.y * s); g.lineTo(xx * s, (r.y + r.h) * s); g.stroke(); }
      for (let yy = r.y + 1; yy < r.y + r.h; yy++) { g.beginPath(); g.moveTo(r.x * s, yy * s); g.lineTo((r.x + r.w) * s, yy * s); g.stroke(); }
      return;
    }
    g.fillStyle = t.color + '22'; g.fillRect(r.x * s, r.y * s, r.w * s, r.h * s);
    if (r.type !== 'hallway') {
      // floorboards
      g.strokeStyle = 'rgba(90,60,30,0.13)'; g.lineWidth = 1;
      for (let yy = r.y + 0.5; yy < r.y + r.h; yy += 0.5) { g.beginPath(); g.moveTo(r.x * s, yy * s); g.lineTo((r.x + r.w) * s, yy * s); g.stroke(); }
    }
    // grid
    g.strokeStyle = 'rgba(60,40,20,0.12)'; g.lineWidth = 1;
    for (let xx = r.x + 1; xx < r.x + r.w; xx++) { g.beginPath(); g.moveTo(xx * s, r.y * s); g.lineTo(xx * s, (r.y + r.h) * s); g.stroke(); }
    for (let yy = r.y + 1; yy < r.y + r.h; yy++) { g.beginPath(); g.moveTo(r.x * s, yy * s); g.lineTo((r.x + r.w) * s, yy * s); g.stroke(); }
  }
  drawWalls(r) {
    const g = this.g, s = this.cell, seed = r.id.length + r.x * 7 + r.y * 13;
    const w = Math.max(2, s * 0.14), rects = rectsOf(r);
    const mat = recipeFor(r)?.floor === 'stone' ? 'stone' : 'wood';
    const wall = (ax, ay, bx, by, sd) => { if (!drawWallRun(g, ax, ay, bx, by, s, mat)) this.inkLine(ax, ay, bx, by, sd, w); };
    rects.forEach((q, qi) => {
      const sides = { top: [q.x, q.y, 1, 0, q.w], bottom: [q.x, q.y + q.h, 1, 0, q.w], left: [q.x, q.y, 0, 1, q.h], right: [q.x + q.w, q.y, 0, 1, q.h] };
      for (const [side, [x0, y0, ux, uy, len]] of Object.entries(sides)) {
        if (r.type === 'hallway' && rects.length === 1 && (side === 'left' || side === 'right') && r.door !== side) continue;
        // runs of wall along this side, skipping where it opens into another part of the room
        const out = (t) => covered(rects, x0 + ux * (t + 0.5) + (side === 'left' ? -0.5 : side === 'right' ? 0.5 : 0), y0 + uy * (t + 0.5) + (side === 'top' ? -0.5 : side === 'bottom' ? 0.5 : 0));
        const runs = []; let st = null;
        for (let t = 0; t <= len; t++) { const wall = t < len && !out(t); if (wall && st === null) st = t; if (!wall && st !== null) { runs.push([st, t]); st = null; } }
        const doorHere = qi === 0 && r.door === side, mid = len / 2;
        for (const [a0, b0] of runs) {
          const segs = doorHere && a0 < mid - 0.6 && b0 > mid + 0.6 ? [[a0, mid - 0.6], [mid + 0.6, b0]] : [[a0, b0]];
          segs.forEach(([a1, b1], k) => wall(x0 + ux * a1, y0 + uy * a1, x0 + ux * b1, y0 + uy * b1, seed + side.length + qi * 5 + k));
        }
        if (doorHere && drawDoor(g, uy === 0 ? x0 + mid : x0, uy === 0 ? y0 : y0 + mid, uy === 0, side === 'top' || side === 'left', s)) continue;
        if (doorHere) {
          const horiz = uy === 0, dm = horiz ? x0 + mid : y0 + mid;
          g.strokeStyle = 'rgba(42,31,22,0.6)'; g.lineWidth = 1; g.beginPath();
          if (horiz) g.arc((dm - 0.6) * s, y0 * s, 1.2 * s, side === 'top' ? 0 : -Math.PI / 2, side === 'top' ? Math.PI / 2 : 0);
          else g.arc(x0 * s, (dm - 0.6) * s, 1.2 * s, side === 'left' ? 0 : Math.PI / 2, side === 'left' ? Math.PI / 2 : Math.PI);
          g.stroke();
        }
      }
    });
    if (this.edit && r.id === this.selected) {
      g.save(); g.strokeStyle = '#4f86b8'; g.setLineDash([6, 4]); g.lineWidth = 2; for (const q of rectsOf(r)) g.strokeRect(q.x * s - 3, q.y * s - 3, q.w * s + 6, q.h * s + 6); g.restore();
      g.fillStyle = '#cdd8e4'; g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.arc((r.x + r.w) * s, (r.y + r.h) * s, 7, 0, Math.PI * 2); g.fill(); g.stroke();
    }
  }
  drawLabel(r) {
    const g = this.g, s = this.cell; if (s < 13) return;
    // a small carved name board hung just inside the top wall, readable at any zoom
    const fs = Math.max(12, Math.min(22, s * 0.6));
    g.font = `700 ${fs}px Cinzel, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const label = r.name + (r.occupant ? ' · occupied' : '') + (r.facility && !r.facility.furnished ? ' (unfurnished)' : '');
    const tx = (r.x + r.w / 2) * s, ty = r.y * s + s * 0.5 + fs * 0.6;
    const wdt = Math.min(g.measureText(label).width, (r.w - 0.6) * s), h = fs + 8, x0 = tx - wdt / 2 - 8;
    g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 4; g.shadowOffsetY = 2;
    g.fillStyle = '#4a2e18'; g.beginPath(); g.roundRect ? g.roundRect(x0, ty - h / 2, wdt + 16, h, 3) : g.rect(x0, ty - h / 2, wdt + 16, h); g.fill(); g.restore();
    g.strokeStyle = 'rgba(214,190,150,.55)'; g.lineWidth = 1; g.strokeRect(x0 + 2.5, ty - h / 2 + 2.5, wdt + 11, h - 5);
    g.fillStyle = r.occupant ? '#f3c98a' : '#f1e2c2'; g.fillText(label, tx, ty + 1, wdt);
  }
  drawFurniture(r) {
    const L = r.type !== 'hallway' && decorFor(r);
    if (L) { if (!(r.facility && !r.facility.furnished)) drawDecorItems(this.g, L, this.cell); return; }
    const g = this.g, s = this.cell; const { items } = furnish(r);
    g.lineWidth = Math.max(1, s * 0.05); g.strokeStyle = INK;
    for (const it of items) {
      const x = it.x * s, y = it.y * s, w = it.w * s, h = it.h * s;
      g.save();
      switch (it.k) {
        case 'table': g.fillStyle = '#b98d5a'; g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w * 0.42, h * 0.42, 0, 0, 7); g.fill(); g.stroke(); break;
        case 'chair': case 'stool': g.fillStyle = '#9a6e40'; g.beginPath(); g.arc(x + w / 2, y + h / 2, s * 0.22, 0, 7); g.fill(); g.stroke(); break;
        case 'bar': case 'worktable': case 'desk': case 'pew': g.fillStyle = '#8e6236'; g.fillRect(x + 2, y + 2, w - 4, h - 4); g.strokeRect(x + 2, y + 2, w - 4, h - 4);
          g.strokeStyle = 'rgba(42,31,22,0.35)'; for (let i = 6; i < Math.max(w, h); i += 7) { g.beginPath(); if (h > w) { g.moveTo(x + 3, y + i); g.lineTo(x + w - 3, y + i); } else { g.moveTo(x + i, y + 3); g.lineTo(x + i, y + h - 3); } g.stroke(); } break;
        case 'hearth': case 'forge': case 'stove': g.fillStyle = '#7d7468'; g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h);
          { const fl = g.createRadialGradient(x + w / 2, y + h / 2, 1, x + w / 2, y + h / 2, Math.max(w, h) / 2); fl.addColorStop(0, '#ffe3a0'); fl.addColorStop(0.5, EMBER); fl.addColorStop(1, 'rgba(140,50,10,0)'); g.fillStyle = fl; g.fillRect(x + 3, y + 3, w - 6, h - 6); } break;
        case 'barrels': case 'barrel': g.fillStyle = '#a2723f'; for (let yy = 0; yy < it.h; yy++) for (let xx = 0; xx < it.w; xx++) { g.beginPath(); g.arc(x + (xx + 0.5) * s, y + (yy + 0.5) * s, s * 0.38, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.arc(x + (xx + 0.5) * s, y + (yy + 0.5) * s, s * 0.22, 0, 7); g.stroke(); } break;
        case 'crate': case 'chest': g.fillStyle = '#a47a49'; g.fillRect(x + 3, y + 3, w - 6, h - 6); g.strokeRect(x + 3, y + 3, w - 6, h - 6); g.beginPath(); g.moveTo(x + 3, y + 3); g.lineTo(x + w - 3, y + h - 3); g.moveTo(x + w - 3, y + 3); g.lineTo(x + 3, y + h - 3); g.stroke(); break;
        case 'bed': g.fillStyle = '#c9b48b'; g.fillRect(x + 2, y + 2, w - 4, h - 4); g.strokeRect(x + 2, y + 2, w - 4, h - 4); g.fillStyle = '#efe4c8'; g.fillRect(x + 5, y + 5, w - 10, s * 0.6); g.strokeRect(x + 5, y + 5, w - 10, s * 0.6);
          g.fillStyle = '#5a6f8a'; g.fillRect(x + 2, y + h * 0.45, w - 4, h * 0.55 - 2); g.strokeRect(x + 2, y + h * 0.45, w - 4, h * 0.55 - 2); break;
        case 'rug': g.setLineDash([4, 3]); g.strokeStyle = 'rgba(110,40,30,0.6)'; g.fillStyle = 'rgba(140,50,40,0.15)'; g.fillRect(x, y, w, h); g.strokeRect(x + 3, y + 3, w - 6, h - 6); break;
        case 'shelf': case 'rack': g.fillStyle = '#7a5530'; g.fillRect(x, y + (h > w ? 0 : h * 0.25), w, h > w ? h : h * 0.5); g.strokeRect(x, y + (h > w ? 0 : h * 0.25), w, h > w ? h : h * 0.5); break;
        case 'anvil': g.fillStyle = '#4e5560'; g.beginPath(); g.moveTo(x + 2, y + h * 0.3); g.lineTo(x + w - 2, y + h * 0.3); g.lineTo(x + w * 0.7, y + h * 0.7); g.lineTo(x + w * 0.3, y + h * 0.7); g.closePath(); g.fill(); g.stroke(); break;
        case 'cauldron': g.fillStyle = '#3a3a36'; g.beginPath(); g.arc(x + w / 2, y + h / 2, w * 0.4, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#6fbf8f'; g.beginPath(); g.arc(x + w / 2, y + h / 2, w * 0.28, 0, 7); g.fill(); break;
        case 'stall': g.strokeRect(x + 2, y + 2, w - 4, h - 4); g.fillStyle = 'rgba(200,170,90,0.35)'; g.fillRect(x + 4, y + 4, w - 8, h - 8); break;
        case 'altar': g.fillStyle = '#d9d2c2'; g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h); g.fillStyle = '#9ccdf5'; g.beginPath(); g.arc(x + w / 2, y + h / 2, s * 0.15, 0, 7); g.fill(); break;
        default: g.strokeRect(x + 2, y + 2, w - 4, h - 4);
      }
      g.restore();
    }
  }
  drawToken(t) {
    const g = this.g, s = this.cell, x = this.dx(t) * s, y = this.dy(t) * s;
    const npc = t.kind === 'npc', rad = s * (npc ? 0.36 : 0.42);
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 6; g.shadowOffsetY = 2;
    if (t.npc?.marked) { g.shadowColor = '#d33'; g.shadowBlur = 16; }
    g.fillStyle = t.color; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    g.shadowColor = 'transparent';
    const pic = tokenImage(t);
    if (pic) {
      g.save(); g.beginPath(); g.arc(x, y, rad, 0, 7); g.clip();
      if (t.npc?.portrait) { g.fillStyle = '#ead9b2'; g.fill(); g.fillStyle = t.color + '55'; g.fill(); }
      g.drawImage(pic, x - rad, y - rad, rad * 2, rad * 2); g.restore(); g.beginPath(); g.arc(x, y, rad, 0, 7);
    }
    // mithril rim for players and the owner's pieces
    const rim = g.createLinearGradient(x - rad, y - rad, x + rad, y + rad);
    rim.addColorStop(0, '#f2f6fa'); rim.addColorStop(0.4, '#7f8ea2'); rim.addColorStop(0.7, '#e3ebf3'); rim.addColorStop(1, '#6d7b8f');
    g.lineWidth = npc ? Math.max(1.5, s * 0.06) : Math.max(2.5, s * 0.11); g.strokeStyle = npc ? INK : rim; g.stroke();
    if (t.owner === this.playerId && !npc) { g.strokeStyle = 'rgba(156,205,245,0.8)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, rad + 4, 0, 7); g.stroke(); }
    g.textAlign = 'center';
    if (!pic) { g.fillStyle = '#fff8ea'; g.font = `700 ${Math.max(9, rad * 0.8)}px Cinzel, serif`; g.textBaseline = 'middle'; g.fillText(t.name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(), x, y + 1); }
    if (this.hover === t || !npc || s > 34) {
      g.font = `${Math.max(10, s * 0.36)}px Alegreya, Georgia, serif`; const lbl = t.name + (this.hover === t && t.npc ? ` · ${t.npc.kin} ${t.npc.job}` : '') + (t.npc?.marked ? ' ⚠' : '');
      const wdt = g.measureText(lbl).width; g.fillStyle = 'rgba(42,31,22,0.78)'; g.fillRect(x - wdt / 2 - 4, y + rad + 2, wdt + 8, Math.max(13, s * 0.42));
      g.fillStyle = '#f3e6c8'; g.textBaseline = 'top'; g.fillText(lbl, x, y + rad + 3);
    }
    g.restore();
  }
  drawVignette() {
    const g = this.g; const grd = g.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.35, this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.75);
    grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(90,55,20,0.38)'); g.fillStyle = grd; g.fillRect(0, 0, this.w, this.h);
  }
  drawCompass() {
    const g = this.g, x = this.w - 46, y = this.h - 46;
    g.save(); g.translate(x, y); g.strokeStyle = 'rgba(42,31,22,0.7)'; g.fillStyle = 'rgba(42,31,22,0.7)'; g.lineWidth = 1.2;
    g.beginPath(); g.arc(0, 0, 22, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(0, -26); g.lineTo(5, 0); g.lineTo(0, 26); g.lineTo(-5, 0); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(0, -26); g.lineTo(5, 0); g.lineTo(-5, 0); g.closePath(); g.fill();
    g.font = '600 11px Cinzel, serif'; g.textAlign = 'center'; g.fillText('N', 0, -32); g.restore();
  }
}
