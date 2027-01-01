// Trial strategies, graded beside the official picks so we learn what works before changing anything. They never affect the official list.
import { S } from './short.mjs';
export const TRIALS = [
  { id: 'dip', name: 'Dip plan', d: 'Buys a shortlisted stock only if it opens at least 2% below its last close. Up to three a day.' },
  { id: 'conf', name: 'Confident only', d: 'Trades only when the model edge is 0.15% or more. Sits out most calm days.' },
  { id: 'raw', name: 'No news check', d: 'The same picks before headlines can veto them. Shows whether the news check earns its place.' },
  { id: 'ca', name: 'TSX only', d: 'Best Canadian stocks only, so there are no currency conversion fees.' },
  { id: 'ins', name: 'Insider buying', d: 'Up to three stocks whose own insiders bought at least twice in ten days. Logged overnight, before the open.' },
  { id: 'avoid', name: 'Worst rated', d: 'The three lowest-rated stocks. If the model works, these should do badly.' },
];
export function runTrials({ sh, news, summarizeNews, bad, px }) {
  const out = {}, choose = (C, { need = 0, vet = true, n = 3 } = {}) => { const o = [], secs = new Set(); for (const c of C) { if (o.length === n) break; const u = c.a.u; if (!(c.exp > need) || secs.has(u.sector) || bad.has(u.y) || c.a.raw[S.vol21] < .0035) continue; if (vet) { const s = summarizeNews(news[u.y] || []); if (s.events.some(e => e.veto) || (s.score < -.55 && s.n >= 2)) continue; } secs.add(u.sector); o.push(card(c.a, c.score)); } return o; }, card = (a, score) => ({ y: a.u.y, s: a.u.s, n: a.u.n, x: a.u.x, c: a.u.c, px: +px.get(a.u.y).c.at(-1).toPrecision(6), vol: a.raw[S.vol21], score });
  out.dip = sh.cand.h24.filter(c => { const u = c.a.u; if (!(c.exp > 0) || bad.has(u.y) || c.a.raw[S.vol21] < .0035) return false; const s = summarizeNews(news[u.y] || []); return !s.events.some(e => e.veto) && !(s.score < -.55 && s.n >= 2); }).map(c => { const k = card(c.a, c.score); return { ...k, sec: c.a.u.sector || 'x', trig: +(k.px * .98).toPrecision(5), exp: +(c.exp * 100).toFixed(2) }; }); out.conf = choose(sh.cand.h24, { need: .0015 }); out.raw = choose(sh.cand.h24, { vet: false }); out.ca = choose(sh.candCA || []); out.avoid = sh.rows.filter(r => r.ok && r.b[S.advlog] > 127 && !bad.has(r.u.y)).sort((a, b) => a.s.h24 - b.s.h24).slice(0, 3).map(a => card(a, a.p.h24)); return out; }
