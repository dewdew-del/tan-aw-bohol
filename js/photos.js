// Photos people upload: shrinking them on the phone first, and showing the ones on reviews.
import { coverSquare, fitInside } from './lib.js';
import { esc } from './ui.js';
import { PROJECT } from './account.js';

// Redrawing the picture also drops its hidden data, such as where it was taken.
async function redraw(file, plan, quality) {
  const img = await createImageBitmap(file);
  const { sx = 0, sy = 0, sw = img.width, sh = img.height, w, h } = plan(img);
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  return new Promise((ok, fail) => c.toBlob(b => b ? ok(b) : fail(new Error('no picture')), 'image/jpeg', quality));
}
// 256 px square for profiles (about 20-40 KB)
export const avatarJpeg = file => redraw(file, i => { const { sx, sy, size } = coverSquare(i.width, i.height); return { sx, sy, sw: size, sh: size, w: 256, h: 256 }; }, 0.85);
// at most 1200 px for reviews (about 150-400 KB)
export const reviewJpeg = file => redraw(file, i => fitInside(i.width, i.height, 1200), 0.78);

export const MAX_PHOTOS = 3;
export const photoUrl = (userId, spotId, name) => `${PROJECT}/storage/v1/object/public/review-photos/${userId}/${spotId}/${name}`;
export const photosHtml = (r, userId, spotId) => r.photos?.length
  ? `<div class="rev-photos">${r.photos.map((n, i) => `<button type="button" data-photo aria-label="Open photo ${i + 1}"><img src="${esc(photoUrl(userId, spotId, n))}" alt="" loading="lazy"></button>`).join('')}</div>` : '';

// tap a review photo to see it big; tap again or press Escape to close
document.addEventListener('click', e => {
  const src = e.target.closest('[data-photo]')?.querySelector('img').src;
  if (!src) return;
  const d = Object.assign(document.createElement('dialog'), { className: 'photo-view' });
  d.innerHTML = `<button type="button" aria-label="Close photo"><img src="${esc(src)}" alt="Photo from a review"></button>`;
  d.onclick = () => d.close();
  d.onkeydown = ev => ev.stopPropagation(); // Escape closes the photo, not the place card behind it
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
});
