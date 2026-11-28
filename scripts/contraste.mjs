/**
 * Contraste WCAG de los tokens de index.css.
 *
 * Lee el archivo, resuelve los oklch() de cada bloque de tema y comprueba los pares que importan.
 * Uso: node contraste.mjs <ruta a index.css>
 */
import { readFileSync } from 'node:fs';

/* ── oklch → sRGB ── */
function oklchToRgb(L, C, hDeg) {
  const h = (hDeg * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  return [
    +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}
const lin = (c) => Math.min(1, Math.max(0, c));
/** Luminancia relativa WCAG a partir de sRGB LINEAL. */
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (c1, c2) => {
  const [a, b] = [lum(c1), lum(c2)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
};

/* ── parseo ── */
const css = readFileSync(process.argv[2], 'utf8');

/** Los tres bloques que definen tema: :root (claro), y los dos de oscuro. */
function bloque(desde) {
  const i = css.indexOf(desde);
  if (i < 0) throw new Error(`no encontrado: ${desde}`);
  const fin = css.indexOf('\n}', i);
  return css.slice(i, fin);
}
function tokens(texto) {
  const out = {};
  for (const m of texto.matchAll(/--([a-z0-9-]+):\s*oklch\(([\d.]+)\s+([\d.]+)\s+([\d.]+)/g)) {
    out[m[1]] = oklchToRgb(+m[2], +m[3], +m[4]);
  }
  return out;
}

const temas = {
  claro: tokens(bloque(':root {')),
  oscuro: tokens(bloque(":root[data-theme='dark']")),
};

/* ── los pares que hay que cumplir ── */
const TEXTO = [
  // [tinta, fondos, mínimo]
  ['text', ['canvas', 'surface', 'surface-2', 'surface-3'], 4.5],
  ['muted', ['canvas', 'surface', 'surface-2', 'surface-3'], 4.5],
  ['faint', ['canvas', 'surface', 'surface-2'], 4.5],
  ['accent-text', ['canvas', 'surface', 'accent-soft'], 4.5],
  ['ai-text', ['canvas', 'surface', 'ai-soft'], 4.5],
  ['positive-text', ['canvas', 'surface', 'positive-soft'], 4.5],
  ['negative-text', ['canvas', 'surface', 'negative-soft'], 4.5],
  ['warning-text', ['canvas', 'surface', 'warning-soft'], 4.5],
  ['neutral-text', ['canvas', 'surface', 'neutral-soft'], 4.5],
  ['accent-fg', ['accent'], 4.5],
];
/** WCAG 1.4.11: un control delimitado necesita 3:1 contra su fondo. */
const CONTROL = [['border-strong', ['canvas', 'surface', 'surface-2', 'surface-3'], 3], ['accent', ['canvas', 'surface'], 3]];

let fallos = 0;
for (const [tema, t] of Object.entries(temas)) {
  console.log(`\n── ${tema.toUpperCase()} ──`);
  for (const [grupo, lista] of [['texto', TEXTO], ['control', CONTROL]]) {
    for (const [tinta, fondos, min] of lista) {
      if (!t[tinta]) { console.log(`  ?  falta --${tinta}`); continue; }
      const partes = fondos.map((f) => {
        if (!t[f]) return `${f}: ?`;
        const r = ratio(t[tinta], t[f]);
        const ok = r >= min;
        if (!ok) fallos++;
        return `${f} ${r.toFixed(2)}${ok ? '' : ' ✗'}`;
      });
      console.log(`  ${fallos ? '' : ''}${tinta.padEnd(15)} [${grupo}, min ${min}]  ${partes.join('  ·  ')}`);
    }
  }
}
console.log(fallos === 0 ? '\n✓ todos los pares cumplen' : `\n✗ ${fallos} pares por debajo del mínimo`);
process.exit(fallos === 0 ? 0 : 1);
