// Decides whether a scheduled run has work to do. GitHub sometimes starts runs hours late or not at all, so there are several
// backup start times. A backup only does the full job when the newest finished day is not completely saved and published.
import * as clock from '../../site/js/clock.js';
export const MAIN = ['40 21 * * 1-5', '20 23 * * 1-5', '10 11 * * 2-6'];
export function finishedDay(now = Date.now()) { const n = clock.nyParts(now); let t = Date.parse(n.day + 'T00:00:00Z'); if (clock.isOpenDay(n.day) && n.min >= clock.closeMin(n.day) + 10) return n.day; do t -= 864e5; while (!clock.isOpenDay(new Date(t).toISOString().slice(0, 10))); return new Date(t).toISOString().slice(0, 10); }
// recorded: in the day log. archived: scores saved. liveDay: the day the website shows. Anything unknown counts as not done.
export function nightlyDue({ event, cron, now = Date.now(), recorded, archived, liveDay }) { if (event !== 'schedule') return true; const day = finishedDay(now); if (!recorded || !archived || !(liveDay >= day)) return true; return MAIN.includes(cron) && clock.status(now).s !== 'open'; }
// Every 10 minutes around market hours, hourly the rest of the time. The jobs themselves check again whether there is work.
export function beat(now = Date.now()) { const { day, min } = clock.nyParts(now), open = ['US', 'CA'].some(c => clock.status(now, c).s === 'open'), trading = clock.isOpenDay(day), end = clock.closeMin(day); return { intraday: open && min >= 573 ? 'yes' : 'no', nightly: open || (trading && min >= end && min < end + 40) ? 'no' : 'yes', pace: ['US', 'CA'].some(c => clock.isOpenDay(day, c)) && min >= 480 && min < end + 120 ? 'pace-10' : 'pace-60' }; }
// Daytime runs are requested every 5 minutes so that a few always get through, but prices younger than 8 minutes are left alone.
export function intradayDue({ event, now = Date.now(), liveAt }) { if (event === 'workflow_dispatch') return true; const m = clock.nyParts(now).min, open = ['US', 'CA'].some(c => clock.status(now, c).s === 'open') && m >= 573; if (!open) return false; const age = now - Date.parse(liveAt); return !(age >= 0 && age < 8 * 6e4 && clock.nyParts(Date.parse(liveAt)).min < 960); }
