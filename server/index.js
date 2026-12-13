import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { loadState, freshState, scheduleSave, ownerKey, DATA_DIR } from './state.js';
import { dispatch, newPlayer, addPlayerToken, log } from './actions.js';
import { tick, setPortraits } from './sim.js';
import { startTunnel, stopTunnel } from './tunnel.js';
import { openAppWindow } from './launcher.js';

// Works both as ESM (npm start) and inside the bundled Windows exe (CommonJS).
const HERE = typeof __dirname !== 'undefined' ? __dirname : path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = process.env.OGG_PUBLIC || path.join(HERE, '..', 'public');
const PORT = Number(process.env.PORT || 7531);
const APP_ID = 'open-gate-guild';
const KEY = ownerKey();
const noOpen = process.argv.includes('--no-open');

if (process.pkg) {
  const out = fs.createWriteStream(path.join(DATA_DIR, 'inn.log'), { flags: 'a' });
  console.log = console.error = (...a) => out.write(new Date().toISOString() + ' ' + a.join(' ') + '\n');
  process.on('uncaughtException', (e) => console.error('Crash:', e.stack || e));
}

let state = loadState();
try { setPortraits(JSON.parse(fs.readFileSync(path.join(PUBLIC, 'portraits', 'manifest.json'), 'utf8'))); } catch { console.log('No portrait library found'); }

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2' };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/ping') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ app: APP_ID })); }
  if (url.pathname === '/api/open' && req.socket.remoteAddress && /127\.0\.0\.1|::1/.test(req.socket.remoteAddress) && !req.headers['cf-connecting-ip']) {
    openAppWindow(`http://localhost:${PORT}/?key=${KEY}`); res.writeHead(204); return res.end();
  }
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

// ---- Live sync ----
const wss = new WebSocketServer({ server, path: '/ws' });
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
      state.invite = { status: 'starting', url: null }; broadcast();
      startTunnel(PORT, (inv) => { state.invite = inv; broadcast(); });
      return;
    }
    if (msg.action === 'invite.stop' && ctx.role === 'owner') { stopTunnel(); state.invite = { status: 'off', url: null }; broadcast(); return; }
    const out = dispatch(state, msg.action, msg.data, ctx);
    if (out.reset) { state = freshState(); log(state, 'The Inn is rebuilt from scratch.', 'info'); }
    if (out.error) ws.send(JSON.stringify({ type: 'error', id: msg.id, error: out.error }));
    else if (msg.id) ws.send(JSON.stringify({ type: 'ok', id: msg.id, result: out.result }));
    if (!out.error) { scheduleSave(state); broadcast(); }
  });
  ws.on('close', () => { clients.delete(ws); });
});

// Simulation loop
let last = Date.now();
setInterval(() => {
  const now = Date.now(); const dt = Math.min(2, (now - last) / 1000); last = now;
  tick(state, dt);
  scheduleSave(state);
  if (clients.size) broadcast();
}, 250);

function start() {
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`Open Gate Guild is open at http://localhost:${PORT}/?key=${KEY}`);
    if (!noOpen) openAppWindow(`http://localhost:${PORT}/?key=${KEY}`);
  });
}

// Single instance: if the Inn is already running, just open its window.
server.on('error', (e) => {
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
start();
