// Opens the Inn in its own Brave app window (your existing Brave profile). Never Edge.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function braveFromRegistry() {
  for (const hive of ['HKCU', 'HKLM']) {
    try {
      const out = execFileSync('reg', ['query', `${hive}\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\brave.exe`, '/ve'], { encoding: 'utf8', windowsHide: true });
      const m = out.match(/REG_SZ\s+(.+brave\.exe)/i);
      if (m && fs.existsSync(m[1].trim())) return m[1].trim();
    } catch {}
  }
  return null;
}

export function findBrave() {
  if (process.platform !== 'win32') return null;
  const env = process.env;
  const candidates = [
    path.join(env.LOCALAPPDATA || '', 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
    path.join(env.PROGRAMFILES || 'C:\\Program Files', 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
    path.join(env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
    path.join(env.PROGRAMFILES || 'C:\\Program Files', 'BraveSoftware', 'Brave-Origin', 'Application', 'brave.exe'),
    path.join(env.LOCALAPPDATA || '', 'BraveSoftware', 'Brave-Origin', 'Application', 'brave.exe'),
  ];
  return candidates.find((c) => c && fs.existsSync(c)) || braveFromRegistry();
}

export function openAppWindow(url) {
  try {
    if (process.platform === 'win32') {
      const brave = findBrave();
      if (brave) return spawn(brave, [`--app=${url}`, '--window-size=1500,920'], { detached: true, stdio: 'ignore', windowsHide: false }).unref();
      // Fallback: the default browser
      return spawn('rundll32', ['url.dll,FileProtocolHandler', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    }
    const opener = process.platform === 'darwin' ? 'open' : 'xdg-open';
    spawn(opener, [url], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
  } catch {}
}
