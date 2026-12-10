import fs from 'node:fs';
import { buildApp } from './app.js';
import { resolveDataDir } from './db.js';

const wanted = process.env.DATA_DIR || '/data';
const { dir, fellBack } = resolveDataDir(wanted);

// In the container, data only survives a deploy if /data is a mounted volume.
let persistent = true;
if (wanted === '/data') {
  try { persistent = fs.readFileSync('/proc/mounts', 'utf8').split('\n').some(l => l.split(' ')[1] === '/data'); } catch { persistent = false; }
}

const app = await buildApp({ dataDir: dir, fellBack, persistent, logger: { level: process.env.LOG_LEVEL || 'warn' } });
await app.listen({ port: Number(process.env.PORT) || 80, host: '0.0.0.0' });
console.log(`Tala Rugby Club escuchando en ${process.env.PORT || 80}, datos en ${dir}`);

// Instagram y YouTube se actualizan al arrancar y cada hora.
const syncSocial = () => {
  if (app.instagram.hasToken()) app.instagram.sync().catch(() => {});
  app.syncYouTube().catch(() => {});
};
syncSocial();
setInterval(syncSocial, 3600e3).unref();

for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => app.close().then(() => process.exit(0)));
