// Example data for presenting the panel. Generated on request and never stored,
// so it can't mix with real stats. Stable within a day, so reloading doesn't change the numbers.
import { dayOf } from './db.js';

function wave(i, seed) {
  const x = Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function dailyViews(ms, i) {
  const weekday = new Date(ms).getUTCDay();
  const rhythm = [1.25, 0.8, 0.85, 0.9, 0.95, 1.05, 1.35][weekday]; // los fines de semana hay partidos
  return Math.round((38 + (90 - i) * 0.25) * rhythm * (0.82 + wave(i, 1) * 0.36));
}

// Splits a total across names by weight; the rounding remainder goes to the first one so the parts add up.
function split(total, weights) {
  const sum = Object.values(weights).reduce((a, b) => a + b, 0);
  const rows = Object.entries(weights).map(([name, w]) => ({ name, n: Math.floor(total * w / sum) }));
  rows[0].n += total - rows.reduce((a, r) => a + r.n, 0);
  return rows.sort((a, b) => b.n - a.n);
}

export function demoStats(days, today = Date.now()) {
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const ms = today - i * 86400e3;
    const views = dailyViews(ms, i);
    series.push({ day: dayOf(ms), views, visitors: Math.round(views * (0.66 + wave(i, 2) * 0.1)) });
  }
  const views = series.reduce((a, s) => a + s.views, 0);
  const visitors = series.reduce((a, s) => a + s.visitors, 0);
  const current = { views, visitors, whatsapp: Math.round(views * 0.07), maps: Math.round(views * 0.03), leads: Math.max(3, Math.round(views * 0.012)) };
  const previous = { views: Math.round(views * 0.86), visitors: Math.round(visitors * 0.88), whatsapp: Math.round(current.whatsapp * 0.74), maps: Math.round(current.maps * 0.93), leads: Math.max(2, Math.round(current.leads * 0.7)) };
  return {
    days, series, current, previous, demo: true,
    pages: split(views, { Inicio: 48, Deportes: 14, Blog: 11, Contacto: 10, 'El club': 9, 'Preguntas frecuentes': 8 }),
    referrers: split(Math.round(views * 0.46), { 'instagram.com': 52, 'google.com': 34, 'youtube.com': 6, 'facebook.com': 5, 'maps.google.com': 3 }),
    devices: split(views, { Celular: 76, Computadora: 21, Tablet: 3 }),
    clicksByPage: split(current.whatsapp, { Contacto: 46, Inicio: 34, Deportes: 12, 'Preguntas frecuentes': 8 }),
    motives: split(current.leads, { 'Infantiles y juveniles': 30, Rugby: 24, Hockey: 22, 'Hacerme socio / cuota social': 12, 'Empresas y sponsors': 7, 'Otra consulta': 5 }),
  };
}

export const DEMO_ALERTS = [
  { level: 'serious', title: '2 contactos llevan más de 24 h sin respuesta', detail: 'Conviene responderlos hoy.', link: '' },
  { level: 'warning', title: 'No se pudieron traer los videos de YouTube', detail: 'Ejemplo de alerta automática del panel.', link: '' },
  { level: 'info', title: 'Instagram no está conectado', detail: 'Ejemplo de alerta automática del panel.', link: '' },
];

// Fictional people: never real contact data on a shared screen.
export const DEMO_LEADS = {
  total: 4,
  items: [
    { name: 'Sofía Ejemplo', email: 'sofia@ejemplo.com', interest: 'Hockey', status: 'nuevo', hours: 3 },
    { name: 'Martín Ejemplo', email: 'martin@ejemplo.com', interest: 'Infantiles y juveniles', status: 'nuevo', hours: 9 },
    { name: 'Laura Ejemplo', email: 'laura@ejemplo.com', interest: 'Empresas y sponsors', status: 'nuevo', hours: 27 },
    { name: 'Diego Ejemplo', email: 'diego@ejemplo.com', interest: 'Rugby', status: 'nuevo', hours: 31 },
  ],
};
