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

// round profile photo, or the first letter of the name when there is none
export const avatar = (p, cls = '') => p.avatar_url
  ? `<img class="avatar ${cls}" src="${esc(p.avatar_url)}" alt="" referrerpolicy="no-referrer" loading="lazy">`
  : `<span class="avatar ${cls}" aria-hidden="true">${esc((p.name || '?')[0].toUpperCase())}</span>`;
