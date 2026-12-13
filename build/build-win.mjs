// Builds dist/OpenGateGuild.exe (no console window) and the installer.
import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import fs from 'node:fs';

fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist/app', { recursive: true });
const version = JSON.parse(fs.readFileSync('package.json')).version;
await build({ entryPoints: ['server/index.js'], bundle: true, platform: 'node', target: 'node22', format: 'cjs', outfile: 'dist/app/server.cjs', logLevel: 'error', define: { 'process.env.OGG_VERSION': JSON.stringify(version) } });
fs.cpSync('public', 'dist/public', { recursive: true });
fs.writeFileSync('dist/package.json', JSON.stringify({ name: 'open-gate-guild', version: JSON.parse(fs.readFileSync('package.json')).version, bin: 'app/server.cjs', pkg: { assets: ['public/**/*'] } }));
execSync('npx pkg dist/package.json --targets node22-win-x64 --output dist/OpenGateGuild-Server.exe --compress GZip', { stdio: 'inherit' });
// The server stays an untouched console program. A tiny windowless launcher starts it hidden.
const sub = (f, a, b) => fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(a, b));
for (const f of ['build/launcher.nsi', 'build/installer.nsi']) {
  sub(f, /VIProductVersion "[^"]*"/, `VIProductVersion "${version}.0"`);
  sub(f, /VIAddVersionKey "FileVersion" "[^"]*"/, `VIAddVersionKey "FileVersion" "${version}"`);
}
execSync('makensis -V2 build/launcher.nsi', { stdio: 'inherit' });
fs.writeFileSync('version.json', JSON.stringify({ version, installer: 'https://github.com/noahhuston87-rgb/open-gate-guild/raw/main/downloads/OpenGateGuild-Setup.exe' }, null, 2) + '\n');
console.log('exe ready', version);

execSync('makensis -V2 build/installer.nsi', { stdio: 'inherit' });
console.log('installer ready: dist/OpenGateGuild-Setup.exe');
