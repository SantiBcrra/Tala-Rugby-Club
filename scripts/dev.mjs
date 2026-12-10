// Desarrollo con el panel: compila el sitio (y lo recompila al guardar) y levanta el servidor en
// http://127.0.0.1:5208 con datos locales en .data/. Panel: /admin/ (root@tala.local / root1234).
// Para diseñar sin servidor: npm run dev:site (Vite en el 5209).
import { spawn, spawnSync } from 'node:child_process';

const env = {
  ...process.env,
  DATA_DIR: '.data',
  ADMIN_EMAIL: 'root@tala.local',
  ADMIN_PASSWORD: 'root1234',
  PORT: '5208',
};
const run = (cmd, args) => spawnSync(cmd, args, { stdio: 'inherit', env });

if (run('npx', ['vite', 'build', '--logLevel', 'warn']).status) process.exit(1);

const children = [
  spawn('npx', ['vite', 'build', '--watch', '--logLevel', 'warn'], { stdio: 'inherit', env }),
  spawn('node', ['--watch', 'server/index.js'], { stdio: 'inherit', env }),
];
const stop = () => { children.forEach((c) => c.kill('SIGTERM')); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
children.forEach((c) => c.on('exit', (code) => { if (code) stop(); }));
