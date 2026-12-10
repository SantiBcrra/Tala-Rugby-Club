// Componentes que funcionan con o sin animaciones: formulario de contacto, visor de fotos,
// subnavegación de Deportes y línea de tiempo del club.
import gsap from 'gsap';
import { SITE, IG_DM, MOTIVOS } from '../../content/site.mjs';

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];

/* ---------- Contacto ----------
   Se arma el mensaje con los datos del formulario y, si el club cargó un WhatsApp (content/site.mjs → SITE.whatsapp),
   se abre el chat con el mensaje listo; si no, se copia y se abre el chat de Instagram del club. */
const escHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function initContactForm() {
  const form = $('[data-contact-form]');
  if (!form) return;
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
    if (SITE.whatsapp) {
      const url = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
      if (!openTab(url)) location.href = url;
      status.innerHTML = `<strong>¡Gracias, ${first}!</strong> Abrimos WhatsApp con tu mensaje listo: solo falta tocar Enviar.`;
      submit.disabled = false;
      return;
    }

    // sin WhatsApp: copiar el mensaje y abrir el chat de Instagram del club
    let copied = false;
    try { await navigator.clipboard.writeText(text); copied = true; } catch (err) { /* sin permiso: queda el cuadro para copiar a mano */ }
    const opened = openTab(IG_DM);
    copyBox.hidden = false;
    $('textarea', copyBox).value = text;
    status.innerHTML = copied
      ? `<strong>¡Listo, ${first}!</strong> Copiamos tu mensaje${opened ? ' y abrimos el chat de Instagram del club' : ''}: pegalo y tocá Enviar.${opened ? '' : ` <a href="${IG_DM}" target="_blank" rel="noopener">Abrir el chat de Instagram</a>.`}`
      : `<strong>Ya casi, ${first}.</strong> Copiá el mensaje de abajo y pegalo en el chat de Instagram del club.${opened ? '' : ` <a href="${IG_DM}" target="_blank" rel="noopener">Abrir el chat</a>.`}`;
    submit.disabled = false;
  });

  $('[data-copy-msg]', form)?.addEventListener('click', async () => {
    const ta = $('textarea', copyBox);
    try { await navigator.clipboard.writeText(ta.value); status.innerHTML = '<strong>Mensaje copiado.</strong> Pegalo en el chat de Instagram del club.'; }
    catch (err) { ta.select(); status.textContent = 'Seleccionamos el mensaje: copialo con Ctrl+C (o mantené apretado en el celular).'; }
  });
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
