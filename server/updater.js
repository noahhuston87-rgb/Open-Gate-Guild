// Checks GitHub for a newer Open Gate Guild and installs it in place.
import https from 'node:https';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { DATA_DIR } from './state.js';

export const VERSION = process.env.OGG_VERSION || '0.0.0-dev';
const VERSION_URL = process.env.OGG_UPDATE_URL || 'https://raw.githubusercontent.com/noahhuston87-rgb/Open-Gate-Guild/main/version.json';

const newer = (a, b) => {
  const pa = a.split(/[.-]/).map((n) => parseInt(n) || 0), pb = b.split(/[.-]/).map((n) => parseInt(n) || 0);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return false;
};

function get(url, hops = 0) {
  return new Promise((res, rej) => {
    (url.startsWith('http:') ? http : https).get(url, { headers: { 'user-agent': 'open-gate-guild/' + VERSION, 'cache-control': 'no-cache' } }, (r) => {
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
  return { current: VERSION, latest: info.version, available: newer(info.version, VERSION), installer: info.installer, bundle: info.bundle, bundleSha256: info.bundleSha256, runtime: info.runtime, notes: info.notes || '' };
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

// The folder the app runs from (…\Open gate guild) when it runs as app\server.cjs on the bundled Node.
const HERE = typeof __dirname !== 'undefined' ? __dirname : path.dirname(new URL(import.meta.url).pathname);
export const INSTALL_DIR = path.resolve(HERE, '..');

// True when this copy can swap its own files: not the old single-exe build, same Node major.
export function canHotUpdate(info) {
  if (process.pkg || !process.env.OGG_PACKAGED || !info.bundle) return false;
  if (info.runtime && String(process.versions.node.split('.')[0]) !== String(info.runtime)) return false;
  return fs.existsSync(path.join(INSTALL_DIR, 'app', 'boot.cjs'));
}

async function download(url, onProgress) {
  const r = await get(url);
  const total = Number(r.headers['content-length']) || 0; let got = 0; const parts = [];
  for await (const c of r) { parts.push(c); got += c.length; if (total) onProgress(Math.round((got / total) * 100)); }
  return Buffer.concat(parts);
}

// Downloads the new app files from GitHub and swaps them in. No installer, no admin prompt.
export async function applyBundle(info, onProgress) {
  const gz = await download(info.bundle, onProgress);
  if (info.bundleSha256 && crypto.createHash('sha256').update(gz).digest('hex') !== info.bundleSha256) throw new Error('Update file was damaged in download. Try again.');
  const { files } = JSON.parse(zlib.gunzipSync(gz).toString('utf8'));
  const stage = path.join(INSTALL_DIR, '.update-new');
  fs.rmSync(stage, { recursive: true, force: true });
  for (const [rel, b64] of Object.entries(files)) {
    if (rel.includes('..') || !/^(app|public)\//.test(rel)) continue;
    const dest = path.join(stage, rel); fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, Buffer.from(b64, 'base64'));
  }
  const old = path.join(INSTALL_DIR, '.update-old');
  fs.rmSync(old, { recursive: true, force: true }); fs.mkdirSync(old);
  for (const d of ['app', 'public']) {
    if (fs.existsSync(path.join(INSTALL_DIR, d))) fs.renameSync(path.join(INSTALL_DIR, d), path.join(old, d));
    fs.renameSync(path.join(stage, d), path.join(INSTALL_DIR, d));
  }
  fs.rmSync(stage, { recursive: true, force: true });
}

// Starts the updated Inn; it waits for this copy to let go of the port.
export function relaunch() {
  spawn(process.execPath, [path.join(INSTALL_DIR, 'app', 'boot.cjs'), '--no-open'], { detached: true, stdio: 'ignore', windowsHide: true, env: { ...process.env, OGG_RESTART: '1' } }).unref();
}

export function cleanupOld() { try { fs.rmSync(path.join(INSTALL_DIR, '.update-old'), { recursive: true, force: true }); } catch {} }
