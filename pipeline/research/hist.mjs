// Shared history helpers (no side effects, safe to import from worker threads).
import fs from 'node:fs';
const DIR = process.env.RESEARCH_DIR || '.cache/research';
export function clean(j) { const s = { t: [], o: [], h: [], l: [], c: [], a: [], v: [], splits: j.splits, cur: j.cur, type: j.type };
  for (let i = 0; i < j.t.length; i++) { if (j.c[i] == null || !(j.a[i] > 0) || !(j.c[i] > 0)) continue; s.t.push(j.t[i]); s.o.push(j.o[i] || j.c[i]); s.h.push(j.h[i] || j.c[i]); s.l.push(j.l[i] || j.c[i]); s.c.push(j.c[i]); s.a.push(j.a[i]); s.v.push(j.v[i] || 0); } return s; }
export const alignTo = (days, m) => { const o = new Float64Array(days.length); let k = 0; for (let i = 0; i < days.length; i++) { while (k + 1 < m.t.length && m.t[k + 1] <= days[i]) k++; o[i] = m.a[k]; } return o; };
export const FIELDS = ['o', 'h', 'l', 'c', 'a', 'v'];
export function loadPack(TAG = '') { const { T, ix } = JSON.parse(fs.readFileSync(`${DIR}/pack${TAG}.json`)), sab = new SharedArrayBuffer(T * 32), fd = fs.openSync(`${DIR}/pack${TAG}.bin`), u8 = new Uint8Array(sab); for (let p = 0; p < u8.length;) { const n = fs.readSync(fd, u8, p, Math.min(1 << 28, u8.length - p), p); if (!n) break; p += n; } fs.closeSync(fd); return { T, ix, sab }; }
export const view = (sab, T) => ({ t: new Int32Array(sab, 0, T), u: new Float32Array(sab, T * 4, T), ...Object.fromEntries(FIELDS.map((f, k) => [f, new Float32Array(sab, T * 4 * (k + 2), T)])) });
export const share = b => { const s = new SharedArrayBuffer(b.length); new Uint8Array(s).set(b); return s; };
export const yearOf = d => new Date(d * 864e5).getUTCFullYear();
export function runPool(url, base, jobs, P, onDone) { let q = 0; return Promise.all(Array.from({ length: Math.min(P, jobs.length) }, () => new Promise((ok, no) => import('node:worker_threads').then(({ Worker }) => { const w = new Worker(url, { workerData: base }), nx = () => q < jobs.length ? w.postMessage(jobs[q++]) : (w.terminate(), ok()); w.on('message', r => { onDone(r); nx(); }); w.on('error', no); nx(); })))); }
