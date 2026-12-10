// Botones magnéticos (solo mouse).
import gsap from 'gsap';

export function initMagnetic() {
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: .5, ease: 'power3.out' });
    const yTo = gsap.quickTo(el, 'y', { duration: .5, ease: 'power3.out' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * .22);
      yTo((e.clientY - r.top - r.height / 2) * .32);
    });
    el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });
}
