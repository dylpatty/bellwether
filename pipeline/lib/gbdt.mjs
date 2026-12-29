// Histogram gradient-boosted trees on uint8 features (column-major). Small, dependency-free.
export function trainGBDT(cols, y, rows, { trees = 120, depth = 4, lr = 0.05, minLeaf = 800, sub = 0.5, colsub = 0.5, l2 = 50, seed = 7 } = {}) {
  let sd = seed; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
  const NF = cols.length, n = rows.length, pred = new Float32Array(n), model = [];
  const nodes = 1 << depth, node = new Uint8Array(n);
  for (let t = 0; t < trees; t++) {
    const m0 = Math.floor(n * sub), S = new Int32Array(m0); { const step = n / m0, off = rnd() * step; for (let i = 0; i < m0; i++) S[i] = Math.min(n - 1, Math.floor(off + i * step)); }
    const g = new Float32Array(m0), R = new Int32Array(m0), nd = new Uint8Array(m0);
    for (let i = 0; i < m0; i++) { const k = S[i]; R[i] = rows[k]; g[i] = y[rows[k]] - pred[k]; }
    const fs = []; for (let f = 0; f < NF; f++) if (rnd() < colsub) fs.push(f);
    if (!fs.length) fs.push(0);
    const feat = new Int16Array(nodes - 1).fill(-1), thr = new Uint8Array(nodes - 1), leaf = new Float32Array(nodes);
    for (let d = 0; d < depth; d++) {
      const L = 1 << d, best = Array.from({ length: L }, () => ({ gain: 1e-9, f: -1, b: 0 }));
      for (const f of fs) {
        const H = new Float64Array(L * 256), C = new Int32Array(L * 256), col = cols[f];
        for (let i = 0; i < m0; i++) { const h = (nd[i] << 8) | col[R[i]]; H[h] += g[i]; C[h]++; }
        for (let k = 0; k < L; k++) {
          let G = 0, N = 0; for (let b = 0; b < 256; b++) { G += H[k * 256 + b]; N += C[k * 256 + b]; }
          if (N < 2 * minLeaf) continue; const base = G * G / (N + l2); let gl = 0, nl = 0;
          for (let b = 0; b < 255; b++) { gl += H[k * 256 + b]; nl += C[k * 256 + b]; if (nl < minLeaf || N - nl < minLeaf) continue;
            const gain = gl * gl / (nl + l2) + (G - gl) ** 2 / (N - nl + l2) - base; if (gain > best[k].gain) best[k] = { gain, f, b }; }
        }
      }
      for (let k = 0; k < L; k++) { feat[L - 1 + k] = best[k].f; thr[L - 1 + k] = best[k].b; }
      for (let i = 0; i < m0; i++) { const k = nd[i], f = feat[L - 1 + k]; nd[i] = (k << 1) | (f >= 0 && cols[f][R[i]] > thr[L - 1 + k] ? 1 : 0); }
    }
    const G = new Float64Array(nodes), N = new Int32Array(nodes); for (let i = 0; i < m0; i++) { G[nd[i]] += g[i]; N[nd[i]]++; }
    for (let k = 0; k < nodes; k++) leaf[k] = N[k] ? lr * G[k] / (N[k] + l2) : 0;
    const tree = { f: [...feat], b: [...thr], v: [...leaf].map(x => +x.toPrecision(5)) }; model.push(tree);
    for (let i = 0; i < n; i++) { let k = 0; const r = rows[i]; for (let d = 0; d < depth; d++) { const q = (1 << d) - 1 + k, f = feat[q]; k = (k << 1) | (f >= 0 && cols[f][r] > thr[q] ? 1 : 0); } pred[i] += leaf[k]; }
  }
  return { depth, trees: model };
}
export function predictGBDT(m, get) { // get(featureIndex) -> bin
  let s = 0; for (const t of m.trees) { let k = 0; for (let d = 0; d < m.depth; d++) { const q = (1 << d) - 1 + k, f = t.f[q]; k = (k << 1) | (f >= 0 && get(f) > t.b[q] ? 1 : 0); } s += t.v[k]; } return s;
}
export function trainRidge(cols, y, rows, lambda = 2000) {
  const p = cols.length, A = Array.from({ length: p }, () => new Float64Array(p)), b = new Float64Array(p), x = new Float64Array(p);
  for (let i = 0; i < rows.length; i++) { const r = rows[i]; for (let f = 0; f < p; f++) x[f] = (cols[f][r] - 127) / 127; const t = y[r]; for (let f = 0; f < p; f++) { const v = x[f]; if (v === 0) continue; b[f] += v * t; const row = A[f]; for (let g = f; g < p; g++) row[g] += v * x[g]; } }
  for (let f = 0; f < p; f++) { for (let g = 0; g < f; g++) A[f][g] = A[g][f]; A[f][f] += lambda; }
  for (let i = 0; i < p; i++) { for (let j = i + 1; j < p; j++) { const m = A[j][i] / A[i][i]; if (!m) continue; for (let k = i; k < p; k++) A[j][k] -= m * A[i][k]; b[j] -= m * b[i]; } }
  const w = new Array(p); for (let i = p - 1; i >= 0; i--) { let s = b[i]; for (let k = i + 1; k < p; k++) s -= A[i][k] * w[k]; w[i] = s / A[i][i]; } return w;
}
export const predictRidge = (w, get) => { let s = 0; for (let f = 0; f < w.length; f++) s += w[f] * (get(f) - 127) / 127; return s; };
