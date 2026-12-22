// "Report" on other people's reviews and profiles. The site owner reads them in Supabase (reports_to_check).
import { toast } from './ui.js';
import { db, user } from './account.js';

const REASONS = { spam: 'Spam or fake', hateful: 'Rude or hateful', photo: 'Bad photo', other: 'Something else' };

// kind is 'review' or 'profile'
export const reportHtml = (kind, id) => `<button class="btn-report" type="button" data-report="${kind}" data-id="${id}">Report</button>`;

document.addEventListener('click', e => {
  const btn = e.target.closest('[data-report]');
  if (!btn) return;
  if (!user()) { toast('Please sign in first to report this.'); return; }
  const { report: kind, id } = btn.dataset;
  const d = Object.assign(document.createElement('dialog'), { className: 'report' });
  d.setAttribute('aria-labelledby', 'report-title');
  d.innerHTML = `<form method="dialog"><h2 id="report-title">Report this ${kind}</h2>
    ${Object.entries(REASONS).map(([value, text]) => `<label><input type="radio" name="reason" value="${value}" required> ${text}</label>`).join('')}
    <p class="note">Only the site owner sees your report.</p>
    <div class="cta-row"><button class="btn-solid">Send report</button><button class="btn-text" type="button">Cancel</button></div></form>`;
  d.querySelector('.btn-text').onclick = () => d.close();
  d.onkeydown = ev => ev.stopPropagation(); // Escape closes this, not the place card behind it
  d.onclose = () => d.remove();
  d.querySelector('form').onsubmit = async ev => {
    const reason = new FormData(ev.target).get('reason'); // the dialog closes by itself
    try {
      const { error } = await (await db()).from('reports').insert({ [`${kind}_id`]: id, reason });
      if (error && error.code !== '23505') throw error; // 23505: they already reported this one
      toast(error ? 'You already reported this. Thank you.' : 'Report sent. Thank you.');
    } catch { toast('Your report could not be sent. Please try again.'); }
  };
  document.body.append(d);
  d.showModal();
});
