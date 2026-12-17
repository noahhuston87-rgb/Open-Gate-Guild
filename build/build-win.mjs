// Builds dist/OpenGateGuild.exe (no console window) and the installer.
import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import fs from 'node:fs';

// Room-layout rules must all pass before anything is built (tests/layout-rules.test.mjs).
execSync('node tests/layout-rules.test.mjs', { stdio: 'inherit' });

fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist/app', { recursive: true });
const version = JSON.parse(fs.readFileSync('package.json')).version;
await build({ entryPoints: ['server/index.js'], bundle: true, platform: 'node', target: 'node22', format: 'cjs', outfile: 'dist/app/server.cjs', logLevel: 'error', define: { 'process.env.OGG_VERSION': JSON.stringify(version) } });
fs.cpSync('public', 'dist/public', { recursive: true });
fs.copyFileSync('server/boot.cjs', 'dist/app/boot.cjs');
// Official Node for Windows (from the node-win-x64 npm package), renamed so Task Manager shows the app name.
const nodeExe = process.env.NODE_WIN_EXE || '/tmp/nw/package/bin/node.exe';
fs.copyFileSync(nodeExe, 'dist/OpenGateGuild-Server.exe');
// The server stays an untouched console program. A tiny windowless launcher starts it hidden.
const sub = (f, a, b) => fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(a, b));
for (const f of ['build/launcher.nsi', 'build/installer.nsi']) {
  sub(f, /VIProductVersion "[^"]*"/, `VIProductVersion "${version}.0"`);
  sub(f, /VIAddVersionKey "FileVersion" "[^"]*"/, `VIAddVersionKey "FileVersion" "${version}"`);
}
execSync('makensis -V2 build/launcher.nsi', { stdio: 'inherit' });
// Update bundle: the app and public folders, gzipped. Installed copies swap these in by themselves.
const { gzipSync } = await import('node:zlib');
const { createHash } = await import('node:crypto');
const files = {};
const walk = (d) => { for (const n of fs.readdirSync('dist/' + d)) { const r = d + '/' + n; fs.statSync('dist/' + r).isDirectory() ? walk(r) : (files[r] = fs.readFileSync('dist/' + r).toString('base64')); } };
walk('app'); walk('public');
const bundle = gzipSync(JSON.stringify({ version, files }), { level: 9 });
fs.mkdirSync('downloads', { recursive: true });
fs.writeFileSync('downloads/update.bundle', bundle);
const base = 'https://github.com/noahhuston87-rgb/Open-Gate-Guild/raw/main/downloads/';
fs.writeFileSync('version.json', JSON.stringify({ version, runtime: process.env.NODE_WIN_MAJOR || '22', installer: base + 'OpenGateGuild-Setup.exe', bundle: base + 'update.bundle', bundleSha256: createHash('sha256').update(bundle).digest('hex') }, null, 2) + '\n');
console.log('exe ready', version);

execSync('makensis -V2 build/installer.nsi', { stdio: 'inherit' });
console.log('installer ready: dist/OpenGateGuild-Setup.exe');
