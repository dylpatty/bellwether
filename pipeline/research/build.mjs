// Turns raw histories into a weekly, point-in-time dataset. One worker per slice of symbols.
import fs from 'node:fs';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { clean, alignTo } from './hist.mjs';
import { priceFeatures, fundFeatures, buildFund, fixShares, rankBins, splitFactorAfter, NF, F, ELIGIBLE } from '../lib/features.mjs';
const DIR = process.env.RESEARCH_DIR || '.cache/research';
const PX = process.env.PXDIR || 'px', OUT = process.env.OUTTAG || '';
export const HORIZON = 63;
const px = y => JSON.parse(fs.readFileSync(`${DIR}/${PX}/${y.replace(/[\^=]/g, '_')}.json`));

if (!isMainThread) {
  const { part, parts, dates } = workerData;
  const uni = JSON.parse(fs.readFileSync(DIR + '/universe.json')), spy = clean(px('SPY')), xiu = clean(px('XIU.TO'));
  const cik = JSON.parse(fs.readFileSync(DIR + '/cik.json')), want = new Set(); uni.forEach((u, i) => { if (i % parts === part && u.c === 'US' && cik[u.y]) want.add(cik[u.y]); });
  const frames = [0, 1].flatMap(k => JSON.parse(fs.readFileSync(`${DIR}/frames-${k}.json`))).map(([c, p, r]) => [c, p, r.filter(x => want.has(x[0]))]);
  const co = buildFund(frames), rows = [];
  uni.forEach((u, ui) => {
    if (ui % parts !== part) return;
    let j; try { j = px(u.y); } catch { return; } const s = clean(j); if (s.t.length < 320 || (s.type && s.type !== 'EQUITY')) return;
    const mk = alignTo(s.t, u.c === 'CA' ? xiu : spy), el = ELIGIBLE[u.c], fo = u.c === 'US' ? co.get(cik[u.y]) : null;
    let valuation = true; if (fo) { fixShares(fo, s.splits); const ks = [...fo.q.keys()].filter(k => fo.q.get(k).sha > 0).sort((a, b) => b - a); const r = ks.length && u.mc ? fo.q.get(ks[0]).sha * s.c.at(-1) / u.mc : 0; valuation = r > 0.6 && r < 1.7; }
    let i = 0;
    for (let di = 0; di < dates.length; di++) {
      const D = dates[di]; while (i + 1 < s.t.length && s.t[i + 1] <= D) i++;
      if (s.t[i] > D || D - s.t[i] > 4 || i < 260) continue;
      if (s.c[i] * splitFactorAfter(s.splits, s.t[i]) < el.price) continue;
      let dv = []; for (let k = i - 62; k <= i; k++) dv.push(s.c[k] * s.v[k]); dv.sort((a, b) => a - b); if (dv[31] < el.adv) continue;
      const x = priceFeatures(s, i, mk); if (!x) continue;
      if (fo) fundFeatures(x, fo, D, s.c[i], { valuation });
      // enter next day's open, exit HORIZON trading days later at the close
      const e = i + 1, z = i + HORIZON; let fwd = NaN, mae = NaN, mfe = NaN, f126 = NaN;
      if (z < s.t.length) { const en = s.o[e] * s.a[e] / s.c[e]; fwd = s.a[z] / en - 1; let lo = 1e9, up = 0; for (let k = e; k <= z; k++) { const L = s.l[k] * s.a[k] / s.c[k]; if (L < lo) lo = L; const U = s.h[k] * s.a[k] / s.c[k]; if (U > up) up = U; } mae = lo / en - 1; mfe = up / en - 1; f126 = i + 126 < s.t.length ? s.a[i + 126] / en - 1 : NaN; }
      rows.push([di, ui, fwd, mae, f126, ...x, mfe, ...[21, 252, 504].map(n => i + n < s.t.length ? s.a[i + n] / (s.o[e] * s.a[e] / s.c[e]) - 1 : NaN)]);
    }
  });
  const flat = new Float32Array(rows.length * (NF + 9)); rows.forEach((r, i) => flat.set(r, i * (NF + 9)));
  parentPort.postMessage(flat.buffer, [flat.buffer]);
} else if (process.argv[1]?.endsWith('build.mjs')) {
  const t0 = Date.now(), uni = JSON.parse(fs.readFileSync(DIR + '/universe.json')), spy = clean(px('SPY')), dates = []; for (let i = 270; i < spy.t.length; i += 5) dates.push(spy.t[i]);
  const parts = 12, W = NF + 9, res = await Promise.all(Array.from({ length: parts }, (_, part) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { part, parts, dates }, resourceLimits: { maxOldGenerationSizeMb: 3000 } }); w.on('message', b => ok(new Float32Array(b))); w.on('error', no); })));
  console.log('features built', ((Date.now() - t0) / 1000).toFixed(0) + 's');
  const by = dates.map(() => []); for (const f of res) for (let k = 0; k < f.length; k += W) by[f[k]].push(f.subarray(k, k + W));
  const N = by.reduce((a, b) => a + b.length, 0), cols = Array.from({ length: NF }, () => new Uint8Array(N)), meta = new Float32Array(N * 5); let n = 0;
  const secs = uni.map(u => u.sec); const vol = new Float32Array(N), ex = new Float32Array(N * 2), lab = new Float32Array(N * 5);
  for (const g of by) {
    const sm = {}; for (const r of g) { const k = secs[r[1]]; if (!k) continue; (sm[k] ||= [0, 0]); if (Number.isFinite(r[5 + F.mom6_1])) { sm[k][0] += Math.max(-0.9, Math.min(2, r[5 + F.mom6_1])); sm[k][1]++; } }
    const raw = g.map(r => { const x = Array.from(r.subarray(5)); const q = sm[secs[r[1]]]; x[F.secmom] = q && q[1] > 5 ? q[0] / q[1] : NaN; return x; });
    const B = rankBins(raw); g.forEach((r, i) => { for (let f = 0; f < NF; f++) cols[f][n] = B[i][f]; meta.set(r.subarray(0, 5), n * 5); vol[n] = r[5 + F.vol126]; ex[n * 2] = r[5 + F.vol21]; ex[n * 2 + 1] = r[5 + NF]; lab.set([r[6 + NF], r[2], r[4], r[7 + NF], r[8 + NF]], n * 5); n++; });
  }
  fs.writeFileSync(DIR + '/X' + OUT + '.bin', Buffer.concat(cols.map(c => Buffer.from(c.buffer)))); fs.writeFileSync(DIR + '/meta' + OUT + '.bin', Buffer.from(meta.buffer)); fs.writeFileSync(DIR + '/vol' + OUT + '.bin', Buffer.from(vol.buffer));
  fs.writeFileSync(DIR + '/lab' + OUT + '.bin', Buffer.from(lab.buffer)); fs.writeFileSync(DIR + '/ex' + OUT + '.bin', Buffer.from(ex.buffer)); fs.writeFileSync(DIR + '/dates' + OUT + '.json', JSON.stringify(dates));
  const cov = Array.from({ length: NF }, (_, f) => cols[f].reduce((a, b) => a + (b !== 127 ? 1 : 0), 0) / N);
  console.log('rows', N, 'dates', dates.length, 'avg names/date', (N / dates.length).toFixed(0), ((Date.now() - t0) / 1000).toFixed(0) + 's'); console.log('coverage', Object.entries(F).map(([k, i]) => k + ':' + cov[i].toFixed(2)).join(' '));
}
