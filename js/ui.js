// Small helpers shared by the pages.
export const $ = id => document.getElementById(id);

// short message under the top bar (phones) or at the bottom (desktop); hides itself after 5 s
let toastTimer;
export function toast(msg) {
  $('toast').textContent = msg; $('toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 5000);
}

// escape text from outside sources (Wikipedia) before putting it into HTML
export const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
