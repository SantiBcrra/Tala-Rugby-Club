import '@fontsource/bebas-neue/latin-400.css';
import '@fontsource-variable/source-sans-3/wght.css';
import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { Flip } from 'gsap/Flip';
import Lenis from 'lenis';
import { initTransitions } from './fx/transitions.js';
import { initFaq, initBlogFilter, initContactForm, initShare, initLightbox, initSubnav, initTimeline, initTracking, initNotice } from './fx/pages.js';
import { initMarquee } from './fx/marquee.js';
import { initMagnetic } from './fx/pointer.js';
import { initTrail } from './fx/trail.js';
import { initHeroSlides } from './fx/hero.js';

gsap.registerPlugin(ScrollTrigger, SplitText, Flip);

const html = document.documentElement;
html.classList.add('motion-ready');
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---------- Scroll suave ---------- */
let lenis = null;
if (!reduce) {
  lenis = new Lenis({ duration: 1.1, easing: (t) => 1 - Math.pow(1 - t, 4) });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  window.__lenis = lenis; // para pruebas automáticas
}

/* ---------- Transición de entrada ---------- */
const entered = initTransitions({ reduce });

/* ---------- Navegación ---------- */
const nav = $('[data-nav]');
const subnav = $('[data-subnav]');
let lastY = 0;
const onScroll = (y) => {
  nav.classList.toggle('is-solid', y > 40);
  const hide = y > lastY && y > 480 && !html.classList.contains('menu-open');
  nav.classList.toggle('is-hidden', hide);
  html.classList.toggle('nav-hidden', hide);
  lastY = y;
};
if (lenis) lenis.on('scroll', ({ scroll }) => onScroll(scroll));
else addEventListener('scroll', () => onScroll(scrollY), { passive: true });
onScroll(scrollY);

// anclas internas (#mapa, #rugby…) con Lenis, descontando las barras fijas
const anchorOffset = () => -((subnav ? subnav.offsetHeight : 0) + 16);
$$('a[href*="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const url = new URL(a.href, location.href);
    if (url.pathname !== location.pathname || !url.hash) return;
    const target = url.hash === '#main' ? 0 : $(url.hash);
    if (target === null) return;
    e.preventDefault();
    closeMenu();
    if (lenis) lenis.scrollTo(target, { offset: target === 0 ? 0 : anchorOffset(), duration: 1.3 });
    else window.scrollTo({ top: target === 0 ? 0 : target.getBoundingClientRect().top + scrollY + anchorOffset() });
    if (target !== 0) history.replaceState(null, '', url.hash);
  });
});
// llegar desde otra página con #ancla
if (location.hash && lenis) {
  const t = $(location.hash);
  if (t) entered.then(() => setTimeout(() => lenis.scrollTo(t, { offset: anchorOffset(), immediate: true }), 50));
}

/* ---------- Menú móvil: las rayas entran de costado ---------- */
const menuBtn = $('[data-menu-btn]');
const menu = $('[data-menu]');
function openMenu() {
  menu.hidden = false;
  html.classList.add('menu-open');
  menuBtn.setAttribute('aria-expanded', 'true');
  menuBtn.setAttribute('aria-label', 'Cerrar menú');
  lenis?.stop();
  if (!reduce) {
    gsap.fromTo($$('.menu__bg span', menu), { scaleX: 0 }, { scaleX: 1, transformOrigin: (i) => (i % 2 ? '100% 50%' : '0% 50%'), duration: .65, stagger: .05, ease: 'expo.out' });
    gsap.fromTo($$('.menu__links a, .menu__foot p', menu), { x: -40, opacity: 0 }, { x: 0, opacity: 1, duration: .7, stagger: .045, delay: .15, ease: 'expo.out' });
  }
  $('a', menu).focus({ preventScroll: true });
}
function closeMenu() {
  if (!menu || menu.hidden) return;
  html.classList.remove('menu-open');
  menuBtn.setAttribute('aria-expanded', 'false');
  menuBtn.setAttribute('aria-label', 'Abrir menú');
  lenis?.start();
  if (reduce) { menu.hidden = true; return; }
  gsap.to($$('.menu__links a, .menu__foot p', menu), { opacity: 0, duration: .2 });
  gsap.to($$('.menu__bg span', menu), { scaleX: 0, duration: .45, stagger: .04, ease: 'expo.in', onComplete: () => { menu.hidden = true; } });
}
menuBtn.addEventListener('click', () => (menu.hidden ? openMenu() : closeMenu()));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { closeMenu(); menuBtn.focus(); } });
// el foco no se escapa del menú abierto
menu.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const items = [menuBtn, ...$$('a', menu)];
  const i = items.indexOf(document.activeElement);
  if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
  else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
});

/* ---------- Componentes (funcionan también sin animaciones) ---------- */
initTracking();
initNotice();
initFaq();
initBlogFilter({ reduce });
initContactForm();
initShare();
initLightbox({ lenis, reduce });
initSubnav();
initHeroSlides({ reduce, entered });

/* ---------- Animaciones ---------- */
function initMotion() {
  const mm = gsap.matchMedia();

  mm.add('(prefers-reduced-motion: no-preference)', () => {
    /* Portada: la presentación entra a rayas (como la camiseta), suben las palabras y aparece el escudo */
    const hero = $('[data-hero]');
    if (hero) {
      const bands = $$('[data-hero-bands] span', hero);
      const words = $$('[data-hero-word]', hero);
      entered.then(() => {
        const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
        tl.fromTo('[data-hero-img]', { scale: 1.22 }, { scale: 1, duration: 2.4 }, 0)
          .to(bands, { scaleX: 0, duration: 1.1, stagger: { each: .07, from: 'random' }, ease: 'expo.inOut' }, 0)
          .to(words, { y: 0, yPercent: 0, duration: 1.3, stagger: .14 }, .45)
          .fromTo('[data-hero-badge]', { opacity: 0, scale: .6 }, { opacity: 1, scale: 1, duration: 1.2, ease: 'expo.out' }, .8)
          .fromTo('[data-hero-in]', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, stagger: .1 }, .9)
          .fromTo('[data-event-bar]', { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .9 }, 1.1);
      });
      // al bajar: la foto se mueve más lento y las líneas del título se separan
      gsap.to('[data-hero-img]', { yPercent: 14, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('.hero__line:first-child', { xPercent: -8, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('.hero__line--2', { xPercent: 8, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    }

    /* Encabezados de páginas internas: letras que suben */
    $$('[data-chars]').forEach((el) => {
      const split = SplitText.create(el, { type: 'lines,chars', mask: 'lines', linesClass: 'line' });
      gsap.set(el, { visibility: 'visible' });
      gsap.set(split.chars, { yPercent: 115 });
      entered.then(() => gsap.to(split.chars, { yPercent: 0, duration: 1.15, stagger: .03, ease: 'expo.out', delay: .1 }));
    });
    $$('.phero [data-fade], .article__head [data-fade]').forEach((el, i) => {
      entered.then(() => gsap.fromTo(el, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, ease: 'expo.out', delay: .35 + i * .1 }));
    });
    $$('[data-fade]').filter((el) => !el.closest('.phero, .article__head')).forEach((el) => {
      gsap.fromTo(el, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
    });
    // fondo de las portadas internas: entra a rayas y se mueve con el scroll
    $$('[data-phero-bg]').forEach((bg) => {
      const img = bg.querySelector('img');
      gsap.fromTo(img, { scale: 1.2 }, { scale: 1, duration: 2.2, ease: 'expo.out' });
      gsap.to(img, { yPercent: 12, ease: 'none', scrollTrigger: { trigger: bg.closest('.phero'), start: 'top top', end: 'bottom top', scrub: true } });
    });

    /* Títulos: líneas que suben desde una máscara */
    $$('[data-lines]').forEach((el) => {
      const inHead = el.closest('.article__head');
      SplitText.create(el, {
        type: 'lines', mask: 'lines', linesClass: 'line', autoSplit: true,
        onSplit(self) {
          gsap.set(el, { visibility: 'visible' });
          if (inHead) {
            gsap.set(self.lines, { yPercent: 115 });
            entered.then(() => gsap.to(self.lines, { yPercent: 0, duration: 1.3, stagger: .1, ease: 'expo.out', delay: .1 }));
            return undefined;
          }
          return gsap.from(self.lines, { yPercent: 115, duration: 1.2, stagger: .1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
        },
      });
    });

    /* Fotos que entran a rayas (portada de cada nota y foto del club) */
    $$('[data-strips]').forEach((box) => {
      const img = box.querySelector('img');
      const tl = gsap.timeline({ paused: true })
        .fromTo(img, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.3, ease: 'expo.inOut' })
        .from(img, { scale: 1.15, duration: 1.8, ease: 'expo.out' }, '<.15');
      if (box.classList.contains('article__cover')) entered.then(() => tl.delay(.25).play());
      else ScrollTrigger.create({ trigger: box, start: 'top 85%', once: true, onEnter: () => tl.play() });
    });

    /* Listas y grillas escalonadas (con el mismo "back" del sistema de diseño) */
    $$('[data-stagger]').forEach((list) => {
      gsap.from(list.children, { y: 36, opacity: 0, scale: .96, duration: .7, stagger: .08, ease: 'back.out(1.4)', scrollTrigger: { trigger: list, start: 'top 88%', once: true } });
    });
    $$('[data-gallery]').forEach((g) => {
      ScrollTrigger.batch(g.children, { start: 'top 92%', once: true, onEnter: (els) => gsap.from(els, { y: 40, opacity: 0, duration: .9, stagger: .07, ease: 'expo.out' }) });
    });

    /* Frase del club: las palabras se encienden al bajar */
    $$('[data-scrub-words]').forEach((el) => {
      const split = SplitText.create(el, { type: 'words', wordsClass: 'sw' });
      gsap.fromTo(split.words, { opacity: .14 }, { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 50%', scrub: .5 } });
    });

    /* Números que cuentan */
    const fmt = new Intl.NumberFormat('es-AR');
    $$('[data-count]').forEach((el) => {
      const end = Number(el.dataset.count);
      const plain = el.hasAttribute('data-plain');
      const start = plain ? Math.max(0, end - 60) : 0;
      const o = { v: start };
      el.textContent = plain ? String(start) : '0';
      gsap.to(o, {
        v: end, duration: 2, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 92%', once: true },
        onUpdate: () => { el.textContent = plain ? String(Math.round(o.v)) : fmt.format(Math.round(o.v)); },
      });
    });

    /* Deportes: el título entra palabra por palabra (como en el componente original) */
    const tssH = $('.tss__h');
    if (tssH) {
      const split = SplitText.create(tssH, { type: 'words', mask: 'words' });
      gsap.from(split.words, { yPercent: 110, rotate: 4, duration: 1.1, stagger: .06, ease: 'expo.out', scrollTrigger: { trigger: tssH, start: 'top 85%', once: true } });
    }

    /* Palmarés: los años del Torneo de Córdoba aparecen de a uno */
    const years = $$('.years li');
    if (years.length) gsap.from(years, { y: 18, opacity: 0, duration: .5, stagger: .035, ease: 'back.out(1.6)', scrollTrigger: { trigger: '.years', start: 'top 88%', once: true } });

    /* CTA: fondo con parallax */
    $$('[data-cta-bg]').forEach((bg) => {
      gsap.fromTo(bg, { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: bg.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    /* Escudos que flotan */
    gsap.to('[data-float]', { y: -10, duration: 2.8, ease: 'sine.inOut', yoyo: true, repeat: -1 });

    /* Nota: párrafos que aparecen */
    ScrollTrigger.batch('[data-prose] > *', {
      start: 'top 92%', once: true,
      onEnter: (els) => gsap.fromTo(els, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .9, stagger: .07, ease: 'expo.out' }),
    });

    /* Footer: "Tala 1944" sube letra por letra y la pelota entra de costado */
    $$('[data-footer-word] > span').forEach((s) => {
      s.innerHTML = [...s.textContent].map((c) => `<span class="fw">${c}</span>`).join('');
    });
    const fw = $('[data-footer-word]');
    if (fw) {
      gsap.timeline({ scrollTrigger: { trigger: fw, start: 'top 98%', once: true } })
        .from($$('.fw', fw), { yPercent: 100, duration: 1.2, stagger: .05, ease: 'expo.out' })
        .from($('.pelota', fw), { x: '40vw', opacity: 0, duration: 1.1, ease: 'expo.out' }, .15);
    }

  });

  initTrail({ reduce });
  initTimeline({ reduce });
  ScrollTrigger.refresh();
}

if (finePointer && !reduce) initMagnetic();
initMarquee({ lenis, reduce });

// arrancar cuando las fuentes estén listas (SplitText mide bien las líneas); como máximo 2,5 s
const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
Promise.race([fontsReady, new Promise((r) => setTimeout(r, 2500))]).then(initMotion);
addEventListener('load', () => ScrollTrigger.refresh());
