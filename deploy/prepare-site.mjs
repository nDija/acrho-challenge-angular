import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

// Preserve the static Caddy fallback and the PiLab updater's integrity checks.
const dir = 'dist/acrho-challenge-angular/browser/';
if (!existsSync(dir + 'index.csr.html')) process.exit(0);
// Both the SSR renderer and static fallback use the same critical styles.
let html = await readFile(dir + 'index.csr.html', 'utf8');
if (!html.includes('id="default-material-theme"')) {
  const fonts = await readFile(dir + 'assets/fonts/site-fonts.css', 'utf8');
  const theme = await readFile(dir + 'assets/material-themes/azure-blue.css', 'utf8');
  html = html.replace(/<link\b[^>]*href="assets\/fonts\/site-fonts\.css"[^>]*>/,
    () => `<style id="site-fonts">${fonts.replaceAll('url(./', 'url(/assets/fonts/')}</style>`)
    .replace(/<link\b[^>]*id="material-theme"[^>]*>/,
      () => `<style id="default-material-theme">${theme}</style><link id="material-theme" rel="stylesheet">`);
  if (!html.includes('id="site-fonts"') || !html.includes('id="default-material-theme"'))
    throw new Error('Missing critical styles in the Angular template');
}
await writeFile(dir + 'index.csr.html', html);
await writeFile(dir + 'index.html', html);
const manifest = dir + 'ngsw.json';
try {
  const config = JSON.parse(await readFile(manifest, 'utf8'));
  const hash = createHash('sha1').update(html).digest('hex');
  config.hashTable['/index.html'] = config.hashTable['/index.csr.html'] = hash;
  await writeFile(manifest, JSON.stringify(config));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
