// The frozen pick rules, shared by evaluation scripts. Live scoring in lib/score.mjs mirrors these exactly.
import { mean } from './evallib.mjs';
export const RULE = { hi52: 110, d200: 110, volMax: 190, smooth: 4, maxPerSector: 1, picks: 3 };
export function prep(G, cols, F, uni) { const b = (r, f) => cols[F[f]][r.r], hist = new Map();
  for (const g of G) { for (const r of g.rows) { const s = (r.p[0] + r.p[1] + r.p[2] + r.p[3]) / 4; let h = hist.get(r.ui); if (!h || h.di < g.di - 1) hist.set(r.ui, h = { v: [] }); h.di = g.di; h.v.push(s); if (h.v.length > RULE.smooth) h.v.shift(); r.sm = mean(h.v); r.sec = uni[r.ui].sec || 'Other'; r.vb = b(r, 'vol126'); r.eb = b(r, 'ep'); r.ib = b(r, 'issu'); r.ok = b(r, 'hi52') >= RULE.hi52 && b(r, 'd200') >= RULE.d200 && r.vb <= RULE.volMax; }
    g.cand = g.rows.filter(r => r.ok).sort((x, y) => y.sm - x.sm); } }
export const top = (g, n = RULE.picks, ok = () => true) => { const o = [], S = new Set(); for (const r of g.cand) { if (S.has(r.sec) || !ok(r, g)) continue; S.add(r.sec); o.push(r); if (o.length === n) break; } return o; };
// calibrated chance of a positive return: logistic on score, volatility, value and market state
export const cx = (r, m) => [1, Math.min(r.sm, 2.2) - 1.5, (r.vb - 127) / 127, (r.eb - 127) / 127, (r.ib - 127) / 127, (Math.min(m.vix, 45) - 18) / 10, Math.max(-0.2, Math.min(0.2, m.d200)) * 5];
export function logit(X, y, l2 = 200, it = 25) { const p = X[0].length, w = new Array(p).fill(0); for (let k = 0; k < it; k++) { const A = Array.from({ length: p }, (_, i) => { const a = new Array(p).fill(0); a[i] = i ? l2 : 1e-6; return a; }), g = w.map((v, i) => i ? -l2 * v : 0); X.forEach((x, n) => { const q = 1 / (1 + Math.exp(-x.reduce((s, v, i) => s + v * w[i], 0))), h = q * (1 - q) + 1e-9; for (let i = 0; i < p; i++) { g[i] += x[i] * (y[n] - q); for (let j = 0; j < p; j++) A[i][j] += h * x[i] * x[j]; } });
  for (let i = 0; i < p; i++) for (let j = i + 1; j < p; j++) { const m = A[j][i] / A[i][i]; for (let c = i; c < p; c++) A[j][c] -= m * A[i][c]; g[j] -= m * g[i]; } const d = new Array(p); for (let i = p - 1; i >= 0; i--) { let s = g[i]; for (let c = i + 1; c < p; c++) s -= A[i][c] * d[c]; d[i] = s / A[i][i]; } d.forEach((v, i) => w[i] += v); } return w; }
export const prob = (w, x) => 1 / (1 + Math.exp(-x.reduce((s, v, i) => s + v * w[i], 0)));
