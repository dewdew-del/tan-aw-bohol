// Profile page: someone's photo, bio and reviews (profile.html?u=<id>); your own profile (no ?u) can be edited.
import { spots } from './spots.js';
import { $, toast, esc, avatar } from './ui.js';
import { db, user, onUser, signIn, showMe } from './account.js';
import { reportHtml } from './report.js';
import { avatarJpeg, photosHtml, MAX_PHOTOS } from './photos.js';

const asked = new URLSearchParams(location.search).get('u');
const placeName = Object.fromEntries(spots.map(s => [s.id, s.name]));
const must = ({ data, error }) => { if (error) throw error; return data; };
const day = t => new Date(t).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
const PHOTO = 'avatar.jpg';

async function load() {
  const me = user();
  const id = asked || me?.id;
  const box = $('profile');
  if (!id) {
    box.innerHTML = '<h1>Your profile</h1><p>Sign in to see and edit your profile.</p><div><button class="btn-solid" type="button">Sign in with Google</button></div><p class="note"><a href="privacy.html">Privacy: what this site stores</a></p>';
    box.querySelector('button').onclick = signIn;
    return;
  }
  const sb = await db();
  const [p, reviews, hearts, liked, visits] = (await Promise.all([
    sb.from('profiles').select('id,name,bio,avatar_url').eq('id', id).maybeSingle(),
    sb.from('reviews').select('spot_id,stars,body,photos,created_at').eq('user_id', id).order('created_at', { ascending: false }),
    sb.rpc('profile_hearts', { person: id }),
    me?.id === id ? sb.from('hearts').select('spot_id') : { data: [] }, // the database only shows people their own
    me?.id === id ? sb.from('visits').select('spot_id') : { data: [] },
  ])).map(must);
  if (!p) { box.innerHTML = '<h1>Profile not found</h1><p><a href="map.html">Back to the map</a></p>'; return; }
  const mine = me?.id === p.id;
  const google = me?.user_metadata?.avatar_url;
  const placesIn = rows => spots.filter(s => rows.some(r => r.spot_id === s.id));
  const placeCards = list => `<ul class="saved">${list.map(s => `<li><a href="map.html#${s.id}">${s.img ? `<img src="${s.img}" alt="" loading="lazy">` : ''}<b>${esc(s.name)}</b></a></li>`).join('')}</ul>`;
  const saved = placesIn(liked), been = placesIn(visits);
  document.title = `${p.name} · Tan-aw Bohol`;

  box.innerHTML = `
    <header class="pf-head">
      ${avatar(p, 'big')}
      <div><h1>${esc(p.name)}</h1>${p.bio ? `<p class="pf-bio">${esc(p.bio)}</p>` : ''}
        <p class="note">${reviews.length} review${reviews.length === 1 ? '' : 's'} · ${hearts} place${hearts === 1 ? '' : 's'} hearted</p></div>
    </header>
    ${mine ? `<details class="hist pf-edit"><summary>Edit profile</summary>
      <form class="rev-form" id="pf-form">
        <div class="pf-photo">${avatar(p, 'big')}
          <div class="cta-row">
            <label class="btn-text pf-file">Upload a photo<input type="file" accept="image/*" id="pf-file"></label>
            ${google && google !== p.avatar_url ? '<button class="btn-text" type="button" id="pf-google">Use my Google photo</button>' : ''}
            ${p.avatar_url ? '<button class="btn-text" type="button" id="pf-remove">Remove photo</button>' : ''}
          </div></div>
        <label>Name <input name="name" required maxlength="40" value="${esc(p.name)}"></label>
        <label>Bio <textarea name="bio" rows="3" maxlength="160" placeholder="A line about you (optional)">${esc(p.bio)}</textarea></label>
        <div class="cta-row"><button class="btn-solid">Save profile</button></div>
      </form></details>` : ''}
    ${mine ? `<h2>Places visited</h2>
    <div class="trail"><b>${been.length} of ${spots.length}</b><progress max="${spots.length}" value="${been.length}" aria-label="Places visited"></progress></div>
    ${been.length ? `${placeCards(been)}
    <p class="note">Only you can see this list.</p>` : '<p class="note">Tap “Been here?” on a place to start. <a href="map.html">Open the map</a></p>'}
    <h2>Saved places</h2>
    ${saved.length ? `${placeCards(saved)}
    <p class="note">Only you can see this list.</p>` : '<p class="note">Tap Like on a place and it will be saved here. <a href="map.html">Open the map</a></p>'}` : ''}
    <h2>Reviews</h2>
    ${reviews.length ? `<ul class="revs">${reviews.map(r => `<li><a href="map.html#${r.spot_id}"><b>${esc(placeName[r.spot_id] || r.spot_id)}</b></a>
      <span class="stars-text" role="img" aria-label="${r.stars} out of 5 stars">${'★'.repeat(r.stars)}<i>${'★'.repeat(5 - r.stars)}</i></span>
      <small>${day(r.created_at)}</small>${r.body ? `<p>${esc(r.body)}</p>` : ''}${photosHtml(r, p.id, r.spot_id)}</li>`).join('')}</ul>` : '<p class="note">No reviews yet.</p>'}
    ${mine ? `<details class="hist"><summary>Delete my account</summary>
      <p>This deletes your profile, photos, reviews, likes and visited places from Tan-aw Bohol. It can't be undone. Your Google account is not affected.</p>
      <button class="btn-solid btn-danger" type="button" id="pf-delete">Delete my account</button></details>` : reportHtml('profile', p.id)}
    <p class="note"><a href="privacy.html">Privacy: what this site stores</a></p>`;
  if (!mine) return;
  showMe(p);

  // save a change, then redraw; the form waits so a double tap can't send it twice
  const save = async (run, done) => {
    if (box.dataset.busy) return;
    box.dataset.busy = '1';
    try { await run(); toast(done); await load(); }
    catch { toast('That could not be saved. Please try again.'); }
    finally { delete box.dataset.busy; }
  };
  const setPhoto = url => sb.from('profiles').update({ avatar_url: url }).eq('id', p.id).then(must);
  $('pf-form').onsubmit = e => {
    e.preventDefault();
    const f = new FormData(e.target);
    save(() => sb.from('profiles').update({ name: f.get('name').trim(), bio: f.get('bio').trim() }).eq('id', p.id).then(must), 'Profile saved.');
  };
  $('pf-file').onchange = e => {
    const file = e.target.files[0];
    if (!file) return;
    save(async () => {
      let jpeg;
      try { jpeg = await avatarJpeg(file); } catch { toast("That photo type can't be read here. Try a JPG or PNG."); throw new Error('unreadable'); }
      const path = `${p.id}/${PHOTO}`;
      must(await sb.storage.from('avatars').upload(path, jpeg, { upsert: true, contentType: 'image/jpeg' }));
      // ?v= makes browsers fetch the new photo instead of the cached old one
      await setPhoto(sb.storage.from('avatars').getPublicUrl(path).data.publicUrl + '?v=' + Date.now());
    }, 'Photo updated.');
  };
  const removeUpload = async () => must(await sb.storage.from('avatars').remove([`${p.id}/${PHOTO}`])); // fine when there is none
  $('pf-google')?.addEventListener('click', () => save(async () => { await setPhoto(google); await removeUpload(); }, 'Photo updated.'));
  $('pf-remove')?.addEventListener('click', () => save(async () => { await setPhoto(null); await removeUpload(); }, 'Photo removed.'));
  $('pf-delete').onclick = async e => {
    if (!confirm('Delete your account, reviews, likes, visited places and photos? This cannot be undone.')) return;
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await removeUpload();
      // every place a review photo could be, so none is left behind
      const all = spots.flatMap(s => Array.from({ length: MAX_PHOTOS }, (_, i) => `${p.id}/${s.id}/${i + 1}.jpg`));
      must(await sb.storage.from('review-photos').remove(all));
      must(await sb.rpc('delete_my_account'));
    } catch { btn.disabled = false; toast('Your account could not be deleted. Please try again.'); return; }
    await sb.auth.signOut({ scope: 'local' }); // forget the sign-in on this device; the page then shows the signed-out view
    toast('Your account was deleted.');
  };
}

const show = () => load().catch(() => { $('profile').innerHTML = '<p class="note">This profile is unavailable right now.</p>'; });
onUser(show); // runs once the sign-in state is known, and again on sign in or out
