// Outgoing connections: SMTP mail, the Instagram API and the YouTube channel feed.
import nodemailer from 'nodemailer';
import { encrypt, decrypt, now } from './db.js';

export function makeMail({ settings, secret, log }) {
  const config = () => settings.get('smtp', {});
  const transport = c => nodemailer.createTransport({
    host: c.host,
    port: Number(c.port) || 587,
    secure: Number(c.port) === 465,
    auth: c.user ? { user: c.user, pass: decrypt(secret, c.password) } : undefined,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  const configured = () => Boolean(config().host && config().from);

  async function send(message) {
    const c = config();
    if (!configured()) throw new Error('El correo no está configurado.');
    await transport(c).sendMail({ from: c.from, ...message });
  }

  // A lead must be saved even when mail fails, so this never throws; the panel shows the last error.
  async function notifyLead(lead) {
    const c = config();
    if (!configured() || !c.notifyTo) return;
    const lines = [
      `Nombre: ${lead.name}`, lead.email && `Email: ${lead.email}`, lead.phone && `Teléfono: ${lead.phone}`,
      lead.interest && `Motivo: ${lead.interest}`, lead.message && `\n${lead.message}`,
    ].filter(Boolean);
    try {
      await send({
        to: c.notifyTo,
        subject: `Web Tala Rugby Club: ${lead.interest || 'Consulta'} — ${lead.name}`,
        text: `${lines.join('\n')}\n\nRespondé este email para contestarle a ${lead.name}.\nVer en el panel: ${settings.get('general', {}).siteUrl || ''}/admin/#/contactos/${lead.id}`,
        replyTo: lead.email ? { name: lead.name, address: lead.email } : undefined,
      });
      settings.set('smtp', { ...settings.get('smtp', {}), lastError: '' });
    } catch (err) {
      log.warn({ err: err.message }, 'lead notification failed');
      settings.set('smtp', { ...settings.get('smtp', {}), lastError: err.message, lastErrorAt: now() });
    }
  }

  return { configured, send, notifyLead };
}

const FIELDS = 'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp';
const DAY = 86400e3;

export function makeInstagram({ settings, secret, log, baseUrl = process.env.INSTAGRAM_API || 'https://graph.instagram.com' }) {
  const config = () => settings.get('instagram', {});
  const token = () => decrypt(secret, config().token);
  const call = async (path, params) => {
    const url = `${baseUrl}${path}?${new URLSearchParams(params)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    const body = await res.json().catch(() => ({}));
    // Meta's error text never includes the token; the URL does, so it is never logged.
    if (!res.ok) throw new Error(body.error?.message || `Instagram respondió ${res.status}`);
    return body;
  };

  async function refreshTokenIfNeeded() {
    const c = config();
    const left = c.expiresAt ? c.expiresAt - Date.now() : Infinity;
    if (left > 15 * DAY) return;
    const r = await call('/refresh_access_token', { grant_type: 'ig_refresh_token', access_token: token() });
    settings.set('instagram', { ...config(), token: encrypt(secret, r.access_token), expiresAt: Date.now() + (r.expires_in || 5184000) * 1000 });
  }

  async function sync() {
    if (!token()) return { posts: [] };
    try {
      await refreshTokenIfNeeded();
      const r = await call('/me/media', { fields: FIELDS, limit: 16, access_token: token() });
      const posts = (r.data || []).map(p => ({
        id: p.id, caption: p.caption || '', media_type: p.media_type, media_product_type: p.media_product_type,
        media_url: p.media_url, thumbnail_url: p.thumbnail_url, permalink: p.permalink, timestamp: p.timestamp,
      }));
      settings.set('instagram_cache', { posts, fetchedAt: now() });
      settings.set('instagram', { ...config(), lastError: '' });
      return { posts };
    } catch (err) {
      settings.set('instagram', { ...config(), lastError: err.message, lastErrorAt: now() });
      log.warn({ err: err.message }, 'instagram sync failed');
      throw err;
    }
  }

  return { sync, config, hasToken: () => Boolean(token()) };
}

// YouTube (TRC Play): el feed público del canal, sin clave ni token. Solo hace falta el ID del canal (UC…).
export const youtubeChannelId = (url) => (String(url || '').match(/(?:channel\/|^)(UC[\w-]{22})/) || [])[1] || '';

export function makeYouTube({ settings, log, baseUrl = process.env.YOUTUBE_FEED || 'https://www.youtube.com/feeds/videos.xml' }) {
  const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  async function sync(channelId) {
    if (!channelId) { settings.set('youtube_cache', { videos: [] }); return { videos: [] }; }
    try {
      const res = await fetch(`${baseUrl}?channel_id=${encodeURIComponent(channelId)}`, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(res.status === 404 ? 'No existe un canal con ese ID.' : `YouTube respondió ${res.status}`);
      const xml = await res.text();
      const videos = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 6).map(([, e]) => ({
        id: (e.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/) || [])[1],
        title: decode((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || ''),
        published: (e.match(/<published>([^<]+)<\/published>/) || [])[1] || '',
      })).filter((v) => v.id);
      settings.set('youtube_cache', { videos, fetchedAt: now(), channelId, lastError: '' });
      return { videos };
    } catch (err) {
      settings.set('youtube_cache', { ...settings.get('youtube_cache', { videos: [] }), lastError: err.message, lastErrorAt: now() });
      log.warn({ err: err.message }, 'youtube sync failed');
      throw err;
    }
  }
  return { sync };
}
