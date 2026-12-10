// HTML del blog: tarjetas, filtros y cuerpo de las notas. Lo usan el build (vite.config.js, con content/posts.mjs)
// y el servidor (server/site.js, con las notas de la base de datos).
//
// Formato del cuerpo de una nota (el mismo que se escribe en el panel):
//   línea en blanco = párrafo nuevo · "## Título" = subtítulo · "- " al principio = viñeta
//   "> texto" = frase destacada · **texto** = negrita
//   [texto](https://…), [texto](/club.html) o [texto](tel:+54…) = enlace
import { esc } from './faq-render.mjs';
import { CATEGORIES, formatDate } from './posts.mjs';

export { CATEGORIES, formatDate };

const inline = (text) => esc(text)
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\(((?:https:\/\/|\/|tel:|mailto:|#)[^)\s]*)\)/g, (m, label, url) => {
    const ext = url.startsWith('https://');
    return `<a href="${url}"${ext ? ' target="_blank" rel="noopener"' : ''}>${label}</a>`;
  });

export const bodyHtml = (text) => String(text || '').replace(/\r/g, '').trim().split(/\n{2,}/).map((block) => {
  const lines = block.split('\n').map((l) => l.trimEnd());
  if (lines.length === 1 && /^##\s+/.test(lines[0])) return `<h2>${inline(lines[0].replace(/^##\s+/, ''))}</h2>`;
  if (lines.every((l) => /^>\s?/.test(l))) return `<blockquote><p>${lines.map((l) => inline(l.replace(/^>\s?/, ''))).join('<br>')}</p></blockquote>`;
  if (lines.every((l) => l.startsWith('- '))) return `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
  return `<p>${lines.map(inline).join('<br>')}</p>`;
}).join('\n');

// Minutos de lectura (~200 palabras por minuto, mínimo 1)
export const minutesOf = (text) => Math.max(1, Math.round(String(text || '').split(/\s+/).filter(Boolean).length / 200));

export const postUrl = (slug) => `/blog/${slug}`;

// p: { slug, title, excerpt, date, category, body } · img: { src, srcset, width, height } o null
export function cardHtml(p, img, { featured = false } = {}) {
  const cat = CATEGORIES[p.category] || p.category;
  const sizes = featured ? '(min-width: 1040px) 60vw, (min-width: 640px) 50vw, 100vw' : '(min-width: 1040px) 33vw, (min-width: 640px) 50vw, 100vw';
  const media = img
    ? `<div class="pcard__media"><img src="${esc(img.src)}" srcset="${esc(img.srcset)}" sizes="${sizes}" width="${img.width}" height="${img.height}" alt="" loading="lazy" decoding="async"></div>`
    : '';
  return `<article class="pcard${featured ? ' pcard--featured' : ''}" data-cat="${esc(p.category)}">
  <a class="pcard__link" href="${postUrl(p.slug)}">
    ${media}
    <div class="pcard__body">
      <p class="pcard__meta"><span class="tag tag--${esc(p.category)}">${esc(cat)}</span><time datetime="${esc(p.date)}">${formatDate(p.date)}</time></p>
      <h3 class="pcard__title">${esc(p.title)}</h3>
      <p class="pcard__excerpt">${esc(p.excerpt)}</p>
      <span class="pcard__more">Leer la nota <svg aria-hidden="true" viewBox="0 0 24 24"><use href="#i-arrow"/></svg></span>
    </div>
  </a>
</article>`;
}

export const chipsHtml = (posts) => Object.entries(CATEGORIES)
  .filter(([k]) => posts.some((p) => p.category === k))
  .map(([k, v]) => `<button type="button" class="chip" data-filter="${k}" aria-pressed="false">${esc(v)}</button>`)
  .join('');

export const emptyHtml = '<p class="posts-empty">Pronto vamos a publicar las primeras notas. Mientras tanto, seguinos en Instagram.</p>';
