// Fotos sueltas para revisar el look (paso 9 de la skill; basado en plantillas/scripts/fotos.mjs).
// uso: node herramientas/fotos.mjs <Composición> <prefijo> <f,f,...> [escala del motor] [proyecto.json a medida]
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import { readFileSync } from 'node:fs';
const [id, prefix, frames, escala = '0.5', proyectoJson] = process.argv.slice(2);
const B = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const chromiumOptions = { gl: 'swangle' };
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), publicDir: path.resolve('public') });
const base = await selectComposition({ serveUrl, id, chromiumOptions, browserExecutable: B });
const inputProps = { ...base.props, escala: Number(escala), ...(proyectoJson ? { proyecto: JSON.parse(readFileSync(proyectoJson, 'utf8')) } : {}) };
const composition = { ...base, props: inputProps };
const onBrowserLog = (l) => { if (l.type === 'error' || l.type === 'warning') console.log('[' + l.type + ']', l.text.slice(0, 300)); };
for (const f of frames.split(',').map(Number)) {
  const t0 = Date.now();
  await renderStill({ composition, serveUrl, frame: f, output: `${prefix}${f}.jpg`, imageFormat: 'jpeg', jpegQuality: 88, scale: Number(escala), chromiumOptions, inputProps, browserExecutable: B, timeoutInMilliseconds: 240000, onBrowserLog });
  console.log('foto', f, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
