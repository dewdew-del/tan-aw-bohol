// Intro screen: shows the logo while the page's images, video and map load, then fades out.
// Shown once per browser tab session; the inline <head> script hides it on later page loads.
(() => {
  const el = document.getElementById('intro');
  if (!el || document.documentElement.classList.contains('intro-seen')) return el?.remove();
  const start = performance.now();
  let done = false;
  const hide = () => {
    if (done) return;
    done = true;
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
