// Cintas (deportes y sponsors): se duplican hasta llenar la pantalla y aceleran con la velocidad del scroll
// (idea de "Scroll Velocity Text", 21st.dev).
import gsap from 'gsap';

export function initMarquee({ lenis, reduce }) {
  document.querySelectorAll('[data-marquee]').forEach((box) => {
    const track = box.querySelector('[data-marquee-track]');
    const row = track.firstElementChild;
    // copias para que nunca quede un hueco (las copias no se leen dos veces)
    const copies = Math.max(2, Math.ceil((innerWidth * 2) / row.offsetWidth));
    for (let i = 0; i < copies; i++) {
      const c = row.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      track.appendChild(c);
    }
    if (reduce) return;
    const w = row.offsetWidth;
    const tween = gsap.to(track, { x: -w, duration: w / 60, ease: 'none', repeat: -1 });
    let boost = 1;
    if (lenis) {
      lenis.on('scroll', ({ velocity }) => {
        boost = 1 + Math.min(Math.abs(velocity) / 8, 4);
        tween.timeScale(velocity < 0 ? -boost : boost);
        gsap.to(tween, { timeScale: velocity < 0 ? -1 : 1, duration: .8, overwrite: true, ease: 'power2.out' });
      });
    }
    // pausar cuando no se ve
    new IntersectionObserver(([en]) => (en.isIntersecting ? tween.play() : tween.pause())).observe(box);
  });
}
