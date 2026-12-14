import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { loadState, freshState, scheduleSave, saveNow, ownerKey, DATA_DIR } from './state.js';
import { dispatch, newPlayer, addPlayerToken, log } from './actions.js';
import { tick, setPortraits } from './sim.js';
import { startTunnel, stopTunnel } from './tunnel.js';
import { openAppWindow, findBrave } from './launcher.js';
import { spawn } from 'node:child_process';
import { VERSION, checkForUpdate, installUpdate, canHotUpdate, applyBundle, relaunch, cleanupOld } from './updater.js';

// Works both as ESM (npm start) and inside the bundled Windows exe (CommonJS).
const HERE = typeof __dirname !== 'undefined' ? __dirname : path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = process.env.OGG_PUBLIC || path.join(HERE, '..', 'public');
const PORT = Number(process.env.PORT || 7531);
const APP_ID = 'open-gate-guild';
const KEY = ownerKey();
const noOpen = process.argv.includes('--no-open');

if (process.pkg || process.env.OGG_PACKAGED) {
  const out = fs.createWriteStream(path.join(DATA_DIR, 'inn.log'), { flags: 'a' });
  console.log = console.error = (...a) => out.write(new Date().toISOString() + ' ' + a.join(' ') + '\n');
  process.on('uncaughtException', (e) => console.error('Crash:', e.stack || e));
}

let state = loadState();
state.update = { current: VERSION, status: 'idle' };
try { setPortraits(JSON.parse(fs.readFileSync(path.join(PUBLIC, 'portraits', 'manifest.json'), 'utf8'))); } catch { console.log('No portrait library found'); }

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2' };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/ping') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ app: APP_ID })); }
  if (url.pathname === '/api/open' && req.socket.remoteAddress && /127\.0\.0\.1|::1/.test(req.socket.remoteAddress) && !req.headers['cf-connecting-ip']) {
    openAppWindow(`http://localhost:${PORT}/?key=${KEY}`); res.writeHead(204); return res.end();
  }
  if (url.pathname === '/board' || url.pathname === '/board/') return sendBoard(req, res, url.searchParams.has('card'));
  if (url.pathname === '/board.png') return sendBoardPng(res);
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(path.normalize(PUBLIC))) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(buf);
  });
});

// ---- Invite link ----
function openInvite() {
  state.invite = { status: 'starting', url: null }; broadcast();
  startTunnel(PORT, (inv) => {
    state.invite = inv; broadcast();
    if (inv.status === 'on') { console.log('Invite link: ' + inv.url); setTimeout(refreshShot, 4000); }
  }, (line) => console.log(line));
}

// ---- Public quest board (read-only, safe to share; Discord shows a preview of the open jobs) ----
const escH = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// A picture of the board for Discord's link preview, taken with headless Brave and kept for 30 s.
let shot = { at: 0, key: '', busy: null };
const boardKey = () => (state.quests || []).map((q) => q.id + q.status + q.title).join('|');
function takeShot() {
  const brave = findBrave(); if (!brave) return Promise.reject(new Error('no brave'));
  const out = path.join(DATA_DIR, 'board.png');
  return new Promise((resolve, reject) => {
    const p = spawn(brave, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${path.join(DATA_DIR, 'shot-profile')}`,
      `--screenshot=${out}`, '--window-size=1200,630', `http://127.0.0.1:${PORT}/board?card=1`], { windowsHide: true, stdio: 'ignore' });
    const t = setTimeout(() => { try { p.kill(); } catch {} reject(new Error('timeout')); }, 30000);
    p.on('exit', () => { clearTimeout(t); fs.existsSync(out) ? resolve(out) : reject(new Error('no image')); });
    p.on('error', (e) => { clearTimeout(t); reject(e); });
  });
}
// Keep a fresh picture ready so Discord gets it instantly (its preview fetch gives up after a few seconds).
function refreshShot() {
  if (shot.busy) return shot.busy;
  const key = boardKey();
  shot.busy = takeShot().then(() => { shot.at = Date.now(); shot.key = key; }).catch((e) => console.log('board picture failed: ' + e.message)).finally(() => { shot.busy = null; });
  return shot.busy;
}
setInterval(() => { if (state.invite?.status === 'on' && (shot.key !== boardKey() || Date.now() - shot.at > 5 * 60000)) refreshShot(); }, 5000);
async function sendBoardPng(res) {
  const file = path.join(DATA_DIR, 'board.png');
  if (!fs.existsSync(file)) { try { await refreshShot(); } catch {} }
  if (fs.existsSync(file)) { res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'no-cache' }); return fs.createReadStream(file).pipe(res); }
  res.writeHead(302, { location: '/img/emblem-256.png' }); res.end();
}

function sendBoard(req, res, card = false) {
  const inn = state.inn?.name || 'The Hearthbound Inn';
  const quests = state.quests || [];
  const open = quests.filter((q) => q.status === 'open');
  const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
  const origin = (req.headers['cf-connecting-ip'] || req.headers['x-forwarded-proto'] === 'https' ? 'https://' : 'http://') + host;
  const desc = open.length
    ? open.slice(0, 6).map((q) => `• ${q.title}${q.reward ? ` (${q.reward})` : ''}`).join('\n') + (open.length > 6 ? `\n…and ${open.length - 6} more` : '')
    : 'No open jobs right now. Check back soon.';
  const notes = quests.map((q) => `<article class="note parchment" style="transform:rotate(${((q.id.charCodeAt(q.id.length - 1) % 7) - 3) * 0.8}deg)">
      ${q.status !== 'open' ? `<span class="stamp ${q.status}">${q.status === 'taken' ? 'Taken' : 'Done'}</span>` : ''}
      <h4>${escH(q.title)}</h4><p>${escH(q.body)}</p>
      ${q.reward ? `<p class="reward">Reward: ${escH(q.reward)}</p>` : ''}
      <p class="by">Posted by ${escH(q.poster)}${q.taker ? ` · taken by ${escH(q.taker)}` : ''}</p></article>`).join('')
    || '<p style="color:#fbe9c6">The board is empty.</p>';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Quest board · ${escH(inn)}</title>
<meta property="og:type" content="website"><meta property="og:site_name" content="Open Gate Guild">
<meta property="og:title" content="${escH(`Quest board · ${inn}`)} (${open.length} open)">
<meta property="og:description" content="${escH(desc)}">
<meta property="og:image" content="${escH(origin)}/board.png?v=${encodeURIComponent(Buffer.from(boardKey()).toString('base64').slice(-12))}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#9ccdf5">
${card ? '<style>html,body{width:1200px;height:630px;overflow:hidden}.board{inset:0}</style>' : '<meta http-equiv="refresh" content="30">'}
<link rel="icon" href="/img/emblem.svg"><link rel="stylesheet" href="/css/style.css"></head>
<body><div class="board"><div class="board-head"><h2>${escH(inn)} · Guild board</h2></div><div class="notes">${notes}</div></div></body></html>`;
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
  res.end(html);
}

// ---- Live sync ----
const wss = new WebSocketServer({ server, path: '/ws' });
wss.on('error', () => {}); // listen errors are handled on the http server below
const clients = new Set();

function publicState() {
  const { ...s } = state;
  return s;
}
let pending = null;
function broadcast() {
  if (pending) return;
  pending = setTimeout(() => {
    pending = null;
    const msg = JSON.stringify({ type: 'state', state: publicState() });
    for (const c of clients) if (c.readyState === 1) c.send(msg);
  }, 60);
}

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, 'http://x');
  const ctx = { role: 'player', playerId: null };
  if (url.searchParams.get('key') === KEY) ctx.role = 'owner';
  else {
    const pid = url.searchParams.get('pid');
    const name = url.searchParams.get('name');
    if (pid && state.players[pid]) { ctx.playerId = pid; addPlayerToken(state, pid); }
    else if (name) { ctx.playerId = newPlayer(state, name); }
    else { ws.send(JSON.stringify({ type: 'needName', innName: state.inn.name })); ws.close(); return; }
  }
  ws.ctx = ctx;
  clients.add(ws);
  ws.send(JSON.stringify({ type: 'hello', role: ctx.role, playerId: ctx.playerId, state: publicState() }));
  broadcast();
  ws.on('message', (raw) => {
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    if (msg.type !== 'action') return;
    if (msg.action === 'app.quit' && ctx.role === 'owner') { scheduleSave(state); setTimeout(() => process.exit(0), 2500); return; }
    if (msg.action === 'invite.start' && ctx.role === 'owner') {
      state.inviteWanted = true; scheduleSave(state); openInvite();
      return;
    }
    if (msg.action === 'update.check' && ctx.role === 'owner') { runCheck(true); return; }
    if (msg.action === 'update.install' && ctx.role === 'owner') {
      if (!state.update.available) return;
      doUpdate();
      return;
    }
    if (msg.action === 'invite.stop' && ctx.role === 'owner') { state.inviteWanted = false; scheduleSave(state); stopTunnel(); state.invite = { status: 'off', url: null }; broadcast(); return; }
    const out = dispatch(state, msg.action, msg.data, ctx);
    if (out.reset) { state = freshState(); log(state, 'The Inn is rebuilt from scratch.', 'info'); }
    if (out.error) ws.send(JSON.stringify({ type: 'error', id: msg.id, error: out.error }));
    else if (msg.id) ws.send(JSON.stringify({ type: 'ok', id: msg.id, result: out.result }));
    if (!out.error) { scheduleSave(state); broadcast(); }
  });
  ws.on('close', () => { clients.delete(ws); });
});

// Update checks: shortly after start, then every 6 hours.
async function runCheck(manual) {
  state.update.status = 'checking'; if (manual) broadcast();
  try { Object.assign(state.update, await checkForUpdate(), { status: 'idle', checkedAt: Date.now(), error: null }); }
  catch (e) { Object.assign(state.update, { status: manual ? 'error' : 'idle', error: 'Could not reach GitHub to check for updates.' }); }
  broadcast();
  // Updates from GitHub apply on their own; nothing to download or install by hand.
  if (state.update.available && canHotUpdate(state.update) && ![...clients].some((c) => c.ctx?.role === 'player')) doUpdate();
}

let updating = false;
function doUpdate() {
  if (updating) return; updating = true;
  state.update.status = 'downloading'; state.update.progress = 0; broadcast();
  const hot = canHotUpdate(state.update);
  const job = hot ? applyBundle(state.update, (p) => { state.update.progress = p; broadcast(); })
                  : installUpdate(state.update, (p) => { state.update.progress = p; broadcast(); });
  job.then(() => {
    state.update.status = 'installing'; broadcast();
    log(state, `Updated to version ${state.update.latest} from GitHub. The Inn reopens in a moment.`, 'info');
    saveNow(state);
    if (hot) relaunch();
    setTimeout(() => process.exit(0), hot ? 800 : 3000);
  }).catch((e) => { updating = false; state.update.status = 'error'; state.update.error = String(e.message || e); broadcast(); });
}
setTimeout(() => runCheck(false), 5000);
setInterval(() => runCheck(false), 6 * 3600 * 1000);

// Simulation loop
let last = Date.now();
setInterval(() => {
  const now = Date.now(); const dt = Math.min(2, (now - last) / 1000); last = now;
  tick(state, dt);
  scheduleSave(state);
  if (clients.size) broadcast();
}, 250);

server.once('listening', () => {
  if (state.inviteWanted) setTimeout(openInvite, 1500);
  console.log(`Open Gate Guild ${VERSION} is open at http://localhost:${PORT}/?key=${KEY}`);
  if (!noOpen) openAppWindow(`http://localhost:${PORT}/?key=${KEY}`);
});
function start() { server.listen(PORT, '127.0.0.1'); }

// Single instance: if the Inn is already running, just open its window.
let retries = 0;
server.on('error', (e) => {
  // After an update the old copy is still closing: wait for the port instead of quitting.
  if (e.code === 'EADDRINUSE' && process.env.OGG_RESTART && retries++ < 40) { setTimeout(start, 500); return; }
  if (e.code === 'EADDRINUSE') {
    http.get(`http://127.0.0.1:${PORT}/api/ping`, (r) => {
      let b = ''; r.on('data', (c) => (b += c)); r.on('end', () => {
        if (b.includes(APP_ID)) { if (!noOpen) openAppWindow(`http://localhost:${PORT}/?key=${KEY}`); setTimeout(() => process.exit(0), 1500); }
        else { console.error('Port in use by another program'); process.exit(1); }
      });
    }).on('error', () => process.exit(1));
  } else throw e;
});
process.on('exit', () => stopTunnel());
cleanupOld();
start();
