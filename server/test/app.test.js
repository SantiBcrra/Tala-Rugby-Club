// Tests del servidor y el panel. Usan el sitio compilado en dist/ (npm run build).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { buildApp } from '../app.js';

process.env.ADMIN_EMAIL = 'root@tala.local';
process.env.ADMIN_PASSWORD = 'root1234';
delete process.env.SMTP_HOST;

async function setup() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tala-rugby-'));
  const app = await buildApp({ dataDir });
  return { app, dataDir };
}

async function login(app) {
  const res = await app.inject({ method: 'POST', url: '/api/admin/login', payload: { email: 'root@tala.local', password: 'root1234' } });
  assert.equal(res.statusCode, 200);
  const cookie = res.cookies.find(c => c.name === 'tala_session');
  return { cookie: `tala_session=${cookie.value}` };
}

const photo = (width = 1200, height = 800) => sharp({ create: { width, height, channels: 3, background: '#3553a6' } }).jpeg().toBuffer();
async function uploadPhoto(app, auth, url, buffer, fields = {}) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  fd.append('foto', new Blob([buffer], { type: 'image/jpeg' }), 'foto.jpg');
  const res = new Response(fd);
  return app.inject({ method: 'POST', url, headers: { ...auth, 'content-type': res.headers.get('content-type') }, payload: Buffer.from(await res.arrayBuffer()) });
}

const VALID = { nombre: 'Ana Pérez', telefono: '351 412-3456', email: '', motivo: 'hockey', edad: '2015', mensaje: '' };
const figures = html => (html.match(/<button type="button" class="gal__item"/g) || []).length;

test('sirve las páginas, el panel y solo los archivos públicos', async () => {
  const { app } = await setup();
  const urls = ['/', '/club.html', '/deportes.html', '/blog.html', '/faqs.html', '/contacto.html', '/blog/campeones-nacional-de-clubes-2026', '/admin/', '/logo-tala.png', '/sponsors/' + fs.readdirSync('dist/sponsors')[0], '/favicon.png', '/robots.txt', '/sitemap.xml'];
  for (const url of urls) assert.equal((await app.inject({ url })).statusCode, 200, url);
  assert.equal((await app.inject({ url: '/club' })).headers.location, '/club.html');
  assert.equal((await app.inject({ url: '/no-existe' })).statusCode, 404);
  for (const url of ['/server/app.js', '/package.json', '/.data/tala.db', '/media/../tala.db', '/vite.config.js', '/content/site.mjs', '/index.html.bak']) {
    assert.notEqual((await app.inject({ url })).statusCode, 200, url);
  }
  const home = (await app.inject({ url: '/' })).body;
  assert.ok(!home.includes('<!--srv:'), 'quedó un marcador sin reemplazar');
  const club = (await app.inject({ url: '/club.html' })).body;
  assert.ok(!club.includes('<!--srv:'), 'quedó un marcador sin reemplazar en El club');
  assert.equal(figures(club), 15);
  const js = home.match(/src="(\/assets\/main-[\w-]+\.js)"/)[1];
  const asset = await app.inject({ url: js });
  assert.equal(asset.statusCode, 200);
  assert.match(asset.headers['cache-control'], /immutable/);
});

test('las preguntas frecuentes salen de la base, con temas, negritas y enlaces', async () => {
  const { app } = await setup();
  const html = (await app.inject({ url: '/faqs.html' })).body;
  assert.match(html, /¿Cómo me sumo al club\?/);
  assert.match(html, /data-faq-filter="hockey" aria-pressed="false">Hockey</);
  assert.ok(!html.includes('Mixed'));
  assert.match(html, /"@type":"FAQPage"/);
  assert.ok(!html.includes('<!--srv:'));
});

test('editar una pregunta en el panel cambia la página', async () => {
  const { app } = await setup();
  const auth = await login(app);
  const r = await app.inject({ method: 'POST', url: '/api/admin/faqs', headers: auth, payload: { topic: 'club', question: '¿Hay vestuarios?', answer: 'Sí.\n\n- Con duchas' } });
  assert.equal(r.statusCode, 200);
  const html = (await app.inject({ url: '/faqs.html' })).body;
  assert.match(html, /¿Hay vestuarios\?/);
  assert.match(html, /<li>Con duchas<\/li>/);
});

test('el formulario guarda el contacto, valida y descarta bots', async () => {
  const { app } = await setup();
  assert.equal((await app.inject({ method: 'POST', url: '/api/contacto', payload: VALID })).statusCode, 200);
  const bad = await app.inject({ method: 'POST', url: '/api/contacto', payload: { ...VALID, nombre: 'A', telefono: '12', email: 'no' } });
  assert.equal(bad.statusCode, 422);
  assert.deepEqual(bad.json().errores, ['nombre', 'telefono', 'email']);
  assert.equal((await app.inject({ method: 'POST', url: '/api/contacto', payload: { ...VALID, motivo: 'cualquiera' } })).statusCode, 422);
  assert.equal((await app.inject({ method: 'POST', url: '/api/contacto', payload: { ...VALID, web: 'http://spam' } })).statusCode, 200);
  const auth = await login(app);
  const leads = (await app.inject({ url: '/api/admin/leads', headers: auth })).json();
  assert.equal(leads.total, 1);
  assert.equal(leads.items[0].interest, 'Hockey');
  assert.equal(leads.items[0].phone, '351 412-3456');
  const detail = (await app.inject({ url: `/api/admin/leads/${leads.items[0].id}`, headers: auth })).json();
  assert.equal(detail.message, 'Edad / año de nacimiento: 2015');
});

test('el panel pide sesión; las métricas y el modo demo funcionan', async () => {
  const { app } = await setup();
  assert.equal((await app.inject({ url: '/api/admin/stats' })).statusCode, 401);
  assert.equal((await app.inject({ method: 'POST', url: '/api/admin/login', payload: { email: 'root@tala.local', password: 'otra' } })).statusCode, 401);
  const auth = await login(app);
  await app.inject({ method: 'POST', url: '/api/e', headers: { 'user-agent': 'Mozilla/5.0', 'content-type': 'text/plain' }, payload: JSON.stringify({ t: 'pageview', p: '/contacto.html', r: '' }) });
  await app.inject({ method: 'POST', url: '/api/e', headers: { 'user-agent': 'Mozilla/5.0', 'content-type': 'text/plain' }, payload: JSON.stringify({ t: 'pageview', p: '/no-es-una-pagina', r: '' }) });
  const stats = (await app.inject({ url: '/api/admin/stats?days=7', headers: auth })).json();
  assert.equal(stats.series.length, 7);
  assert.deepEqual(stats.pages, [{ name: 'Contacto', n: 1 }]);
  // sin WhatsApp del club, los mensajes llegan por Instagram: esos clics cuentan junto a los de WhatsApp
  for (const t of ['red_social_click', 'whatsapp_click']) {
    await app.inject({ method: 'POST', url: '/api/e', headers: { 'user-agent': 'Mozilla/5.0', 'content-type': 'text/plain' }, payload: JSON.stringify({ t, p: '/contacto.html', r: '' }) });
  }
  const clicks = (await app.inject({ url: '/api/admin/stats?days=7', headers: auth })).json();
  assert.equal(clicks.current.whatsapp, 2);
  assert.deepEqual(clicks.clicksByPage, [{ name: 'Contacto', n: 2 }]);
  const demo = (await app.inject({ url: '/api/admin/stats?days=30&demo=1', headers: auth })).json();
  assert.equal(demo.demo, true);
});

test('imágenes: cambiar una foto del sitio (sin la AVIF vieja) y volver a la original', async () => {
  const { app, dataDir } = await setup();
  const auth = await login(app);
  const res = await uploadPhoto(app, auth, '/api/admin/media/slots/slide1', await photo(2400, 1600), { alt: 'Plantel festejando' });
  assert.equal(res.statusCode, 200, res.body);
  const files = fs.readdirSync(path.join(dataDir, 'media'));
  assert.equal(files.length, 3); // 960, 1600 y 2400
  let home = (await app.inject({ url: '/' })).body;
  assert.match(home, /<picture><img src="\/media\/[\w-]+-1600\.webp" srcset="[^"]+" sizes="[^"]+" width="2400" height="1600"[^>]*data-slot="slide1"[^>]*alt="Plantel festejando"/);
  const slide = home.match(/<figure class="hero__slide[^>]*>[\s\S]*?<\/figure>/)[0];
  assert.ok(!slide.includes('/img/copa-noche-2-'), 'sigue apareciendo la foto original');
  assert.equal((await app.inject({ url: `/media/${files[0]}` })).statusCode, 200);
  await app.inject({ method: 'DELETE', url: '/api/admin/media/slots/slide1', headers: auth });
  home = (await app.inject({ url: '/' })).body;
  assert.match(home, /<source type="image\/avif" srcset="\/img\/copa-noche-2-480\.avif/);
  assert.equal(fs.readdirSync(path.join(dataDir, 'media')).length, 0);
});

test('imágenes: todas las fotos editables están marcadas en el sitio', async () => {
  const { app } = await setup();
  const auth = await login(app);
  const home = (await app.inject({ url: '/' })).body + (await app.inject({ url: '/club.html' })).body;
  const m = (await app.inject({ url: '/api/admin/media', headers: auth })).json();
  for (const s of m.slots) {
    assert.ok(home.includes(`data-slot="${s.key}"`), s.key);
    assert.ok(s.img, `${s.key} no tiene foto original`);
  }
});

test('imágenes: la galería suma fotos primero, se pueden ocultar y rechaza archivos malos', async () => {
  const { app } = await setup();
  const auth = await login(app);
  const up = await uploadPhoto(app, auth, '/api/admin/media/gallery', await photo(), { category: 'hockey', alt: 'Sub 14 campeonas', caption: 'Campeonas' });
  assert.equal(up.statusCode, 200, up.body);
  let club = (await app.inject({ url: '/club.html' })).body;
  assert.match(club, /data-gallery>\s*<button type="button" class="gal__item" data-lb-item aria-label="Ampliar foto" data-caption="Campeonas"><img src="\/media\/[\w-]+-1200\.webp"[^>]*alt="Sub 14 campeonas"/);
  // las fotos iniciales no llevan texto inventado
  assert.equal((club.match(/data-caption=/g) || []).length, 1);
  assert.equal(figures(club), 16);
  await app.inject({ method: 'PUT', url: `/api/admin/media/gallery/${up.json().id}`, headers: auth, payload: { alt: 'Sub 14 campeonas', caption: 'Campeonas', category: 'hockey', published: false } });
  assert.equal(figures((await app.inject({ url: '/club.html' })).body), 15);
  assert.equal((await uploadPhoto(app, auth, '/api/admin/media/gallery', Buffer.from('<script>alert(1)</script>'))).statusCode, 400);
  assert.equal((await uploadPhoto(app, auth, '/api/admin/media/gallery', await photo(300, 200))).statusCode, 400);
  assert.equal((await app.inject({ method: 'POST', url: '/api/admin/media/slots/slide1' })).statusCode, 401);
});

test('SEO y aviso: el dominio del panel reemplaza al del build', async () => {
  const { app } = await setup();
  const auth = await login(app);
  let home = (await app.inject({ url: '/' })).body;
  assert.match(home, /<meta name="robots" content="noindex, nofollow">/); // oculto hasta cargar el dominio
  const r = await app.inject({ method: 'PUT', url: '/api/admin/general', headers: auth, payload: { siteUrl: 'https://talarc.com.ar', noindex: false, announcement: { active: true, text: 'Cena de fin de año', link: '/blog.html' } } });
  assert.equal(r.statusCode, 200, r.body);
  home = (await app.inject({ url: '/' })).body;
  assert.match(home, /<link rel="canonical" href="https:\/\/talarc\.com\.ar\/">/);
  assert.ok(!home.includes('www.talarc.com.ar'));
  assert.ok(!home.includes('noindex'));
  assert.match(home, /<div class="notice" role="status" data-notice><p>Cena de fin de año <a href="\/blog\.html">Ver más<\/a>/);
  const post = (await app.inject({ url: '/blog/campeones-nacional-de-clubes-2026' })).body;
  assert.match(post, /wa\.me\/\?text=[^"]*https%3A%2F%2Ftalarc\.com\.ar%2Fblog/);
  const map = (await app.inject({ url: '/sitemap.xml' })).body;
  assert.match(map, /<loc>https:\/\/talarc\.com\.ar\/club\.html<\/loc>/);
  assert.match(map, /<loc>https:\/\/talarc\.com\.ar\/blog\/campeones-nacional-de-clubes-2026<\/loc>/);
});

test('blog: crear, editar, ocultar y borrar notas cambia el sitio', async () => {
  const { app } = await setup();
  const auth = await login(app);
  const blog = (await app.inject({ url: '/blog.html' })).body;
  assert.equal((blog.match(/<article class="pcard/g) || []).length, 3);
  assert.ok(!blog.includes('<!--srv:'));
  const bad = await app.inject({ method: 'POST', url: '/api/admin/posts', headers: auth, payload: { title: 'Hola', excerpt: 'corta', body: 'x', category: 'rugby' } });
  assert.equal(bad.statusCode, 400);
  const r = await app.inject({ method: 'POST', url: '/api/admin/posts', headers: auth, payload: { title: 'Arrancó la pretemporada de la Primera', excerpt: 'El plantel volvió a entrenar en la Sede Central.', body: 'Primer párrafo con **negrita**.\n\n## Lo que viene\n\n- Amistosos\n- Torneo', category: 'rugby', date: '2026-12-09' } });
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().url, '/blog/arranco-la-pretemporada-de-la-primera');
  const post = await app.inject({ url: r.json().url });
  assert.equal(post.statusCode, 200);
  assert.match(post.body, /<strong>negrita<\/strong>/);
  assert.match(post.body, /<h2[^>]*>Lo que viene<\/h2>/);
  assert.match(post.body, /"@type":"BlogPosting"/);
  assert.ok(!post.body.includes('%%'), 'quedó un campo sin completar');
  assert.match((await app.inject({ url: '/' })).body, /Arrancó la pretemporada de la Primera/); // la más nueva sale en el inicio
  assert.equal((await app.inject({ method: 'POST', url: '/api/admin/posts', headers: auth, payload: { title: 'Arrancó la pretemporada de la Primera', excerpt: 'Otra bajada distinta.', body: 'Otro texto cualquiera largo.', category: 'rugby' } })).statusCode, 400); // misma dirección
  const id = r.json().id;
  assert.equal((await app.inject({ method: 'PUT', url: `/api/admin/posts/${id}/cover`, headers: auth, payload: { photo: 'rugby-equipo' } })).statusCode, 200);
  assert.match((await app.inject({ url: r.json().url })).body, /\/img\/rugby-equipo-/);
  assert.equal((await uploadPhoto(app, auth, `/api/admin/posts/${id}/cover`, await photo(2000, 1200))).statusCode, 200);
  assert.match((await app.inject({ url: r.json().url })).body, /<figure class="article__cover[^"]*"[^>]*><img src="\/media\//);
  await app.inject({ method: 'PATCH', url: `/api/admin/posts/${id}`, headers: auth, payload: { published: false } });
  assert.equal((await app.inject({ url: r.json().url })).statusCode, 404);
  assert.equal((await app.inject({ method: 'DELETE', url: `/api/admin/posts/${id}`, headers: auth })).statusCode, 200);
  assert.equal((await app.inject({ url: '/api/admin/posts', headers: auth })).json().items.length, 3);
  assert.equal((await app.inject({ url: '/blog/no-existe' })).statusCode, 404);
  await app.inject({ method: 'POST', url: '/api/e', headers: { 'user-agent': 'Mozilla/5.0', 'content-type': 'text/plain' }, payload: JSON.stringify({ t: 'pageview', p: '/blog/campeones-nacional-de-clubes-2026', r: '' }) });
  const stats = (await app.inject({ url: '/api/admin/stats?days=7', headers: auth })).json();
  assert.match(stats.pages[0].name, /^Blog: /);
});

test('redes: los enlaces del panel cambian el pie, el menú, el formulario y el JSON-LD', async () => {
  const { app } = await setup();
  const auth = await login(app);
  assert.equal((await app.inject({ method: 'PUT', url: '/api/admin/social', headers: auth, payload: { instagram: 'https://evil.com/x' } })).statusCode, 400);
  assert.equal((await app.inject({ method: 'PUT', url: '/api/admin/social', headers: auth, payload: { instagram: 'https://www.instagram.com/tala/', whatsapp: '123' } })).statusCode, 400);
  const r = await app.inject({ method: 'PUT', url: '/api/admin/social', headers: auth, payload: { instagram: 'https://www.instagram.com/talarc/', facebook: 'https://www.facebook.com/talarugby', youtube: '', tiktok: 'https://www.tiktok.com/@talarc', x: '', whatsapp: '+54 9 3543 12-3456' } });
  assert.equal(r.statusCode, 200, r.body);
  const html = (await app.inject({ url: '/contacto.html' })).body;
  assert.ok(!html.includes('<!--srv:social'));
  assert.ok(!html.includes('talarugbycluboficial'), 'quedó el Instagram anterior');
  assert.match(html, /href="https:\/\/www\.facebook\.com\/talarugby"/);
  assert.match(html, /href="https:\/\/www\.tiktok\.com\/@talarc"/);
  assert.match(html, /href="https:\/\/wa\.me\/5493543123456"/);
  assert.match(html, /data-contact-form data-wa="5493543123456" data-igdm="https:\/\/ig\.me\/m\/talarc"/);
  const home = (await app.inject({ url: '/' })).body;
  assert.match(home, /"sameAs":\["https:\/\/www\.instagram\.com\/talarc\/","https:\/\/www\.facebook\.com\/talarugby","https:\/\/www\.tiktok\.com\/@talarc",/);
});

test('youtube: el feed del canal arma la sección TRC Play', async () => {
  const feed = '<?xml version="1.0"?><feed><entry><yt:videoId>abcdefghijk</yt:videoId><title>Tala vs. Jockey &amp; resumen</title><published>2026-12-01T10:00:00+00:00</published></entry></feed>';
  const http = await import('node:http');
  const srv = http.createServer((req, res) => { res.end(feed); });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tala-rugby-'));
  const app = await buildApp({ dataDir, youtubeBase: `http://127.0.0.1:${srv.address().port}/feed` });
  try {
    assert.ok(!(await app.inject({ url: '/' })).body.includes('<section class="yt '));
    await app.syncYouTube();
    const home = (await app.inject({ url: '/' })).body;
    assert.match(home, /<section class="yt t-ink"/);
    assert.match(home, /watch\?v=abcdefghijk/);
    assert.match(home, /Tala vs\. Jockey &amp; resumen/);
  } finally { srv.close(); }
});
