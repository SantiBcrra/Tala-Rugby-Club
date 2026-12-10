import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import compress from '@fastify/compress';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import { openDb, makeSettings, loadSecret, encrypt, hashPassword, verifyPassword, sha256, now, dayOf, FAQ_TOPICS, GALLERY_CATEGORIES, POST_CATEGORIES } from './db.js';
import { makeSite, loadPages, SOCIAL_NETWORKS, SOCIAL_DEFAULTS } from './site.js';
import { makeMedia, SLOTS, srcOf, srcset, fullOf, MAX_UPLOAD } from './media.js';
import { makeMail, makeInstagram, makeYouTube, youtubeChannelId } from './services.js';
import { posts as POST_SEED } from '../content/posts.mjs';
import { postUrl } from '../content/blog-render.mjs';
import { demoStats, DEMO_ALERTS, DEMO_LEADS } from './demo.js';
import { MOTIVOS as MOTIVO_KEYS } from '../content/site.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SESSION_DAYS = 14;
const COOKIE = 'tala_session';
const LEAD_STATUSES = ['nuevo', 'contactado', 'en_proceso', 'resuelto', 'descartado'];
const MOTIVOS = Object.values(MOTIVO_KEYS); // etiquetas que se guardan y se ven en el panel
const EVENT_TYPES = new Set(['pageview', 'whatsapp_click', 'mapa_click', 'telefono_click', 'red_social_click', 'blog_filtro', 'contacto_enviado']);
const BOT = /bot|crawl|spider|slurp|lighthouse|headless|preview|facebookexternalhit/i;
// Archivos que compila Vite (dist/). Las .html no: esas se arman en site.js.
const PUBLIC_FILE = /^\/(assets\/|img\/|sponsors\/|video\/|favicon\.png$|apple-touch-icon\.png$|icon-512\.png$|og\.jpg$|logo-tala(-320)?\.(png|webp)$|pelota\.png$|palo\.png$)/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const slugify = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const isPhone = v => /^[+()\d\s.-]{6,25}$/.test(v);
const isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !Number.isNaN(Date.parse(v));

function limiter() {
  const hits = new Map();
  const timer = setInterval(() => { const t = Date.now(); for (const [k, v] of hits) if (v.until < t) hits.delete(k); }, 60000);
  timer.unref();
  return (key, max, windowMs) => {
    const t = Date.now();
    const h = hits.get(key);
    if (!h || h.until < t) { hits.set(key, { n: 1, until: t + windowMs }); return true; }
    return ++h.n <= max;
  };
}

// CSV cells starting with these run as formulas in Excel; contacts are typed by people.
const csvCell = v => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};
const toCsv = rows => `﻿${rows.map(l => l.map(csvCell).join(',')).join('\r\n')}`;

export async function buildApp({ dataDir, fellBack = false, persistent = true, publicDir = path.join(ROOT, 'dist'), logger = false, instagramBase, youtubeBase } = {}) {
  const app = Fastify({ logger, trustProxy: true, bodyLimit: 64 * 1024 });
  if (!fs.existsSync(path.join(publicDir, 'index.html'))) throw new Error(`No está compilado el sitio en ${publicDir}: corré "npm run build".`);
  // Tamaños de las fotos originales (scripts/images.mjs): los usan la galería inicial y las fotos reemplazables.
  const manifest = JSON.parse(fs.readFileSync(path.join(publicDir, 'img/manifest.json'), 'utf8'));
  const gallerySeed = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/gallery-seed.json'), 'utf8'))
    .filter(g => manifest[g.base]).map(g => ({ ...g, ...manifest[g.base] }));
  const postSeed = POST_SEED.map(p => ({ ...p, ...(manifest[p.cover] || { widths: [], width: 0, height: 0 }) }));
  const db = openDb(dataDir, { gallerySeed, postSeed });
  const settings = makeSettings(db);
  const secret = loadSecret(dataDir);
  const pages = loadPages();
  const media = makeMedia({ db, dataDir, manifest });
  const site = makeSite({ publicDir, db, settings, media, pages });
  const mail = makeMail({ settings, secret, log: app.log });
  const instagram = makeInstagram({ settings, secret, log: app.log, baseUrl: instagramBase });
  const youtube = makeYouTube({ settings, log: app.log, baseUrl: youtubeBase });
  const syncYouTube = () => youtube.sync(youtubeChannelId(site.social().youtube));
  const allow = limiter();

  app.decorate('instagram', instagram);
  app.decorate('syncYouTube', syncYouTube);
  app.addHook('onClose', async () => db.close());

  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD && db.prepare('SELECT COUNT(*) n FROM users').get().n === 0) {
    db.prepare('INSERT INTO users (email, name, password_hash, created_at) VALUES (?, ?, ?, ?)').run(process.env.ADMIN_EMAIL, 'Administración', hashPassword(process.env.ADMIN_PASSWORD), now());
  }
  // The first version of the site read the mail settings from the environment: carry them over once.
  if (process.env.SMTP_HOST && !settings.get('smtp', {}).host) {
    const e = process.env;
    settings.set('smtp', { host: e.SMTP_HOST, port: Number(e.SMTP_PORT) || 587, user: e.SMTP_USER || '', from: e.MAIL_FROM || e.SMTP_USER || '', notifyTo: e.MAIL_TO || '', password: e.SMTP_PASS ? encrypt(secret, e.SMTP_PASS) : '' });
  }

  await app.register(cookie);
  await app.register(compress, { threshold: 1024, encodings: ['br', 'gzip'] });
  await app.register(multipart, { limits: { fileSize: MAX_UPLOAD, files: 1, fields: 6, fieldSize: 2000 } });

  const audit = (actor, action, detail = '') => db.prepare('INSERT INTO audit (at, actor, action, detail) VALUES (?, ?, ?, ?)').run(now(), actor, action, String(detail).slice(0, 300));
  const origin = req => `${req.protocol}://${req.host}`;

  app.addHook('onSend', async (req, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    reply.header('X-Frame-Options', req.url.startsWith('/admin') ? 'DENY' : 'SAMEORIGIN');
    if (req.protocol === 'https') reply.header('Strict-Transport-Security', 'max-age=31536000');
    if (req.url.startsWith('/admin')) {
      reply.header('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob: https://*.cdninstagram.com https://*.fbcdn.net https://i.ytimg.com; style-src 'self'; script-src 'self'; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
      reply.header('X-Robots-Tag', 'noindex, nofollow');
    }
    if (req.url.startsWith('/api/')) reply.header('Cache-Control', 'no-store');
  });

  // ---------- Public pages and files ----------
  const sendPage = (req, reply, route, status = 200) => {
    const html = site.render(route, origin(req));
    const etag = `"${sha256(html).slice(0, 24)}"`;
    reply.header('Cache-Control', 'no-cache').header('ETag', etag).type('text/html; charset=utf-8');
    if (status === 200 && req.headers['if-none-match'] === etag) return reply.code(304).send();
    return reply.code(status).send(html);
  };
  for (const route of Object.keys(pages)) {
    app.get(route, (req, reply) => sendPage(req, reply, route));
    // /club → /club.html
    if (route.endsWith('.html')) app.get(route.slice(0, -5), (req, reply) => reply.redirect(route, 301));
  }
  // Notas del blog: /blog/<slug> (las arma site.js con la plantilla nota.html)
  app.get('/blog/:slug', (req, reply) => {
    const slug = String(req.params.slug).replace(/\.html$/, '');
    if (slug !== req.params.slug) return reply.redirect(postUrl(slug), 301);
    const html = SLUG.test(slug) && site.renderPost(slug, origin(req));
    if (!html) return sendPage(req, reply, '__404__', 404);
    const etag = `"${sha256(html).slice(0, 24)}"`;
    reply.header('Cache-Control', 'no-cache').header('ETag', etag).type('text/html; charset=utf-8');
    if (req.headers['if-none-match'] === etag) return reply.code(304).send();
    return reply.send(html);
  });
  app.get('/index.html', (req, reply) => reply.redirect('/', 301));
  app.get('/robots.txt', (req, reply) => reply.type('text/plain; charset=utf-8').send(site.robots(origin(req))));
  app.get('/sitemap.xml', (req, reply) => reply.type('application/xml; charset=utf-8').send(site.sitemap(origin(req))));
  app.get('/healthz', () => ({ ok: true }));

  await app.register(fastifyStatic, {
    root: publicDir,
    index: false,
    redirect: false,
    wildcard: true,
    allowedPath: p => PUBLIC_FILE.test(p),
    // Vite pone un hash en el nombre de /assets/*: nunca cambian. Las fotos y logos, un mes.
    setHeaders: (res, file) => {
      res.header('Cache-Control', file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'public, max-age=2592000');
    },
  });
  // Uploaded photos have random names, so they never change and can be cached for a year.
  await app.register(fastifyStatic, {
    root: media.dir,
    prefix: '/media/',
    decorateReply: false,
    index: false,
    allowedPath: p => /^\/[\w-]+-\d+\.webp$/.test(p),
    setHeaders: res => res.header('Cache-Control', 'public, max-age=31536000, immutable'),
  });
  await app.register(fastifyStatic, {
    root: path.join(ROOT, 'admin'),
    prefix: '/admin/',
    decorateReply: false,
    index: 'index.html',
    setHeaders: res => res.header('Cache-Control', 'no-cache'),
  });
  app.get('/admin', (req, reply) => reply.redirect('/admin/', 301));

  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith('/api/')) return reply.code(404).send({ error: 'No encontrado' });
    return sendPage(req, reply, '__404__', 404);
  });
  app.setErrorHandler((err, req, reply) => {
    if (err.code === 'FST_REQ_FILE_TOO_LARGE') return reply.code(413).send({ error: 'La foto pesa más de 15 MB.' });
    if (err.statusCode && err.statusCode < 500) return reply.code(err.statusCode).send({ error: err.message });
    req.log.error(err);
    return reply.code(500).send({ error: 'Ocurrió un error. Probá de nuevo.' });
  });

  // ---------- Public API ----------
  app.post('/api/e', async (req, reply) => {
    reply.code(204);
    if (!allow(`e:${req.ip}`, 120, 60000)) return;
    const ua = String(req.headers['user-agent'] || '');
    if (BOT.test(ua)) return;
    let b = req.body;
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch { return; } }
    const isPost = typeof b?.p === 'string' && /^\/blog\/[a-z0-9-]+$/.test(b.p) && site.postBySlug(b.p.slice(6));
    if (!b || !EVENT_TYPES.has(b.t) || !(pages[b.p] || isPost)) return;
    const day = dayOf();
    // Cookieless: a hash that changes daily, so visitors can't be followed and no IP is stored.
    const visitor = sha256(`${day}|${secret.toString('hex')}|${req.ip}|${ua}`).slice(0, 20);
    let referrer = '';
    try { const h = new URL(b.r).hostname.replace(/^www\./, ''); if (h !== req.hostname.replace(/^www\./, '')) referrer = h.slice(0, 80); } catch { /* direct visit */ }
    const device = /mobile|android|iphone/i.test(ua) ? 'Celular' : /ipad|tablet/i.test(ua) ? 'Tablet' : 'Computadora';
    db.prepare('INSERT INTO events (day, type, path, visitor, referrer, device, detail) VALUES (?, ?, ?, ?, ?, ?, ?)').run(day, b.t, b.p, visitor, referrer, device, str(b.d, 80));
  });

  // Formulario de contacto (src/fx/pages.js): nombre, teléfono y motivo obligatorios; edad y mensaje opcionales. El spam recibe un "ok" normal (honeypot) para que los bots no se adapten.
  app.post('/api/contacto', async (req, reply) => {
    const b = req.body || {};
    if (!allow(`lead:${req.ip}`, 8, 600000)) return reply.code(429).send({ ok: false, error: 'Demasiados envíos. Esperá unos minutos.' });
    if (str(b.web, 200)) return { ok: true };
    const motivo = MOTIVO_KEYS[b.motivo] || str(b.motivo, 40);
    // La edad (o año de nacimiento) ayuda a ubicar la categoría: se guarda al principio del mensaje.
    const edad = str(b.edad, 30);
    const message = [edad && `Edad / año de nacimiento: ${edad}`, str(b.mensaje, 2000)].filter(Boolean).join('\n');
    const lead = { name: str(b.nombre, 80), email: str(b.email, 120).toLowerCase(), phone: str(b.telefono, 30), interest: motivo, message };
    const errores = [];
    if (lead.name.length < 2) errores.push('nombre');
    if (!isPhone(lead.phone) || lead.phone.replace(/\D/g, '').length < 8) errores.push('telefono');
    if (lead.email && !isEmail(lead.email)) errores.push('email');
    if (!MOTIVOS.includes(lead.interest)) errores.push('motivo');
    if (errores.length) return reply.code(422).send({ ok: false, errores });
    const t = now();
    const r = db.prepare(`INSERT INTO leads (type, name, phone, email, interest, message, page, created_at, updated_at) VALUES ('consulta', @name, @phone, @email, @interest, @message, '/contacto.html', @t, @t)`).run({ ...lead, t });
    mail.notifyLead({ ...lead, id: Number(r.lastInsertRowid) });
    return { ok: true };
  });

  // ---------- Admin: session ----------
  const sessionUser = req => {
    const token = req.cookies[COOKIE];
    if (!token) return null;
    const row = db.prepare('SELECT u.id, u.email, u.name, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?').get(sha256(token));
    return row && row.expires_at > Date.now() ? row : null;
  };

  await app.register(async admin => {
    // Cookie is SameSite=Strict; the Origin check covers older browsers.
    admin.addHook('onRequest', async (req, reply) => {
      if (req.method !== 'GET' && req.headers.origin && new URL(req.headers.origin).host !== req.host) return reply.code(403).send({ error: 'Origen no permitido' });
      if (req.url === '/api/admin/login') return;
      req.user = sessionUser(req);
      if (!req.user) return reply.code(401).send({ error: 'Iniciá sesión' });
    });

    admin.post('/login', async (req, reply) => {
      const email = str(req.body?.email, 150).toLowerCase(), password = String(req.body?.password || '').slice(0, 200);
      if (!allow(`login:${req.ip}`, 10, 900000)) return reply.code(429).send({ error: 'Demasiados intentos. Esperá 15 minutos.' });
      const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
      // Same work and message whether or not the user exists.
      const ok = u ? verifyPassword(password, u.password_hash) : (verifyPassword(password, hashDummy), false);
      if (!ok) return reply.code(401).send({ error: 'Email o contraseña incorrectos.' });
      const token = crypto.randomBytes(32).toString('hex');
      db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
      db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(sha256(token), u.id, Date.now() + SESSION_DAYS * 86400e3);
      db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now(), u.id);
      audit(u.email, 'Inició sesión');
      reply.setCookie(COOKIE, token, { path: '/', httpOnly: true, sameSite: 'strict', secure: req.protocol === 'https', maxAge: SESSION_DAYS * 86400 });
      return { id: u.id, email: u.email, name: u.name };
    });
    admin.post('/logout', async (req, reply) => {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(req.cookies[COOKIE]));
      reply.clearCookie(COOKIE, { path: '/' });
      return { ok: true };
    });
    admin.get('/me', async req => ({ id: req.user.id, email: req.user.email, name: req.user.name }));
    admin.post('/password', async (req, reply) => {
      const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
      const next = String(req.body?.next || '');
      if (!verifyPassword(String(req.body?.current || ''), u.password_hash)) return reply.code(400).send({ error: 'La contraseña actual no es correcta.' });
      if (next.length < 10) return reply.code(400).send({ error: 'Usá al menos 10 caracteres.' });
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(next), u.id);
      db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(u.id, sha256(req.cookies[COOKIE]));
      audit(u.email, 'Cambió su contraseña');
      return { ok: true };
    });

    // ---------- Stats ----------
    admin.get('/stats', async req => {
      const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
      if (req.query.demo === '1') return demoStats(days);
      const today = Date.now();
      const from = dayOf(today - (days - 1) * 86400e3), prevFrom = dayOf(today - (2 * days - 1) * 86400e3);
      const totals = (a, b) => {
        const row = db.prepare(`SELECT COUNT(CASE WHEN type='pageview' THEN 1 END) views, COUNT(DISTINCT CASE WHEN type='pageview' THEN day || visitor END) visitors,
          COUNT(CASE WHEN type IN ('whatsapp_click', 'red_social_click') THEN 1 END) whatsapp, COUNT(CASE WHEN type='mapa_click' THEN 1 END) maps
          FROM events WHERE day >= ? AND day <= ?`).get(a, b);
        const leads = db.prepare('SELECT COUNT(*) n FROM leads WHERE substr(created_at,1,10) >= ? AND substr(created_at,1,10) <= ?').get(a, b).n;
        return { ...row, leads };
      };
      const byDay = new Map(db.prepare(`SELECT day, COUNT(*) views, COUNT(DISTINCT visitor) visitors FROM events WHERE type='pageview' AND day >= ? GROUP BY day`).all(from).map(r => [r.day, r]));
      const series = [];
      for (let i = days - 1; i >= 0; i--) {
        const d = dayOf(today - i * 86400e3);
        series.push({ day: d, views: byDay.get(d)?.views || 0, visitors: byDay.get(d)?.visitors || 0 });
      }
      // "whatsapp" cuenta los clics a WhatsApp y a las redes del club (Instagram, Facebook): por ahí llegan los mensajes
      const group = (col, ...types) => db.prepare(`SELECT ${col} name, COUNT(*) n FROM events WHERE type IN (${types.map(() => '?').join(', ')}) AND day >= ? AND ${col} != '' GROUP BY ${col} ORDER BY n DESC LIMIT 8`).all(...types, from);
      const postTitle = p => (p.startsWith('/blog/') ? db.prepare('SELECT title FROM posts WHERE slug = ?').get(p.slice(6))?.title : null);
      const label = rows => rows.map(r => ({ name: pages[r.name]?.label || (postTitle(r.name) ? `Blog: ${postTitle(r.name)}` : r.name), n: r.n }));
      return {
        days, series, current: totals(from, dayOf(today)), previous: totals(prevFrom, dayOf(today - days * 86400e3)),
        pages: label(group('path', 'pageview')), referrers: group('referrer', 'pageview'), devices: group('device', 'pageview'),
        clicksByPage: label(group('path', 'whatsapp_click', 'red_social_click')),
        motives: db.prepare(`SELECT interest name, COUNT(*) n FROM leads WHERE substr(created_at,1,10) >= ? AND interest != '' GROUP BY interest ORDER BY n DESC`).all(from),
      };
    });

    admin.get('/demo/overview', async () => ({ alerts: DEMO_ALERTS, leads: DEMO_LEADS }));

    admin.get('/alerts', async () => {
      const out = [];
      const add = (level, title, detail, link) => out.push({ level, title, detail, link });
      if (fellBack) add('critical', 'Los datos no se pueden guardar en el volumen', 'La carpeta de datos no tiene permisos de escritura. Contactos, notas y fotos se perderán con el próximo deploy.', '');
      else if (!persistent) add('critical', 'Falta el volumen persistente', 'Contactos, notas del blog y fotos subidas se perderán con el próximo deploy. Montá un volumen en /data desde Coolify.', '');
      const old = db.prepare(`SELECT COUNT(*) n FROM leads WHERE status = 'nuevo' AND created_at < ?`).get(new Date(Date.now() - 86400e3).toISOString()).n;
      if (old) add('serious', `${old} ${old === 1 ? 'contacto lleva' : 'contactos llevan'} más de 24 h sin respuesta`, 'Conviene responderlos hoy.', '#/contactos');
      const smtp = settings.get('smtp', {});
      if (!mail.configured()) add('warning', 'El correo no está configurado', 'No se envían avisos de nuevos contactos.', '#/correo');
      else if (smtp.lastError) add('serious', 'Falló el último envío de correo', smtp.lastError, '#/correo');
      const ig = instagram.config();
      if (!instagram.hasToken()) add('info', 'Instagram no está conectado', 'La sección de publicaciones no aparece en el sitio.', '#/redes');
      else if (ig.lastError) add('serious', 'Falló la conexión con Instagram', ig.lastError, '#/redes');
      else if (ig.expiresAt && ig.expiresAt - Date.now() < 7 * 86400e3) add('warning', 'El token de Instagram está por vencer', 'Renovalo para que no se corte la sección.', '#/redes');
      const yt = settings.get('youtube_cache', {});
      if (yt.lastError) add('warning', 'No se pudieron traer los videos de YouTube', yt.lastError, '#/redes');
      if (!site.social().whatsapp) add('info', 'Falta el WhatsApp de Secretaría', 'Sin WhatsApp, el formulario ofrece el chat de Instagram como respaldo.', '#/redes');
      if (site.general().noindex) add('warning', 'El sitio está oculto para Google', 'Activá la indexación cuando publiques en el dominio final.', '#/seo');
      const week = dayOf(Date.now() - 6 * 86400e3), prevWeek = dayOf(Date.now() - 13 * 86400e3);
      const v = db.prepare(`SELECT COUNT(CASE WHEN day >= ? THEN 1 END) cur, COUNT(CASE WHEN day < ? THEN 1 END) prev FROM events WHERE type='pageview' AND day >= ?`).get(week, week, prevWeek);
      if (v.prev >= 50 && v.cur < v.prev / 2) add('warning', 'Las visitas cayeron a menos de la mitad', `${v.cur} visitas esta semana contra ${v.prev} la anterior.`, '#/');
      return out;
    });

    // ---------- Contactos (CRM) ----------
    admin.get('/leads', async req => {
      const q = str(req.query.q, 80), status = str(req.query.status, 20), motive = str(req.query.motive, 40);
      const page = Math.max(1, Number(req.query.page) || 1), size = 25;
      const where = [], args = {};
      if (q) { where.push(`(name LIKE @q ESCAPE '\\' OR phone LIKE @q ESCAPE '\\' OR email LIKE @q ESCAPE '\\' OR message LIKE @q ESCAPE '\\')`); args.q = `%${q.replace(/[%_\\]/g, '\\$&')}%`; }
      if (LEAD_STATUSES.includes(status)) { where.push('status = @status'); args.status = status; }
      if (MOTIVOS.includes(motive)) { where.push('interest = @motive'); args.motive = motive; }
      const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const total = db.prepare(`SELECT COUNT(*) n FROM leads ${w}`).get(args).n;
      const items = db.prepare(`SELECT id, type, name, phone, email, interest, status, created_at FROM leads ${w} ORDER BY created_at DESC LIMIT ${size} OFFSET ${(page - 1) * size}`).all(args);
      const counts = db.prepare('SELECT status, COUNT(*) n FROM leads GROUP BY status').all();
      return { items, total, page, pages: Math.max(1, Math.ceil(total / size)), counts, statuses: LEAD_STATUSES, motives: MOTIVOS };
    });
    admin.get('/leads/export.csv', async (req, reply) => {
      const rows = db.prepare('SELECT id, status, name, email, phone, interest, message, created_at FROM leads ORDER BY created_at DESC').all();
      audit(req.user.email, 'Exportó contactos', `${rows.length} filas`);
      return reply.type('text/csv; charset=utf-8').header('Content-Disposition', 'attachment; filename="contactos-tala-rugby.csv"')
        .send(toCsv([['ID', 'Estado', 'Nombre', 'Email', 'Teléfono', 'Motivo', 'Mensaje', 'Fecha'], ...rows.map(r => Object.values(r))]));
    });
    const leadOr404 = (id, reply) => {
      const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(Number(id));
      if (!lead) reply.code(404).send({ error: 'Contacto no encontrado' });
      return lead;
    };
    admin.get('/leads/:id', async (req, reply) => {
      const lead = leadOr404(req.params.id, reply);
      if (!lead) return reply;
      return { ...lead, notes: db.prepare('SELECT author, body, created_at FROM lead_notes WHERE lead_id = ? ORDER BY created_at DESC').all(lead.id) };
    });
    admin.patch('/leads/:id', async (req, reply) => {
      const lead = leadOr404(req.params.id, reply);
      if (!lead) return reply;
      if (!LEAD_STATUSES.includes(req.body?.status)) return reply.code(400).send({ error: 'Estado inválido' });
      db.prepare('UPDATE leads SET status = ?, updated_at = ? WHERE id = ?').run(req.body.status, now(), lead.id);
      audit(req.user.email, 'Cambió el estado de un contacto', `#${lead.id}: ${req.body.status}`);
      return { ok: true };
    });
    admin.post('/leads/:id/notes', async (req, reply) => {
      const lead = leadOr404(req.params.id, reply);
      if (!lead) return reply;
      const body = str(req.body?.body, 2000);
      if (!body) return reply.code(400).send({ error: 'Escribí la nota.' });
      db.prepare('INSERT INTO lead_notes (lead_id, author, body, created_at) VALUES (?, ?, ?, ?)').run(lead.id, req.user.name, body, now());
      return { ok: true };
    });
    admin.delete('/leads/:id', async (req, reply) => {
      const lead = leadOr404(req.params.id, reply);
      if (!lead) return reply;
      db.prepare('DELETE FROM leads WHERE id = ?').run(lead.id);
      audit(req.user.email, 'Eliminó un contacto', `#${lead.id}`);
      return { ok: true };
    });

    // ---------- Preguntas frecuentes ----------
    admin.get('/faqs', async () => db.prepare('SELECT * FROM faqs ORDER BY position, id').all());
    const faqBody = (req, reply) => {
      const question = str(req.body?.question, 200), answer = str(req.body?.answer, 3000);
      if (question.length < 3 || answer.length < 3) { reply.code(400).send({ error: 'Completá la pregunta y la respuesta.' }); return null; }
      const topic = FAQ_TOPICS[req.body?.topic] ? req.body.topic : 'club';
      return { topic, question, answer, published: req.body?.published === false ? 0 : 1 };
    };
    admin.post('/faqs', async (req, reply) => {
      const f = faqBody(req, reply);
      if (!f) return reply;
      const pos = db.prepare('SELECT COALESCE(MAX(position), -1) + 1 p FROM faqs').get().p;
      const r = db.prepare('INSERT INTO faqs (topic, question, answer, position, published, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(f.topic, f.question, f.answer, pos, f.published, now());
      audit(req.user.email, 'Creó una pregunta frecuente', f.question);
      return { id: Number(r.lastInsertRowid) };
    });
    admin.put('/faqs/:id', async (req, reply) => {
      const f = faqBody(req, reply);
      if (!f) return reply;
      const r = db.prepare('UPDATE faqs SET topic = ?, question = ?, answer = ?, published = ?, updated_at = ? WHERE id = ?').run(f.topic, f.question, f.answer, f.published, now(), Number(req.params.id));
      if (!r.changes) return reply.code(404).send({ error: 'No encontrada' });
      audit(req.user.email, 'Editó una pregunta frecuente', f.question);
      return { ok: true };
    });
    admin.delete('/faqs/:id', async req => {
      db.prepare('DELETE FROM faqs WHERE id = ?').run(Number(req.params.id));
      audit(req.user.email, 'Eliminó una pregunta frecuente', `#${req.params.id}`);
      return { ok: true };
    });
    admin.post('/faqs/reorder', async (req, reply) => {
      if (!Array.isArray(req.body?.ids)) return reply.code(400).send({ error: 'Orden inválido' });
      const up = db.prepare('UPDATE faqs SET position = ? WHERE id = ?');
      req.body.ids.forEach((id, i) => up.run(i, Number(id)));
      return { ok: true };
    });

    // ---------- Imágenes ----------
    const imgOut = img => ({ src: srcOf(img), srcset: srcset(img), full: fullOf(img), width: img.width, height: img.height, alt: img.alt, uploaded: Boolean(img.uploaded) });
    admin.get('/media', async () => ({
      slots: media.slots().map(s => ({ key: s.key, label: s.label, hint: s.hint, custom: s.custom, img: s.img ? imgOut(s.img) : null, original: s.original ? imgOut(s.original) : null })),
      gallery: media.gallery().map(g => ({ id: g.id, category: g.category, caption: g.caption, published: Boolean(g.published), ...imgOut(g) })),
      categories: GALLERY_CATEGORIES,
    }));
    // Reads one image plus a few text fields from a multipart request.
    const readUpload = async req => {
      if (!req.isMultipart()) throw Object.assign(new Error('Formato no válido.'), { statusCode: 415 });
      const fields = {};
      let buffer = null;
      for await (const part of req.parts()) {
        if (part.type === 'file') {
          if (part.fieldname !== 'foto' || buffer) { part.file.resume(); continue; }
          buffer = await part.toBuffer();
        } else fields[part.fieldname] = part.value;
      }
      if (!buffer) throw Object.assign(new Error('Elegí una foto.'), { statusCode: 400 });
      return { buffer, fields };
    };
    admin.post('/media/slots/:key', async (req, reply) => {
      const key = req.params.key;
      if (!SLOTS[key]) return reply.code(404).send({ error: 'Esa foto no existe.' });
      if (!allow(`upload:${req.user.id}`, 40, 3600000)) return reply.code(429).send({ error: 'Demasiadas subidas. Esperá un rato.' });
      const { buffer, fields } = await readUpload(req);
      await media.setSlot(key, buffer, str(fields.alt, 200));
      audit(req.user.email, 'Cambió una foto del sitio', SLOTS[key].label);
      return { ok: true };
    });
    admin.put('/media/slots/:key', async (req, reply) => {
      const key = req.params.key;
      if (!SLOTS[key] || !media.slot(key).custom) return reply.code(404).send({ error: 'Esa foto no existe.' });
      const alt = str(req.body?.alt, 200);
      if (alt.length < 5) return reply.code(400).send({ error: 'Describí la foto en una frase (sirve para Google y lectores de pantalla).' });
      media.setSlotAlt(key, alt);
      return { ok: true };
    });
    admin.delete('/media/slots/:key', async (req, reply) => {
      if (!SLOTS[req.params.key]) return reply.code(404).send({ error: 'Esa foto no existe.' });
      media.resetSlot(req.params.key);
      audit(req.user.email, 'Volvió a la foto original', SLOTS[req.params.key].label);
      return { ok: true };
    });
    admin.post('/media/gallery', async (req, reply) => {
      if (!allow(`upload:${req.user.id}`, 40, 3600000)) return reply.code(429).send({ error: 'Demasiadas subidas. Esperá un rato.' });
      const { buffer, fields } = await readUpload(req);
      const category = GALLERY_CATEGORIES[fields.category] ? fields.category : 'club';
      const id = await media.addToGallery(buffer, { alt: str(fields.alt, 200), caption: str(fields.caption, 40), category });
      audit(req.user.email, 'Subió una foto a la galería', GALLERY_CATEGORIES[category]);
      return { id };
    });
    admin.put('/media/gallery/:id', async (req, reply) => {
      const alt = str(req.body?.alt, 200), category = req.body?.category;
      if (!GALLERY_CATEGORIES[category]) return reply.code(400).send({ error: 'Elegí una categoría.' });
      const r = db.prepare('UPDATE gallery SET alt = ?, caption = ?, category = ?, published = ? WHERE id = ?').run(alt, str(req.body?.caption, 40), category, req.body?.published === false ? 0 : 1, Number(req.params.id));
      if (!r.changes) return reply.code(404).send({ error: 'Foto no encontrada' });
      return { ok: true };
    });
    admin.post('/media/gallery/reorder', async (req, reply) => {
      if (!Array.isArray(req.body?.ids)) return reply.code(400).send({ error: 'Orden inválido' });
      const up = db.prepare('UPDATE gallery SET position = ? WHERE id = ?');
      req.body.ids.forEach((id, i) => up.run(i, Number(id)));
      return { ok: true };
    });
    admin.delete('/media/gallery/:id', async (req, reply) => {
      if (!media.removeFromGallery(Number(req.params.id))) return reply.code(404).send({ error: 'Foto no encontrada' });
      audit(req.user.email, 'Quitó una foto de la galería', `#${req.params.id}`);
      return { ok: true };
    });

    // ---------- Blog ----------
    const coverOut = p => {
      if (!p.cover_base) return null;
      const img = { base: p.cover_base, uploaded: p.cover_uploaded, widths: JSON.parse(p.cover_widths || '[]'), width: p.cover_w, height: p.cover_h };
      return img.widths.length ? { src: srcOf(img), srcset: srcset(img), uploaded: Boolean(img.uploaded), base: img.uploaded ? '' : img.base } : null;
    };
    const postOut = p => ({ id: p.id, slug: p.slug, title: p.title, excerpt: p.excerpt, body: p.body, category: p.category, date: p.date, published: Boolean(p.published), updated_at: p.updated_at, url: postUrl(p.slug), cover: coverOut(p) });
    const postOr404 = (id, reply) => {
      const p = db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(id));
      if (!p) reply.code(404).send({ error: 'Nota no encontrada' });
      return p;
    };
    // Fotos del sitio que se pueden usar de portada sin subir nada (las de scripts/images.mjs).
    const sitePhotos = () => Object.keys(manifest).sort().map(name => ({ name, src: srcOf(media.fromManifest(name)) }));
    admin.get('/posts', async () => ({
      items: db.prepare('SELECT * FROM posts ORDER BY date DESC, id DESC').all().map(p => { const o = postOut(p); delete o.body; return o; }),
      categories: POST_CATEGORIES,
    }));
    admin.get('/posts/photos', async () => sitePhotos());
    admin.get('/posts/:id', async (req, reply) => {
      const p = postOr404(req.params.id, reply);
      if (!p) return reply;
      return { ...postOut(p), categories: POST_CATEGORIES };
    });
    const postBody = (req, reply, id = 0) => {
      const b = req.body || {};
      const title = str(b.title, 140), excerpt = str(b.excerpt, 320), body = str(b.body, 30000);
      const slug = str(b.slug, 80) ? slugify(b.slug) : slugify(title);
      const date = str(b.date, 10) || dayOf();
      const fail = msg => { reply.code(400).send({ error: msg }); return null; };
      if (title.length < 3) return fail('Escribí el título de la nota.');
      if (excerpt.length < 10) return fail('Escribí una bajada de al menos una frase: es lo que se ve en la tarjeta y en Google.');
      if (body.length < 20) return fail('Escribí el texto de la nota.');
      if (!POST_CATEGORIES[b.category]) return fail('Elegí una categoría.');
      if (!isDay(date)) return fail('Revisá la fecha.');
      if (!SLUG.test(slug)) return fail('La dirección de la nota solo puede tener letras, números y guiones.');
      if (db.prepare('SELECT 1 FROM posts WHERE slug = ? AND id != ?').get(slug, id)) return fail('Ya hay otra nota con esa dirección: cambiá el título o la dirección.');
      return { title, excerpt, body, slug, date, category: b.category, published: b.published === false ? 0 : 1 };
    };
    admin.post('/posts', async (req, reply) => {
      const p = postBody(req, reply);
      if (!p) return reply;
      const t = now();
      const r = db.prepare(`INSERT INTO posts (slug, title, excerpt, body, category, date, published, created_at, updated_at)
        VALUES (@slug, @title, @excerpt, @body, @category, @date, @published, @t, @t)`).run({ ...p, t });
      audit(req.user.email, 'Creó una nota del blog', p.title);
      return { id: Number(r.lastInsertRowid), url: postUrl(p.slug) };
    });
    admin.put('/posts/:id', async (req, reply) => {
      const cur = postOr404(req.params.id, reply);
      if (!cur) return reply;
      const p = postBody(req, reply, cur.id);
      if (!p) return reply;
      db.prepare(`UPDATE posts SET slug = @slug, title = @title, excerpt = @excerpt, body = @body, category = @category, date = @date, published = @published, updated_at = @t WHERE id = @id`)
        .run({ ...p, t: now(), id: cur.id });
      audit(req.user.email, 'Editó una nota del blog', p.title);
      return { ok: true, url: postUrl(p.slug) };
    });
    admin.patch('/posts/:id', async (req, reply) => {
      const cur = postOr404(req.params.id, reply);
      if (!cur) return reply;
      db.prepare('UPDATE posts SET published = ?, updated_at = ? WHERE id = ?').run(req.body?.published ? 1 : 0, now(), cur.id);
      audit(req.user.email, req.body?.published ? 'Publicó una nota del blog' : 'Ocultó una nota del blog', cur.title);
      return { ok: true };
    });
    const clearCover = p => {
      if (p.cover_uploaded) media.discard({ base: p.cover_base, uploaded: 1, widths: JSON.parse(p.cover_widths || '[]') });
    };
    admin.delete('/posts/:id', async (req, reply) => {
      const cur = postOr404(req.params.id, reply);
      if (!cur) return reply;
      clearCover(cur);
      db.prepare('DELETE FROM posts WHERE id = ?').run(cur.id);
      audit(req.user.email, 'Eliminó una nota del blog', cur.title);
      return { ok: true };
    });
    const setCover = (id, img) => db.prepare('UPDATE posts SET cover_base = ?, cover_uploaded = ?, cover_widths = ?, cover_w = ?, cover_h = ?, updated_at = ? WHERE id = ?')
      .run(img?.base || '', img?.uploaded ? 1 : 0, JSON.stringify(img?.widths || []), img?.width || 0, img?.height || 0, now(), id);
    admin.post('/posts/:id/cover', async (req, reply) => {
      const cur = postOr404(req.params.id, reply);
      if (!cur) return reply;
      if (!allow(`upload:${req.user.id}`, 40, 3600000)) return reply.code(429).send({ error: 'Demasiadas subidas. Esperá un rato.' });
      const { buffer } = await readUpload(req);
      const img = await media.saveCover(buffer);
      clearCover(cur);
      setCover(cur.id, img);
      audit(req.user.email, 'Cambió la portada de una nota', cur.title);
      return { ok: true };
    });
    admin.put('/posts/:id/cover', async (req, reply) => {
      const cur = postOr404(req.params.id, reply);
      if (!cur) return reply;
      const img = media.fromManifest(str(req.body?.photo, 80));
      if (!img) return reply.code(400).send({ error: 'Esa foto no existe.' });
      clearCover(cur);
      setCover(cur.id, img);
      return { ok: true };
    });
    admin.delete('/posts/:id/cover', async (req, reply) => {
      const cur = postOr404(req.params.id, reply);
      if (!cur) return reply;
      clearCover(cur);
      setCover(cur.id, null);
      return { ok: true };
    });

    // ---------- Redes sociales ----------
    const socialOut = () => {
      const c = instagram.config(), igCache = settings.get('instagram_cache', { posts: [] }), yt = settings.get('youtube_cache', { videos: [] });
      return {
        values: site.social(), networks: SOCIAL_NETWORKS.map(n => ({ key: n.key, label: n.label })),
        instagram: { connected: instagram.hasToken(), expiresAt: c.expiresAt || null, lastError: c.lastError || '', fetchedAt: igCache.fetchedAt || '', posts: igCache.posts || [] },
        youtube: { channelId: youtubeChannelId(site.social().youtube), lastError: yt.lastError || '', fetchedAt: yt.fetchedAt || '', videos: yt.videos || [] },
      };
    };
    admin.get('/social', async () => socialOut());
    admin.put('/social', async (req, reply) => {
      const b = req.body || {};
      const out = {};
      for (const n of SOCIAL_NETWORKS) {
        const v = str(b[n.key], 300);
        if (!v) { out[n.key] = ''; continue; }
        let host = '';
        try { const u = new URL(v); if (u.protocol === 'https:') host = u.hostname.replace(/^www\.|^m\./, ''); } catch { /* no es una URL */ }
        if (!n.host.test(host)) return reply.code(400).send({ error: `Revisá el enlace de ${n.label}: tiene que ser la dirección completa del perfil (https://…).` });
        out[n.key] = v;
      }
      const wa = str(b.whatsapp, 30).replace(/\D/g, '');
      if (wa && (wa.length < 10 || wa.length > 15)) return reply.code(400).send({ error: 'Revisá el WhatsApp: con código de país y de área, sin el 0 ni el 15 (por ejemplo 5493543123456).' });
      out.whatsapp = wa;
      const before = site.social().youtube;
      settings.set('social', out);
      audit(req.user.email, 'Cambió las redes sociales');
      if (out.youtube !== before) await syncYouTube().catch(() => {});
      return socialOut();
    });
    admin.post('/youtube/sync', async (req, reply) => {
      if (!youtubeChannelId(site.social().youtube)) return reply.code(400).send({ error: 'Cargá primero el enlace del canal (https://www.youtube.com/channel/UC…).' });
      try {
        const { videos } = await syncYouTube();
        return { ok: true, count: videos.length };
      } catch (err) {
        return reply.code(502).send({ error: `No se pudieron traer los videos: ${err.message}` });
      }
    });

    // ---------- SEO + general ----------
    admin.get('/seo', async () => {
      const seo = settings.get('seo', {});
      return {
        general: site.general(),
        pages: Object.entries(pages).map(([route, p]) => ({ route, label: p.label, defaults: site.defaults(p.file), ...(seo[route] || {}) })),
      };
    });
    admin.put('/seo/page', async (req, reply) => {
      const route = str(req.body?.route, 120);
      if (!pages[route]) return reply.code(404).send({ error: 'Página desconocida' });
      const image = str(req.body?.image, 300);
      if (image && !/^(https:\/\/|\/[^/])/.test(image)) return reply.code(400).send({ error: 'La imagen tiene que ser una URL https o una ruta del sitio.' });
      const seo = settings.get('seo', {});
      settings.set('seo', { ...seo, [route]: { title: str(req.body?.title, 70), description: str(req.body?.description, 170), image, noindex: Boolean(req.body?.noindex) } });
      audit(req.user.email, 'Editó el SEO de una página', route);
      return { ok: true };
    });
    admin.put('/general', async (req, reply) => {
      const b = req.body || {};
      const siteUrl = str(b.siteUrl, 150).replace(/\/$/, '');
      if (siteUrl && !/^https:\/\/[\w.-]+$/.test(siteUrl)) return reply.code(400).send({ error: 'La URL tiene que ser del tipo https://dominio.com' });
      const link = str(b.announcement?.link, 300);
      if (link && !/^(https:\/\/|\/[^/])/.test(link)) return reply.code(400).send({ error: 'El enlace del aviso tiene que empezar con https:// o /' });
      settings.set('general', { siteUrl, noindex: Boolean(b.noindex), announcement: { active: Boolean(b.announcement?.active), text: str(b.announcement?.text, 180), link } });
      audit(req.user.email, 'Cambió los ajustes generales');
      return { ok: true };
    });

    // ---------- Correo ----------
    admin.get('/smtp', async () => {
      const c = settings.get('smtp', {});
      return { host: c.host || '', port: c.port || 587, user: c.user || '', from: c.from || '', notifyTo: c.notifyTo || '', hasPassword: Boolean(c.password), lastError: c.lastError || '', lastErrorAt: c.lastErrorAt || '' };
    });
    admin.put('/smtp', async (req, reply) => {
      const b = req.body || {}, cur = settings.get('smtp', {});
      const port = Number(b.port);
      if (b.host && !/^[\w.-]+$/.test(b.host)) return reply.code(400).send({ error: 'Revisá el servidor.' });
      if (b.host && !(port > 0 && port < 65536)) return reply.code(400).send({ error: 'Revisá el puerto.' });
      const notifyTo = str(b.notifyTo, 150);
      if (notifyTo && !isEmail(notifyTo)) return reply.code(400).send({ error: 'Revisá el email que recibe los avisos.' });
      // An empty password field means "keep the saved one"; secrets never travel back to the browser.
      settings.set('smtp', { host: str(b.host, 150), port, user: str(b.user, 150), from: str(b.from, 150), notifyTo, password: b.password ? encrypt(secret, String(b.password).slice(0, 500)) : cur.password || '' });
      audit(req.user.email, 'Cambió la configuración de correo');
      return { ok: true };
    });
    admin.post('/smtp/test', async (req, reply) => {
      const to = str(req.body?.to, 150);
      if (!isEmail(to)) return reply.code(400).send({ error: 'Escribí un email válido.' });
      if (!allow(`smtp:${req.user.id}`, 10, 600000)) return reply.code(429).send({ error: 'Demasiadas pruebas. Esperá unos minutos.' });
      try {
        await mail.send({ to, subject: 'Prueba de correo de Tala Rugby Club', text: 'Si leés esto, el correo del panel de Tala Rugby Club funciona.' });
        settings.set('smtp', { ...settings.get('smtp', {}), lastError: '' });
        return { ok: true };
      } catch (err) {
        settings.set('smtp', { ...settings.get('smtp', {}), lastError: err.message, lastErrorAt: now() });
        return reply.code(502).send({ error: `No se pudo enviar: ${err.message}` });
      }
    });

    // ---------- Instagram ----------
    admin.get('/instagram', async () => {
      const c = instagram.config(), cache = settings.get('instagram_cache', { posts: [] });
      return { connected: instagram.hasToken(), expiresAt: c.expiresAt || null, lastError: c.lastError || '', fetchedAt: cache.fetchedAt || '', posts: cache.posts || [] };
    });
    admin.put('/instagram', async (req, reply) => {
      const token = str(req.body?.token, 800);
      if (!token) {
        settings.set('instagram', {});
        settings.set('instagram_cache', { posts: [] });
        audit(req.user.email, 'Desconectó Instagram');
        return { ok: true, connected: false };
      }
      settings.set('instagram', { token: encrypt(secret, token), expiresAt: Date.now() + 60 * 86400e3 });
      audit(req.user.email, 'Conectó Instagram');
      try {
        const { posts } = await instagram.sync();
        return { ok: true, connected: true, count: posts.length };
      } catch (err) {
        return reply.code(502).send({ error: `Instagram rechazó la conexión: ${err.message}` });
      }
    });
    admin.post('/instagram/sync', async (req, reply) => {
      try {
        const { posts } = await instagram.sync();
        return { ok: true, count: posts.length };
      } catch (err) {
        return reply.code(502).send({ error: `No se pudo actualizar: ${err.message}` });
      }
    });

    // ---------- Usuarios, actividad, respaldo ----------
    admin.get('/users', async () => db.prepare('SELECT id, email, name, last_login_at, created_at FROM users ORDER BY id').all());
    admin.post('/users', async (req, reply) => {
      const email = str(req.body?.email, 150).toLowerCase(), name = str(req.body?.name, 80), password = String(req.body?.password || '');
      if (!isEmail(email) || !name) return reply.code(400).send({ error: 'Completá nombre y email.' });
      if (password.length < 10) return reply.code(400).send({ error: 'La contraseña tiene que tener al menos 10 caracteres.' });
      if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return reply.code(400).send({ error: 'Ya existe un usuario con ese email.' });
      db.prepare('INSERT INTO users (email, name, password_hash, created_at) VALUES (?, ?, ?, ?)').run(email, name, hashPassword(password), now());
      audit(req.user.email, 'Creó un usuario', email);
      return { ok: true };
    });
    admin.delete('/users/:id', async (req, reply) => {
      if (Number(req.params.id) === req.user.id) return reply.code(400).send({ error: 'No podés eliminar tu propio usuario.' });
      db.prepare('DELETE FROM users WHERE id = ?').run(Number(req.params.id));
      audit(req.user.email, 'Eliminó un usuario', `#${req.params.id}`);
      return { ok: true };
    });
    admin.get('/audit', async () => db.prepare('SELECT at, actor, action, detail FROM audit ORDER BY id DESC LIMIT 100').all());
    admin.get('/backup', async (req, reply) => {
      const file = path.join(dataDir, `backup-${crypto.randomUUID()}.db`);
      db.exec(`VACUUM INTO '${file}'`);
      audit(req.user.email, 'Descargó un respaldo');
      const stream = fs.createReadStream(file);
      stream.on('close', () => fs.rmSync(file, { force: true }));
      return reply.type('application/octet-stream').header('Content-Disposition', `attachment; filename="tala-rugby-${dayOf()}.db"`).send(stream);
    });
  }, { prefix: '/api/admin' });

  // Old analytics entries are not useful forever; keep roughly 13 months.
  const purge = () => db.prepare('DELETE FROM events WHERE day < ?').run(dayOf(Date.now() - 400 * 86400e3));
  purge();
  const purgeTimer = setInterval(purge, 86400e3);
  purgeTimer.unref();
  app.addHook('onClose', async () => clearInterval(purgeTimer));

  return app;
}

const hashDummy = hashPassword(crypto.randomBytes(16).toString('hex'));
