// Compila el sitio: TypeScript + CSS → docs/assets, y arma las páginas HTML con sus parciales.
import { build, context } from 'esbuild';
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';

const watch = process.argv.includes('--watch');
await mkdir('docs/assets', { recursive: true });

const PAGES = ['index', 'proyecto', 'tecnica'];
const PARTIALS = { shell: 'web/partials/shell.html', viewers: 'web/partials/viewers.html', 'dialog-form': 'web/partials/dialog-form.html' };

/** Sustituye <!--@nombre--> por el contenido del parcial correspondiente. */
async function buildHtml() {
  const parts = Object.fromEntries(await Promise.all(Object.entries(PARTIALS).map(async ([k, f]) => [k, await readFile(f, 'utf8')])));
  for (const page of PAGES) {
    let html = await readFile(`web/${page}.html`, 'utf8');
    for (const [name, content] of Object.entries(parts)) html = html.replaceAll(`<!--@${name}-->`, content);
    await writeFile(`docs/${page}.html`, html);
  }
}

/** Páginas sueltas que se publican tal cual (sin parciales ni bundle): web/static/* → docs/ (p. ej. plan.html). */
async function copyStatic() {
  let archivos = [];
  try { archivos = await readdir('web/static'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  for (const f of archivos) if (!f.startsWith('.')) await copyFile(`web/static/${f}`, `docs/${f}`);
}

const options = {
  entryPoints: {
    app: 'web/src/main.ts',
    proyecto: 'web/src/pages/project.ts',
    tecnica: 'web/src/pages/tech.ts',
    styles: 'web/styles/main.css',
  },
  bundle: true,
  splitting: true, // el código compartido entre páginas se descarga una sola vez
  outdir: 'docs/assets',
  format: 'esm',
  target: 'es2022',
  minify: !watch,
  sourcemap: watch,
  logLevel: 'info',
  loader: { '.css': 'css' },
};

await buildHtml();
await copyStatic();

if (watch) {
  const ctx = await context(options);
  await ctx.watch();
  console.log('Observando cambios en web/ …');
} else {
  await build(options);
}
