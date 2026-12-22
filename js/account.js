// Accounts (Supabase): sign in with Google, and the button in the top bar.
// The key below is meant to be public; supabase/schema.sql decides who may read or change what.
import { $, toast, esc, avatar } from './ui.js';

const PROJECT = 'https://ayujokmvfvlniduuwkoo.supabase.co';
const KEY = 'sb_publishable_mbYkxIxU-X9YIhYjmVKaNQ_3bbpsjC4';

// loaded on its own, so the map still works if it can't be reached
export const db = import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm')
  .then(({ createClient }) => createClient(PROJECT, KEY, { auth: { flowType: 'pkce' } }));

let me = null, known = false;
const watchers = [];
export const user = () => me;
export const onUser = fn => watchers.push(fn); // called when someone signs in or out

export async function signIn() {
  try {
    // Google sends people back without the #place part, so remember it (js/map.js reads it)
    sessionStorage.setItem('returnSpot', location.hash.slice(1));
    const { error } = await (await db).auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
    if (error) throw error;
  } catch { toast('Sign-in is unavailable right now. Please try again later.'); }
}

function render() {
  const box = $('account');
  if (!me) {
    box.innerHTML = '<button class="acct-btn" type="button">Sign in</button>';
    box.firstChild.onclick = signIn;
    return;
  }
  box.innerHTML = `<details><summary class="acct-photo" aria-label="Your account"></summary>
    <div class="acct-menu"><b></b><small>${esc(me.email || '')}</small><a class="btn-text" href="profile.html">My profile</a><button class="btn-text" type="button">Sign out</button></div></details>`;
  box.querySelector('button').onclick = async () => {
    const { error } = await (await db).auth.signOut({ scope: 'local' });
    if (error) toast('Could not sign out. Please try again.');
  };
  // first letter right away, then the photo and name from their profile (stays a letter if that can't load)
  showMe({ name: me.user_metadata?.full_name || me.user_metadata?.name || 'Visitor' });
  const id = me.id;
  db.then(sb => sb.from('profiles').select('name,avatar_url').eq('id', id).maybeSingle())
    .then(({ data }) => { if (data && me?.id === id) showMe(data); }).catch(() => {});
}
// the round photo in the top bar and the name in its menu (js/profile.js calls this after an edit)
export function showMe(p) {
  const box = $('account');
  if (!box.querySelector('.acct-photo')) return;
  box.querySelector('.acct-photo').innerHTML = avatar(p);
  box.querySelector('.acct-menu b').textContent = p.name;
}
document.addEventListener('click', e => { if (!e.target.closest('#account')) $('account').querySelector('details')?.removeAttribute('open'); });

render();
if (new URLSearchParams(location.search).has('error')) toast("Sign-in didn't finish. Please try again.");
db.then(sb => sb.auth.onAuthStateChange((_event, session) => {
  const next = session?.user ?? null;
  if (known && next?.id === me?.id) return; // only a token refresh
  known = true; me = next;
  render();
  watchers.forEach(fn => fn());
})).catch(() => {}); // offline: the site works, signing in says it is unavailable
