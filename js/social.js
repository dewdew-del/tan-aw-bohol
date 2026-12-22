// Hearts and star reviews on the place card.
import { toast, esc, avatar } from './ui.js';
import { db, user, onUser, signIn } from './account.js';

let refresh = null; // reloads the card that is open now
onUser(() => refresh?.());

const must = ({ data, error }) => { if (error) throw error; return data; };
const day = t => new Date(t).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
const starsText = n => `<span class="stars-text" role="img" aria-label="${n} out of 5 stars">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;

const formHtml = mine => `<form class="rev-form">
  <fieldset class="stars"><legend>${mine ? 'Your rating' : 'Been here? Tap a star to rate it'}</legend>${[1, 2, 3, 4, 5].map(n =>
    `<label><input type="radio" name="stars" value="${n}" required ${mine?.stars === n ? 'checked' : ''} aria-label="${n} star${n > 1 ? 's' : ''}">★</label>`).join('')}</fieldset>
  <div class="rev-more"><textarea name="body" maxlength="1000" rows="3" aria-label="Your review" placeholder="How was it? (optional)">${esc(mine?.body || '')}</textarea>
  <div class="cta-row"><button class="btn-solid">${mine ? 'Save changes' : 'Post review'}</button>${mine ? '<button class="btn-text" type="button" data-delete>Delete</button>' : ''}</div></div>
</form>`;

const reviewHtml = r => `<li><a class="who" href="profile.html?u=${r.user_id}">${avatar(r.profiles)}<b>${esc(r.profiles.name)}</b></a> ${starsText(r.stars)} <small>${day(r.created_at)}</small>${r.body ? `<p>${esc(r.body)}</p>` : ''}</li>`;

// fills the Reviews row (`el`) and the heart button of one place
export function showSocial(el, heartBtn, spotId) {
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
    const [stats, reviews, heart, own] = (await Promise.all([
      sb.rpc('spot_stats', { spot: spotId }).single(),
      sb.from('reviews').select('id,user_id,stars,body,created_at,profiles(name,avatar_url)').eq('spot_id', spotId).order('created_at', { ascending: false }).limit(30),
      me ? sb.from('hearts').select('spot_id').eq('spot_id', spotId).maybeSingle() : { data: null },
      me ? sb.from('reviews').select('id,stars,body').eq('spot_id', spotId).eq('user_id', me.id).maybeSingle() : { data: null },
    ])).map(must);
    if (me?.id !== user()?.id) return; // signed in or out meanwhile: the newer load fills the card

    side.innerHTML = stats.reviews ? `<b>★ ${Number(stats.stars).toFixed(1)}</b> (${stats.reviews})` : 'None yet';
    heartBtn.setAttribute('aria-pressed', !!heart);
    heartBtn.querySelector('span').textContent = (heart ? 'Liked' : 'Like') + (stats.hearts ? ` · ${stats.hearts}` : '');
    // the text box and Post button appear once a star is picked (css .rev-more)
    box.innerHTML = `
      ${!me ? '<button class="btn-text" type="button" data-signin>Sign in to write a review</button>'
        : own ? `<details class="rev-edit"><summary class="btn-text">Edit your review</summary>${formHtml(own)}</details>` : formHtml()}
      ${reviews.length ? `<ul class="revs">${reviews.map(reviewHtml).join('')}</ul>` : ''}`;

    heartBtn.onclick = () => !me ? signIn() : change(sb => heart
      ? sb.from('hearts').delete().eq('spot_id', spotId).eq('user_id', me.id)
      : sb.from('hearts').insert({ spot_id: spotId }));
    el.querySelector('[data-signin]')?.addEventListener('click', signIn);
    el.querySelector('[data-delete]')?.addEventListener('click', () => {
      if (confirm('Delete your review?')) change(sb => sb.from('reviews').delete().eq('id', own.id));
    });
    el.querySelector('form')?.addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const review = { stars: Number(f.get('stars')), body: f.get('body').trim() };
      change(sb => own
        ? sb.from('reviews').update(review).eq('id', own.id)
        : sb.from('reviews').insert({ spot_id: spotId, ...review }));
    });
  }

  refresh = () => load().catch(() => { box.innerHTML = '<p class="note">Reviews are unavailable right now.</p>'; });
  refresh();
}
