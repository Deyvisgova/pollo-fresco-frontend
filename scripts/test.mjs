import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

// Usa Chrome instalado y permite que Playwright use su Chromium si no hay Chrome.
if (!process.env.CHROME_BIN) {
  const candidatos = process.platform === 'win32'
    ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
        .filter(Boolean).map(base => join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'))
    : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  const chrome = candidatos.find(ruta => existsSync(ruta));
  if (chrome) process.env.CHROME_BIN = chrome;
}

const resultado = spawnSync(process.execPath, ['node_modules/@angular/cli/bin/ng.js', 'test', ...process.argv.slice(2)], {
  stdio: 'inherit',
});
if (resultado.error) throw resultado.error;
process.exitCode = resultado.status ?? 1;
