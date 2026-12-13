// Builds dist/OpenGateGuild.exe (no console window) and the installer.
import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import fs from 'node:fs';

fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist/app', { recursive: true });
await build({ entryPoints: ['server/index.js'], bundle: true, platform: 'node', target: 'node22', format: 'cjs', outfile: 'dist/app/server.cjs', logLevel: 'warning' });
fs.cpSync('public', 'dist/public', { recursive: true });
fs.writeFileSync('dist/package.json', JSON.stringify({ name: 'open-gate-guild', version: JSON.parse(fs.readFileSync('package.json')).version, bin: 'app/server.cjs', pkg: { assets: ['public/**/*'] } }));
execSync('npx pkg dist/package.json --targets node22-win-x64 --output dist/OpenGateGuild.exe --compress GZip', { stdio: 'inherit' });

// Switch the exe to the Windows GUI subsystem so no console window ever appears.
const exe = fs.readFileSync('dist/OpenGateGuild.exe');
const pe = exe.readUInt32LE(0x3c);
if (exe.toString('latin1', pe, pe + 4) !== 'PE\0\0') throw new Error('Not a PE file');
const subsystemOffset = pe + 4 + 20 + 68;
exe.writeUInt16LE(2, subsystemOffset); // IMAGE_SUBSYSTEM_WINDOWS_GUI
fs.writeFileSync('dist/OpenGateGuild.exe', exe);
console.log('exe ready');

execSync('makensis -V2 build/installer.nsi', { stdio: 'inherit' });
console.log('installer ready: dist/OpenGateGuild-Setup.exe');
