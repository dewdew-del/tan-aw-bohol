// Hearts, "Been here" marks and star reviews on the place card.
import { toast, esc, avatar } from './ui.js';
import { spots } from './spots.js';
import { freeSlots } from './lib.js';
import { reviewJpeg, photosHtml, photoUrl, MAX_PHOTOS } from './photos.js';
import { db, user, onUser, signIn } from './account.js';
import { reportHtml } from './report.js';

let refresh = null; // reloads the card that is open now
onUser(() => refresh?.());

const must = ({ data, error }) => { if (error) throw error; return data; };
const day = t => new Date(t).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
const starsText = n => `<span class="stars-text" role="img" aria-label="${n} out of 5 stars">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;

const formHtml = mine => `<form class="rev-form">
  <fieldset class="stars"><legend>${mine ? 'Your rating' : 'Been here? Tap a star to rate it'}</legend>${[1, 2, 3, 4, 5].map(n =>
    `<label><input type="radio" name="stars" value="${n}" required ${mine?.stars === n ? 'checked' : ''} aria-label="${n} star${n > 1 ? 's' : ''}">★</label>`).join('')}</fieldset>
  <div class="rev-more"><textarea name="body" maxlength="1000" rows="3" aria-label="Your review" placeholder="How was it? (optional)">${esc(mine?.body || '')}</textarea>
  <div class="rev-add"></div>
  <div class="cta-row"><button class="btn-solid">${mine ? 'Save changes' : 'Post review'}</button>${mine ? '<button class="btn-text" type="button" data-delete>Delete</button>' : ''}</div></div>
</form>`;

const reviewHtml = (r, spotId) => `<li><a class="who" href="profile.html?u=${r.user_id}">${avatar(r.profiles)}<b>${esc(r.profiles.name)}</b></a> ${starsText(r.stars)} <small>${day(r.created_at)}</small>${r.body ? `<p>${esc(r.body)}</p>` : ''}${photosHtml(r, r.user_id, spotId)}${r.user_id === user()?.id ? '' : reportHtml('review', r.id)}</li>`;

// fills the Reviews row (`el`), the heart button and the "Been here" row of one place
export function showSocial(el, heartBtn, beenBtn, spotId) {
  const box = el.querySelector('.social'), side = el.querySelector('.acc-side');
  box.innerHTML = '<p class="note">Loading reviews…</p>';

  // run a change, then show the new state; the buttons wait so a double tap can't send it twice
  const change = async run => {
    if (el.dataset.busy) return;
    el.dataset.busy = '1';
    try { must(await run(await db())); await load(); }
    catch { toast('That could not be saved. Please try again.'); }
    finally { delete el.dataset.busy; }
  };

  async function load() {
    const me = user();
    const sb = await db();
    // shortcut: shows the newest 30 reviews, add paging when a place gets more
    const [stats, reviews, heart, own, visits] = (await Promise.all([
      sb.rpc('spot_stats', { spot: spotId }).single(),
      sb.from('reviews').select('id,user_id,stars,body,photos,created_at,profiles(name,avatar_url)').eq('spot_id', spotId).order('created_at', { ascending: false }).limit(30),
      me ? sb.from('hearts').select('spot_id').eq('spot_id', spotId).maybeSingle() : { data: null },
      me ? sb.from('reviews').select('id,stars,body,photos').eq('spot_id', spotId).eq('user_id', me.id).maybeSingle() : { data: null },
      me ? sb.from('visits').select('spot_id') : { data: [] },
    ])).map(must);
    if (me?.id !== user()?.id) return; // signed in or out meanwhile: the newer load fills the card

    side.innerHTML = stats.reviews ? `<b>★ ${Number(stats.stars).toFixed(1)}</b> (${stats.reviews})` : 'None yet';
    heartBtn.setAttribute('aria-pressed', !!heart);
    heartBtn.querySelector('span').textContent = (heart ? 'Liked' : 'Like') + (stats.hearts ? ` · ${stats.hearts}` : '');
    const been = visits.some(v => v.spot_id === spotId);
    beenBtn.setAttribute('aria-pressed', been);
    beenBtn.firstChild.data = been ? 'You’ve been here ' : 'Been here? ';
    beenBtn.querySelector('.acc-side').textContent = visits.length ? `${visits.length} of ${spots.length} places` : 'Tap to mark it';
    // the text box and Post button appear once a star is picked (css .rev-more)
    box.innerHTML = `
      ${!me ? '<button class="btn-text" type="button" data-signin>Sign in to write a review</button>'
        : own ? `<details class="rev-edit"><summary class="btn-text">Edit your review</summary>${formHtml(own)}</details>` : formHtml()}
      ${reviews.length ? `<ul class="revs">${reviews.map(r => reviewHtml(r, spotId)).join('')}</ul>` : ''}`;

    heartBtn.onclick = () => !me ? signIn() : change(sb => heart
      ? sb.from('hearts').delete().eq('spot_id', spotId).eq('user_id', me.id)
      : sb.from('hearts').insert({ spot_id: spotId }));
    beenBtn.onclick = () => !me ? signIn() : change(sb => been
      ? sb.from('visits').delete().eq('spot_id', spotId).eq('user_id', me.id)
      : sb.from('visits').insert({ spot_id: spotId }));
    el.querySelector('[data-signin]')?.addEventListener('click', signIn);
    el.querySelector('[data-delete]')?.addEventListener('click', () => {
      if (confirm('Delete your review?')) change(async sb => {
        const gone = await sb.from('reviews').delete().eq('id', own.id);
        if (!gone.error && own.photos.length) await removeFiles(sb, own.photos);
        return gone;
      });
    });
    const files = sb => sb.storage.from('review-photos');
    const removeFiles = (sb, names) => files(sb).remove(names.map(n => `${me.id}/${spotId}/${n.split('?')[0]}`));
    const form = el.querySelector('form');
    if (!form) return;

    // photos of this review: names already saved, or { jpeg, url } for new ones not uploaded yet
    let photos = [...(own?.photos ?? [])];
    const add = form.querySelector('.rev-add');
    const drawPhotos = () => {
      add.innerHTML = photos.map((p, i) => `<span class="rev-thumb"><img src="${esc(p.url ?? photoUrl(me.id, spotId, p))}" alt="Photo ${i + 1}"><button type="button" data-i="${i}" aria-label="Remove photo ${i + 1}">&times;</button></span>`).join('')
        + (photos.length < MAX_PHOTOS ? `<label class="rev-pick"><input type="file" accept="image/*" multiple aria-label="Add photos, up to ${MAX_PHOTOS}"><b aria-hidden="true">+</b>Photo</label>` : '');
    };
    drawPhotos();
    add.onclick = e => {
      const i = e.target.closest('[data-i]')?.dataset.i;
      if (i === undefined) return;
      const [p] = photos.splice(i, 1);
      if (p.url) URL.revokeObjectURL(p.url);
      drawPhotos();
    };
    add.onchange = async e => {
      const picked = [...e.target.files];
      if (picked.length > MAX_PHOTOS - photos.length) toast(`Up to ${MAX_PHOTOS} photos per review.`);
      for (const file of picked) {
        try {
          const jpeg = await reviewJpeg(file);
          if (photos.length < MAX_PHOTOS) photos.push({ jpeg, url: URL.createObjectURL(jpeg) });
        } catch { toast("That photo type can't be read here. Try a JPG or PNG."); }
      }
      drawPhotos();
    };

    form.addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(form);
      const btn = form.querySelector('.btn-solid');
      const label = btn.textContent;
      btn.textContent = 'Saving…';
      change(async sb => {
        const free = freeSlots(photos.filter(p => !p.url), MAX_PHOTOS);
        const names = await Promise.all(photos.map(async p => {
          if (!p.url) return p;
          const file = `${free.shift()}.jpg`;
          must(await files(sb).upload(`${me.id}/${spotId}/${file}`, p.jpeg, { upsert: true, contentType: 'image/jpeg' }));
          return `${file}?v=${Date.now()}`; // ?v= makes browsers fetch the new photo instead of a cached old one
        }));
        const review = { stars: Number(f.get('stars')), body: f.get('body').trim(), photos: names };
        const saved = await (own ? sb.from('reviews').update(review).eq('id', own.id) : sb.from('reviews').insert({ spot_id: spotId, ...review }));
        const used = names.map(n => n.split('?')[0]);
        const dropped = (own?.photos ?? []).filter(n => !used.includes(n.split('?')[0]));
        if (!saved.error && dropped.length) await removeFiles(sb, dropped);
        return saved;
      }).finally(() => { btn.textContent = label; });
    });
  }

  refresh = () => load().catch(() => { box.innerHTML = '<p class="note">Reviews are unavailable right now.</p>'; });
  refresh();
}
