// Intro screen: shows the logo while the page's images, video and map load, then fades out.
// Shown once per browser tab session; the inline <head> script hides it on later page loads.
(() => {
  const el = document.getElementById('intro');
  if (!el || document.documentElement.classList.contains('intro-seen')) return el?.remove();
  const start = performance.now();
  // short Bohol facts to read while the photos load
  const FACTS = ['Over 1,200 Chocolate Hills dot the island of Carmen.', 'The Philippine tarsier fits in the palm of your hand.',
    'The Blood Compact of 1565 sealed a peace pact with Spain.', 'Loboc River lunch cruises float past rainforest and singers.',
    "Bilar's man-made forest is 2 km of mahogany trees."];
  const fact = Object.assign(document.createElement('p'), { className: 'intro-fact' });
  el.querySelector('.intro-text').append(fact);
  let f = Math.floor(Math.random() * FACTS.length);
  const next = () => { fact.textContent = FACTS[f++ % FACTS.length]; fact.style.animation = 'none'; void fact.offsetWidth; fact.style.animation = ''; };
  next();
  const factTimer = setInterval(next, 2600);
  let done = false;
  const hide = () => {
    if (done) return;
    done = true;
    clearInterval(factTimer);
    try { sessionStorage.setItem('introSeen', '1'); } catch {}
    setTimeout(() => {
      el.classList.add('out');
      dispatchEvent(new Event('intro-done'));
      setTimeout(() => el.remove(), 500);
    }, Math.max(0, 2600 - (performance.now() - start))); // stay long enough to see the tarsier wave
  };
  if (document.readyState === 'complete') hide();
  else addEventListener('load', hide);
  setTimeout(hide, 6000); // slow connection: never block the site longer than this
})();
