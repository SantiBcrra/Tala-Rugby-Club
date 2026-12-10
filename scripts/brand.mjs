// Prepara la marca a partir de brand-src/: el escudo (sin el fondo blanco de afuera del óvalo), favicons,
// íconos de pelota y palo (máscaras CSS) y los logos de sponsors (WebP del mismo alto + content/sponsors.json).
// Uso: npm run brand
import sharp from 'sharp';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const SRC = path.resolve('brand-src');
const PUB = path.resolve('public');
const INK = '#0b0b0b';

/* ---------- Escudo: lo claro que toca el borde de la imagen pasa a transparente (relleno desde los bordes) ---------- */
const { data, info } = await sharp(path.join(SRC, 'logo-tala.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const outside = (i) => data[i * 4 + 3] < 20 || (data[i * 4] > 200 && data[i * 4 + 1] > 200 && data[i * 4 + 2] > 200);
const seen = new Uint8Array(W * H);
const stack = [];
for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
while (stack.length) {
  const i = stack.pop();
  if (seen[i] || !outside(i)) continue;
  seen[i] = 1;
  data[i * 4 + 3] = 0;
  const x = i % W;
  if (x > 0) stack.push(i - 1);
  if (x < W - 1) stack.push(i + 1);
  if (i >= W) stack.push(i - W);
  if (i < W * (H - 1)) stack.push(i + W);
}
const logo = await sharp(data, { raw: info }).png().toBuffer();
const trimmed = await sharp(logo).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
console.log('escudo', trimmed.info.width, 'x', trimmed.info.height);
await sharp(trimmed.data).resize({ width: 1000 }).png({ compressionLevel: 9 }).toFile(path.join(PUB, 'logo-tala.png'));
await sharp(trimmed.data).resize({ width: 1000 }).webp({ quality: 90, alphaQuality: 100 }).toFile(path.join(PUB, 'logo-tala.webp'));
await sharp(trimmed.data).resize({ width: 320 }).webp({ quality: 90, alphaQuality: 100 }).toFile(path.join(PUB, 'logo-tala-320.webp'));

const square = async (size, pad, bg) => {
  const inner = await sharp(trimmed.data).resize({ width: size - pad * 2, height: size - pad * 2, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: bg } }).composite([{ input: inner, gravity: 'center' }]).png();
};
await (await square(512, 40, INK)).toFile(path.join(PUB, 'icon-512.png'));
await (await square(180, 12, INK)).toFile(path.join(PUB, 'apple-touch-icon.png'));
await (await square(64, 2, { r: 0, g: 0, b: 0, alpha: 0 })).toFile(path.join(PUB, 'favicon.png'));

/* ---------- Íconos (blancos sobre transparente): se usan como máscara, toman el color del texto ---------- */
for (const n of ['pelota', 'palo']) {
  await sharp(path.join(SRC, `icono-${n}.png`)).trim({ threshold: 1 }).resize({ height: 200 }).png().toFile(path.join(PUB, `${n}.png`));
}

/* ---------- Sponsors: mismo alto, WebP, y la lista para el build ---------- */
const SP_SRC = path.join(SRC, 'sponsors');
const SP_OUT = path.join(PUB, 'sponsors');
await mkdir(SP_OUT, { recursive: true });
const NAMES = {
  across: 'Across Sport Nutrition', aseoverde: 'Aseoverde', batcom: 'Batcom Technology', bioflow: 'Bioflow', briskbox: 'Briskbox',
  ceronte: 'Ceronte', chammas: 'Chammas', 'coca-cola': 'Coca-Cola', contigiani: 'Contigiani', 'grupo-ltn': 'Grupo LTN',
  'fernet-branca': 'Fernet Branca', 'forestal-san-miguel': 'Forestal San Miguel', 'gs-bio': 'GS Bio', gulambre: 'Gulambre',
  myz: 'MYZ Seguridad', iemco: 'IEMCO', imperial: 'Imperial', pallas: 'Pallás Perimetrales', pol: 'POL Ingeniería Ambiental',
  quince: 'Quince', supervielle: 'Supervielle', testmatch: 'Testmatch', 'tomaselli-oxea': 'Tomaselli · Oxea', containex: 'Containex',
  'neumaticos-pons': 'Neumáticos Pons', onnis: 'Onnis', 'siglo-21': 'Universidad Siglo 21', 'valls-garden': 'Valls Garden',
};
// los principales (camiseta) primero
const ORDER = ['gs-bio', 'supervielle', 'contigiani', 'pol', 'quince', 'siglo-21', 'coca-cola', 'imperial', 'fernet-branca', 'batcom'];
const files = (await readdir(SP_SRC)).filter((f) => f.endsWith('.png'));
const keys = files.map((f) => f.replace('.png', '')).sort((a, b) => {
  const ia = ORDER.indexOf(a); const ib = ORDER.indexOf(b);
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
});
const H_OUT = 120;
const list = [];
for (const k of keys) {
  const buf = await sharp(path.join(SP_SRC, `${k}.png`)).trim({ threshold: 4 }).toBuffer();
  const out = await sharp(buf).resize({ height: H_OUT, width: 460, fit: 'inside' }).webp({ quality: 86, alphaQuality: 100 }).toFile(path.join(SP_OUT, `${k}.webp`));
  list.push({ key: k, name: NAMES[k] || k, w: out.width, h: out.height });
}
await writeFile(path.resolve('content/sponsors.json'), JSON.stringify(list, null, 2));
console.log(`${list.length} sponsors`);
