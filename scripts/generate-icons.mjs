// Genera iconos PNG y pantallas de carga iOS a partir de SVG con `sharp` (gratuito, local).
// Uso: npm run icons
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const BG = '#0A0B0D';
const LIME = '#C6FF3D';
const INK = '#0D1400';

// Mancuerna estilizada en una cuadrícula de 64 unidades.
const glyph = (fill) => `
  <rect x="6" y="24" width="7" height="16" rx="2.5" fill="${fill}"/>
  <rect x="14" y="18" width="8" height="28" rx="3" fill="${fill}"/>
  <rect x="22" y="29.5" width="20" height="5" rx="2.5" fill="${fill}"/>
  <rect x="42" y="18" width="8" height="28" rx="3" fill="${fill}"/>
  <rect x="51" y="24" width="7" height="16" rx="2.5" fill="${fill}"/>`;

/** Icono: fondo oscuro, placa lima con mancuerna. `pad` = margen para iconos maskable. */
function iconSvg(size, { pad = 0.14, rounded = false } = {}) {
  const inner = size * (1 - pad * 2);
  const off = size * pad;
  const r = rounded ? size * 0.22 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" rx="${r}" fill="${BG}"/>
    <rect x="${off}" y="${off}" width="${inner}" height="${inner}" rx="${inner * 0.26}" fill="${LIME}"/>
    <g transform="translate(${off + inner * 0.16} ${off + inner * 0.16}) scale(${(inner * 0.68) / 64})">${glyph(INK)}</g>
  </svg>`;
}

function splashSvg(w, h) {
  const s = Math.round(Math.min(w, h) * 0.2);
  const x = (w - s) / 2;
  const y = h / 2 - s * 0.75;
  const fs = Math.round(s * 0.2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <rect width="${w}" height="${h}" fill="${BG}"/>
    <rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.28}" fill="${LIME}"/>
    <g transform="translate(${x + s * 0.18} ${y + s * 0.18}) scale(${(s * 0.64) / 64})">${glyph(INK)}</g>
    <text x="${w / 2}" y="${y + s + fs * 2.2}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="800" font-size="${fs}" letter-spacing="${fs * 0.22}" fill="#F4F5F6">GYMTRACK</text>
  </svg>`;
}

async function png(svg, out) {
  await mkdir(dirname(out), { recursive: true });
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(out);
  console.log('✓', out.replace(root, 'public'));
}

await png(iconSvg(192), `${root}/icons/icon-192.png`);
await png(iconSvg(512), `${root}/icons/icon-512.png`);
await png(iconSvg(512, { pad: 0.2 }), `${root}/icons/icon-maskable-512.png`);
// iOS aplica su propia máscara redondeada: icono lima a sangre, sin transparencia.
const apple = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180"><rect width="180" height="180" fill="${LIME}"/><g transform="translate(36 36) scale(${108 / 64})">${glyph(INK)}</g></svg>`;
await png(apple, `${root}/apple-touch-icon.png`);

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${LIME}"/><g transform="translate(8 8) scale(0.75)">${glyph(INK)}</g></svg>`;
await writeFile(`${root}/favicon.svg`, favicon);
console.log('✓ public/favicon.svg');

const splashes = [
  [1320, 2868], [1206, 2622], [1290, 2796], [1179, 2556], [1284, 2778], [1170, 2532], [1125, 2436], [828, 1792], [750, 1334],
];
for (const [w, h] of splashes) await png(splashSvg(w, h), `${root}/splash/splash-${w}x${h}.png`);
