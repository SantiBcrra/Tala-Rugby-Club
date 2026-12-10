// Genera las versiones responsive (AVIF + WebP) de las fotos de /fotos y la imagen para compartir (og.jpg).
// Para sumar una foto: copiarla a /fotos con un nombre corto y volver a correr `npm run images`.
// (El escudo, los favicons y los sponsors salen de `npm run brand`.)
import sharp from 'sharp';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const SRC = path.resolve('fotos');
const OUT = path.resolve('public/img');
const PUB = path.resolve('public');
const WIDTHS = [480, 800, 1200, 1600, 2000];
// Fotos que van a pantalla completa en la portada: también en 2400 px para pantallas grandes.
const BIG = new Set(['copa-noche-2', 'hockey-festejo-3', 'copa-plantel']);

await mkdir(OUT, { recursive: true });
const manifest = {};
const files = (await readdir(SRC)).filter((f) => /\.(jpe?g|webp|png)$/i.test(f));

for (const file of files.sort()) {
  const name = file.replace(/\.[^.]+$/, '');
  const input = path.join(SRC, file);
  const meta = await sharp(input).rotate().metadata();
  const width = meta.autoOrient?.width ?? meta.width;
  const height = meta.autoOrient?.height ?? meta.height;
  const widths = (BIG.has(name) ? [...WIDTHS, 2400] : WIDTHS).filter((w) => w <= width);
  if (!widths.length || widths[widths.length - 1] < width && width < 2000) widths.push(width);
  manifest[name] = { width, height, widths: [...new Set(widths)] };
  for (const w of manifest[name].widths) {
    const avif = path.join(OUT, `${name}-${w}.avif`);
    const webp = path.join(OUT, `${name}-${w}.webp`);
    if (existsSync(avif) && existsSync(webp)) continue;
    const buf = await sharp(input).rotate().resize({ width: w, withoutEnlargement: true }).toBuffer();
    await sharp(buf).avif({ quality: 52, effort: 4 }).toFile(avif);
    await sharp(buf).webp({ quality: 76 }).toFile(webp);
  }
  console.log(`${name.padEnd(22)} ${width}x${height} → ${manifest[name].widths.join(', ')}`);
}

// Imagen para compartir (1200x630): foto oscurecida + escudo
const ogBase = await sharp(path.join(SRC, 'copa-noche.jpg')).resize(1200, 630, { fit: 'cover', position: 'attention' }).modulate({ brightness: 0.45 }).toBuffer();
const ogCrest = await sharp(path.join(PUB, 'logo-tala.png')).resize({ width: 640 }).toBuffer();
await sharp(ogBase).composite([{ input: ogCrest, gravity: 'center' }]).jpeg({ quality: 82 }).toFile(path.join(PUB, 'og.jpg'));

await writeFile(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log('listo');
