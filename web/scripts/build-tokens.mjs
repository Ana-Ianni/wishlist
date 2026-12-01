// Genera src/styles/tokens.css desde design/tokens.json (fuente: el design system).
// Tema oscuro por defecto en :root; el claro se activa con <html data-theme="light">.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const tokens = JSON.parse(readFileSync(resolve(here, '../../design/tokens.json'), 'utf8'));

const [first, ...others] = tokens.color.themes.map((t) => t.id);
const value = (v, theme) => (typeof v === 'string' ? v : (v[theme] ?? v[first]));
const css = (v) => v.replace(/^\{(.+)\}$/, 'var(--$1)');

const colors = (theme) =>
  tokens.color.tokens.map((t) => `  --${t.name}: ${css(value(t.value, theme))};`).join('\n');
const lengths = ['spacing', 'radius', 'size']
  .flatMap((family) => tokens[family].tokens.map((t) => `  --${t.name}: ${t.value};`))
  .join('\n');
const fonts = Object.entries(tokens.type.families)
  .map(([key, stack]) => `  --font-${key}: ${stack};`)
  .join('\n');

const out = [
  '/* Generado por scripts/build-tokens.mjs desde design/tokens.json. No editar a mano. */',
  `:root {\n  color-scheme: ${first};\n${colors(first)}\n${lengths}\n${fonts}\n}`,
  ...others.map((id) => `:root[data-theme="${id}"] {\n  color-scheme: ${id};\n${colors(id)}\n}`),
  '',
].join('\n\n');

writeFileSync(resolve(here, '../src/styles/tokens.css'), out);
console.log('tokens.css generado');
