// Loader inicial y transición entre páginas.
// Loader (primera visita de la sesión): el escudo y la línea dorada ya están en pantalla por CSS desde el primer
// cuadro; acá solo esperamos lo mínimo para que se lea (≈0,8 s desde que empezó a cargar) y las franjas se van.
// Transición: las rayas de la camiseta (negro, blanco y dorado) entran desde la izquierda, una pelota cruza
// en sentido contrario y, en la página nueva, las rayas siguen de largo hacia la derecha.
import gsap from 'gsap';

const html = document.documentElement;
const MIN_INTRO = 800; // ms desde el inicio de la carga: rápido, pero que el escudo se alcance a ver

export function initTransitions({ reduce }) {
  const tr = document.querySelector('[data-tr]');
  const bands = tr ? [...tr.querySelectorAll('.tr__band')] : [];
  const ball = tr?.querySelector('.tr__ball');
  const load = tr?.querySelector('.tr__load');
  const intro = html.classList.contains('is-intro');
  const arriving = html.classList.contains('is-arriving');

  let resolveEntered;
  const entered = new Promise((r) => { resolveEntered = r; });

  const reveal = () => {
    gsap.set(tr, { visibility: 'visible' });
    gsap.set(bands, { xPercent: 0 });
    const tl = gsap.timeline({
      onComplete: () => {
        html.classList.remove('is-intro', 'is-arriving');
        gsap.set(tr, { clearProps: 'visibility' });
        gsap.set(bands, { xPercent: -101, clearProps: 'background' });
        gsap.set(load, { opacity: 0 });
      },
    });
    if (intro) tl.to(load, { opacity: 0, scale: .94, duration: .28, ease: 'power2.in' });
    tl.add(() => resolveEntered(), intro ? '-=.08' : 0);
    tl.to(bands, { xPercent: 101, duration: intro ? .75 : .85, ease: 'expo.inOut', stagger: { each: .05, from: 'center' } }, '<');
  };

  if (reduce || !tr || !(intro || arriving)) {
    resolveEntered();
  } else if (intro) {
    try { sessionStorage.setItem('tala-seen', '1'); } catch (e) { /* sin storage */ }
    const wait = Math.max(0, MIN_INTRO - performance.now());
    setTimeout(reveal, wait);
  } else {
    reveal();
  }

  // salir: clic en enlaces internos
  if (!reduce && tr) {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (/\.(mp4|webp|avif|jpe?g|png|pdf)$/i.test(url.pathname)) return;
      if (url.pathname === location.pathname && url.hash) return; // ancla en la misma página
      if (url.pathname === location.pathname && url.search === location.search) return;
      e.preventDefault();
      try { sessionStorage.setItem('tala-nav', '1'); } catch (err) { /* sin storage */ }
      gsap.set(tr, { visibility: 'visible' });
      gsap.set(load, { opacity: 0 });
      gsap.set(bands, { xPercent: -101 });
      const w = ball.offsetWidth;
      gsap.timeline({ onComplete: () => { location.href = url.href; } })
        .to(bands, { xPercent: 0, duration: .6, ease: 'expo.inOut', stagger: { each: .045, from: 'center' } })
        .fromTo(ball, { x: 0, yPercent: -50, opacity: 1 }, { x: -(innerWidth + w * 1.4), duration: .72, ease: 'power2.in' }, 0)
        .to({}, { duration: .05 });
    });
  }

  // volver con el botón "atrás" (bfcache): dejar la pantalla limpia
  addEventListener('pageshow', (e) => {
    if (!e.persisted || !tr) return;
    gsap.set(bands, { xPercent: -101 });
    gsap.set([load, ball], { opacity: 0 });
    gsap.set(tr, { visibility: 'hidden' });
    html.classList.remove('is-intro', 'is-arriving');
  });

  return entered;
}
