# Tan-aw Bohol

**Live demo:** https://tan-aw-bohol.vercel.app

An interactive tourism and cultural heritage map of Bohol, Philippines.

- **Intro screen:** the site name next to the tarsier logo, with a loading bar and a short Bohol fact that changes every few seconds, while the top place photos load first (the home page map is only built when you scroll near it). The tarsier stays seated in its circle: it turns its head, blinks, twitches its ears and waves hello. Shown once per visit, never longer than 6 seconds, and still for visitors who turn on reduced motion. The home page video waits on its first frame until the intro closes, so it starts from the beginning (`js/intro.js`, `js/home.js`)
- **Home page:** section headings are centered. **Top places in Bohol** (Chocolate Hills, Hinagdanan Cave, Bilar Man-made Forest, Blood Compact Shrine, Mag-aso Falls and the Loboc River), with a **Show all** button (small, outlined, see-through) that opens every spot with a photo and **Show fewer** to close it again, extra space before an **Explore the map** section (just the heading, no extra text) with a preview of the map (its **Open the map** button turns brown only when the mouse is on the button), and a wide gap before the footer. While a photo is still downloading its card shows a light loading shimmer with grey bars in place of the text, then the photo "blurs up" (starts soft and slightly zoomed, then sharpens and fades in) while the text rises gently into place. Place cards fade in once as you scroll to them and then stay put (no flicker at the screen edge); **Open the map** goes to the full map page (`map.html`)
- **Illustrated map** of 28 tourist and heritage spots (Leaflet, island outlines from OpenStreetMap), with icon pins, search and category filters
- **Phone layout (desktop unchanged):** on screens up to 640 px wide the place card slides up from the bottom and fills almost the whole screen (88%), with the pin shown in the strip of map above it. Drag the handle at the top middle of the card down to close it (a short drag snaps back). The weather badge and zoom buttons hide while a card is open, and messages appear under the top bar instead of the middle of the screen. Buttons and footer links have bigger tap areas, taps register without the double-tap delay, the top bar keeps clear of phone notches, and headings, card titles, logos and the photo cards are smaller (230 px tall) so more fits on the screen; body text stays the same size. The top bar is slimmer, and the Back, music, Search spots and weather buttons and the map labels are smaller.
- **Zoom on pins:** clicking a pin zooms the map in a little on that spot; closing the card (×, Esc or clicking outside) flies the map back to where it was
- **Spot cards with photos:** 23 of 28 spots show a photo of the place (Wikimedia Commons, each credited on the card; sources in `images/spots/credits. While the photo downloads, the card header shows the same light shimmer as the home page, with just a few softly pulsing grey bars (type, name, description, distance, rain); when the photo is ready it blurs up into view and the text fades in (no scrollbar flash).json`). The 5 with no free photo show an illustrated header with their icon.
- **History and Read more:** each spot card has a short history and name origin; *Read more* opens a longer text from the place's Wikipedia article (or its town's, when the spot has no article of its own), credited and linked (CC BY-SA 4.0). Refresh it with `node scripts/wiki-history.mjs`.
- **Place card:** one short sentence, the distance from where you are (hidden when location is off) and the chance of rain on one small line, then a row of equal buttons (*Navigate*, *Route*, *360° view*, *Like*). *Reviews* and *History and name* are fold-out rows, closed at first; the Reviews row shows the average rating. When you write a review, the text box appears only after you tap a star.
- **Chance of rain** for each spot for the next 12 hours (Open-Meteo, no API key)
- **Weather badge** (starts bottom-right; drag it anywhere like a chat head, it snaps to the nearest side and remembers where you left it): the icon follows the current sky (sun, moon, partly cloudy, cloudy, rain, thunderstorm) with the temperature; hover or tap it for the chance of rain now, in the next 3 hours and for the rest of today. Shows Tagbilaran until your location is known, then "Near you".
- **My location (GPS, asked automatically when the site opens):** blue dot, distances from where you stand (no distances are shown when location is off), and the weather badge switches to your location. Your location is never stored; only your rough area goes to the weather service, and your position to the route service when you tap Route (see `privacy.html`).
- **Directions:** each spot has *Route* (road route, distance and drive time on the map, from GraphHopper, OpenStreetMap roads; the line follows you and redraws from where you are every 150 m you move) and *Navigate* (opens Google Maps for live turn-by-turn). Zoom in close to see real streets.
- **Before you go:** 16 places have a fold-out row with fees, opening hours and tips, with a source link and the date checked. Sources often disagree, so fees are ranges; places without reliable info have no row. The data is in `js/visit.js`.
- **Share:** the small button next to ✕ on the photo opens the phone's share menu, or copies the link on browsers without one. The link opens that exact place.
- **Saved places:** the places you liked are listed on your own profile. Only you can see the list.
- **Been here:** signed-in visitors can mark places they have visited. The place card shows their progress ("7 of 28 places"), and their own profile shows a progress bar and the list. Only they can see it.
- **Accounts, hearts and reviews:** visitors can browse everything without an account. After **Sign in** (top bar, Google) they can heart a place and leave one star review per place with up to 3 photos, then edit or delete it. Review photos are shrunk to 1200 px on your phone before upload, which also removes hidden data such as where they were taken; tap one to see it big. Each place card shows the number of hearts, the average rating and the newest 30 reviews. Signing in brings you back to the place you were looking at, and the top bar then shows your profile photo in a circle, or your first letter if you have no photo (click it for **My profile** and **Sign out**). Only a short name ("Ana C.") is public; emails and who hearted what stay private. Stored in Supabase (free plan). **For now only the project owner's Gmail can sign in:** the Google app is in Testing mode until it is published (see below). Still to come: comments, saved places and email sign-up.
- **Profiles:** every visitor who signs in gets a profile page (`profile.html`) with their photo, name, a short bio (up to 160 characters), their reviews and how many places they hearted. Click a name on a review to open it, or **My profile** in the account menu to edit your own: change the name and bio, upload a photo (it is cropped to a square and shrunk to 256 px on your phone before upload, so it is only a few KB), go back to your Google photo, or remove it. Photos may only come from Google or this site's own storage, and people can only change their own profile and photo. **Delete my account** at the bottom of your profile removes your sign-in, profile, photos, reviews and hearts right away.
- **Report:** signed-in visitors can report someone's review or profile (spam, rude, bad photo, other), once each. Only the project owner can see reports.
- **Privacy page:** `privacy.html` says in plain words what the site stores, who can see it and which outside services it uses. Update it when you add a feature that uses personal data.
- **360° views:** 12 spots open a Google Maps 360° view inside the site (free embed, no key). 4 are walkable with arrows (Bilar forest, Loboc River, Bee Farm, Tagbilaran plaza); 8 are look-around visitor photos, credited inside each view. Your own walk-throughs in `js/tours.js` replace them (see TOURS.md).
- **Background music (home page only):** "Kaanindot Sa Candijay" (0:47–1:30) and "Bagani" by Roel Rostata (from the chorus at 1:19 to the end), played in shuffled order while the hero video is on the screen. It starts on the first tap or key press (browsers block sound before that), fades out in about a second when the video is scrolled off the screen, and fades back in when you scroll up to it. It also pauses when you switch tabs or lock your phone. There is no music button: scrolling past the video turns it off (`js/music.js`, files in `music/`).
- **Fonts:** Inter Tight for headings, Figtree for text (Google Fonts).
- **Speed:** spot photos are 960 px wide and compressed (about 3.5 MB in all, down from 4.9 MB); the background music downloads only when it starts playing; the longer Wikipedia text (66 KB) downloads only when you open a History section; photos and music are cached by the browser so return visits load faster. The map code loads on the home page only when you scroll near the map preview, and the login code (about 58 KB) only when it is needed. The hero video pauses while it is off the screen. The island drawing has no shadow effects, so the map moves more smoothly on phones.

BSCS 3B — Bohol Island State University.

## Code structure

No build step: plain HTML, CSS and ES modules, plus one Vercel function.

| File | Job |
|---|---|
| `index.html`, `js/home.js` | Home page: hero video, Top places, map preview |
| `map.html`, `js/map.js` | Map page: pins, place card, search list, your location |
| `js/route.js` | Route button (asks `/api/route`, draws the road, redraws as you move) |
| `js/tour.js` | 360° viewer (Google Maps views and our own walk-throughs) |
| `js/sheet.js` | Phones: drag the place card down by its handle to close it |
| `js/account.js` | Google sign-in (Supabase) and the account button in the top bar |
| `js/social.js` | Hearts and star reviews on the place card |
| `profile.html`, `js/profile.js` | Profile page: photo, name, bio and reviews; edit your own, upload a photo or delete your account |
| `js/photos.js` | Shrinks uploaded photos and shows the ones on reviews |
| `js/report.js` | Report button and its small form |
| `privacy.html` | Privacy page |
| `supabase/schema.sql`, `profiles.sql`, `review-photos.sql`, `delete-account.sql`, `reports.sql`, `visits.sql`, `rules-test.sql` | Database tables with their security rules, and a test of those rules |
| `js/basemap.js` | The illustrated Bohol map shared by both pages |
| `js/weather.js`, `js/rain.js` | Draggable weather badge and the Open-Meteo forecast |
| `js/music.js`, `js/intro.js` | Background music and the intro screen |
| `js/ui.js` | Small shared helpers (`$`, `toast`, `esc`) |
| `js/location.js` | Your location (GPS or Wi-Fi), shared by the home and map pages |
| `js/lib.js` | Pure logic with tests: distances, rain summary, route parsing, links |
| `js/spots.js`, `visit.js`, `history.js`, `history-more.js`, `views.js`, `tours.js` | Data |
| `api/route.js` | Vercel function: GraphHopper road routes, key kept on the server |

## Run it locally
No build step. From this folder:

```bash
python scripts/serve.py
```

Then open http://localhost:5173. (GPS only works on `localhost` or an `https://` link.)

## Tests
```bash
npm test
```

## Add your own 360° photos
See [TOURS.md](TOURS.md).

## Routing key (for the Route button)
1. Sign up free at https://graphhopper.com/dashboard/#/signup, then open **API Keys** in the dashboard and copy your key.
2. In Vercel: Project → Settings → Environment Variables → add `GRAPHHOPPER_API_KEY` = your key, then redeploy.

The key stays on the server (`api/route.js`); the page never sees it. Without a key, *Route* says it's unavailable and *Navigate* still works. Locally, `scripts/serve.py` can't run the route function; use `npx vercel dev` with the key in a `.env.local` file to test it.

## Accounts and reviews (Supabase)
1. Create a Supabase project and run `supabase/schema.sql`, then `supabase/profiles.sql` (bios, photos and the `avatars` storage bucket), `supabase/review-photos.sql`, `supabase/delete-account.sql`, `supabase/reports.sql` and `supabase/visits.sql`, in that order, once each in its **SQL Editor**. Then run `supabase/rules-test.sql`: it should answer "all rules OK" (it undoes everything it adds).
2. Put the project URL and **publishable** key at the top of `js/account.js`. That key is meant to be public; the security rules protect the data. Never put a secret key in this repo.
3. In **Authentication → URL Configuration** add the live address and `http://localhost:5173/**` as redirect URLs.
4. In [Google Cloud](https://console.cloud.google.com/auth/clients) (project "Tan-aw Bohol"): **Clients → Create client → Web application**, and add `https://<project>.supabase.co/auth/v1/callback` under **Authorized redirect URIs**. Google shows the client secret only once.
5. In Supabase, **Authentication → Sign In / Providers → Google**: paste the Client ID and secret, turn on **Enable Sign in with Google**, and save.
6. While the Google app is in Testing mode, only emails listed under **Audience → Test users** can sign in. To let everyone sign in, click **Publish app** on the same page.

**Check reports** now and then in **Table Editor → reports_to_check** (there is no email alert). When you have dealt with one, delete its row in **reports**.

To remove someone's review, delete its row in **Table Editor → reviews** and its photos in **Storage → review-photos**; to remove a bad photo, delete it in **Storage → avatars** and clear `avatar_url` in **Table Editor → profiles**. When you add a place to `js/spots.js`, add its id to the `spots` table too (`npm test` checks that `schema.sql` matches). The free plan pauses a project after a week without use; the map still works, and hearts and reviews return when you restore it.

## Deploy to Vercel
Import this repo in Vercel, keep the defaults (Framework: Other, no build command), and deploy. Then put the link at the top of this README.
