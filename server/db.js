// SQLite storage plus the small crypto helpers everything else relies on.
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// Temas y preguntas iniciales: los mismos de content/faqs.mjs (los usa también el build sin servidor).
// En las respuestas: línea en blanco = párrafo, "- " = viñeta, **texto** = negrita, [texto](https://…, /ruta o tel:…) = enlace.
import { FAQ_GROUPS, faqs as FAQ_SEED } from '../content/faqs.mjs';
export const FAQ_TOPICS = FAQ_GROUPS;

export const GALLERY_CATEGORIES = { rugby: 'Rugby', hockey: 'Hockey', club: 'Club' };
export { CATEGORIES as POST_CATEGORIES } from '../content/posts.mjs';

// Resolves a writable data directory. The site must stay up even if the volume is misconfigured,
// so it falls back to a temp folder and the panel raises an alert.
export function resolveDataDir(wanted) {
  wanted = path.resolve(wanted); // DATA_DIR=.data in development: the media folder is served and needs an absolute path
  try {
    fs.mkdirSync(path.join(wanted, 'media'), { recursive: true });
    fs.accessSync(wanted, fs.constants.W_OK);
    return { dir: wanted, fellBack: false };
  } catch {
    const dir = path.join(process.env.TMPDIR || '/tmp', 'tala-rugby-data');
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    return { dir, fellBack: true };
  }
}

export function openDb(dir, { gallerySeed = [], postSeed = [] } = {}) {
  const db = new DatabaseSync(path.join(dir, 'tala.db'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL,
      password_hash TEXT NOT NULL, created_at TEXT NOT NULL, last_login_at TEXT);
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY, type TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '',
      interest TEXT NOT NULL DEFAULT '', message TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'nuevo', page TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS leads_created ON leads(created_at);
    CREATE TABLE IF NOT EXISTS lead_notes (
      id INTEGER PRIMARY KEY, lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      author TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY, day TEXT NOT NULL, type TEXT NOT NULL, path TEXT NOT NULL, visitor TEXT NOT NULL,
      referrer TEXT NOT NULL DEFAULT '', device TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT '');
    CREATE INDEX IF NOT EXISTS events_day ON events(day, type);
    CREATE TABLE IF NOT EXISTS faqs (
      id INTEGER PRIMARY KEY, topic TEXT NOT NULL DEFAULT 'club', question TEXT NOT NULL, answer TEXT NOT NULL, position INTEGER NOT NULL,
      published INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, at TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '');

    -- Blog: notas con portada (una foto del sitio o una subida desde el panel). date = 'AAAA-MM-DD'.
    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, excerpt TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'club', date TEXT NOT NULL, published INTEGER NOT NULL DEFAULT 1,
      cover_base TEXT NOT NULL DEFAULT '', cover_uploaded INTEGER NOT NULL DEFAULT 0, cover_widths TEXT NOT NULL DEFAULT '[]',
      cover_w INTEGER NOT NULL DEFAULT 0, cover_h INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS posts_date ON posts(published, date);

    -- Imágenes: reemplazos de las fotos fijas del sitio y la galería del home.
    CREATE TABLE IF NOT EXISTS media_slots (
      slot TEXT PRIMARY KEY, base TEXT NOT NULL, widths TEXT NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL,
      alt TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS gallery (
      id INTEGER PRIMARY KEY, base TEXT NOT NULL, uploaded INTEGER NOT NULL DEFAULT 0, widths TEXT NOT NULL,
      width INTEGER NOT NULL, height INTEGER NOT NULL, alt TEXT NOT NULL DEFAULT '', caption TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT 'club',
      position INTEGER NOT NULL, published INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
  `);
  if (db.prepare('SELECT COUNT(*) n FROM faqs').get().n === 0) {
    const add = db.prepare('INSERT INTO faqs (topic, question, answer, position, updated_at) VALUES (?, ?, ?, ?, ?)');
    FAQ_SEED.forEach((f, i) => add.run(f.topic, f.question, f.answer, i, now()));
  }
  if (db.prepare('SELECT COUNT(*) n FROM gallery').get().n === 0 && gallerySeed.length) {
    const add = db.prepare('INSERT INTO gallery (base, uploaded, widths, width, height, alt, caption, category, position, created_at) VALUES (?, 0, ?, ?, ?, ?, ?, ?, ?, ?)');
    gallerySeed.forEach((g, i) => add.run(g.base, JSON.stringify(g.widths), g.width, g.height, g.alt, g.caption || '', g.category, i, now()));
  }
  if (db.prepare('SELECT COUNT(*) n FROM posts').get().n === 0 && postSeed.length) {
    const add = db.prepare(`INSERT INTO posts (slug, title, excerpt, body, category, date, published, cover_base, cover_uploaded, cover_widths, cover_w, cover_h, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?, 0, ?, ?, ?, ?, ?)`);
    postSeed.forEach((p) => add.run(p.slug, p.title, p.excerpt, p.body, p.category, p.date, p.cover || '', JSON.stringify(p.widths || []), p.width || 0, p.height || 0, now(), now()));
  }
  return db;
}

export const now = () => new Date().toISOString();
// Stats follow the club's own calendar (Argentina, UTC-3).
export const dayOf = (ms = Date.now()) => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10);
export const periodOf = (ms = Date.now()) => dayOf(ms).slice(0, 7);

export function makeSettings(db) {
  const cache = new Map();
  return {
    get(key, fallback = {}) {
      if (cache.has(key)) return cache.get(key);
      const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
      const value = row ? JSON.parse(row.value) : fallback;
      cache.set(key, value);
      return value;
    },
    set(key, value) {
      db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(value));
      cache.set(key, value);
    },
  };
}

// Encryption key lives next to the data unless APP_SECRET is provided, so a deploy never fails for lack of it.
export function loadSecret(dir) {
  if (process.env.APP_SECRET) return crypto.createHash('sha256').update(process.env.APP_SECRET).digest();
  const file = path.join(dir, '.secret');
  if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
  return Buffer.from(fs.readFileSync(file, 'utf8').trim(), 'hex');
}

export function encrypt(key, text) {
  if (!text) return '';
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), data].map(b => b.toString('base64')).join('.');
}

export function decrypt(key, blob) {
  if (!blob) return '';
  try {
    const [iv, tag, data] = blob.split('.').map(p => Buffer.from(p, 'base64'));
    const d = crypto.createDecipheriv('aes-256-gcm', key, iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(data), d.final()]).toString('utf8');
  } catch {
    return '';
  }
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const candidate = crypto.scryptSync(password, Buffer.from(salt, 'hex'), 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return crypto.timingSafeEqual(candidate, Buffer.from(hash, 'hex'));
}

export const sha256 = text => crypto.createHash('sha256').update(text).digest('hex');
