// Video de la portada: sin sonido, en loop, con botón de pausa. Se detiene cuando no se ve
// (o con la pestaña oculta) y no arranca solo si el usuario pidió reducir el movimiento.
export function initHeroVideo({ reduce }) {
  const video = document.querySelector('[data-hero-video]');
  const btn = document.querySelector('[data-hero-toggle]');
  if (!video || !btn) return;
  let userPaused = reduce;
  let visible = true;

  const sync = () => {
    const shouldPlay = !userPaused && visible && !document.hidden;
    if (shouldPlay && video.paused) video.play().catch(() => {});
    if (!shouldPlay && !video.paused) video.pause();
    btn.setAttribute('aria-pressed', String(userPaused));
    btn.setAttribute('aria-label', userPaused ? 'Reproducir el video de fondo' : 'Pausar el video de fondo');
  };

  if (reduce) { video.removeAttribute('autoplay'); video.pause(); }
  btn.addEventListener('click', () => { userPaused = !userPaused; sync(); });
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; sync(); }, { threshold: .05 }).observe(video);
  document.addEventListener('visibilitychange', sync);
  sync();
}
