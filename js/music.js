// Background music: the two songs play in shuffled order, starting on the visitor's first tap or key press
// (browsers block sound before that). The ♪ button in the top bar turns it off/on, and the choice is remembered.
// Fades are baked into the MP3s (iPhones ignore volume set from a page).
(() => {
  const TRACKS = ['music/candijay.mp3', 'music/bagani.mp3'];
  const store = (s, k, v) => { try { return v === undefined ? s.getItem(k) : s.setItem(k, v); } catch { return null; } };
  const nav = document.querySelector('nav.top');
  if (!nav) return;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'music-btn';
  btn.innerHTML = '<span aria-hidden="true">♪</span>';
  nav.append(btn);

  // Pick up where the previous page left off (Home → Map), else a fresh shuffle.
  let saved = null;
  try { saved = JSON.parse(store(sessionStorage, 'music')); } catch {}
  let order = saved?.order ?? [...TRACKS].sort(() => Math.random() - 0.5);
  let i = saved?.i ?? 0;
  // preload 'none': don't download a 3 MB song until it is actually played
  const audio = new Audio();
  audio.preload = 'none';
  audio.src = order[i];
  audio.volume = 0.5;
  // resume where the last page left off, but not past the end (a song may have been shortened since)
  if (saved?.t) audio.addEventListener('loadedmetadata', () => { if (saved.t < audio.duration - 1) audio.currentTime = saved.t; }, { once: true });

  let on = store(localStorage, 'musicOff') !== '1';
  const render = () => {
    const playing = on && !audio.paused;
    btn.classList.toggle('playing', playing);
    btn.setAttribute('aria-pressed', String(playing));
    btn.setAttribute('aria-label', playing ? 'Turn music off' : 'Turn music on');
    btn.title = playing ? 'Music on' : 'Music off';
  };
  const play = () => audio.play().then(render, render);

  audio.addEventListener('ended', () => {
    i = (i + 1) % order.length;
    if (i === 0) order = [...TRACKS].sort(() => Math.random() - 0.5);
    audio.src = order[i];
    play();
  });
  audio.addEventListener('pause', render);

  btn.addEventListener('click', e => {
    e.stopPropagation();
    on = audio.paused;
    store(localStorage, 'musicOff', on ? '0' : '1');
    on ? play() : (audio.pause(), render());
  });

  // First interaction anywhere starts the music (unless the visitor turned it off before).
  const first = () => { removeEventListener('pointerdown', first, true); removeEventListener('keydown', first, true); if (on && audio.paused) play(); };
  addEventListener('pointerdown', first, true);
  addEventListener('keydown', first, true);

  addEventListener('pagehide', () => store(sessionStorage, 'music', JSON.stringify({ order, i, t: audio.currentTime })));
  render();
  if (saved && on) play(); // coming from another page: most browsers let it resume; if not, the first tap starts it
})();
