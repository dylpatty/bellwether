import fs from 'node:fs';
import { NF, F } from '../lib/features.mjs';
import { clean, alignTo } from './hist.mjs'; const HORIZON = 63;
export const DIR = process.env.RESEARCH_DIR || '.cache/research';
const f32 = f => { const b = fs.readFileSync(`${DIR}/${f}`); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
export function load(mode, OUT = process.env.OUTTAG || '') {
  const dates = JSON.parse(fs.readFileSync(DIR + '/dates' + OUT + '.json')), uni = JSON.parse(fs.readFileSync(DIR + '/universe.json'));
  const xb = fs.readFileSync(DIR + '/X' + OUT + '.bin'), N = xb.length / NF, cols = Array.from({ length: NF }, (_, f) => new Uint8Array(xb.buffer, xb.byteOffset + f * N, N));
  const meta = f32('meta' + OUT + '.bin'), pred = f32(`pred-${mode}${process.env.TAG || ''}.bin`), vol = f32('vol' + OUT + '.bin');
  const S = y => clean(JSON.parse(fs.readFileSync(`${DIR}/${process.env.PXDIR || 'px'}/${y.replace(/[\^=]/g, '_')}.json`)));
  const spy = S('SPY'), vix = S('^VIX'), hyg = S('HYG'), ief = S('IEF'), groups = [];
  const vx = alignTo(spy.t, vix), hy = alignTo(spy.t, hyg), ie = alignTo(spy.t, ief), at = new Map(spy.t.map((d, i) => [d, i]));
  for (let a = 0; a < N;) { const di = meta[a * 5]; let b = a; while (b < N && meta[b * 5] === di) b++;
    if (Number.isFinite(pred[a * 4])) { const i = at.get(dates[di]), rows = [];
      for (let r = a; r < b; r++) rows.push({ r, ui: meta[r * 5 + 1], fwd: meta[r * 5 + 2], mae: meta[r * 5 + 3], f126: meta[r * 5 + 4], vol: vol[r], p: [0, 1, 2, 3].map(k => pred[r * 4 + k]) });
      let s200 = 0; for (let k = i - 199; k <= i; k++) s200 += spy.a[k]; s200 /= 200; let hi = 0; for (let k = i - 251; k <= i; k++) hi = Math.max(hi, spy.a[k]);
      const z = i + HORIZON, cr = k => hy[k] / ie[k]; let c50 = 0; for (let k = i - 49; k <= i; k++) c50 += cr(k); c50 /= 50;
      groups.push({ di, day: dates[di], rows, mkt: { d200: spy.a[i] / s200 - 1, vix: vx[i], dd: spy.a[i] / hi - 1, credit: cr(i) / c50 - 1, fwd: z < spy.t.length ? spy.a[z] / (spy.o[i + 1] * spy.a[i + 1] / spy.c[i + 1]) - 1 : NaN } }); }
    a = b; }
  // z-score each model within date, then blend
  for (const g of groups) { for (let k = 0; k < 4; k++) { let m = 0, q = 0; for (const r of g.rows) { m += r.p[k]; q += r.p[k] ** 2; } m /= g.rows.length; const sd = Math.sqrt(q / g.rows.length - m * m) || 1; for (const r of g.rows) r.p[k] = (r.p[k] - m) / sd; } }
  return { groups, cols, uni, F };
}
export const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
export const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
export const quant = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
export function ranks(v) { const n = v.length, I = v.map((_, i) => i).sort((a, b) => v[a] - v[b]), o = new Array(n); I.forEach((i, k) => o[i] = k); return o; }
export function ic(g, f) { const R = g.rows.filter(r => Number.isFinite(r.fwd)); if (R.length < 50) return NaN; const a = ranks(R.map(f)), b = ranks(R.map(r => r.fwd)), m = (R.length - 1) / 2; let xy = 0, xx = 0; for (let i = 0; i < R.length; i++) { xy += (a[i] - m) * (b[i] - m); xx += (a[i] - m) ** 2; } return xy / xx; }
export function summarize(name, G, picker) {
  const all = [], wk = [], ew = [], sp = []; let empty = 0;
  for (const g of G) { if (!Number.isFinite(g.mkt.fwd)) continue; const P = picker(g).filter(r => Number.isFinite(r.fwd)); if (!P.length) { empty++; continue; }
    const u = mean(g.rows.filter(r => Number.isFinite(r.fwd)).map(r => r.fwd)); wk.push(mean(P.map(r => r.fwd))); ew.push(u); sp.push(g.mkt.fwd); for (const r of P) all.push({ f: r.fwd - 0.002, u, s: g.mkt.fwd, mae: r.mae, day: g.day, ui: r.ui }); }
  if (!all.length) return { name, n: 0 }; const f = all.map(a => a.f), sd = Math.sqrt(mean(wk.map(x => (x - mean(wk)) ** 2)));
  return { name, n: all.length, skip: (empty / (empty + wk.length) * 100).toFixed(0) + '%', avg: (mean(f) * 100).toFixed(2), med: (med(f) * 100).toFixed(2), win: (f.filter(x => x > 0).length / f.length * 100).toFixed(1), beatSPY: (all.filter(a => a.f > a.s).length / f.length * 100).toFixed(1), beatEW: (all.filter(a => a.f > a.u).length / f.length * 100).toFixed(1), EW: (mean(ew) * 100).toFixed(2), SPY: (mean(sp) * 100).toFixed(2), p10: (quant(f, 0.1) * 100).toFixed(1), p90: (quant(f, 0.9) * 100).toFixed(1), wkSharpe: (mean(wk) / sd * 2).toFixed(2), names: new Set(all.map(a => a.ui)).size, _all: all };
}
export const table = R => console.table(R.map(({ _all, ...r }) => r));
