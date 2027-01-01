// Company insiders buying their own stock, from SEC Form 4. Company totals only: no person's name is ever read into the site.
// Tested on 2013 to early 2026: two or more purchases inside 10 days beat similar stocks by about 0.2% over the next day, before costs,
// but only when used at the very next open. SEC posts each day's list after 10 pm in New York, so this runs overnight, apart from the nightly job.
import * as clock from '../../site/js/clock.js'; const dn = s => Math.floor(Date.parse(s) / 864e5);
export const MIN_USD = 1e4;
// what each company's insiders bought in the 10 days up to and including day
export function recent(rows, day) { const o = new Map(), to = dn(day); for (const r of rows) { const d = dn(r.d); if (d > to || d <= to - 10) continue; for (const [t, usd, n, who] of r.buys) { if (usd < MIN_USD) continue; const e = o.get(t) || { t, usd: 0, filings: 0, who: 0, last: r.d }; e.usd += usd; e.filings += n; e.who = Math.max(e.who, who); if (r.d > e.last) e.last = r.d; o.set(t, e); } } return [...o.values()].sort((a, b) => b.usd - a.usd); }
// the paper version: new clusters only, easily traded stocks only, three at most, and nothing it already took in the past 14 days
export function choose(rows, day, stocks, taken) { const c = stocks.cols, at = new Map(c.y.map((y, i) => [y, i])), fresh = new Set((rows.find(r => r.d === day)?.buys || []).filter(b => b[1] >= MIN_USD).map(b => b[0])), old = new Set((taken || []).filter(p => p.day > dn(day) - 14 && p.day < dn(day)).map(p => p.y)); return recent(rows, day).filter(e => fresh.has(e.t) && e.filings >= 2 && !old.has(e.t)).map(e => at.get(e.t)).filter(i => i != null && c.t[i] === 'stock' && c.liq[i] && c.p[i] >= 2 && (c.vol[i] ?? 0) > .35).slice(0, 3).map(i => ({ y: c.y[i], s: c.s[i], n: c.n[i], x: c.x[i], c: 'US', px: c.p[i], vol: (c.vol[i] || 2) / 100, score: c.q_h24[i] })); }
// SEC's list is up from about 10:10 pm; the paper version must be decided before the next open
export function insiderDue(has, day, now = Date.now()) { const { day: today, min } = clock.nyParts(now); return !has && (today > day || min >= 1335) && now < clock.nyTime(clock.nextDay(day), 570) - 20 * 6e4; }
