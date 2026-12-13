// Windows entry: logs any startup crash to %TEMP%\OpenGateGuild-crash.log and shows an error box.
const fs = require('fs'), os = require('os'), path = require('path');
const LOG = path.join(os.tmpdir(), 'OpenGateGuild-crash.log');
function fatal(e) {
  const msg = (e && e.stack) || String(e);
  try { fs.appendFileSync(LOG, new Date().toISOString() + ' ' + msg + '\n'); } catch {}
  try {
    const text = ('Open Gate Guild could not start.\n\n' + String(e && e.message || e).slice(0, 400) + '\n\nDetails: ' + LOG).replace(/'/g, "''");
    require('child_process').spawnSync('powershell', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command',
      `Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show('${text}','Open Gate Guild','OK','Error') | Out-Null`], { windowsHide: true });
  } catch {}
  process.exit(1);
}
process.env.OGG_PACKAGED = '1';
process.on('uncaughtException', fatal);
process.on('unhandledRejection', fatal);
try { fs.appendFileSync(LOG, new Date().toISOString() + ' starting ' + process.version + ' ' + __dirname + '\n'); } catch {}
try { require('./server.cjs'); } catch (e) { fatal(e); }
