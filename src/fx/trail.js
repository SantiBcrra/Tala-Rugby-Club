// La tribuna: estela de fotos enmarcadas que siguen al mouse, con impulso.
// Port a JS sin frameworks (GSAP en lugar de framer-motion) de "Image Trail" (21st.dev).
// Solo con mouse y animaciones activas; en celulares se ve una tira de fotos deslizable.
import gsap from 'gsap';

const lerp = (a, b, n) => (1 - n) * a + n * b;

export function initTrail({ reduce }) {
  const box = document.querySelector('[data-trail]');
  if (!box || reduce || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const area = box.parentElement;
  // dos vueltas de fotos para que la estela sea larga
  [...box.children].forEach((it) => box.appendChild(it.cloneNode(true)));
  const items = [...box.querySelectorAll('.trail__item')];
  // las fotos de la estela cargan recién cuando la sección está cerca
  items.forEach((it) => it.querySelector('img')?.setAttribute('loading', 'lazy'));

  const threshold = 90; // px de recorrido entre foto y foto
  const intensity = 0.2; // cuánto "llega tarde" cada foto (impulso)
  let current = 0;
  let zTop = 1;
  let last = null;
  let cached = null;

  const spawn = (el, fromX, fromY, toX, toY) => {
    el.style.zIndex = String(++zTop);
    el.style.display = 'block';
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    gsap.killTweensOf(el);
    gsap.fromTo(el, { x: fromX - w / 2, y: fromY - h / 2 }, { x: toX - w / 2, y: toY - h / 2, duration: .35, ease: 'power2.out' });
    gsap.timeline()
      .fromTo(el, { scale: .3, rotate: -6, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1, duration: .08, ease: 'power1.out' })
      .to(el, { rotate: 4, duration: .94, ease: 'none' })
      .to(el, { scale: .3, rotate: 0, opacity: 0, duration: .2, ease: 'power1.in', onComplete: () => { el.style.display = 'none'; } });
  };

  area.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = area.getBoundingClientRect();
    const m = { x: e.clientX - r.left, y: e.clientY - r.top };
    const lcx = cached ? cached.x : m.x;
    const lcy = cached ? cached.y : m.y;
    cached = { x: lerp(lcx, m.x, intensity), y: lerp(lcy, m.y, intensity) };
    if (!last) { last = m; return; }
    const dist = Math.hypot(m.x - last.x, m.y - last.y);
    if (dist <= threshold) return;
    const steps = Math.floor(dist / threshold);
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      spawn(items[current], lerp(lcx, cached.x, t), lerp(lcy, cached.y, t), lerp(last.x, m.x, t), lerp(last.y, m.y, t));
      current = (current + 1) % items.length;
    }
    last = m;
  });
  area.addEventListener('pointerleave', () => { last = null; cached = null; });
}
