import { defineConfig } from 'vite';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { SITE, ROUTE, ROUTE_TALITA, MAPS, MAP_EMBED, IG_DM, MOTIVOS } from './content/site.mjs';
import { posts } from './content/posts.mjs';
import { cardHtml, chipsHtml } from './content/blog-render.mjs';
import { faqs, FAQ_GROUPS } from './content/faqs.mjs';
import { faqTabsHtml, faqListHtml, faqLdHtml } from './content/faq-render.mjs';

const root = path.resolve('.');
const read = (f) => readFileSync(path.join(root, f), 'utf8');
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const SPONSORS = JSON.parse(read('content/sponsors.json'));

/* <img data-pic="nombre" sizes="..." alt="..."> → <picture> con AVIF + WebP (anchos de public/img/manifest.json) */
function picture(html) {
  const manifest = JSON.parse(read('public/img/manifest.json'));
  return html.replace(/<img\s+data-pic="([^"]+)"([^>]*)>/g, (_, name, rest) => {
    const m = manifest[name];
    if (!m) throw new Error(`Imagen sin generar: ${name} (copiala a /fotos y corré npm run images)`);
    const set = (ext) => m.widths.map((w) => `/img/${name}-${w}.${ext} ${w}w`).join(', ');
    const sizes = (rest.match(/sizes="([^"]+)"/) || [, '100vw'])[1];
    const largest = m.widths[m.widths.length - 1];
    const h = Math.round((m.height / m.width) * largest);
    const attrs = rest.replace(/\s*sizes="[^"]+"/, '');
    const lazy = /loading=/.test(attrs) ? '' : ' loading="lazy"';
    return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}">`
      + `<img src="/img/${name}-${largest}.webp" srcset="${set('webp')}" sizes="${sizes}" width="${largest}" height="${h}" decoding="async"${lazy}${attrs}></picture>`;
  });
}

/* Respaldo del build para el blog (sin servidor): tarjetas con las fotos de content/posts.mjs.
   Con el servidor, server/site.js reemplaza estos bloques por las notas de la base de datos. */
function coverOf(name) {
  const m = JSON.parse(read('public/img/manifest.json'))[name];
  if (!m) return null;
  const w = m.widths.filter((x) => x <= 1200).at(-1) || m.widths[0];
  return { src: `/img/${name}-${w}.webp`, srcset: m.widths.map((x) => `/img/${name}-${x}.webp ${x}w`).join(', '), width: m.width, height: m.height };
}
const sorted = [...posts].sort((a, b) => b.date.localeCompare(a.date));

const address = `${SITE.street}, ${SITE.hood}, ${SITE.city}`;
const sponsorsHtml = () => SPONSORS.map((s) => `<li><img src="/sponsors/${s.key}.webp" width="${s.w}" height="${s.h}" alt="${esc(s.name)}" loading="lazy" decoding="async"></li>`).join('');

function sitePartials() {
  return {
    name: 'site-partials',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const out = html
          .replace(/<!--@head-->/g, () => read('partials/head.html'))
          .replace(/<!--@header:([a-z0-9]+)-->/g, (_, key) => read('partials/header.html')
            .replace(new RegExp(`data-key="${key}"`, 'g'), `data-key="${key}" aria-current="page"`))
          .replace(/<!--@footer-->/g, () => read('partials/footer.html'))
          .replace(/<!--@motivos-->/g, () => Object.entries(MOTIVOS).map(([k, label]) => `<option value="${k}">${esc(label)}</option>`).join(''))
          .replace(/<!--@sponsors-->/g, sponsorsHtml)
          .replace(/<!--@posts:all-->/g, () => sorted.map((p, i) => cardHtml(p, coverOf(p.cover), { featured: i === 0 })).join(''))
          .replace(/<!--@posts:latest:(\d+)-->/g, (_, n) => sorted.slice(0, Number(n)).map((p) => cardHtml(p, coverOf(p.cover))).join(''))
          .replace(/<!--@posts:chips-->/g, () => chipsHtml(sorted))
          .replace(/<!--@faqs:tabs-->/g, () => faqTabsHtml(FAQ_GROUPS, faqs))
          .replace(/<!--@faqs:list(?::(\d+))?-->/g, (_, n) => faqListHtml(FAQ_GROUPS, n ? faqs.slice(0, Number(n)) : faqs))
          .replace(/<!--@faqs:ld-->/g, () => faqLdHtml(faqs))
          .replace(/\{\{ROUTE\}\}/g, esc(ROUTE))
          .replace(/\{\{ROUTE_TALITA\}\}/g, esc(ROUTE_TALITA))
          .replace(/\{\{MAPS\}\}/g, esc(MAPS))
          .replace(/\{\{MAP_EMBED\}\}/g, esc(MAP_EMBED))
          .replace(/\{\{IG\}\}/g, SITE.instagram)
          .replace(/\{\{IG_USER\}\}/g, SITE.instagramUser)
          .replace(/\{\{IG_DM\}\}/g, IG_DM)
          .replace(/\{\{WA\}\}/g, SITE.whatsapp)
          .replace(/\{\{YT\}\}/g, SITE.youtube)
          .replace(/\{\{TEL_CENTRAL\}\}/g, SITE.sedes.central.phone)
          .replace(/\{\{TEL_CENTRAL_TXT\}\}/g, SITE.sedes.central.phoneDisplay)
          .replace(/\{\{HORARIO_CENTRAL\}\}/g, esc(SITE.sedes.central.hours))
          .replace(/\{\{TEL_TALITA\}\}/g, SITE.sedes.talita.phone)
          .replace(/\{\{TEL_TALITA_TXT\}\}/g, SITE.sedes.talita.phoneDisplay)
          .replace(/\{\{HORARIO_TALITA\}\}/g, esc(SITE.sedes.talita.hours))
          .replace(/\{\{ADDRESS\}\}/g, esc(address))
          .replace(/\{\{SITE\}\}/g, SITE.url)
          .replace(/\{\{YEAR\}\}/g, String(new Date().getFullYear()));
        return picture(out);
      },
    },
  };
}

// todas las páginas: las .html de la raíz
const pages = Object.fromEntries(readdirSync(root).filter((f) => f.endsWith('.html')).map((f) => [f.replace('.html', ''), path.join(root, f)]));

export default defineConfig({
  appType: 'mpa',
  plugins: [sitePartials()],
  build: { target: 'es2020', cssMinify: true, rollupOptions: { input: pages } },
});
