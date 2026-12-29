// Next-day (24-48h) feature engine. Shared by the historical test and the live nightly run.
// Index i = the day whose close we have just seen. Entry is the NEXT open, so nothing here touches the entry price.
export const SF = ['r1', 'r2', 'r3', 'r5', 'r10', 'r21', 'r63', 'mom12_1', 'on1', 'id1', 'on5', 'id5', 'on21', 'id21', 'ibs', 'ibs3', 'volz', 'vol5_20', 'r1vol', 'rsi2', 'rsi14', 'd5', 'd20', 'd50', 'boll', 'hi20', 'lo20', 'hi52', 'vol21', 'vol126', 'nr', 'atr', 'r1z', 'r5z', 'streak', 'beta', 'ac1', 'revsig', 'advlog', 'shock', 'shockage', 'max5', 'sr1', 'sr5', 'rr1', 'rr5'];
export const S = Object.fromEntries(SF.map((f, i) => [f, i])), NS = SF.length;
export const SABS = ['vix', 'mr1', 'mr5', 'dow'], NSA = NS + SABS.length;
export const LIQUID = { US: { price: 5, adv: 20e6 }, CA: { price: 2, adv: 5e6 } };
const L = Math.log;

export function liquid(s, i, b, country, factor = 1) { // median-like: the lower of the 21- and 63-day averages, so one freak day cannot qualify a stock
  if (i < 260) return false; const { c, v } = s; let a = 0, d = 0; for (let k = i - 62; k <= i; k++) { const x = c[b + k] * v[b + k]; d += x; if (k > i - 21) a += x; }
  const q = LIQUID[country]; return c[b + i] * factor >= q.price && Math.min(a / 21, d / 63) >= q.adv;
}
// s holds packed columns; b is the offset of this stock; mk(k) gives the market's adjusted close on this stock's day k
export function shortFeatures(out, s, b, i, mk) {
  const { o, h, l, c, a, v } = s, A = k => a[b + k], p = A(i), O = k => o[b + k] * a[b + k] / c[b + k];
  out[S.r1] = p / A(i - 1) - 1; out[S.r2] = p / A(i - 2) - 1; out[S.r3] = p / A(i - 3) - 1; out[S.r5] = p / A(i - 5) - 1; out[S.r10] = p / A(i - 10) - 1; out[S.r21] = p / A(i - 21) - 1; out[S.r63] = p / A(i - 63) - 1; out[S.mom12_1] = A(i - 21) / A(i - 252) - 1;
  let on = 0, id = 0; for (let k = 0; k < 21; k++) { const j = i - k, q = O(j); on += L(q / A(j - 1)); id += L(A(j) / q); if (k === 0) { out[S.on1] = on; out[S.id1] = id; } if (k === 4) { out[S.on5] = on; out[S.id5] = id; } } out[S.on21] = on; out[S.id21] = id;
  const ib = k => { const H = h[b + k], W = l[b + k]; return H > W ? (c[b + k] - W) / (H - W) : .5; }; out[S.ibs] = ib(i); out[S.ibs3] = (ib(i) + ib(i - 1) + ib(i - 2)) / 3;
  let v20 = 0, v5 = 0, atr = 0; for (let k = 0; k < 20; k++) { const j = b + i - k; v20 += v[j]; if (k < 5) v5 += v[j]; if (k) atr += (h[j] - l[j]) / c[j]; } v20 /= 20; atr /= 19;
  out[S.volz] = L((v[b + i] + 1) / (v20 + 1)); out[S.vol5_20] = v5 / 5 / (v20 + 1); out[S.atr] = atr; out[S.nr] = (h[b + i] - l[b + i]) / c[b + i] / (atr + 1e-6); out[S.r1vol] = out[S.r1] * Math.max(0, out[S.volz] + .5);
  const rsi = n => { let u = 0, d = 0; for (let k = 0; k < n; k++) { const x = A(i - k) - A(i - k - 1); if (x > 0) u += x; else d -= x; } return u + d > 0 ? u / (u + d) : .5; }; out[S.rsi2] = rsi(2); out[S.rsi14] = rsi(14);
  let s5 = 0, s20 = 0, s50 = 0, q20 = 0, mx = 0, mn = 1e18; for (let k = 0; k < 50; k++) { const x = A(i - k); s50 += x; if (k < 20) { s20 += x; q20 += x * x; if (x > mx) mx = x; if (x < mn) mn = x; } if (k < 5) s5 += x; } s5 /= 5; s20 /= 20; s50 /= 50;
  out[S.d5] = p / s5 - 1; out[S.d20] = p / s20 - 1; out[S.d50] = p / s50 - 1; out[S.boll] = (p - s20) / (Math.sqrt(Math.max(0, q20 / 20 - s20 * s20)) + 1e-9); out[S.hi20] = p / mx; out[S.lo20] = p / mn; let hh = 0; for (let k = 0; k < 252; k++) { const x = A(i - k); if (x > hh) hh = x; } out[S.hi52] = p / hh;
  let m1 = 0, q1 = 0, m6 = 0, q6 = 0, mm = 0, qm = 0, xy = 0, t1 = -9, t2 = -9, t3 = -9, ac = 0, aq = 0, pr = 0; for (let k = i - 125; k <= i; k++) { const r = L(A(k) / A(k - 1)), m = L(mk(k) / mk(k - 1)); m6 += r; q6 += r * r; mm += m; qm += m * m; xy += r * m; if (k > i - 60) { ac += r * pr; aq += r * r; } pr = r; if (k > i - 21) { m1 += r; q1 += r * r; if (r > t1) { t3 = t2; t2 = t1; t1 = r; } else if (r > t2) { t3 = t2; t2 = r; } else if (r > t3) t3 = r; } }
  const v21 = Math.sqrt(Math.max(1e-10, q1 / 21 - (m1 / 21) ** 2)), v126 = Math.sqrt(Math.max(1e-10, q6 / 126 - (m6 / 126) ** 2)), vm = qm / 126 - (mm / 126) ** 2, beta = vm > 0 ? (xy / 126 - m6 / 126 * mm / 126) / vm : 1;
  out[S.vol21] = v21; out[S.vol126] = v126; out[S.r1z] = out[S.r1] / v21; out[S.r5z] = out[S.r5] / v21; out[S.beta] = beta; out[S.ac1] = aq > 0 ? ac / aq : 0; out[S.revsig] = out[S.ac1] * out[S.r1z]; out[S.max5] = (t1 + t2 + t3) / 3;
  let st = 0; { const sg = Math.sign(A(i) - A(i - 1)); if (sg) for (let k = 0; k < 10 && Math.sign(A(i - k) - A(i - k - 1)) === sg; k++) st += sg; } out[S.streak] = st;
  let dv = 0; for (let k = 0; k < 63; k++) dv += c[b + i - k] * v[b + i - k]; out[S.advlog] = Math.log10(dv / 63 + 1);
  let bv = -1, bk = i; for (let k = i - 62; k <= i; k++) if (v[b + k] > bv) { bv = v[b + k]; bk = k; } const nx = Math.min(i, bk + 1); out[S.shock] = L(A(nx) / A(bk - 1)) - beta * L(mk(nx) / mk(bk - 1)); out[S.shockage] = i - bk;
  return out;
}
// add sector-relative features, then turn the whole day's list into 0..254 percentile bins
export function finishDay(R, secs) {
  const m = {}; for (let i = 0; i < R.length; i++) { const k = secs[i] || 'x', q = m[k] ||= [0, 0, 0], c = x => Math.max(-.25, Math.min(.25, x)); q[0] += c(R[i][S.r1]); q[1] += c(R[i][S.r5]); q[2]++; }
  for (let i = 0; i < R.length; i++) { const q = m[secs[i] || 'x'], g = q[2] > 4; R[i][S.sr1] = g ? q[0] / q[2] : 0; R[i][S.sr5] = g ? q[1] / q[2] : 0; R[i][S.rr1] = R[i][S.r1] - R[i][S.sr1]; R[i][S.rr5] = R[i][S.r5] - R[i][S.sr5]; }
  const n = R.length, X = R.map(() => new Uint8Array(NSA).fill(127)), idx = new Int32Array(n), val = new Float64Array(n);
  for (let f = 0; f < NS; f++) { for (let i = 0; i < n; i++) { val[i] = R[i][f]; idx[i] = i; } idx.sort((p, q) => val[p] - val[q]); for (let j = 0; j < n;) { let e = j; while (e + 1 < n && val[idx[e + 1]] === val[idx[j]]) e++; const b = Math.min(254, Math.floor(((j + e) / 2 + .5) / n * 255)); for (; j <= e; j++) X[idx[j]][f] = b; } }
  return X;
}
const q = (x, lo, hi) => Math.max(0, Math.min(254, Math.round((x - lo) / (hi - lo) * 254)));
export const marketBins = (vix, mr1, mr5, day) => [q(vix, 9, 50), q(mr1, -.04, .04), q(mr5, -.08, .08), (((day + 3) % 7) + 1) * 40]; // epoch day 0 was a Thursday
