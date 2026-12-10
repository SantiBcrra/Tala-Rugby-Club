// Panel de Tala Rugby Club. Vanilla JS. Everything from the API goes through text nodes:
// contacts and posts are typed by people, so nothing here ever builds HTML from a string.
const $app = document.getElementById('app');
const LOGO = '/logo-tala-320.webp';

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked' || k === 'disabled' || k === 'required' || k === 'hidden' || k === 'selected' || k === 'multiple') el[k] = Boolean(v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}

const ICONS = {
  home: 'M3 11 12 3l9 8v10h-6v-6H9v6H3z', users: 'M16 20v-2a4 4 0 0 0-8 0v2M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  help: 'M9 9a3 3 0 1 1 4 2.8c-.7.3-1 .8-1 1.7M12 17h.01M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM21 21l-4.3-4.3', ig: 'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM17.5 6.5h.01',
  mail: 'M3 6h18v12H3zM3 7l9 7 9-7', cog: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 12l2-1-2-4-2 1-2-1V5h-4v2L9 8 7 7l-2 4 2 1v2l-2 1 2 4 2-1 2 1v2h4v-2l2-1 2 1 2-4-2-1z',
  out: 'M9 21H5V3h4M16 17l5-5-5-5M21 12H9', ext: 'M14 4h6v6M20 4 10 14M18 14v6H4V6h6', menu: 'M4 7h16M4 12h16M4 17h16',
  up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M18 13l-6 6-6-6', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  doc: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7', share: 'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8.6 13.5l6.8 4M15.4 6.5l-6.8 4', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01', upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  critical: 'M12 3 2 21h20zM12 10v5M12 18h.01', serious: 'M12 3 2 21h20zM12 10v5M12 18h.01', warning: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM12 8v5M12 16h.01', info: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM12 11v5M12 8h.01',
};
function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', ICONS[name]); s.append(p);
  return s;
}

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api/admin${path}`, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/login') { state.user = null; renderLogin(); throw new Error('Tu sesión venció.'); }
  if (!res.ok) throw new Error(data.error || 'No se pudo completar la acción.');
  return data;
}
// Photos travel as multipart: the server converts them, the browser never resizes anything.
async function upload(path, fields) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== null) fd.append(k, v);
  const res = await fetch(`/api/admin${path}`, { method: 'POST', body: fd });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) { state.user = null; renderLogin(); throw new Error('Tu sesión venció.'); }
  if (!res.ok) throw new Error(data.error || 'No se pudo subir la foto.');
  return data;
}

let toastTimer;
function toast(text, isError = false) {
  const t = document.getElementById('toast');
  t.textContent = text; t.hidden = false; t.classList.toggle('is-error', isError);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, isError ? 7000 : 3500);
}
const guard = fn => async (...args) => { try { return await fn(...args); } catch (err) { toast(err.message, true); } };

const fmtDate = iso => (iso ? new Date(iso).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const fmtDay = d => new Date(`${d}T12:00:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
const fmtDayLong = d => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric', year: 'numeric' }) : '—');
const num = n => Number(n || 0).toLocaleString('es-AR');
const today = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const STATUS = { nuevo: 'Nuevo', contactado: 'Contactado', en_proceso: 'En proceso', resuelto: 'Resuelto', descartado: 'Descartado' };
const statusTag = s => h('span', { class: `status status--${s}` }, STATUS[s] || s);
const TOPICS = { sumarse: 'Sumarse', rugby: 'Rugby', hockey: 'Hockey', club: 'El club' }; // = content/faqs.mjs (FAQ_GROUPS)

function confirmDialog(title, text, action = 'Eliminar') {
  return new Promise(resolve => {
    const d = h('dialog', {}, h('h2', {}, title), h('p', {}, text), h('div', { class: 'dlg__actions' },
      h('button', { class: 'btn', onclick: () => { d.close(); resolve(false); } }, 'Cancelar'),
      h('button', { class: 'btn btn--primary', onclick: () => { d.close(); resolve(true); } }, action)));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  });
}
function openDialog(d) {
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
  return d;
}

const field = (label, input, hint, cls) => {
  const id = `f${Math.random().toString(36).slice(2, 9)}`;
  input.id = id;
  return h('div', { class: `field${cls ? ` ${cls}` : ''}` }, h('label', { for: id }, label), input, hint && h('small', {}, hint));
};
const toggle = (label, checked) => {
  const input = h('input', { type: 'checkbox', checked });
  return { el: h('label', { class: 'check' }, input, h('span', {}, label)), input };
};
const errLine = () => h('p', { class: 'err', role: 'alert', hidden: true });
const showErr = (el, ex) => { el.textContent = ex.message; el.hidden = false; };

const state = { user: null, days: 30, demo: false };
try { state.demo = localStorage.getItem('tala-demo') === '1'; } catch { /* private window: starts off */ }
function setDemo(on) {
  state.demo = on;
  try { localStorage.setItem('tala-demo', on ? '1' : '0'); } catch { /* the toggle still works for this visit */ }
  route();
}

// ---------- Login ----------
function renderLogin() {
  const email = h('input', { type: 'email', autocomplete: 'username', required: true });
  const password = h('input', { type: 'password', autocomplete: 'current-password', required: true });
  const err = h('p', { class: 'login__err', role: 'alert', hidden: true });
  const submit = h('button', { class: 'btn btn--primary', type: 'submit' }, 'Ingresar');
  $app.replaceChildren(h('main', { class: 'login' }, h('form', { class: 'login__card', onsubmit: async e => {
    e.preventDefault();
    err.hidden = true; submit.disabled = true;
    try {
      state.user = await api('/login', { method: 'POST', body: { email: email.value, password: password.value } });
      route();
    } catch (ex) { err.textContent = ex.message; err.hidden = false; } finally { submit.disabled = false; }
  } },
    h('img', { src: LOGO, alt: 'Tala Rugby Club', width: 72, height: 72 }),
    h('h1', {}, 'Panel de administración'),
    field('Email', email), field('Contraseña', password), err, submit)));
  email.focus();
}

// ---------- Shell ----------
const NAV = [
  ['#/', 'Resumen', 'home'], ['#/contactos', 'Contactos', 'users'], ['#/blog', 'Blog', 'doc'], ['#/imagenes', 'Imágenes', 'image'],
  ['#/faq', 'Preguntas frecuentes', 'help'], ['#/redes', 'Redes sociales', 'ig'], ['#/seo', 'SEO y avisos', 'search'], ['#/correo', 'Correo', 'mail'], ['#/ajustes', 'Ajustes', 'cog'],
];
function shell(active, content, newCount) {
  const side = h('aside', { class: 'side', id: 'side' },
    h('a', { class: 'side__logo', href: '#/' }, h('img', { src: LOGO, alt: 'Tala Rugby Club, ir al resumen', width: 60, height: 60 })),
    h('nav', { 'aria-label': 'Panel' }, NAV.map(([href, label, ic]) => h('a', { class: 'link', href, 'aria-current': href === active ? 'page' : null, onclick: () => side.classList.remove('is-open') }, icon(ic), label,
      href === '#/contactos' && newCount ? h('span', { class: 'count' }, h('span', { class: 'sr' }, 'Sin atender: '), newCount) : null))),
    h('div', { class: 'side__foot' },
      h('a', { class: 'side__btn', href: '/', target: '_blank', rel: 'noopener' }, icon('ext'), 'Ver el sitio'),
      h('button', { class: 'side__btn', onclick: guard(async () => { await api('/logout', { method: 'POST' }); state.user = null; renderLogin(); }) }, icon('out'), 'Salir'),
      h('div', { class: 'side__user' }, state.user.email)));
  $app.replaceChildren(h('div', { class: 'shell' },
    h('header', { class: 'top' }, h('img', { src: LOGO, alt: 'Tala Rugby Club', width: 36, height: 36 }),
      h('button', { 'aria-label': 'Abrir menú', 'aria-controls': 'side', onclick: () => side.classList.toggle('is-open') }, icon('menu'))),
    side, h('main', { class: 'main' }, h('div', { class: 'main__inner' }, content))));
  window.scrollTo(0, 0);
}
const pageHead = (title, sub, ...actions) => h('div', { class: 'head' }, h('div', {}, h('h1', {}, title), sub && h('p', {}, sub)), actions.length ? h('div', { class: 'row' }, actions) : null);

// ---------- Resumen ----------
const LEVEL = { critical: 'Crítico', serious: 'Importante', warning: 'Atención', info: 'Información' };
const alertRow = a => h('div', { class: `alert alert--${a.level}` }, icon(a.level),
  h('div', {}, h('span', { class: 'alert__tag' }, LEVEL[a.level]), h('strong', {}, a.title), h('p', {}, a.detail)),
  a.link ? h('a', { href: a.link }, 'Revisar') : null);

function kpi(label, cur, prev, days, fmt = num) {
  let delta = prev === undefined ? '' : 'Sin datos del período anterior';
  if (prev > 0) { const p = Math.round((cur - prev) / prev * 100); delta = `${p > 0 ? '+' : ''}${p}% contra los ${days} días anteriores`; }
  return h('div', { class: 'kpi' }, h('div', { class: 'kpi__label' }, label), h('div', { class: 'kpi__value' }, fmt(cur)), delta ? h('div', { class: 'kpi__delta' }, delta) : null);
}

function niceMax(v) {
  if (v <= 10) return 10;
  const p = 10 ** Math.floor(Math.log10(v));
  const step = p >= 100 ? p / 2 : p; // keeps the halfway tick a whole number
  return Math.ceil(v / step) * step;
}

// Single series: one brand bar per day, no legend (the title names it), tooltip on hover and focus, table as the alternative view.
function visitsChart(series) {
  const max = niceMax(Math.max(...series.map(s => s.views), 1));
  const plot = h('div', { class: 'chart__plot' });
  for (const f of [1, .5]) {
    const line = h('div', { class: 'chart__grid' }); line.style.top = `${(1 - f) * 100}%`;
    const tick = h('div', { class: 'chart__tick' }, num(max * f)); tick.style.top = `${(1 - f) * 100}%`;
    plot.append(line, tick);
  }
  const tip = h('div', { class: 'chart__tip', hidden: true });
  const bars = h('div', { class: 'chart__bars' }, series.map(s => {
    const bar = h('div', { class: 'chart__bar' }); bar.style.height = s.views ? `${s.views / max * 100}%` : '0';
    if (!s.views) bar.style.minHeight = '0';
    const label = `${fmtDay(s.day)}: ${num(s.views)} visitas, ${num(s.visitors)} visitantes`;
    const col = h('button', { class: 'chart__col', type: 'button', 'aria-label': label }, bar);
    const show = () => {
      const c = col.getBoundingClientRect(), p = plot.getBoundingClientRect();
      tip.textContent = label; tip.hidden = false;
      const half = tip.offsetWidth / 2;
      tip.style.left = `${Math.min(Math.max(c.left - p.left + c.width / 2, half - 40), p.width - half)}px`;
      tip.style.top = `${Math.max(c.bottom - p.top - bar.offsetHeight - 6, tip.offsetHeight)}px`;
    };
    col.addEventListener('pointerenter', show); col.addEventListener('focus', show);
    col.addEventListener('pointerleave', () => { tip.hidden = true; }); col.addEventListener('blur', () => { tip.hidden = true; });
    return col;
  }));
  plot.append(bars, tip);
  const axis = h('div', { class: 'chart__x' }, h('span', {}, fmtDay(series[0].day)), h('span', {}, fmtDay(series[Math.floor(series.length / 2)].day)), h('span', {}, fmtDay(series.at(-1).day)));
  const graph = h('div', { class: 'chart', role: 'group', 'aria-label': 'Visitas por día' }, plot, axis);
  const table = h('div', { class: 'table-wrap', hidden: true }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Día'), h('th', {}, 'Visitas'), h('th', {}, 'Visitantes'))),
    h('tbody', {}, [...series].reverse().map(s => h('tr', {}, h('td', {}, fmtDay(s.day)), h('td', {}, num(s.views)), h('td', {}, num(s.visitors)))))));
  const sw = h('button', { class: 'linkbtn', type: 'button', onclick: () => {
    const toTable = table.hidden; table.hidden = !toTable; graph.hidden = toTable; sw.textContent = toTable ? 'Ver gráfico' : 'Ver tabla';
  } }, 'Ver tabla');
  return h('section', { class: 'card' }, h('div', { class: 'head' }, h('h2', {}, 'Visitas por día'), sw), graph, table);
}

function rankCard(title, rows, emptyText) {
  const max = Math.max(...rows.map(r => r.n), 1);
  return h('section', { class: 'card' }, h('h2', {}, title), rows.length ? h('ol', { class: 'rank' }, rows.map(r => {
    const fill = h('div', { class: 'rank__fill' }); fill.style.width = `${r.n / max * 100}%`;
    return h('li', {}, h('div', { class: 'rank__top' }, h('span', {}, r.name), h('span', {}, num(r.n))), h('div', { class: 'rank__track' }, fill));
  })) : h('p', { class: 'empty' }, emptyText));
}

// Demo leads are fictional and have no detail page, so they render without links.
function demoLeadsTable(items) {
  const when = hours => fmtDate(new Date(Date.now() - hours * 3600e3).toISOString());
  return h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Nombre', 'Email', 'Motivo', 'Estado', 'Fecha'].map(t => h('th', {}, t)))),
    h('tbody', {}, items.map(l => h('tr', {}, h('td', {}, h('strong', {}, l.name)), h('td', {}, l.email), h('td', {}, l.interest), h('td', {}, statusTag(l.status)), h('td', { class: 'muted' }, when(l.hours)))))));
}

async function viewHome() {
  const demo = state.demo;
  const [s, overview] = await Promise.all([
    api(`/stats?days=${state.days}${demo ? '&demo=1' : ''}`),
    demo ? api('/demo/overview') : Promise.all([api('/alerts'), api('/leads?status=nuevo')]).then(([alerts, leads]) => ({ alerts, leads })),
  ]);
  const { alerts, leads } = overview;
  const range = h('div', { class: 'chips', role: 'group', 'aria-label': 'Período' }, [7, 30, 90].map(d => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(state.days === d), onclick: () => { state.days = d; route(); } }, `${d} días`)));
  const demoToggle = h('button', { class: 'chip chip--demo', type: 'button', 'aria-pressed': String(demo), onclick: () => setDemo(!demo) }, demo ? 'Salir del modo demo' : 'Modo demo');
  const c = s.current, p = s.previous;
  shell('#/', [
    pageHead(`Hola, ${state.user.name}`, 'Lo que pasa en el sitio de Tala Rugby Club.', range, demoToggle),
    demo ? h('div', { class: 'demo-banner', role: 'status' }, icon('info'), h('p', {}, h('strong', {}, 'Modo demo: '), 'estos datos son de ejemplo y no se guardan. Tus estadísticas reales siguen intactas.')) : null,
    alerts.length ? h('section', { class: 'alerts', 'aria-label': 'Alertas' }, alerts.map(alertRow)) : null,
    h('div', { class: 'kpis' },
      kpi('Visitas', c.views, p.views, s.days), kpi('Visitantes', c.visitors, p.visitors, s.days), kpi('Contactos', c.leads, p.leads, s.days),
      kpi('Clics a redes y WhatsApp', c.whatsapp, p.whatsapp, s.days), kpi('Clics a mapas', c.maps, p.maps, s.days)),
    visitsChart(s.series),
    h('div', { class: 'grid2' },
      rankCard('Páginas más vistas', s.pages, 'Todavía no hay visitas en este período.'),
      rankCard('De dónde llegan', s.referrers, 'Sin visitas desde otros sitios todavía.'),
      rankCard('Motivos de contacto', s.motives, 'Todavía no llegaron consultas.'),
      rankCard('Clics a redes y WhatsApp por página', s.clicksByPage, 'Todavía no hay clics.'),
      rankCard('Dispositivos', s.devices, 'Todavía no hay visitas.')),
    h('section', { class: 'card' }, h('div', { class: 'head' }, h('h2', {}, 'Contactos sin atender'), demo ? null : h('a', { href: '#/contactos' }, 'Ver todos')),
      !leads.items.length ? h('p', { class: 'empty' }, 'No hay contactos nuevos.') : demo ? demoLeadsTable(leads.items) : leadsTable(leads.items.slice(0, 5))),
  ], leads.total);
}

// ---------- Contactos ----------
function leadsTable(items) {
  return h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Nombre', 'Email', 'Teléfono', 'Motivo', 'Estado', 'Fecha'].map(t => h('th', {}, t)))),
    h('tbody', {}, items.map(l => h('tr', {}, h('td', {}, h('a', { href: `#/contactos/${l.id}` }, l.name)), h('td', {}, l.email || '—'), h('td', {}, l.phone || '—'), h('td', {}, l.interest || '—'), h('td', {}, statusTag(l.status)), h('td', { class: 'muted' }, fmtDate(l.created_at)))))));
}

const leadFilters = { q: '', status: '', motive: '', page: 1 };
async function viewLeads() {
  const q = new URLSearchParams(Object.entries(leadFilters).filter(([, v]) => v));
  const d = await api(`/leads?${q}`);
  const newCount = d.counts.find(c => c.status === 'nuevo')?.n || 0;
  const reload = () => { leadFilters.page = 1; route(); };
  const search = h('input', { type: 'search', value: leadFilters.q, placeholder: 'Buscar por nombre, email, teléfono o mensaje', 'aria-label': 'Buscar contactos', onchange: e => { leadFilters.q = e.target.value; reload(); } });
  const statusSel = h('select', { 'aria-label': 'Filtrar por estado', onchange: e => { leadFilters.status = e.target.value; reload(); } }, h('option', { value: '' }, 'Todos los estados'), d.statuses.map(s => h('option', { value: s, selected: leadFilters.status === s }, `${STATUS[s]} (${d.counts.find(c => c.status === s)?.n || 0})`)));
  const motiveSel = h('select', { 'aria-label': 'Filtrar por motivo', onchange: e => { leadFilters.motive = e.target.value; reload(); } }, h('option', { value: '' }, 'Todos los motivos'), d.motives.map(m => h('option', { value: m, selected: leadFilters.motive === m }, m)));
  shell('#/contactos', [
    pageHead('Contactos', `${num(d.total)} en total. Lo que llega por el formulario de contacto.`, h('a', { class: 'btn', href: '/api/admin/leads/export.csv', download: true }, 'Exportar CSV')),
    h('section', { class: 'card' }, h('div', { class: 'toolbar' }, search, statusSel, motiveSel),
      d.items.length ? leadsTable(d.items) : h('p', { class: 'empty' }, 'No hay contactos con esos filtros.'),
      d.pages > 1 ? h('div', { class: 'pager' },
        h('button', { class: 'btn', disabled: d.page <= 1, onclick: () => { leadFilters.page = d.page - 1; route(); } }, 'Anterior'),
        h('span', { class: 'muted' }, `Página ${d.page} de ${d.pages}`),
        h('button', { class: 'btn', disabled: d.page >= d.pages, onclick: () => { leadFilters.page = d.page + 1; route(); } }, 'Siguiente')) : null),
  ], newCount);
}

function whatsappNumber(phone) {
  let n = phone.replace(/\D/g, '');
  if (n.startsWith('54')) return n;
  n = n.replace(/^0/, '').replace(/^(\d{2,4})15(\d{6,8})$/, '$1$2');
  return `549${n}`;
}

async function viewLead(id) {
  const l = await api(`/leads/${id}`);
  const row = (k, v) => (v ? [h('dt', {}, k), h('dd', {}, v)] : []);
  const statusSel = h('select', { 'aria-label': 'Estado del contacto', onchange: guard(async e => { await api(`/leads/${id}`, { method: 'PATCH', body: { status: e.target.value } }); toast('Estado actualizado'); }) }, Object.entries(STATUS).map(([k, v]) => h('option', { value: k, selected: l.status === k }, v)));
  const note = h('textarea', { rows: 3 });
  shell('#/contactos', [
    pageHead(l.name, `Consulta del ${fmtDate(l.created_at)}`, h('a', { class: 'btn', href: '#/contactos' }, 'Volver')),
    h('div', { class: 'grid2' },
      h('section', { class: 'card' }, h('h2', {}, 'Datos'), h('dl', { class: 'dl' },
        row('Email', l.email), row('Teléfono', l.phone), row('Motivo', l.interest), row('Mensaje', l.message), row('Página', l.page)),
        h('div', { class: 'row' },
          l.email ? h('a', { class: 'btn btn--primary', href: `mailto:${l.email}?subject=${encodeURIComponent('Tala Rugby Club')}` }, 'Responder por email') : null,
          l.phone ? h('a', { class: 'btn', href: `https://wa.me/${whatsappNumber(l.phone)}`, target: '_blank', rel: 'noopener' }, 'Abrir WhatsApp') : null,
          l.phone ? h('a', { class: 'btn', href: `tel:${l.phone.replace(/[^\d+]/g, '')}` }, 'Llamar') : null)),
      h('section', { class: 'card' }, h('h2', {}, 'Seguimiento'), field('Estado', statusSel),
        h('form', { class: 'form', onsubmit: guard(async e => { e.preventDefault(); await api(`/leads/${id}/notes`, { method: 'POST', body: { body: note.value } }); route(); }) },
          field('Agregar nota', note), h('button', { class: 'btn', type: 'submit' }, 'Guardar nota')),
        h('div', { class: 'notes' }, l.notes.map(n => h('div', { class: 'note' }, h('p', {}, n.body), h('small', {}, `${n.author} · ${fmtDate(n.created_at)}`)))))),
    h('div', {}, h('button', { class: 'btn btn--danger', onclick: guard(async () => {
      if (!await confirmDialog('Eliminar contacto', `Se borran los datos de ${l.name}. No se puede deshacer.`)) return;
      await api(`/leads/${id}`, { method: 'DELETE' }); toast('Contacto eliminado'); location.hash = '#/contactos';
    }) }, icon('trash'), 'Eliminar contacto')),
  ]);
}

// ---------- Blog ----------
const blogFilters = { q: '', category: '' };
async function viewPosts() {
  const d = await api('/posts');
  const q = blogFilters.q.trim().toLowerCase();
  const items = d.items.filter(p => (!blogFilters.category || p.category === blogFilters.category) && (!q || `${p.title} ${p.excerpt}`.toLowerCase().includes(q)));
  const search = h('input', { type: 'search', value: blogFilters.q, placeholder: 'Buscar por título', 'aria-label': 'Buscar notas', onchange: e => { blogFilters.q = e.target.value; route(); } });
  const catSel = h('select', { 'aria-label': 'Filtrar por categoría', onchange: e => { blogFilters.category = e.target.value; route(); } }, h('option', { value: '' }, 'Todas las categorías'), Object.entries(d.categories).map(([k, v]) => h('option', { value: k, selected: blogFilters.category === k }, v)));
  const published = d.items.filter(p => p.published).length;
  shell('#/blog', [
    pageHead('Blog', `${published} ${published === 1 ? 'nota publicada' : 'notas publicadas'} de ${d.items.length}. Las tres más nuevas salen también en el inicio.`,
      h('a', { class: 'btn', href: '/blog.html', target: '_blank', rel: 'noopener' }, 'Ver el blog'), h('a', { class: 'btn btn--primary', href: '#/blog/nueva' }, 'Nueva nota')),
    h('section', { class: 'card' }, h('div', { class: 'toolbar toolbar--2' }, search, catSel),
      items.length ? h('div', { class: 'posts' }, items.map(p => h('article', { class: `post${p.published ? '' : ' is-hidden'}` },
        h('a', { class: 'post__img', href: `#/blog/${p.id}`, 'aria-label': `Editar: ${p.title}` }, p.cover ? h('img', { src: p.cover.src, srcset: p.cover.srcset, sizes: '200px', alt: '', loading: 'lazy' }) : h('span', { class: 'slot__none' }, 'Sin portada')),
        h('div', { class: 'post__body' },
          h('div', { class: 'row row--tight' }, h('span', { class: 'badge badge--flat' }, d.categories[p.category] || p.category), p.published ? null : h('span', { class: 'badge' }, 'Oculta'), h('span', { class: 'muted' }, fmtDayLong(p.date))),
          h('h3', {}, h('a', { href: `#/blog/${p.id}` }, p.title)), h('p', {}, p.excerpt)),
        h('div', { class: 'row post__actions' },
          p.published ? h('a', { class: 'btn btn--icon', href: p.url, target: '_blank', rel: 'noopener', 'aria-label': `Ver en el sitio: ${p.title}` }, icon('ext')) : null,
          h('a', { class: 'btn btn--icon', href: `#/blog/${p.id}`, 'aria-label': `Editar: ${p.title}` }, icon('edit')),
          h('button', { class: 'btn btn--icon btn--danger', type: 'button', 'aria-label': `Eliminar: ${p.title}`, onclick: guard(async () => {
            if (!await confirmDialog('Eliminar nota', `"${p.title}" se borra del sitio. No se puede deshacer. Si solo querés sacarla un tiempo, editala y desmarcá "Publicada".`)) return;
            await api(`/posts/${p.id}`, { method: 'DELETE' }); toast('Nota eliminada'); route();
          }) }, icon('trash')))))) : h('p', { class: 'empty' }, d.items.length ? 'No hay notas con esos filtros.' : 'Todavía no hay notas. Escribí la primera.')),
  ]);
}

// Vista previa del texto con las mismas reglas que el sitio (content/blog-render.mjs), armada con nodos.
function previewBody(md) {
  const inline = text => {
    const out = []; const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g; let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) out.push(text.slice(last, m.index));
      out.push(m[1] ? h('strong', {}, m[1]) : h('a', { href: m[3], target: '_blank', rel: 'noopener' }, m[2]));
      last = re.lastIndex;
    }
    out.push(text.slice(last));
    return out;
  };
  return md.trim().split(/\n\s*\n/).map(b => {
    const lines = b.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) return null;
    if (lines[0].startsWith('## ')) return h('h2', {}, inline(lines.join(' ').slice(3)));
    if (lines.every(l => l.startsWith('- '))) return h('ul', {}, lines.map(l => h('li', {}, inline(l.slice(2)))));
    if (lines.every(l => l.startsWith('> '))) return h('blockquote', {}, h('p', {}, inline(lines.map(l => l.slice(2)).join(' '))));
    return h('p', {}, inline(lines.join(' ')));
  });
}

function photoPicker(photos, onPick) {
  const d = h('dialog', { class: 'dlg--wide' }, h('h2', {}, 'Elegir una foto del sitio'),
    h('div', { class: 'picker' }, photos.map(p => h('button', { type: 'button', class: 'picker__item', 'aria-label': `Usar ${p.name}`, onclick: async () => { d.close(); onPick(p.name); } }, h('img', { src: p.src, alt: '', loading: 'lazy' })))),
    h('div', { class: 'dlg__actions' }, h('button', { class: 'btn', type: 'button', onclick: () => d.close() }, 'Cancelar')));
  openDialog(d);
}

async function viewPost(id) {
  const isNew = id === 'nueva';
  const p = isNew ? { title: '', excerpt: '', body: '', category: 'club', date: today(), published: true, slug: '', cover: null } : await api(`/posts/${id}`);
  const categories = isNew ? (await api('/posts')).categories : p.categories;
  const title = h('input', { type: 'text', value: p.title, maxlength: 140, required: true });
  const slug = h('input', { type: 'text', value: p.slug, maxlength: 80, placeholder: 'Se arma sola con el título' });
  const excerpt = h('textarea', { rows: 3, maxlength: 320, required: true }); excerpt.value = p.excerpt;
  const body = h('textarea', { rows: 18, maxlength: 30000, required: true, class: 'mono' }); body.value = p.body;
  const cat = h('select', {}, Object.entries(categories).map(([k, v]) => h('option', { value: k, selected: p.category === k }, v)));
  const date = h('input', { type: 'date', value: p.date, required: true });
  const pub = toggle('Publicada en el sitio', p.published);
  const err = errLine();
  const preview = h('div', { class: 'prose-preview', hidden: true });
  const prevBtn = h('button', { class: 'linkbtn', type: 'button', onclick: () => {
    const show = preview.hidden; preview.hidden = !show; body.hidden = show;
    if (show) preview.replaceChildren(...previewBody(body.value).filter(Boolean));
    prevBtn.textContent = show ? 'Volver a editar' : 'Vista previa';
  } }, 'Vista previa');
  const save = async e => {
    e.preventDefault(); err.hidden = true;
    const payload = { title: title.value, slug: slug.value, excerpt: excerpt.value, body: body.value, category: cat.value, date: date.value, published: pub.input.checked };
    try {
      if (isNew) { const r = await api('/posts', { method: 'POST', body: payload }); toast('Nota creada. Ahora podés ponerle una portada.'); location.hash = `#/blog/${r.id}`; }
      else { await api(`/posts/${id}`, { method: 'PUT', body: payload }); toast('Nota guardada'); route(); }
    } catch (ex) { showErr(err, ex); }
  };
  const coverCard = isNew ? h('section', { class: 'card' }, h('h2', {}, 'Portada'), h('p', { class: 'card__sub' }, 'Guardá la nota y después elegí la portada.')) :
    h('section', { class: 'card' }, h('h2', {}, 'Portada'),
      h('div', { class: 'slot__img' }, p.cover ? h('img', { src: p.cover.src, srcset: p.cover.srcset, sizes: '400px', alt: '' }) : h('span', { class: 'slot__none' }, 'Sin portada')),
      h('p', { class: 'card__sub' }, 'Horizontal, ideal 2000 px de ancho. Se ve en la tarjeta, arriba de la nota y al compartirla.'),
      h('div', { class: 'row' },
        fileButton('Subir foto', guard(async ([f]) => { checkFile(f); toast('Subiendo y optimizando la foto…'); await upload(`/posts/${id}/cover`, { foto: f }); toast('Portada cambiada'); route(); })),
        h('button', { class: 'btn', type: 'button', onclick: guard(async () => {
          const photos = await api('/posts/photos');
          photoPicker(photos, guard(async name => { await api(`/posts/${id}/cover`, { method: 'PUT', body: { photo: name } }); toast('Portada cambiada'); route(); }));
        }) }, icon('image'), 'Elegir del sitio'),
        p.cover ? h('button', { class: 'btn btn--danger', type: 'button', onclick: guard(async () => { await api(`/posts/${id}/cover`, { method: 'DELETE' }); toast('Portada quitada'); route(); }) }, 'Quitar') : null));
  shell('#/blog', [
    pageHead(isNew ? 'Nueva nota' : 'Editar nota', isNew ? 'Se publica apenas la guardás (si está marcada "Publicada").' : `Última edición: ${fmtDate(p.updated_at)}`,
      h('a', { class: 'btn', href: '#/blog' }, 'Volver'), !isNew && p.published ? h('a', { class: 'btn', href: p.url, target: '_blank', rel: 'noopener' }, icon('ext'), 'Ver en el sitio') : null),
    h('form', { class: 'editor', onsubmit: save },
      h('section', { class: 'card form' },
        field('Título', title), field('Bajada', excerpt, 'Una o dos frases. Se ve en la tarjeta, en Google y al compartir.'),
        h('div', { class: 'field' }, h('div', { class: 'row row--between' }, h('label', { for: 'post-body' }, 'Texto'), prevBtn), body, preview,
          h('small', {}, 'Línea en blanco: párrafo nuevo. "## " al principio: subtítulo. "- ": viñeta. "> ": cita. **texto**: negrita. Enlace: [texto](https://…).')),
        err, h('div', { class: 'row' }, h('button', { class: 'btn btn--primary', type: 'submit' }, isNew ? 'Crear nota' : 'Guardar'))),
      h('div', { class: 'form' },
        h('section', { class: 'card form' }, h('h2', {}, 'Publicación'), pub.el, field('Categoría', cat), field('Fecha', date), field('Dirección', slug, 'Lo que va después de /blog/. Mejor no cambiarla una vez compartida.'),
          h('button', { class: 'btn btn--primary', type: 'submit' }, isNew ? 'Crear nota' : 'Guardar')),
        coverCard,
        isNew ? null : h('button', { class: 'btn btn--danger', type: 'button', onclick: guard(async () => {
          if (!await confirmDialog('Eliminar nota', `"${p.title}" se borra del sitio. No se puede deshacer.`)) return;
          await api(`/posts/${id}`, { method: 'DELETE' }); toast('Nota eliminada'); location.hash = '#/blog';
        }) }, icon('trash'), 'Eliminar nota'))),
  ]);
  body.id = 'post-body';
}

// ---------- Imágenes ----------
function fileButton(label, onFile, { multiple = false } = {}) {
  const input = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple, 'aria-label': label });
  input.addEventListener('change', () => { if (input.files.length) onFile([...input.files]); input.value = ''; });
  return h('span', { class: 'btn file' }, icon('upload'), label, input);
}
const MAX_MB = 15;
const checkFile = f => {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type)) throw new Error(`${f.name}: subí una foto JPG, PNG o WebP.`);
  if (f.size > MAX_MB * 1024 * 1024) throw new Error(`${f.name}: pesa más de ${MAX_MB} MB.`);
};
const imgEl = (img, alt) => h('img', { src: img.src, srcset: img.srcset, sizes: '300px', alt: alt ?? img.alt, loading: 'lazy' });

function slotCard(s) {
  const alt = h('input', { type: 'text', value: s.img?.alt || '', maxlength: 200 });
  return h('article', { class: 'slot' },
    h('div', { class: 'slot__img' }, s.img ? imgEl(s.img) : h('span', { class: 'slot__none' }, 'Ilustración (sin foto)')),
    h('div', {}, h('h3', {}, s.label, h('span', { class: 'badge' }, s.custom ? 'Personalizada' : s.img ? 'Original' : 'Sin foto')), h('p', {}, s.hint)),
    s.custom ? h('form', { class: 'form', onsubmit: guard(async e => { e.preventDefault(); await api(`/media/slots/${s.key}`, { method: 'PUT', body: { alt: alt.value } }); toast('Descripción guardada'); }) },
      field('Descripción de la foto', alt, 'Para Google y lectores de pantalla.'), h('button', { class: 'btn', type: 'submit' }, 'Guardar descripción')) : null,
    h('div', { class: 'row' },
      fileButton('Cambiar foto', guard(async ([f]) => {
        checkFile(f);
        toast('Subiendo y optimizando la foto…');
        await upload(`/media/slots/${s.key}`, { foto: f, alt: s.custom ? alt.value : '' });
        toast('Foto cambiada. Ya se ve en el sitio.'); route();
      })),
      s.custom ? h('button', { class: 'btn btn--danger', type: 'button', onclick: guard(async () => {
        if (!await confirmDialog(s.original ? 'Volver a la foto original' : 'Quitar la foto', s.original ? `${s.label} vuelve a mostrar la foto que venía con el sitio.` : `${s.label} vuelve a mostrar la ilustración.`, s.original ? 'Volver a la original' : 'Quitar la foto')) return;
        await api(`/media/slots/${s.key}`, { method: 'DELETE' }); toast('Se restauró la foto original'); route();
      }) }, s.original ? 'Volver a la original' : 'Quitar la foto') : null));
}

function galleryDialog(g, categories, onSaved) {
  const alt = h('textarea', { rows: 3, maxlength: 200, required: true }); alt.value = g.alt;
  const caption = h('input', { type: 'text', value: g.caption || '', maxlength: 40, placeholder: 'Ej.: Noche de hockey' });
  const cat = h('select', {}, Object.entries(categories).map(([k, v]) => h('option', { value: k, selected: g.category === k }, v)));
  const pub = toggle('Se muestra en la galería', g.published);
  const err = errLine();
  const d = h('dialog', {}, h('h2', {}, 'Foto de la galería'), h('img', { class: 'preview', src: g.src, srcset: g.srcset, sizes: '560px', alt: '' }),
    h('form', { class: 'form', onsubmit: async e => {
      e.preventDefault();
      try { await api(`/media/gallery/${g.id}`, { method: 'PUT', body: { alt: alt.value, caption: caption.value, category: cat.value, published: pub.input.checked } }); d.close(); toast('Foto actualizada'); onSaved(); } catch (ex) { showErr(err, ex); }
    } }, field('Texto sobre la foto (opcional)', caption, 'Una o dos palabras. Se ve al pasar el mouse y en la foto ampliada. Vacío = sin texto.'), field('Descripción (opcional)', alt, 'La usan Google y los lectores de pantalla. Escribí solo lo que se ve con seguridad.'), field('Categoría', cat, 'Para ordenar las fotos en el panel.'), pub.el, err,
      h('div', { class: 'dlg__actions' },
        h('button', { class: 'btn btn--danger push-left', type: 'button', onclick: guard(async () => {
          if (!await confirmDialog('Quitar de la galería', g.uploaded ? 'La foto se borra del sitio. No se puede deshacer.' : 'La foto deja de estar en la galería. Si solo querés ocultarla un tiempo, desmarcá "Se muestra en la galería".', 'Quitar')) return;
          await api(`/media/gallery/${g.id}`, { method: 'DELETE' }); d.close(); toast('Foto quitada'); onSaved();
        }) }, icon('trash'), 'Quitar'),
        h('button', { class: 'btn', type: 'button', onclick: () => d.close() }, 'Cancelar'), h('button', { class: 'btn btn--primary', type: 'submit' }, 'Guardar'))));
  openDialog(d);
}

async function viewImages() {
  const m = await api('/media');
  const cat = h('select', { 'aria-label': 'Categoría de las fotos nuevas' }, Object.entries(m.categories).map(([k, v]) => h('option', { value: k }, v)));
  const alt = h('input', { type: 'text', maxlength: 200, placeholder: 'Ej.: La Primera festejando el título' });
  const caption = h('input', { type: 'text', maxlength: 40, placeholder: 'Ej.: Campeonas' });
  const move = (i, by) => guard(async () => {
    const ids = m.gallery.map(g => g.id); const [x] = ids.splice(i, 1); ids.splice(i + by, 0, x);
    await api('/media/gallery/reorder', { method: 'POST', body: { ids } }); route();
  });
  const addPhotos = guard(async files => {
    files.forEach(checkFile);
    for (const [n, f] of files.entries()) {
      toast(`Subiendo ${n + 1} de ${files.length}…`);
      await upload('/media/gallery', { foto: f, category: cat.value, alt: alt.value, caption: caption.value });
    }
    toast(files.length === 1 ? 'Foto agregada al principio de la galería' : `${files.length} fotos agregadas al principio de la galería`);
    route();
  });
  const shown = m.gallery.filter(g => g.published).length;
  shell('#/imagenes', [
    pageHead('Imágenes', 'Las fotos del sitio. Subí JPG, PNG o WebP de hasta 15 MB: se optimizan solas.', h('a', { class: 'btn', href: '/club.html#galeria', target: '_blank', rel: 'noopener' }, 'Ver la galería')),
    h('section', { class: 'card' }, h('h2', {}, 'Fotos del sitio'), h('p', { class: 'card__sub' }, 'Las fotos fijas del sitio. Si cambiás una, siempre podés volver a la original.'), h('div', { class: 'slots' }, m.slots.map(slotCard))),
    h('section', { class: 'card' }, h('h2', {}, `Galería de El club: ${shown} de ${m.gallery.length} fotos visibles`),
      h('p', { class: 'card__sub' }, 'La grilla de fotos de la página El club; cada foto se amplía al tocarla. Las nuevas aparecen primeras. Tocá una foto para cambiar su texto, ocultarla o quitarla.'),
      h('div', { class: 'uploader' }, field('Texto sobre la foto (opcional)', caption), field('Descripción para las fotos nuevas (opcional)', alt), field('Categoría', cat)),
      h('div', { class: 'row uploader__btn' }, fileButton('Agregar fotos', addPhotos, { multiple: true })),
      h('div', { class: 'thumbs' }, m.gallery.map((g, i) => h('div', { class: `thumb${g.published ? '' : ' is-hidden'}` },
        h('button', { class: 'thumb__img', type: 'button', 'aria-label': g.alt ? `Editar foto: ${g.alt}` : 'Editar foto', onclick: () => galleryDialog(g, m.categories, route) }, h('img', { src: g.src, srcset: g.srcset, sizes: '160px', alt: '', loading: 'lazy' })),
        h('div', { class: 'thumb__row' },
          h('span', { class: 'badge badge--flat' }, g.published ? m.categories[g.category] : 'Oculta'),
          h('span', { class: 'row row--tight' },
            h('button', { class: 'btn btn--icon', type: 'button', 'aria-label': `Mover antes: ${g.alt}`, disabled: i === 0, onclick: move(i, -1) }, icon('up')),
            h('button', { class: 'btn btn--icon', type: 'button', 'aria-label': `Mover después: ${g.alt}`, disabled: i === m.gallery.length - 1, onclick: move(i, 1) }, icon('down')))))))),
  ]);
}

// ---------- Preguntas frecuentes ----------
function faqDialog(faq, onSaved) {
  const topic = h('select', {}, Object.entries(TOPICS).map(([k, v]) => h('option', { value: k, selected: (faq?.topic || 'club') === k }, v)));
  const q = h('input', { type: 'text', value: faq?.question || '', maxlength: 200, required: true });
  const a = h('textarea', { rows: 6, maxlength: 3000, required: true }); a.value = faq?.answer || '';
  const pub = toggle('Publicada en el sitio', faq ? Boolean(faq.published) : true);
  const err = errLine();
  const d = h('dialog', {}, h('h2', {}, faq ? 'Editar pregunta' : 'Nueva pregunta'), h('form', { class: 'form', onsubmit: async e => {
    e.preventDefault();
    try {
      await api(faq ? `/faqs/${faq.id}` : '/faqs', { method: faq ? 'PUT' : 'POST', body: { topic: topic.value, question: q.value, answer: a.value, published: pub.input.checked } });
      d.close(); toast('Pregunta guardada'); onSaved();
    } catch (ex) { showErr(err, ex); }
  } }, field('Tema', topic), field('Pregunta', q), field('Respuesta', a, 'Línea en blanco: párrafo nuevo. "- " al principio: viñeta. **texto**: negrita. Enlace: [texto](https://…), [texto](/contacto.html) o [texto](tel:+543543429468).'), pub.el, err,
    h('div', { class: 'dlg__actions' }, h('button', { class: 'btn', type: 'button', onclick: () => d.close() }, 'Cancelar'), h('button', { class: 'btn btn--primary', type: 'submit' }, 'Guardar'))));
  openDialog(d);
}
async function viewFaq() {
  const faqs = await api('/faqs');
  const move = (i, by) => guard(async () => {
    const ids = faqs.map(f => f.id); const [x] = ids.splice(i, 1); ids.splice(i + by, 0, x);
    await api('/faqs/reorder', { method: 'POST', body: { ids } }); route();
  });
  shell('#/faq', [
    pageHead('Preguntas frecuentes', 'Lo que edites acá aparece al instante en el sitio.', h('a', { class: 'btn', href: '/faqs.html', target: '_blank', rel: 'noopener' }, 'Ver página'), h('button', { class: 'btn btn--primary', onclick: () => faqDialog(null, route) }, 'Nueva pregunta')),
    faqs.length ? h('div', { class: 'list' }, faqs.map((f, i) => h('div', { class: 'item' },
      h('div', { class: 'item__body' }, h('strong', {}, f.question, h('span', { class: 'badge' }, TOPICS[f.topic] || f.topic), f.published ? null : h('span', { class: 'badge' }, 'Borrador')), h('p', {}, f.answer)),
      h('div', { class: 'row' },
        h('button', { class: 'btn btn--icon', 'aria-label': `Subir: ${f.question}`, disabled: i === 0, onclick: move(i, -1) }, icon('up')),
        h('button', { class: 'btn btn--icon', 'aria-label': `Bajar: ${f.question}`, disabled: i === faqs.length - 1, onclick: move(i, 1) }, icon('down')),
        h('button', { class: 'btn btn--icon', 'aria-label': `Editar: ${f.question}`, onclick: () => faqDialog(f, route) }, icon('edit')),
        h('button', { class: 'btn btn--icon btn--danger', 'aria-label': `Eliminar: ${f.question}`, onclick: guard(async () => {
          if (!await confirmDialog('Eliminar pregunta', f.question)) return;
          await api(`/faqs/${f.id}`, { method: 'DELETE' }); route();
        }) }, icon('trash')))))) : h('section', { class: 'card' }, h('p', { class: 'empty' }, 'Todavía no hay preguntas. Creá la primera.')),
  ]);
}

// ---------- SEO + aviso ----------
function seoDialog(p, base, onSaved) {
  const title = h('input', { type: 'text', value: p.title || '', maxlength: 70, placeholder: p.defaults.title });
  const desc = h('textarea', { rows: 3, maxlength: 170, placeholder: p.defaults.description }); desc.value = p.description || '';
  const image = h('input', { type: 'text', value: p.image || '', placeholder: '/og.jpg' });
  const noindex = toggle('Ocultar esta página de Google', p.noindex);
  const sTitle = h('div', { class: 'serp__title' }), sDesc = h('div', { class: 'serp__desc' });
  const titleHint = h('small', {}), descHint = h('small', {});
  const refresh = () => {
    sTitle.textContent = title.value || p.defaults.title; sDesc.textContent = desc.value || p.defaults.description;
    titleHint.textContent = `${title.value.length} de 60 caracteres recomendados`; descHint.textContent = `${desc.value.length} de 155 caracteres recomendados`;
  };
  title.addEventListener('input', refresh); desc.addEventListener('input', refresh); refresh();
  const err = errLine();
  const d = h('dialog', {}, h('h2', {}, `SEO: ${p.label}`), h('form', { class: 'form', onsubmit: async e => {
    e.preventDefault();
    try {
      await api('/seo/page', { method: 'PUT', body: { route: p.route, title: title.value, description: desc.value, image: image.value, noindex: noindex.input.checked } });
      d.close(); toast('SEO guardado'); onSaved();
    } catch (ex) { showErr(err, ex); }
  } }, h('div', { class: 'serp', 'aria-label': 'Vista previa en Google' }, h('div', { class: 'serp__url' }, `${base}${p.route}`), sTitle, sDesc),
    h('div', { class: 'field' }, field('Título', title), titleHint), h('div', { class: 'field' }, field('Descripción', desc), descHint), field('Imagen para redes', image, 'Ruta del sitio o URL https.'), noindex.el, err,
    h('div', { class: 'dlg__actions' }, h('button', { class: 'btn', type: 'button', onclick: () => d.close() }, 'Cancelar'), h('button', { class: 'btn btn--primary', type: 'submit' }, 'Guardar'))));
  openDialog(d);
}
async function viewSeo() {
  const { general: g, pages } = await api('/seo');
  const a = g.announcement || {};
  const siteUrl = h('input', { type: 'url', value: g.siteUrl || '', placeholder: 'https://www.talarc.com.ar' });
  const noindex = toggle('Ocultar todo el sitio de Google', g.noindex);
  const active = toggle('Mostrar el aviso en todo el sitio', a.active);
  const text = h('input', { type: 'text', value: a.text || '', maxlength: 180, placeholder: 'Ej.: Este sábado no hay entrenamiento por lluvia' });
  const link = h('input', { type: 'text', value: a.link || '', placeholder: '/contacto.html' });
  const base = g.siteUrl || location.origin;
  shell('#/seo', [
    pageHead('SEO y avisos', 'Cómo aparece el sitio en Google y mensajes para socios y familias.'),
    h('form', { class: 'grid2', onsubmit: guard(async e => {
      e.preventDefault();
      await api('/general', { method: 'PUT', body: { siteUrl: siteUrl.value, noindex: noindex.input.checked, announcement: { active: active.input.checked, text: text.value, link: link.value } } });
      toast('Ajustes guardados'); route();
    }) },
      h('section', { class: 'card form' }, h('h2', {}, 'Google'), field('Dirección final del sitio', siteUrl, 'Se usa en enlaces canónicos y el sitemap.'), noindex.el,
        h('small', { class: 'muted' }, 'Dejalo oculto mientras el sitio esté en el subdominio de prueba.'), h('button', { class: 'btn btn--primary', type: 'submit' }, 'Guardar')),
      h('section', { class: 'card form' }, h('h2', {}, 'Aviso en el sitio'), active.el, field('Texto', text), field('Enlace (opcional)', link), h('button', { class: 'btn btn--primary', type: 'submit' }, 'Guardar'))),
    h('section', { class: 'card' }, h('h2', {}, 'Páginas'), h('div', { class: 'list' }, pages.map(p => h('div', { class: 'item' },
      h('div', { class: 'item__body' }, h('strong', {}, p.label, p.title || p.description ? h('span', { class: 'badge' }, 'Personalizado') : null, p.noindex ? h('span', { class: 'badge' }, 'Oculta') : null), h('p', {}, p.title || p.defaults.title)),
      h('button', { class: 'btn', onclick: () => seoDialog(p, base, route) }, 'Editar'))))),
  ]);
}

// ---------- Redes sociales (enlaces, Instagram y YouTube) ----------
async function viewSocial() {
  const s = await api('/social');
  const ig = s.instagram, yt = s.youtube;
  const inputs = Object.fromEntries(s.networks.map(n => [n.key, h('input', { type: 'url', value: s.values[n.key] || '', placeholder: { instagram: 'https://www.instagram.com/usuario/', facebook: 'https://www.facebook.com/pagina', youtube: 'https://www.youtube.com/channel/UC…', tiktok: 'https://www.tiktok.com/@usuario', x: 'https://x.com/usuario' }[n.key] })]));
  const wa = h('input', { type: 'tel', value: s.values.whatsapp || '', placeholder: '5493543123456', inputmode: 'numeric' });
  const token = h('input', { type: 'password', autocomplete: 'off', placeholder: ig.connected ? 'Pegá un token nuevo para reemplazarlo' : 'Pegá el token de acceso' });
  const days = ig.expiresAt ? Math.round((ig.expiresAt - Date.now()) / 86400e3) : null;
  shell('#/redes', [
    pageHead('Redes sociales', 'Los enlaces del pie y del menú, el WhatsApp del formulario, y las publicaciones de Instagram y YouTube que se ven en el inicio.'),
    h('div', { class: 'grid2' },
      h('form', { class: 'card form', onsubmit: guard(async e => {
        e.preventDefault();
        await api('/social', { method: 'PUT', body: { ...Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value.trim()])), whatsapp: wa.value } });
        toast('Redes guardadas. Ya se ven en el sitio.'); route();
      }) }, h('h2', {}, 'Enlaces'), h('p', { class: 'card__sub' }, 'Pegá la dirección completa de cada perfil. Las que quedan vacías no aparecen en el sitio.'),
        s.networks.map(n => field(n.label, inputs[n.key])),
        field('WhatsApp de Secretaría', wa, 'Con código de país y área, sin 0 ni 15. Aparece en el pie y es el respaldo del formulario de contacto.'),
        h('button', { class: 'btn btn--primary', type: 'submit' }, 'Guardar enlaces')),
      h('div', { class: 'form' },
        h('section', { class: 'card form' }, h('h2', {}, ig.connected ? 'Instagram conectado' : 'Conectar Instagram'),
          ig.connected ? h('p', {}, `Última actualización: ${fmtDate(ig.fetchedAt)}. ${days !== null ? `El token se renueva solo; vence en ${days} días.` : ''}`) : h('ol', { class: 'steps' },
            h('li', {}, 'La cuenta de Instagram del club tiene que ser de Empresa o de Creador.'),
            h('li', {}, 'El administrador de la cuenta crea una app en developers.facebook.com con "API de Instagram con inicio de sesión de Instagram".'),
            h('li', {}, 'Agrega la cuenta del club como evaluadora, acepta la invitación y genera el token desde la configuración de la app.'),
            h('li', {}, 'Pega el token acá. Se guarda cifrado y se renueva automáticamente. Las últimas 8 publicaciones aparecen en el inicio.')),
          ig.lastError ? h('p', { class: 'err' }, `Último error: ${ig.lastError}`) : null,
          h('form', { class: 'form', onsubmit: guard(async e => {
            e.preventDefault();
            if (!token.value.trim()) return toast('Pegá el token primero.', true);
            const r = await api('/instagram', { method: 'PUT', body: { token: token.value.trim() } });
            toast(`Conectado: ${r.count} publicaciones`); route();
          }) }, field('Token de acceso', token), h('div', { class: 'row' }, h('button', { class: 'btn btn--primary', type: 'submit' }, ig.connected ? 'Reemplazar token' : 'Conectar'),
            ig.connected ? h('button', { class: 'btn', type: 'button', onclick: guard(async () => { const r = await api('/instagram/sync', { method: 'POST' }); toast(`Actualizado: ${r.count} publicaciones`); route(); }) }, 'Actualizar ahora') : null,
            ig.connected ? h('button', { class: 'btn btn--danger', type: 'button', onclick: guard(async () => {
              if (!await confirmDialog('Desconectar Instagram', 'La sección deja de aparecer en el sitio.', 'Desconectar')) return;
              await api('/instagram', { method: 'PUT', body: { token: '' } }); route();
            }) }, 'Desconectar') : null))),
        h('section', { class: 'card form' }, h('h2', {}, 'YouTube · TRC Play'),
          h('p', { class: 'card__sub' }, yt.channelId ? `Canal ${yt.channelId}. Los últimos 3 videos aparecen en el inicio y se actualizan cada hora.${yt.fetchedAt ? ` Última actualización: ${fmtDate(yt.fetchedAt)}.` : ''}`
            : 'No hace falta token: alcanza con que el enlace de YouTube sea el del canal con su ID (youtube.com/channel/UC…). Lo encontrás en YouTube, en Configuración > Configuración avanzada.'),
          yt.lastError ? h('p', { class: 'err' }, `Último error: ${yt.lastError}`) : null,
          yt.channelId ? h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: guard(async () => { const r = await api('/youtube/sync', { method: 'POST' }); toast(`Actualizado: ${r.count} videos`); route(); }) }, 'Actualizar ahora')) : null))),
    ig.posts.length ? h('section', { class: 'card' }, h('h2', {}, 'Instagram: lo que se muestra'), h('div', { class: 'ig' }, ig.posts.slice(0, 8).map(p => h('a', { href: p.permalink, target: '_blank', rel: 'noopener' }, h('img', { src: p.thumbnail_url || p.media_url, alt: (p.caption || 'Publicación').slice(0, 100), loading: 'lazy', referrerpolicy: 'no-referrer' }))))) : null,
    yt.videos.length ? h('section', { class: 'card' }, h('h2', {}, 'YouTube: lo que se muestra'), h('div', { class: 'ig ig--wide' }, yt.videos.slice(0, 3).map(v => h('a', { href: `https://www.youtube.com/watch?v=${v.id}`, target: '_blank', rel: 'noopener', title: v.title }, h('img', { src: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`, alt: v.title, loading: 'lazy', referrerpolicy: 'no-referrer' }))))) : null,
  ]);
}

// ---------- Correo ----------
async function viewMail() {
  const c = await api('/smtp');
  const host = h('input', { type: 'text', value: c.host, placeholder: 'smtp.gmail.com' });
  const port = h('input', { type: 'number', value: c.port, min: 1, max: 65535 });
  const user = h('input', { type: 'text', value: c.user, autocomplete: 'off' });
  const password = h('input', { type: 'password', autocomplete: 'new-password', placeholder: c.hasPassword ? 'Guardada. Dejala vacía para no cambiarla.' : '' });
  const from = h('input', { type: 'text', value: c.from, placeholder: 'Tala Rugby Club <cuenta@gmail.com>' });
  const notifyTo = h('input', { type: 'email', value: c.notifyTo, placeholder: 'secretaria@dominio.com' });
  const testTo = h('input', { type: 'email', value: state.user.email });
  const preset = (label, h1, p1) => h('button', { class: 'chip', type: 'button', onclick: () => { host.value = h1; port.value = p1; } }, label);
  shell('#/correo', [
    pageHead('Correo', 'Para recibir por email cada mensaje del formulario de contacto.'),
    c.lastError ? alertRow({ level: 'serious', title: 'Falló el último envío', detail: c.lastError }) : null,
    h('div', { class: 'grid2' },
      h('form', { class: 'card form', onsubmit: guard(async e => {
        e.preventDefault();
        await api('/smtp', { method: 'PUT', body: { host: host.value, port: port.value, user: user.value, password: password.value, from: from.value, notifyTo: notifyTo.value } });
        toast('Configuración guardada'); route();
      }) }, h('h2', {}, 'Servidor SMTP'), h('div', { class: 'preset' }, preset('Gmail', 'smtp.gmail.com', 465), preset('Hostinger Email', 'smtp.hostinger.com', 465), preset('Resend', 'smtp.resend.com', 465)),
        field('Servidor', host), field('Puerto', port, '465 con SSL o 587 con STARTTLS.'), field('Usuario', user), field('Contraseña o clave', password, 'Con Gmail, una "contraseña de aplicación". Se guarda cifrada.'), field('Remitente', from), field('Recibe los mensajes', notifyTo),
        h('button', { class: 'btn btn--primary', type: 'submit' }, 'Guardar')),
      h('form', { class: 'card form', onsubmit: guard(async e => {
        e.preventDefault();
        await api('/smtp/test', { method: 'POST', body: { to: testTo.value } }); toast('Correo de prueba enviado');
      }) }, h('h2', {}, 'Probar'), h('p', { class: 'card__sub' }, 'Guardá primero la configuración.'), field('Enviar una prueba a', testTo), h('button', { class: 'btn', type: 'submit' }, 'Enviar prueba'))),
  ]);
}

// ---------- Ajustes ----------
async function viewSettings() {
  const [users, audit] = await Promise.all([api('/users'), api('/audit')]);
  const name = h('input', { type: 'text', required: true }), email = h('input', { type: 'email', required: true, autocomplete: 'off' }), pass = h('input', { type: 'password', required: true, autocomplete: 'new-password', minlength: 10 });
  const cur = h('input', { type: 'password', required: true, autocomplete: 'current-password' }), next = h('input', { type: 'password', required: true, autocomplete: 'new-password', minlength: 10 });
  shell('#/ajustes', [
    pageHead('Ajustes', 'Usuarios, seguridad y respaldo.', h('a', { class: 'btn', href: '/api/admin/backup', download: true }, 'Descargar respaldo')),
    h('div', { class: 'grid2' },
      h('section', { class: 'card' }, h('h2', {}, 'Usuarios'), h('div', { class: 'list' }, users.map(u => h('div', { class: 'item' },
        h('div', { class: 'item__body' }, h('strong', {}, u.name), h('p', {}, `${u.email} · Último ingreso: ${fmtDate(u.last_login_at)}`)),
        u.id === state.user.id ? h('span', { class: 'badge' }, 'Vos') : h('button', { class: 'btn btn--icon btn--danger', 'aria-label': `Eliminar a ${u.name}`, onclick: guard(async () => {
          if (!await confirmDialog('Eliminar usuario', `${u.name} ya no va a poder ingresar.`)) return;
          await api(`/users/${u.id}`, { method: 'DELETE' }); route();
        }) }, icon('trash')))))),
      h('div', { class: 'form' },
        h('form', { class: 'card form', onsubmit: guard(async e => {
          e.preventDefault(); await api('/users', { method: 'POST', body: { name: name.value, email: email.value, password: pass.value } }); toast('Usuario creado'); route();
        }) }, h('h2', {}, 'Agregar usuario'), field('Nombre', name), field('Email', email), field('Contraseña', pass, 'Al menos 10 caracteres.'), h('button', { class: 'btn btn--primary', type: 'submit' }, 'Crear usuario')),
        h('form', { class: 'card form', onsubmit: guard(async e => {
          e.preventDefault(); await api('/password', { method: 'POST', body: { current: cur.value, next: next.value } }); toast('Contraseña actualizada'); cur.value = ''; next.value = '';
        }) }, h('h2', {}, 'Cambiar mi contraseña'), field('Contraseña actual', cur), field('Contraseña nueva', next), h('button', { class: 'btn', type: 'submit' }, 'Cambiar')))),
    h('section', { class: 'card' }, h('h2', {}, 'Actividad reciente'), audit.length ? h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Fecha', 'Usuario', 'Acción', 'Detalle'].map(t => h('th', {}, t)))),
      h('tbody', {}, audit.map(a => h('tr', {}, h('td', { class: 'muted' }, fmtDate(a.at)), h('td', {}, a.actor), h('td', {}, a.action), h('td', { class: 'muted' }, a.detail)))))) : h('p', { class: 'empty' }, 'Sin actividad.')),
  ]);
}

// ---------- Router ----------
async function route() {
  if (!state.user) {
    try { state.user = await api('/me'); } catch { return renderLogin(); }
  }
  const hash = location.hash || '#/';
  const lead = hash.match(/^#\/contactos\/(\d+)$/);
  const post = hash.match(/^#\/blog\/(\d+|nueva)$/);
  try {
    if (lead) await viewLead(lead[1]);
    else if (hash === '#/contactos') await viewLeads();
    else if (post) await viewPost(post[1]);
    else if (hash === '#/blog') await viewPosts();
    else if (hash === '#/imagenes') await viewImages();
    else if (hash === '#/faq') await viewFaq();
    else if (hash === '#/seo') await viewSeo();
    else if (hash === '#/redes' || hash === '#/instagram') await viewSocial();
    else if (hash === '#/correo') await viewMail();
    else if (hash === '#/ajustes') await viewSettings();
    else await viewHome();
  } catch (err) {
    if (state.user) toast(err.message, true);
  }
}
addEventListener('hashchange', route);
route();
