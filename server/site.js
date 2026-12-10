// Páginas públicas: el HTML que compila Vite (dist/) más lo que se controla desde el panel
// (SEO, aviso, blog, preguntas frecuentes, fotos, galería, redes sociales, Instagram y YouTube). Se arma en cada pedido.
import fs from 'node:fs';
import path from 'node:path';
import { FAQ_TOPICS } from './db.js';
import { esc, faqTabsHtml, faqListHtml, faqLdHtml } from '../content/faq-render.mjs';
import { cardHtml, chipsHtml, bodyHtml, minutesOf, emptyHtml, postUrl, CATEGORIES, formatDate } from '../content/blog-render.mjs';
import { SITE, IG_DM } from '../content/site.mjs';
import { srcOf, srcset, fullOf } from './media.js';

export { esc };
const safeUrl = (u) => (/^https:\/\//i.test(u || '') || /^\/[^/]/.test(u || '') ? u : '');

// Páginas fijas. Las notas del blog (/blog/<slug>) salen de la base de datos.
export function loadPages() {
  return {
    '/': { file: 'index.html', label: 'Inicio' },
    '/club.html': { file: 'club.html', label: 'El club' },
    '/deportes.html': { file: 'deportes.html', label: 'Deportes' },
    '/blog.html': { file: 'blog.html', label: 'Blog' },
    '/faqs.html': { file: 'faqs.html', label: 'Preguntas frecuentes' },
    '/contacto.html': { file: 'contacto.html', label: 'Contacto' },
  };
}

// Redes del club. Lo que se carga en el panel (Redes sociales) reemplaza a lo de content/site.mjs.
export const SOCIAL_DEFAULTS = { instagram: SITE.instagram, facebook: '', youtube: SITE.youtube, tiktok: '', x: '', whatsapp: SITE.whatsapp || '' };
export const SOCIAL_NETWORKS = [
  { key: 'instagram', label: 'Instagram', icon: 'i-ig', host: /(^|\.)instagram\.com$/ },
  { key: 'facebook', label: 'Facebook', icon: 'i-fb', host: /(^|\.)(facebook|fb)\.com$/ },
  { key: 'youtube', label: 'YouTube · TRC Play', icon: 'i-yt', host: /(^|\.)(youtube\.com|youtu\.be)$/ },
  { key: 'tiktok', label: 'TikTok', icon: 'i-tiktok', host: /(^|\.)tiktok\.com$/ },
  { key: 'x', label: 'X (Twitter)', icon: 'i-xcom', host: /(^|\.)(x|twitter)\.com$/ },
];
export const igUser = (url) => (String(url || '').match(/instagram\.com\/([\w.]+)/i) || [])[1] || '';

// Reemplaza el bloque que dejó el build entre <!--srv:x--> y <!--/srv:x--> (contenido de respaldo sin servidor).
const block = (html, name, content) => html.replace(new RegExp(`<!--srv:${name}-->[\\s\\S]*?<!--\\/srv:${name}-->`, 'g'), () => content);
const icon = (id) => `<svg aria-hidden="true" viewBox="0 0 24 24"><use href="#${id}"/></svg>`;

export function makeSite({ publicDir, db, settings, media, pages }) {
  const cache = new Map();
  const read = (file) => {
    const full = path.join(publicDir, file);
    const mtime = fs.statSync(full).mtimeMs;
    const hit = cache.get(file);
    if (hit && hit.mtime === mtime) return hit.html;
    const html = fs.readFileSync(full, 'utf8');
    cache.set(file, { mtime, html });
    return html;
  };

  const defaults = (file) => {
    const html = read(file);
    return {
      title: (html.match(/<title>(.*?)<\/title>/s) || [])[1] || '',
      description: (html.match(/<meta name="description" content="(.*?)">/s) || [])[1] || '',
    };
  };

  const general = () => settings.get('general', { siteUrl: '', noindex: true, announcement: { active: false, text: '', link: '' } });
  const social = () => ({ ...SOCIAL_DEFAULTS, ...settings.get('social', {}) });
  const seoFor = (route) => settings.get('seo', {})[route] || {};
  const publishedFaqs = () => db.prepare('SELECT topic, question, answer FROM faqs WHERE published = 1 ORDER BY position, id').all();

  // ---------- Blog ----------
  const coverOf = (p) => (p.cover_base ? { base: p.cover_base, uploaded: p.cover_uploaded, widths: JSON.parse(p.cover_widths || '[]'), width: p.cover_w, height: p.cover_h } : null);
  const cardImg = (p) => {
    const img = coverOf(p);
    return img && img.widths.length ? { src: srcOf(img), srcset: srcset(img), width: img.width, height: img.height } : null;
  };
  const publishedPosts = () => db.prepare('SELECT * FROM posts WHERE published = 1 ORDER BY date DESC, id DESC').all();
  const postBySlug = (slug) => db.prepare('SELECT * FROM posts WHERE slug = ? AND published = 1').get(slug);

  // ---------- Redes ----------
  function socialLinks() {
    const s = social();
    const out = SOCIAL_NETWORKS.filter((n) => safeUrl(s[n.key]).startsWith('https://')).map((n) => ({ ...n, url: s[n.key] }));
    if (s.whatsapp) out.unshift({ key: 'whatsapp', label: 'WhatsApp de Secretaría', icon: 'i-wa', url: `https://wa.me/${s.whatsapp}` });
    return out;
  }
  const footerSocial = () => socialLinks().map((n) => {
    const label = n.key === 'instagram' && igUser(n.url) ? `Instagram · @${igUser(n.url)}` : n.label;
    return `<a href="${esc(n.url)}" target="_blank" rel="noopener">${icon(n.icon)}${esc(label)}</a>`;
  }).join('\n      ');
  const menuSocial = () => socialLinks().filter((n) => n.key === 'instagram' || n.key === 'whatsapp').map((n) => {
    const label = n.key === 'instagram' && igUser(n.url) ? `@${igUser(n.url)}` : n.label;
    return `<p><a href="${esc(n.url)}" target="_blank" rel="noopener">${icon(n.icon)}${esc(label)}</a></p>`;
  }).join('');

  function instagramHtml() {
    const ig = settings.get('instagram_cache', { posts: [] });
    const posts = (ig.posts || []).filter((p) => safeUrl(p.permalink) && safeUrl(p.thumbnail_url || p.media_url)).slice(0, 8);
    if (!posts.length) return '';
    const isReel = (p) => p.media_product_type === 'REELS' || p.media_type === 'VIDEO';
    const tile = (p) => `<a class="ig__tile" href="${esc(p.permalink)}" target="_blank" rel="noopener"><img src="${esc(p.thumbnail_url || p.media_url)}" alt="${esc((p.caption || 'Publicación de Tala Rugby Club en Instagram').slice(0, 110))}" loading="lazy" referrerpolicy="no-referrer">${isReel(p) ? '<span class="ig__badge">Reel</span>' : ''}</a>`;
    const profile = safeUrl(social().instagram) || (posts[0].permalink.match(/^https:\/\/www\.instagram\.com\/[^/]+\//) || [])[0] || '';
    return `<section class="ig t-ink" aria-labelledby="ig-t">
    <div class="wrap">
      <div class="section-head">
        <div><p class="eyebrow eyebrow--light">Instagram</p><h2 class="h2" id="ig-t" data-lines>El Tala en Instagram</h2></div>
        ${profile ? `<a class="link-arrow link-arrow--light" href="${esc(profile)}" target="_blank" rel="noopener">Ver el perfil ${icon('i-arrow-ur')}</a>` : ''}
      </div>
      <div class="ig__grid" data-stagger>${posts.map(tile).join('')}</div>
    </div>
  </section>`;
  }

  function youtubeHtml() {
    const yt = settings.get('youtube_cache', { videos: [] });
    const videos = (yt.videos || []).filter((v) => /^[\w-]{11}$/.test(v.id)).slice(0, 3);
    if (!videos.length) return '';
    const channel = safeUrl(social().youtube);
    const item = (v) => `<a class="yt__item" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener">
          <span class="yt__tile"><img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" width="480" height="360" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="yt__play">${icon('i-play')}</span></span>
          <span class="yt__title">${esc(v.title)}</span>
          ${v.published ? `<span class="yt__date">${formatDate(v.published.slice(0, 10))}</span>` : ''}
        </a>`;
    return `<section class="yt t-ink" aria-labelledby="yt-t">
    <div class="wrap">
      <div class="section-head">
        <div><p class="eyebrow eyebrow--light">YouTube</p><h2 class="h2" id="yt-t" data-lines>TRC Play</h2></div>
        ${channel ? `<a class="link-arrow link-arrow--light" href="${esc(channel)}" target="_blank" rel="noopener">Ver el canal ${icon('i-arrow-ur')}</a>` : ''}
      </div>
      <div class="yt__grid" data-stagger>${videos.map(item).join('')}</div>
    </div>
  </section>`;
  }

  // ---------- Lo común a todas las páginas ----------
  function finish(html, route, requestOrigin, { known = true } = {}) {
    const g = general();
    const seo = seoFor(route);
    if (seo.title) {
      html = html.replace(/<title>.*?<\/title>/s, `<title>${esc(seo.title)}</title>`)
        .replace(/<meta property="og:title" content=".*?">/s, `<meta property="og:title" content="${esc(seo.title)}">`);
    }
    if (seo.description) {
      html = html.replace(/<meta name="description" content=".*?">/s, `<meta name="description" content="${esc(seo.description)}">`)
        .replace(/<meta property="og:description" content=".*?">/s, `<meta property="og:description" content="${esc(seo.description)}">`);
    }
    // El build usa SITE.url en canonical, og:url, og:image y JSON-LD: se cambia por el dominio real.
    const base = (g.siteUrl || requestOrigin || '').replace(/\/$/, '');
    if (base) html = html.split(SITE.url).join(base).split(encodeURIComponent(SITE.url)).join(encodeURIComponent(base));
    if (seo.image && safeUrl(seo.image)) html = html.replace(/<meta property="og:image" content=".*?">/s, `<meta property="og:image" content="${esc(seo.image.startsWith('/') ? base + seo.image : seo.image)}">`);
    if (g.noindex || seo.noindex || !known) html = html.replace('</head>', '<meta name="robots" content="noindex, nofollow">\n</head>');

    const a = g.announcement || {};
    if (a.active && a.text) {
      const link = safeUrl(a.link);
      const bar = `<div class="notice" role="status" data-notice><p>${esc(a.text)}${link ? ` <a href="${esc(link)}">Ver más</a>` : ''}</p><button type="button" class="notice__x" data-notice-close aria-label="Cerrar aviso"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`;
      html = html.replace(/<body([^>]*)>/, (m) => `${m}\n${bar}`);
    }

    // Redes: los enlaces del build (content/site.mjs) pasan a ser los del panel.
    const s = social();
    const user = igUser(s.instagram);
    if (safeUrl(s.instagram) && s.instagram !== SITE.instagram) html = html.split(SITE.instagram).join(esc(s.instagram));
    if (user && user !== SITE.instagramUser) html = html.split(IG_DM).join(`https://ig.me/m/${user}`).split(`@${SITE.instagramUser}`).join(`@${esc(user)}`);
    if (safeUrl(s.youtube) && s.youtube !== SITE.youtube) html = html.split(SITE.youtube).join(esc(s.youtube));
    html = html.replace(/"sameAs":\[[^\]]*\]/, () => `"sameAs":${JSON.stringify([...socialLinks().filter((n) => n.key !== 'whatsapp').map((n) => n.url), 'https://es.wikipedia.org/wiki/Tala_Rugby_Club']).replace(/</g, '\\u003c')}`);
    html = block(html, 'social-footer', footerSocial());
    html = block(html, 'social-menu', menuSocial());
    // Botón flotante de WhatsApp (abajo a la izquierda): el número de Secretaría del panel; sin número, no aparece.
    html = block(html, 'wa-float', s.whatsapp ? `<a class="wa-float" href="https://wa.me/${esc(s.whatsapp)}" target="_blank" rel="noopener" aria-label="Escribir por WhatsApp a Secretaría" data-wa-float>${icon('i-wa')}</a>` : '');
    // El formulario de contacto lee de acá el WhatsApp y el chat de Instagram para cuando no responde el servidor.
    html = html.replace(/<form([^>]*)\sdata-contact-form/, (m, attrs) => `<form${attrs} data-contact-form data-wa="${esc(s.whatsapp || '')}" data-igdm="${esc(user ? `https://ig.me/m/${user}` : IG_DM)}"`);

    html = media.applySlots(html);
    if (html.includes('<!--srv:faq-')) {
      const rows = publishedFaqs();
      html = block(html, 'faq-ld', faqLdHtml(rows));
      html = block(html, 'faq-tabs', faqTabsHtml(FAQ_TOPICS, rows));
      html = block(html, 'faq-list', faqListHtml(FAQ_TOPICS, rows));
      html = block(html, 'faq-teaser', faqListHtml(FAQ_TOPICS, rows.slice(0, 4)));
    }
    if (html.includes('<!--srv:post')) {
      const posts = publishedPosts();
      html = block(html, 'posts', posts.length ? posts.map((p, i) => cardHtml(p, cardImg(p), { featured: i === 0 })).join('') : emptyHtml);
      html = block(html, 'post-chips', chipsHtml(posts));
      html = block(html, 'posts-latest', posts.length ? posts.slice(0, 3).map((p) => cardHtml(p, cardImg(p))).join('') : emptyHtml);
    }
    html = block(html, 'gallery', media.galleryHtml());
    return html
      .replaceAll('<!--srv:instagram-->', () => instagramHtml())
      .replaceAll('<!--srv:youtube-->', () => youtubeHtml());
  }

  function render(route, requestOrigin) {
    const page = pages[route] || { file: '404.html' };
    return finish(read(page.file), route, requestOrigin, { known: Boolean(pages[route]) });
  }

  // Nota del blog: la plantilla nota.html con los datos de la base. null si no existe o no está publicada.
  function renderPost(slug, requestOrigin) {
    const p = postBySlug(slug);
    if (!p) return null;
    const base = (general().siteUrl || requestOrigin || '').replace(/\/$/, '');
    const url = `${base}${postUrl(p.slug)}`;
    const img = coverOf(p);
    const image = img && img.widths.length ? `${base}${fullOf(img)}` : `${base}/og.jpg`;
    const cat = CATEGORIES[p.category] || p.category;
    const ld = {
      '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.excerpt, datePublished: p.date, dateModified: p.updated_at.slice(0, 10),
      image, mainEntityOfPage: url, author: { '@type': 'Organization', name: SITE.name },
      publisher: { '@type': 'SportsClub', name: SITE.name, logo: { '@type': 'ImageObject', url: `${base}/icon-512.png` } },
    };
    const cover = img && img.widths.length
      ? `<figure class="article__cover wrap" data-strips><img src="${esc(srcOf(img))}" srcset="${esc(srcset(img))}" sizes="(min-width: 1320px) 1240px, 100vw" width="${img.width}" height="${img.height}" alt="" fetchpriority="high"></figure>`
      : '';
    const others = publishedPosts().filter((x) => x.id !== p.id);
    const related = [...others.filter((x) => x.category === p.category), ...others.filter((x) => x.category !== p.category)].slice(0, 3);
    const relatedHtml = related.length ? `<section class="related t-hueso" aria-labelledby="rel-t">
    <div class="wrap">
      <div class="section-head"><h2 class="h2" id="rel-t" data-lines>Seguí leyendo</h2><a class="link-arrow" href="/blog.html">Todas las notas ${icon('i-arrow')}</a></div>
      <div class="post-grid" data-stagger>${related.map((x) => cardHtml(x, cardImg(x))).join('')}</div>
    </div>
  </section>` : '';
    const fields = {
      TITLE: esc(p.title), EXCERPT: esc(p.excerpt), URL: esc(url), IMAGE: esc(image), CAT: esc(cat), CATKEY: esc(p.category),
      DATE: esc(p.date), DATE_TXT: formatDate(p.date), MIN: String(minutesOf(p.body)), BODY: bodyHtml(p.body), COVER: cover, RELATED: relatedHtml,
      LD: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
      SHARE_WA: esc(`https://wa.me/?text=${encodeURIComponent(`${p.title} ${url}`)}`),
      SHARE_FB: esc(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`),
    };
    const html = read('nota.html').replace(/%%([A-Z_]+)%%/g, (m, k) => (k in fields ? fields[k] : m));
    return finish(html, postUrl(p.slug), requestOrigin);
  }

  function robots(origin) {
    const g = general();
    const base = (g.siteUrl || origin).replace(/\/$/, '');
    return `User-agent: *\nDisallow: /admin/\nDisallow: /api/\n${g.noindex ? '' : `\nSitemap: ${base}/sitemap.xml\n`}`;
  }

  function sitemap(origin) {
    const g = general();
    const base = (g.siteUrl || origin).replace(/\/$/, '');
    const urls = g.noindex ? [] : [
      ...Object.keys(pages).filter((r) => !seoFor(r).noindex).map((r) => ({ loc: r })),
      ...publishedPosts().map((p) => ({ loc: postUrl(p.slug), lastmod: p.updated_at.slice(0, 10) })),
    ];
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(base + u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
  }

  return { render, renderPost, robots, sitemap, defaults, general, social, postBySlug };
}
