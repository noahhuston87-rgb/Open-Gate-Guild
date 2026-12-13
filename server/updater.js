// Checks GitHub for a newer Open Gate Guild and installs it in place.
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { DATA_DIR } from './state.js';

export const VERSION = process.env.OGG_VERSION || '0.0.0-dev';
const VERSION_URL = 'https://raw.githubusercontent.com/noahhuston87-rgb/open-gate-guild/main/version.json';

const newer = (a, b) => {
  const pa = a.split(/[.-]/).map((n) => parseInt(n) || 0), pb = b.split(/[.-]/).map((n) => parseInt(n) || 0);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return false;
};

function get(url, hops = 0) {
  return new Promise((res, rej) => {
    https.get(url, { headers: { 'user-agent': 'open-gate-guild/' + VERSION, 'cache-control': 'no-cache' } }, (r) => {
      if ([301, 302, 303, 307, 308].includes(r.statusCode) && hops < 6) { r.resume(); return res(get(new URL(r.headers.location, url).href, hops + 1)); }
      if (r.statusCode !== 200) { r.resume(); return rej(new Error('HTTP ' + r.statusCode)); }
      res(r);
    }).on('error', rej);
  });
}

export async function checkForUpdate() {
  const r = await get(VERSION_URL + '?t=' + Date.now());
  let body = ''; for await (const c of r) body += c;
  const info = JSON.parse(body);
  return { current: VERSION, latest: info.version, available: newer(info.version, VERSION), installer: info.installer, notes: info.notes || '' };
}

// Downloads the installer, runs it silently and lets it restart the Inn.
export async function installUpdate(info, onProgress) {
  if (process.platform !== 'win32') throw new Error('Updates install on Windows only.');
  const dir = path.join(DATA_DIR, 'update'); fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'OpenGateGuild-Setup.exe');
  const r = await get(info.installer);
  const total = Number(r.headers['content-length']) || 0; let got = 0;
  await new Promise((res, rej) => {
    const out = fs.createWriteStream(file);
    r.on('data', (c) => { got += c.length; if (total) onProgress(Math.round((got / total) * 100)); });
    r.pipe(out); out.on('finish', () => out.close(res)); out.on('error', rej); r.on('error', rej);
  });
  spawn(file, ['/S'], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}
