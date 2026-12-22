// Home page music: the two songs play in shuffled order while the hero video is being watched, starting on the
// visitor's first tap or key press (browsers block sound before that). It fades out when the video is scrolled
// off the screen and back in when it returns. There is no on/off button, so it must never play anywhere else.
(() => {
  const hero = document.querySelector('.hero');
  if (!hero || !('IntersectionObserver' in window)) return;
  const TRACKS = ['music/candijay.mp3', 'music/bagani.mp3'];
  const VOLUME = 0.5;

  // Pick up where the last visit to the home page left off, else a fresh shuffle.
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem('music')); } catch {}
  let order = saved?.order ?? [...TRACKS].sort(() => Math.random() - 0.5);
  let i = saved?.i ?? 0;
  // preload 'none': don't download a 3 MB song until it is actually played
  const audio = new Audio();
  audio.preload = 'none';
  audio.src = order[i];
  // not past the end (a song may have been shortened since)
  if (saved?.t) audio.addEventListener('loadedmetadata', () => { if (saved.t < audio.duration - 1) audio.currentTime = saved.t; }, { once: true });

  let inView = false, fading;
  const watching = () => inView && !document.hidden;

  // glide the volume to `to` in about a second, then run `done`. Counts steps instead of reading the
  // volume back, because iPhones ignore volume changes (there the music just stops after the second)
  const fade = (to, done) => {
    clearInterval(fading);
    const from = audio.volume;
    let n = 0;
    fading = setInterval(() => {
      audio.volume = from + (to - from) * (++n / 20);
      if (n === 20) { clearInterval(fading); done?.(); }
    }, 50);
  };
  const start = () => {
    if (!watching()) return;
    if (audio.paused) audio.volume = 0;
    audio.play().then(() => {
      GESTURES.forEach(g => removeEventListener(g, tap, true));
      if (watching()) fade(VOLUME); else audio.pause();
    }, () => {}); // blocked until the visitor taps: the next tap tries again
  };

  const GESTURES = ['pointerup', 'click', 'keydown'];
  const tap = () => { if (audio.paused) start(); };
  GESTURES.forEach(g => addEventListener(g, tap, true));

  new IntersectionObserver(es => {
    const now = es.at(-1).isIntersecting;
    if (now === inView) return;
    inView = now;
    if (inView) start(); else if (!audio.paused) fade(0, () => audio.pause());
  }, { rootMargin: '-60px 0px 0px' }).observe(hero); // 60px: the top bar covers that strip

  // other tab or locked phone: stop at once (timers are too slow there for a fade)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { clearInterval(fading); audio.pause(); } else start();
  });

  audio.addEventListener('ended', () => {
    i = (i + 1) % order.length;
    if (i === 0) order = [...TRACKS].sort(() => Math.random() - 0.5);
    audio.src = order[i];
    start();
  });
  addEventListener('pagehide', () => {
    try { sessionStorage.setItem('music', JSON.stringify({ order, i, t: audio.currentTime })); } catch {}
  });
})();
