// Componentes que funcionan con o sin animaciones: preguntas frecuentes, filtro del blog, formulario de contacto,
// métricas, aviso del panel, compartir, visor de fotos, subnavegación de Deportes y línea de tiempo del club.
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SITE, IG_DM, MOTIVOS } from '../../content/site.mjs';

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];

/* ---------- Preguntas frecuentes: acordeón + filtro por tema ---------- */
export function initFaq() {
  $$('[data-faq]').forEach((acc) => {
    acc.addEventListener('click', (e) => {
      const btn = e.target.closest('.acc__btn');
      if (!btn) return;
      const open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      document.getElementById(btn.getAttribute('aria-controls'))?.classList.toggle('is-open', !open);
      setTimeout(() => ScrollTrigger.refresh(), 500);
    });
  });
  const filters = $$('[data-faq-filter]');
  const status = $('[data-faq-status]');
  filters.forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.faqFilter;
    filters.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    let n = 0;
    $$('.acc__item').forEach((it) => {
      const show = key === 'all' || it.dataset.faqGroup === key;
      it.classList.toggle('is-hidden', !show);
      if (show) n++;
    });
    if (status) status.textContent = `${n} ${n === 1 ? 'pregunta' : 'preguntas'}`;
    ScrollTrigger.refresh();
  }));
}

/* ---------- Blog: filtro por categoría con Flip ---------- */
export function initBlogFilter({ reduce }) {
  const grid = $('[data-blog-grid]');
  if (!grid) return;
  const chips = $$('[data-filter]');
  const status = $('[data-filter-status]');
  chips.forEach((c) => c.addEventListener('click', () => {
    const key = c.dataset.filter;
    chips.forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
    const cards = $$('.pcard', grid);
    const state = reduce ? null : Flip.getState(cards);
    let n = 0;
    cards.forEach((card) => {
      const show = key === 'all' || card.dataset.cat === key;
      card.classList.toggle('is-hidden', !show);
      if (show) n++;
    });
    if (status) status.textContent = `${n} ${n === 1 ? 'nota' : 'notas'}`;
    if (state) {
      Flip.from(state, {
        duration: .6, ease: 'expo.out', absolute: true, scale: true,
        onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: .94 }, { opacity: 1, scale: 1, duration: .5 }),
        onLeave: (els) => gsap.to(els, { opacity: 0, scale: .94, duration: .3 }),
        onComplete: () => ScrollTrigger.refresh(),
      });
    } else ScrollTrigger.refresh();
  }));
}

/* ---------- Contacto ----------
   Con el servidor del club: el contacto se guarda en el panel (y llega por email si está configurado).
   Sin servidor (sitio publicado como archivos estáticos) o si falla: se arma el mensaje y, si el club cargó un WhatsApp
   (content/site.mjs → SITE.whatsapp), se abre el chat con el mensaje listo; si no, se copia y se abre el chat de Instagram. */
const escHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function initContactForm() {
  const form = $('[data-contact-form]');
  if (!form) return;
  // El servidor completa data-wa y data-igdm con lo que se cargó en el panel (Redes sociales); sin servidor, valen los de content/site.mjs.
  const WA = (form.dataset.wa ?? SITE.whatsapp ?? '').replace(/\D/g, '');
  const DM = form.dataset.igdm || IG_DM;
  const status = $('[data-form-status]', form);
  const copyBox = $('[data-form-copy]', form);
  const submit = $('button[type="submit"]', form);
  const rules = {
    nombre: (v) => v.trim().length >= 2,
    telefono: (v) => v.replace(/\D/g, '').length >= 8,
    motivo: (v) => Boolean(v),
  };
  const setError = (name, bad) => {
    const input = form.elements[name];
    input.setAttribute('aria-invalid', bad ? 'true' : 'false');
    const err = document.getElementById(`${input.id}-err`);
    if (err) err.hidden = !bad;
  };
  Object.keys(rules).forEach((name) => {
    const input = form.elements[name];
    input.addEventListener('input', () => { if (input.getAttribute('aria-invalid') === 'true' && rules[name](input.value)) setError(name, false); });
    input.addEventListener('blur', () => { if (input.value) setError(name, !rules[name](input.value)); });
  });
  // ?motivo=hockey preselecciona el motivo (lo usan los botones de otras páginas)
  const pre = new URLSearchParams(location.search).get('motivo');
  if (pre && MOTIVOS[pre]) form.elements.motivo.value = pre;

  const compose = (d) => [
    `¡Hola! Soy ${d.nombre.trim()}.`,
    `Consulta: ${MOTIVOS[d.motivo] || d.motivo}.`,
    d.edad?.trim() ? `Edad / año de nacimiento: ${d.edad.trim()}.` : '',
    d.mensaje?.trim() || '',
    `Mi teléfono: ${d.telefono.trim()}`,
  ].filter(Boolean).join('\n');

  const openTab = (url) => {
    // sin 'noopener' en las opciones: con esa opción window.open siempre devuelve null
    const win = window.open(url, '_blank');
    if (win) { win.opener = null; return true; }
    return false;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (form.elements.web?.value) return; // trampa para robots
    const bad = Object.keys(rules).filter((name) => !rules[name](form.elements[name].value));
    Object.keys(rules).forEach((name) => setError(name, bad.includes(name)));
    if (bad.length) {
      form.elements[bad[0]].focus();
      status.textContent = 'Revisá los campos marcados.';
      return;
    }
    const d = Object.fromEntries(new FormData(form));
    const text = compose(d);
    const first = escHtml(d.nombre.trim().split(' ')[0]);
    submit.disabled = true;
    status.textContent = 'Enviando…';

    // 1) con servidor: queda guardado en el panel
    try {
      const res = await fetch('/api/contacto', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) });
      const body = await res.json().catch(() => null);
      if (res.status === 422 && body?.errores) {
        body.errores.filter((f) => rules[f]).forEach((f) => setError(f, true));
        form.elements[body.errores[0]]?.focus();
        status.textContent = 'Revisá los campos marcados.';
        submit.disabled = false;
        return;
      }
      if (res.status === 429) { status.textContent = body?.error || 'Demasiados envíos. Esperá unos minutos.'; submit.disabled = false; return; }
      if (res.ok && body?.ok) {
        track('contacto_enviado', d.motivo);
        form.reset();
        copyBox.hidden = true;
        const urgent = WA ? `https://wa.me/${WA}?text=${encodeURIComponent(text)}` : DM;
        status.innerHTML = `<strong>¡Gracias, ${first}!</strong> Recibimos tu consulta: te escribimos a la brevedad al teléfono que dejaste. <a href="${urgent}" target="_blank" rel="noopener">¿Es urgente? Escribinos por ${WA ? 'WhatsApp' : 'Instagram'}</a>.`;
        submit.disabled = false;
        return;
      }
    } catch (err) { /* sin servidor: sigue abajo */ }

    // 2) sin servidor
    if (WA) {
      const url = `https://wa.me/${WA}?text=${encodeURIComponent(text)}`;
      if (!openTab(url)) location.href = url;
      status.innerHTML = `<strong>¡Gracias, ${first}!</strong> Abrimos WhatsApp con tu mensaje listo: solo falta tocar Enviar.`;
      submit.disabled = false;
      return;
    }

    // sin WhatsApp: copiar el mensaje y abrir el chat de Instagram del club
    let copied = false;
    try { await navigator.clipboard.writeText(text); copied = true; } catch (err) { /* sin permiso: queda el cuadro para copiar a mano */ }
    const opened = openTab(DM);
    copyBox.hidden = false;
    $('textarea', copyBox).value = text;
    status.innerHTML = copied
      ? `<strong>¡Listo, ${first}!</strong> Copiamos tu mensaje${opened ? ' y abrimos el chat de Instagram del club' : ''}: pegalo y tocá Enviar.${opened ? '' : ` <a href="${DM}" target="_blank" rel="noopener">Abrir el chat de Instagram</a>.`}`
      : `<strong>Ya casi, ${first}.</strong> Copiá el mensaje de abajo y pegalo en el chat de Instagram del club.${opened ? '' : ` <a href="${DM}" target="_blank" rel="noopener">Abrir el chat</a>.`}`;
    submit.disabled = false;
  });

  $('[data-copy-msg]', form)?.addEventListener('click', async () => {
    const ta = $('textarea', copyBox);
    try { await navigator.clipboard.writeText(ta.value); status.innerHTML = '<strong>Mensaje copiado.</strong> Pegalo en el chat de Instagram del club.'; }
    catch (err) { ta.select(); status.textContent = 'Seleccionamos el mensaje: copialo con Ctrl+C (o mantené apretado en el celular).'; }
  });
}

/* ---------- Métricas sin cookies (las ve el panel en Resumen) ---------- */
export function track(t, d = '') {
  if (import.meta.env.DEV) return; // npm run dev:site no tiene servidor
  const body = JSON.stringify({ t, p: location.pathname, r: document.referrer, d });
  try {
    if (navigator.sendBeacon) navigator.sendBeacon('/api/e', new Blob([body], { type: 'text/plain' }));
    else fetch('/api/e', { method: 'POST', body, keepalive: true }).catch(() => {});
  } catch (e) { /* sin servidor: no pasa nada */ }
}

export function initTracking() {
  track('pageview');
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    if (/wa\.me|wa\.link|whatsapp\.com/.test(a.href) && !/wa\.me\/\?text=/.test(a.href)) track('whatsapp_click');
    else if (/google\.[^/]+\/maps|maps\.google|maps\.app\.goo\.gl/.test(a.href)) track('mapa_click');
    else if (a.protocol === 'tel:') track('telefono_click');
    else if (/instagram\.com|ig\.me|facebook\.com|youtube\.com|tiktok\.com|x\.com\//.test(a.href)) track('red_social_click');
  });
}

/* ---------- Aviso del panel (SEO y avisos): se puede cerrar y no vuelve en la visita ---------- */
export function initNotice() {
  const n = $('[data-notice]');
  if (!n) return;
  const key = `tala-notice:${n.textContent.trim().slice(0, 60)}`;
  try { if (sessionStorage.getItem(key)) { n.remove(); return; } } catch (e) { /* modo privado */ }
  $('[data-notice-close]', n).addEventListener('click', () => {
    n.classList.add('is-gone');
    setTimeout(() => n.remove(), 400);
    try { sessionStorage.setItem(key, '1'); } catch (e) { /* modo privado */ }
  });
}

/* ---------- Nota: copiar enlace ---------- */
export function initShare() {
  $$('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
    const ok = btn.parentElement.querySelector('.share__ok');
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      if (ok) ok.textContent = 'Enlace copiado';
    } catch (e) {
      if (ok) ok.textContent = 'No se pudo copiar';
    }
    setTimeout(() => { if (ok) ok.textContent = ''; }, 2400);
  }));
}

/* ---------- Visor de fotos ---------- */
export function initLightbox({ lenis, reduce }) {
  const dlg = $('[data-lb]');
  if (!dlg) return;
  const img = $('.lb__img', dlg);
  const cap = $('.lb__cap', dlg);
  const count = $('.lb__count', dlg);
  let items = [];
  let idx = 0;
  let opener = null;

  const largest = (el) => {
    const im = el.querySelector('img');
    const set = (im.getAttribute('srcset') || '').split(',').map((s) => s.trim().split(/\s+/)).filter((p) => p[0]);
    set.sort((a, b) => parseInt(b[1], 10) - parseInt(a[1], 10));
    return { src: set[0]?.[0] || im.currentSrc || im.src, alt: im.alt };
  };
  const show = (i) => {
    idx = (i + items.length) % items.length;
    const el = items[idx];
    const { src, alt } = largest(el);
    img.src = src;
    img.alt = alt;
    cap.textContent = el.dataset.caption || alt; // el texto se carga en el panel (Imágenes → galería)
    count.textContent = `${idx + 1} / ${items.length}`;
    if (!reduce) gsap.fromTo(img, { opacity: 0, scale: .97 }, { opacity: 1, scale: 1, duration: .45, ease: 'expo.out' });
  };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-lb-item]');
    if (!el) return;
    const group = el.closest('[data-gallery]') || document;
    items = $$('[data-lb-item]', group);
    opener = el;
    show(items.indexOf(el));
    dlg.showModal();
    lenis?.stop();
  });
  $('[data-lb-close]', dlg).addEventListener('click', () => dlg.close());
  $('[data-lb-prev]', dlg).addEventListener('click', () => show(idx - 1));
  $('[data-lb-next]', dlg).addEventListener('click', () => show(idx + 1));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') show(idx + 1);
    if (e.key === 'ArrowLeft') show(idx - 1);
  });
  // deslizar en el celular
  let x0 = null;
  dlg.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  dlg.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
    x0 = null;
  });
  dlg.addEventListener('close', () => { lenis?.start(); opener?.focus({ preventScroll: true }); });
}

/* ---------- Deportes: subnavegación que marca la sección actual ---------- */
export function initSubnav() {
  const nav = $('[data-subnav]');
  if (!nav) return;
  const links = $$('a', nav);
  const map = new Map(links.map((a) => [a.hash.slice(1), a]));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      links.forEach((a) => { a.classList.remove('is-active'); a.removeAttribute('aria-current'); });
      const a = map.get(en.target.id);
      if (a) {
        a.classList.add('is-active');
        a.setAttribute('aria-current', 'true');
        nav.querySelector('.subnav__in').scrollTo({ left: a.offsetLeft - 16, behavior: 'smooth' });
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  map.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
}

/* ---------- Club: línea de tiempo con progreso ---------- */
export function initTimeline({ reduce }) {
  const tl = $('[data-timeline]');
  if (!tl || reduce) return;
  gsap.to('[data-tl-progress]', {
    scaleY: 1, ease: 'none',
    scrollTrigger: { trigger: $('.tl', tl), start: 'top 70%', end: 'bottom 60%', scrub: .4 },
  });
  $$('.tl__item', tl).forEach((it) => {
    gsap.from(it.children, {
      x: (i) => (i === 0 ? -30 : 30), opacity: 0, duration: 1, ease: 'expo.out', stagger: .08,
      scrollTrigger: { trigger: it, start: 'top 82%', once: true },
    });
  });
}
