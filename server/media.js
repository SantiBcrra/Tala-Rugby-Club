// Imágenes editables desde el panel: las fotos fijas del sitio (slots), la galería de El club y las portadas del blog.
// Las subidas se convierten a WebP en varios anchos y se guardan en DATA_DIR/media.
// Las fotos originales son las que genera scripts/images.mjs (dist/img/manifest.json).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { esc } from '../content/faq-render.mjs';

// Fotos que el panel puede reemplazar. En el HTML se marcan con data-slot="clave".
// "original" es el nombre de la foto en el manifest (scripts/images.mjs).
export const SLOTS = {
  slide1: { label: 'Portada: foto 1 de la presentación', hint: 'Horizontal, a pantalla completa y en alta resolución (ideal 2400 px de ancho o más). El título va encima, a la izquierda: mejor con la acción al centro o a la derecha.', widths: [960, 1600, 2400], original: 'copa-noche-2', alt: '' },
  slide2: { label: 'Portada: foto 2 de la presentación', hint: 'Horizontal, a pantalla completa y en alta resolución. Después de las 3 fotos pasa el video aéreo del club.', widths: [960, 1600, 2400], original: 'hockey-festejo-3', alt: '' },
  slide3: { label: 'Portada: foto 3 de la presentación', hint: 'Horizontal, a pantalla completa y en alta resolución. Después de esta foto pasa el video aéreo del club.', widths: [960, 1600, 2400], original: 'copa-plantel', alt: '' },
  rugby: { label: 'Deportes del inicio: Rugby', hint: 'Tarjeta 01. Horizontal; el texto va encima, abajo a la izquierda.', widths: [640, 1024, 1600], original: 'rugby-hombros', alt: '' },
  hockey: { label: 'Deportes del inicio: Hockey', hint: 'Tarjeta 02. Horizontal; el texto va encima, abajo a la izquierda.', widths: [640, 1024, 1600], original: 'hockey-1', alt: '' },
  infantiles: { label: 'Deportes del inicio: Infantiles y juveniles', hint: 'Tarjeta 03. Horizontal; el texto va encima, abajo a la izquierda.', widths: [640, 1024, 1600], original: 'infantiles', alt: '' },
  sedesHome: { label: 'Deportes del inicio: Dos sedes', hint: 'Tarjeta 04. Horizontal; ideal una foto de la Sede o de Talita.', widths: [640, 1024, 1600], original: 'aereo', alt: '' },
  cta: { label: 'Inicio: fondo de "Vení al Tala"', hint: 'Horizontal. En computadora la foto va a la derecha y el título a la izquierda.', widths: [960, 1600, 2400], original: 'copa-noche', alt: '' },
  club: { label: 'El club: foto de portada', hint: 'Horizontal, a pantalla completa. El título va encima, a la izquierda.', widths: [960, 1600, 2400], original: 'copa-plantel-2', alt: '' },
  sedes: { label: 'El club: foto de "Las sedes"', hint: 'Horizontal. Va al lado de las direcciones de las sedes.', widths: [640, 1024, 1600], original: 'aereo', alt: '' },
};
export const COVER_WIDTHS = [640, 1080, 1600, 2000];
export const GALLERY_WIDTHS = [640, 1080, 1600];
export const MAX_UPLOAD = 15 * 1024 * 1024;

const urlFor = (img, w) => `${img.uploaded ? '/media' : '/img'}/${img.base}-${w}.webp`;
export const srcset = (img) => img.widths.map((w) => `${urlFor(img, w)} ${w}w`).join(', ');
export const srcOf = (img) => urlFor(img, img.widths.filter((w) => w <= 1600).at(-1) || img.widths[0]);
export const fullOf = (img) => urlFor(img, img.widths.at(-1));

export function makeMedia({ db, dataDir, manifest }) {
  const dir = path.join(dataDir, 'media');
  fs.mkdirSync(dir, { recursive: true });

  // Valida decodificando los bytes (no el tipo declarado), corrige la rotación del celular y escribe los WebP.
  async function process(buffer, widths) {
    let meta;
    try { meta = await sharp(buffer, { failOn: 'error' }).metadata(); } catch { throw Object.assign(new Error('El archivo no es una imagen válida.'), { statusCode: 400 }); }
    if (!['jpeg', 'png', 'webp'].includes(meta.format)) throw Object.assign(new Error('Subí una foto JPG, PNG o WebP.'), { statusCode: 400 });
    const rotated = meta.orientation >= 5;
    const width = rotated ? meta.height : meta.width, height = rotated ? meta.width : meta.height;
    if (width < 600) throw Object.assign(new Error('La foto es muy chica: tiene que medir al menos 600 px de ancho.'), { statusCode: 400 });
    const base = crypto.randomUUID();
    const out = [...new Set(widths.map((w) => Math.min(w, width)))].sort((a, b) => a - b);
    for (const w of out) {
      await sharp(buffer).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(dir, `${base}-${w}.webp`));
    }
    return { base, widths: out, width, height, uploaded: 1 };
  }

  const remove = (img) => {
    if (!img?.uploaded) return;
    for (const w of img.widths) fs.rmSync(path.join(dir, `${path.basename(img.base)}-${w}.webp`), { force: true });
  };
  const rowToImg = (r) => ({ ...r, widths: JSON.parse(r.widths), uploaded: r.uploaded ?? 1 });
  const originalOf = (def) => {
    if (!def.original) return null;
    const m = manifest[def.original];
    return m ? { base: def.original, widths: m.widths, width: m.width, height: m.height, alt: def.alt, uploaded: 0 } : null;
  };

  // ---------- Slots ----------
  function slot(key) {
    const def = SLOTS[key];
    const row = db.prepare('SELECT * FROM media_slots WHERE slot = ?').get(key);
    const original = originalOf(def);
    return row ? { key, ...def, custom: true, img: { ...rowToImg(row), uploaded: 1 }, original } : { key, ...def, custom: false, img: original, original };
  }
  const slots = () => Object.keys(SLOTS).map(slot);

  async function setSlot(key, buffer, alt) {
    const img = await process(buffer, SLOTS[key].widths);
    const prev = db.prepare('SELECT * FROM media_slots WHERE slot = ?').get(key);
    db.prepare(`INSERT INTO media_slots (slot, base, widths, width, height, alt, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(slot) DO UPDATE SET base = excluded.base, widths = excluded.widths, width = excluded.width, height = excluded.height, alt = excluded.alt, updated_at = excluded.updated_at`)
      .run(key, img.base, JSON.stringify(img.widths), img.width, img.height, alt || SLOTS[key].alt, new Date().toISOString());
    if (prev) remove(rowToImg(prev));
    return slot(key);
  }
  const setSlotAlt = (key, alt) => db.prepare('UPDATE media_slots SET alt = ? WHERE slot = ?').run(alt, key);
  function resetSlot(key) {
    const prev = db.prepare('SELECT * FROM media_slots WHERE slot = ?').get(key);
    if (prev) { remove(rowToImg(prev)); db.prepare('DELETE FROM media_slots WHERE slot = ?').run(key); }
  }

  const setAttr = (tag, name, value) => (new RegExp(`\\s${name}="[^"]*"`).test(tag)
    ? tag.replace(new RegExp(`(\\s${name}=)"[^"]*"`), `$1"${esc(value)}"`)
    : tag.replace(/\s*\/?>$/, ` ${name}="${esc(value)}">`));
  const swap = (tag, img) => [['src', srcOf(img)], ['srcset', srcset(img)], ['width', String(img.width)], ['height', String(img.height)], ['alt', img.alt]]
    .reduce((t, [k, v]) => setAttr(t, k, v), tag);

  // Cambia las fotos marcadas con data-slot por las que se subieron en el panel.
  // Las originales vienen en <picture> con una fuente AVIF: se saca para que el navegador no siga mostrando la vieja.
  function applySlots(html) {
    for (const s of slots()) {
      if (s.custom) {
        html = html.replace(new RegExp(`<picture><source[^>]*>(<img\\b[^>]*\\bdata-slot="${s.key}"[^>]*>)</picture>`, 'g'), (m, tag) => `<picture>${swap(tag, s.img)}</picture>`);
        html = html.replace(new RegExp(`<img\\b[^>]*\\bdata-slot="${s.key}"[^>]*>`, 'g'), (tag) => swap(tag, s.img));
      }
    }
    return html;
  }

  // ---------- Galería ----------
  const gallery = ({ onlyPublished = false } = {}) => db.prepare(`SELECT * FROM gallery ${onlyPublished ? 'WHERE published = 1' : ''} ORDER BY position, id`).all().map(rowToImg);

  async function addToGallery(buffer, { alt, caption, category }) {
    const img = await process(buffer, GALLERY_WIDTHS);
    const pos = db.prepare('SELECT COALESCE(MIN(position), 0) - 1 p FROM gallery').get().p; // las nuevas van primero
    const r = db.prepare('INSERT INTO gallery (base, uploaded, widths, width, height, alt, caption, category, position, published, created_at) VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, 1, ?)')
      .run(img.base, JSON.stringify(img.widths), img.width, img.height, alt, caption, category, pos, new Date().toISOString());
    return Number(r.lastInsertRowid);
  }
  function removeFromGallery(id) {
    const row = db.prepare('SELECT * FROM gallery WHERE id = ?').get(id);
    if (!row) return false;
    remove(rowToImg(row));
    db.prepare('DELETE FROM gallery WHERE id = ?').run(id);
    return true;
  }

  // Galería de El club: grilla con una foto grande cada cinco; cada foto abre el visor.
  function galleryHtml() {
    return gallery({ onlyPublished: true }).map((img) => `
      <button type="button" class="gal__item" data-lb-item aria-label="Ampliar foto"${img.caption ? ` data-caption="${esc(img.caption)}"` : ''}><img src="${esc(srcOf(img))}" srcset="${esc(srcset(img))}" sizes="(min-width: 760px) 25vw, 50vw" width="${img.width}" height="${img.height}" alt="${esc(img.alt)}" loading="lazy" decoding="async"${img.height > img.width ? ' style="object-position: 50% 15%"' : ''}></button>`).join(''); // las verticales se recortan desde arriba: así no se cortan las caras
  }

  // Portadas del blog: se procesan igual que el resto y se guardan en la nota (tabla posts).
  const saveCover = (buffer) => process(buffer, COVER_WIDTHS);
  const discard = (img) => remove(img);
  const fromManifest = (name) => {
    const m = manifest[name];
    return m ? { base: name, widths: m.widths, width: m.width, height: m.height, uploaded: 0 } : null;
  };

  return { dir, slots, slot, setSlot, setSlotAlt, resetSlot, applySlots, gallery, addToGallery, removeFromGallery, galleryHtml, saveCover, discard, fromManifest };
}
