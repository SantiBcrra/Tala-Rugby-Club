// Portada: presentación automática de fotos y del video aéreo.
// La foto nueva entra en diagonal detrás de una franja dorada y una blanca (las rayas de la camiseta),
// con un pequeño empuje de la foto que sale y un zoom lento mientras se ve.
// Botón para pausar, rayitas de progreso que llevan a cada foto, se frena si la portada no se ve
// o la pestaña está oculta, y con "reducir movimiento" no avanza sola ni anima el cambio.
import { gsap } from 'gsap';

const HIDDEN = 'polygon(118% 0%, 118% 0%, 100% 100%, 100% 100%)';
const SHOWN = 'polygon(0% 0%, 118% 0%, 100% 100%, -18% 100%)';
const ZOOM = 1.08; // escala con la que entra cada foto; baja a 1 mientras se ve

export function initHeroSlides({ reduce, entered = Promise.resolve() }) {
  const root = document.querySelector('[data-slides]');
  if (!root) return;
  const slides = [...root.querySelectorAll('[data-slide]')];
  const dots = [...document.querySelectorAll('[data-dots] button')];
  const btn = document.querySelector('[data-hero-toggle]');
  const wipes = [...document.querySelectorAll('[data-wipe] span')];
  const video = root.querySelector('video');
  const mediaOf = (s) => s.querySelector('img, video');

  let current = 0;
  let userPaused = reduce;
  let visible = true;
  let started = false;
  let timer = null; // avanza la rayita de progreso; al terminar pasa a la siguiente
  let drift = null; // zoom lento de la foto que se ve
  let swap = null; // transición en curso

  const running = () => started && !userPaused && visible && !document.hidden;
  const holdOf = (i) => {
    const s = Number(slides[i].dataset.hold) || 5;
    if (slides[i].contains(video) && video.duration) return Math.max(4, Math.min(s, video.duration - 0.5));
    return s;
  };
  const loadVideo = () => {
    if (!video || video.dataset.loaded) return;
    video.dataset.loaded = '1';
    video.preload = 'auto';
    video.load();
  };
  const syncVideo = () => {
    if (!video) return;
    const on = slides[current].contains(video) && !userPaused && visible && !document.hidden;
    if (on && video.paused) video.play().catch(() => {});
    if (!on && !video.paused) video.pause();
  };
  const syncButton = () => {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(userPaused));
    btn.setAttribute('aria-label', userPaused ? 'Reproducir la presentación' : 'Pausar la presentación');
  };
  const syncDots = () => dots.forEach((d, i) => {
    d.toggleAttribute('aria-current', i === current);
    if (i === current) d.setAttribute('aria-current', 'true');
    if (i !== current) d.querySelector('i').style.setProperty('--p', '0');
  });

  function startTimer() {
    timer?.kill();
    drift?.kill();
    const dot = dots[current]?.querySelector('i');
    const hold = holdOf(current);
    if (dot) dot.style.setProperty('--p', '0');
    if (!reduce) drift = gsap.to(mediaOf(slides[current]), { scale: 1, duration: hold + 1.2, ease: 'none' });
    timer = gsap.to({ p: 0 }, {
      p: 1, duration: hold, ease: 'none',
      onUpdate() { if (dot) dot.style.setProperty('--p', this.targets()[0].p.toFixed(3)); },
      onComplete: () => go(current + 1),
    });
    if (!running()) { timer.pause(); drift?.pause(); }
  }

  function go(next) {
    next = (next + slides.length) % slides.length;
    if (next === current) return;
    if (swap) swap.progress(1); // un clic durante el cambio lo termina al instante
    const from = slides[current], to = slides[next];
    // el video empieza a bajar una foto antes de que le toque
    if (next >= slides.length - 2) loadVideo();
    if (to.contains(video)) { loadVideo(); try { video.currentTime = 0; } catch { /* aún sin datos */ } }
    timer?.kill();
    drift?.kill();

    const done = () => {
      from.classList.remove('is-on');
      to.classList.remove('is-in');
      to.classList.add('is-on');
      gsap.set(to, { clearProps: 'clipPath' });
      gsap.set(mediaOf(from), { clearProps: 'transform' });
      gsap.set(wipes, { visibility: 'hidden' });
      swap = null;
      current = next;
      syncDots();
      syncVideo();
      startTimer();
    };

    if (reduce) {
      gsap.set(mediaOf(to), { scale: 1 });
      done();
      return;
    }

    to.classList.add('is-in');
    gsap.set([to, ...wipes], { clipPath: HIDDEN, visibility: 'visible' });
    gsap.set(mediaOf(to), { scale: ZOOM + 0.16, xPercent: 5 });
    current = next; // las rayitas y el video siguen al destino desde ya
    syncDots();
    syncVideo();
    current = slides.indexOf(from);
    swap = gsap.timeline({ defaults: { duration: 0.85, ease: 'expo.inOut' }, onComplete: done })
      .to(wipes[0], { clipPath: SHOWN }, 0)
      .to(wipes[1], { clipPath: SHOWN }, 0.07)
      .to(to, { clipPath: SHOWN }, 0.14)
      .to(mediaOf(to), { scale: ZOOM, xPercent: 0, duration: 1.15, ease: 'expo.out' }, 0.14)
      .to(mediaOf(from), { xPercent: -7, duration: 1, ease: 'expo.inOut' }, 0);
  }

  function refresh() {
    syncButton();
    syncVideo();
    if (!started) return;
    if (running()) { timer?.resume(); drift?.resume(); } else { timer?.pause(); drift?.pause(); }
  }

  dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
  btn?.addEventListener('click', () => { userPaused = !userPaused; refresh(); });
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; refresh(); }, { threshold: 0.05 }).observe(root);
  document.addEventListener('visibilitychange', refresh);
  video?.addEventListener('loadedmetadata', () => { if (slides[current].contains(video)) startTimer(); });

  gsap.set(mediaOf(slides[0]), { scale: reduce ? 1 : ZOOM });
  syncDots();
  syncButton();
  // arranca cuando termina la entrada de la página
  entered.then(() => { started = true; startTimer(); refresh(); });
}
