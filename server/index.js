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
    if (inv.status === 'on') console.log('Invite link: ' + inv.url);
  }, (line) => console.log(line));
}

// ---- Public quest board (read-only, safe to share; Discord shows a preview of the open jobs) ----
const escH = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// A picture of the board for Discord's link preview. The owner's window draws it and sends it here.
const boardKey = () => (state.quests || []).map((q) => q.id + q.status + q.title + (q.reward || '')).join('|');
function sendBoardPng(res) {
  const file = path.join(DATA_DIR, 'board.png');
  if (fs.existsSync(file)) { res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'no-cache' }); return fs.createReadStream(file).pipe(res); }
  res.writeHead(302, { location: '/img/emblem-256.png' }); res.end();
}
// Older versions left hidden Brave copies running while trying to photograph the board: close them once.
if (process.platform === 'win32') {
  try {
    spawn('powershell', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command',
      "Get-CimInstance Win32_Process -Filter \"Name='brave.exe'\" | Where-Object { $_.CommandLine -like '*OpenGateGuild*shot-profile*' } | ForEach-Object { Invoke-CimMethod -InputObject $_ -MethodName Terminate }"],
      { windowsHide: true, stdio: 'ignore', detached: true }).unref();
  } catch {}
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
// perMessageDeflate: the state is sent 20 times a second, so compress it for friends on the invite link
const wss = new WebSocketServer({ server, path: '/ws', perMessageDeflate: { threshold: 512 } });
wss.on('error', () => {}); // listen errors are handled on the http server below
const clients = new Set();

function publicState() {
  const { ...s } = state;
  return s;
}
let pending = null;
let lastMsg = '';
function broadcast() {
  if (pending) return;
  pending = setTimeout(() => {
    pending = null;
    const msg = JSON.stringify({ type: 'state', state: publicState() });
    if (msg === lastMsg) return; lastMsg = msg; // nothing moved: send nothing
    for (const c of clients) if (c.readyState === 1 && c.bufferedAmount < 2e6) c.send(msg); // skip a frame for a friend whose link is backed up
  }, 40); // at most 25 updates a second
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
    if (msg.action === 'board.image' && ctx.role === 'owner') {
      const m = /^data:image\/png;base64,(.+)$/.exec(String(msg.data?.png || ''));
      if (m && m[1].length < 4e6) fs.writeFile(path.join(DATA_DIR, 'board.png'), Buffer.from(m[1], 'base64'), () => {});
      return;
    }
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
    if (msg.action === 'undo' && ctx.role === 'owner') { undoLast(); return; }
    const snap = ctx.role === 'owner' && UNDO_LABEL[msg.action] ? JSON.stringify(state) : null;
    const out = dispatch(state, msg.action, msg.data, ctx);
    if (snap && !out.error) { undo.push({ label: UNDO_LABEL[msg.action], json: snap, action: msg.action }); if (undo.length > 25) undo.shift(); state.undoLabel = undo[undo.length - 1].label; }
    if (out.reset) { state = freshState(); log(state, 'The Inn is rebuilt from scratch.', 'info'); }
    if (out.error) ws.send(JSON.stringify({ type: 'error', id: msg.id, error: out.error }));
    else if (msg.id) ws.send(JSON.stringify({ type: 'ok', id: msg.id, result: out.result }));
    if (!out.error) { scheduleSave(state); broadcast(); }
  });
  ws.on('close', () => { clients.delete(ws); });
});


// ---- Undo: the owner's last 25 changes can be taken back, newest first ----
const UNDO_LABEL = {
  setInn: 'number change', feed: 'feeding the hearth', buy: 'upgrade bought', newDay: 'new day', 'room.add': 'room added', 'room.update': 'room change',
  'room.delete': 'room deleted', 'floor.add': 'floor added', 'floor.rename': 'floor renamed', 'floor.delete': 'floor deleted', 'facility.install': 'facility built',
  'facility.remove': 'facility removed', 'facility.furnish': 'furnishing', 'resident.add': 'resident added', 'resident.remove': 'resident removed', 'resident.host': 'host change',
  'item.link': 'item fed in', 'item.mode': 'item mode', 'item.remove': 'item removed', 'coin.adjust': 'coin change', 'tab.settle': 'tab settled', 'token.add': 'token placed',
  'token.remove': 'token removed', 'player.kick': 'player removed', 'quest.post': 'notice pinned', 'quest.remove': 'notice taken down', 'npc.comp': 'meal on the house',
  'event.decide': 'event decision',
};
const KEEP_LIVE = ['players', 'invite', 'update', 'clock', 'log', 'orders', 'inviteWanted'];
const undo = [];
function undoLast() {
  const u = undo.pop(); if (!u) return;
  const old = JSON.parse(u.json), live = {};
  for (const k of KEEP_LIVE) live[k] = state[k];
  if (!['token.add', 'token.remove', 'player.kick', 'npc.comp', 'event.decide'].includes(u.action)) live.tokens = state.tokens;
  state = Object.assign(old, live);
  state.undoLabel = undo.length ? undo[undo.length - 1].label : null;
  log(state, `The owner takes back the last change (${u.label}).`, 'info');
  saveNow(state); broadcast();
}

// ---- Daily backups: one copy of the Inn a day in the backups folder, the last 14 kept ----
function backup() {
  try {
    const dir = path.join(DATA_DIR, 'backups'); fs.mkdirSync(dir, { recursive: true });
    const day = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10), file = path.join(dir, `inn-${day}.json`);
    if (!fs.existsSync(file)) { const copy = { ...state }; delete copy.update; delete copy.invite; fs.writeFileSync(file, JSON.stringify(copy)); }
    const all = fs.readdirSync(dir).filter((f) => /^inn-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    for (const f of all.slice(0, Math.max(0, all.length - 14))) fs.unlinkSync(path.join(dir, f));
    state.backups = { count: Math.min(14, all.length), last: day, folder: dir };
  } catch (e) { state.backups = { error: String(e.message || e) }; }
}
setTimeout(backup, 20000); setInterval(backup, 3600 * 1000);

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
}, 50); // 20 simulation updates a second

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
