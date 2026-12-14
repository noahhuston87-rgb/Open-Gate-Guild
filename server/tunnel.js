// Free invite links through a Cloudflare quick tunnel (no account needed).
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import { DATA_DIR } from './state.js';

let proc = null;
const isWin = process.platform === 'win32';
const BIN = path.join(DATA_DIR, isWin ? 'cloudflared.exe' : 'cloudflared');
const URL_DL = isWin
  ? 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe'
  : 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64';

function download(url, dest, cb, hops = 0) {
  https.get(url, { headers: { 'user-agent': 'open-gate-guild' } }, (res) => {
    if ([301, 302, 303, 307, 308].includes(res.statusCode) && hops < 6) { res.resume(); return download(res.headers.location, dest, cb, hops + 1); }
    if (res.statusCode !== 200) { res.resume(); return cb(new Error('Download failed: ' + res.statusCode)); }
    const tmp = dest + '.part', out = fs.createWriteStream(tmp);
    res.pipe(out);
    out.on('finish', () => out.close(() => { fs.renameSync(tmp, dest); if (!isWin) fs.chmodSync(dest, 0o755); cb(null); }));
  }).on('error', cb);
}

function findBinary() {
  if (fs.existsSync(BIN)) return BIN;
  try { execFileSync(isWin ? 'where' : 'which', ['cloudflared'], { stdio: 'ignore', windowsHide: true }); return 'cloudflared'; } catch { return null; }
}

export function startTunnel(port, update, logLine = () => {}) {
  if (proc) return;
  const bin = findBinary();
  if (!bin) {
    update({ status: 'downloading', url: null });
    return download(URL_DL, BIN, (err) => {
      if (err) return update({ status: 'error', url: null, error: 'Could not download the invite helper. Check your internet connection.' });
      startTunnel(port, update, logLine);
    });
  }
  update({ status: 'starting', url: null });
  proc = spawn(bin, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`], { windowsHide: true });
  let found = false;
  const onData = (d) => {
    const txt = String(d);
    for (const line of txt.split(/\r?\n/)) if (/ERR|error|failed|https:\/\/.*trycloudflare/i.test(line)) logLine('tunnel: ' + line.trim().slice(0, 240));
    const m = txt.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (m && !found) { found = true; update({ status: 'on', url: m[0] }); }
  };
  proc.stdout.on('data', onData); proc.stderr.on('data', onData);
  proc.on('error', (e) => { logLine('tunnel failed to start: ' + e.message); proc = null; update({ status: 'error', url: null, error: 'The invite helper could not start: ' + e.message }); });
  proc.on('exit', (code) => { logLine('tunnel exited with code ' + code); proc = null; update({ status: 'off', url: null }); });
}

export function stopTunnel() { if (proc) { try { proc.kill(); } catch {} proc = null; } }
