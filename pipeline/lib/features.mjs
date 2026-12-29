// Feature engine. The SAME code is used for the historical test and the nightly live scoring.
// Everything at index i uses data up to and including day i only.

export const FEATURES = [
  // trend & momentum
  'mom12_1', 'mom6_1', 'r63', 'r21', 'r5', 'hi52', 'd50', 'd200', 'slope200', 'clenow', 'resmom', 'secmom',
  // risk
  'vol21', 'vol126', 'volratio', 'beta', 'max5', 'dd126',
  // volume & market reaction to news
  'advlog', 'voltrend', 'upvol', 'shock', 'shockage',
  // fundamentals
  'ep', 'sp', 'bp', 'fcfp', 'gpa', 'roe', 'opm', 'revg', 'nichg', 'assetg', 'issu', 'accr',
];
export const F = Object.fromEntries(FEATURES.map((f, i) => [f, i]));
export const NF = FEATURES.length;

const NA = NaN;
export const splitFactorAfter = (splits, day) => { let f = 1; for (const [d, r] of splits || []) if (d > day && r > 0) f *= r; return f; };

// s: {t,o,h,l,c,a,v} typed/regular arrays with no nulls. mkt: aligned market closes (same length) for beta.
export function priceFeatures(s, i, mkt) {
  if (i < 252) return null;
  const { a, c, v } = s, out = new Array(NF).fill(NA);
  const p = a[i];
  out[F.mom12_1] = a[i - 21] / a[i - 252] - 1;
  out[F.mom6_1] = a[i - 21] / a[i - 126] - 1;
  out[F.r63] = p / a[i - 63] - 1;
  out[F.r21] = p / a[i - 21] - 1;
  out[F.r5] = p / a[i - 5] - 1;
  let hi = 0, s50 = 0, s200 = 0, s200p = 0;
  for (let k = i - 251; k <= i; k++) if (a[k] > hi) hi = a[k];
  for (let k = i - 49; k <= i; k++) s50 += a[k];
  for (let k = i - 199; k <= i; k++) s200 += a[k];
  for (let k = i - 220; k <= i - 21; k++) s200p += a[k];
  s50 /= 50; s200 /= 200; s200p /= 200;
  out[F.hi52] = p / hi; out[F.d50] = p / s50 - 1; out[F.d200] = p / s200 - 1; out[F.slope200] = s200 / s200p - 1;
  // 90-day log regression slope x R^2
  { let sx = 0, sy = 0, sxy = 0, sxx = 0, syy = 0; const n = 90;
    for (let k = 0; k < n; k++) { const y = Math.log(a[i - n + 1 + k]); sx += k; sy += y; sxy += k * y; sxx += k * k; syy += y * y; }
    const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), r = (n * sxy - sx * sy) / Math.sqrt((n * sxx - sx * sx) * Math.max(1e-12, n * syy - sy * sy));
    out[F.clenow] = b * 252 * r * r; }
  // volatility, beta, residual momentum
  let m1 = 0, q1 = 0, m6 = 0, q6 = 0, mm = 0, qm = 0, xy = 0; const top = [];
  for (let k = i - 125; k <= i; k++) {
    const r = Math.log(a[k] / a[k - 1]), m = Math.log(mkt[k] / mkt[k - 1]);
    m6 += r; q6 += r * r; mm += m; qm += m * m; xy += r * m;
    if (k > i - 21) { m1 += r; q1 += r * r; top.push(r); }
  }
  const v6 = q6 / 126 - (m6 / 126) ** 2, v1 = q1 / 21 - (m1 / 21) ** 2, vm = qm / 126 - (mm / 126) ** 2, cov = xy / 126 - (m6 / 126) * (mm / 126);
  out[F.vol126] = Math.sqrt(Math.max(v6, 0)); out[F.vol21] = Math.sqrt(Math.max(v1, 0));
  out[F.volratio] = out[F.vol126] > 0 ? out[F.vol21] / out[F.vol126] : NA;
  const beta = vm > 0 ? cov / vm : 1; out[F.beta] = beta;
  top.sort((x, y) => y - x); out[F.max5] = (top[0] + top[1] + top[2] + top[3] + top[4]) / 5;
  { let sr = 0, qr = 0, n = 0; for (let k = i - 251; k <= i - 21; k++) { const e = Math.log(a[k] / a[k - 1]) - beta * Math.log(mkt[k] / mkt[k - 1]); sr += e; qr += e * e; n++; }
    const sd = Math.sqrt(Math.max(1e-12, qr / n - (sr / n) ** 2)); out[F.resmom] = sr / (sd * Math.sqrt(n)); }
  { let pk = 0, dd = 0; for (let k = i - 125; k <= i; k++) { if (a[k] > pk) pk = a[k]; const d = a[k] / pk - 1; if (d < dd) dd = d; } out[F.dd126] = dd; }
  // dollar volume and reaction to big-volume (news) days
  let d21 = 0, d126 = 0, up = 0, tot = 0;
  for (let k = i - 125; k <= i; k++) { const dv = c[k] * v[k]; d126 += dv; if (k > i - 21) d21 += dv; if (k > i - 50) { tot += dv; if (a[k] > a[k - 1]) up += dv; } }
  out[F.advlog] = Math.log10(1 + d126 / 126); out[F.voltrend] = d126 > 0 ? (d21 / 21) / (d126 / 126) : NA; out[F.upvol] = tot > 0 ? up / tot : NA;
  { let bv = -1, bk = i; for (let k = i - 62; k <= i; k++) if (v[k] > bv) { bv = v[k]; bk = k; }
    const nx = Math.min(i, bk + 1); out[F.shock] = Math.log(a[nx] / a[bk - 1]) - beta * Math.log(mkt[nx] / mkt[bk - 1]); out[F.shockage] = i - bk; }
  return out;
}

// ---- fundamentals: quarterly records keyed by calendar quarter index (year*4+q) ----
// rec: { rev, ni, gp, oi, sh, as, eq, end, avail } ; annual: { ocf, capex, avail }
export function buildFund(frames) {
  const co = new Map(); // cik -> { q: Map(idx -> rec), y: Map(year -> rec) }
  const g = cik => { let o = co.get(cik); if (!o) co.set(cik, o = { q: new Map(), y: new Map() }); return o; };
  const pri = { RevenueFromContractWithCustomerExcludingAssessedTax: 1, Revenues: 2, SalesRevenueNet: 0 };
  const key = { NetIncomeLoss: 'ni', GrossProfit: 'gp', OperatingIncomeLoss: 'oi', Assets: 'as', StockholdersEquity: 'eq', NetCashProvidedByUsedInOperatingActivities: 'ocf', PaymentsToAcquirePropertyPlantAndEquipment: 'capex', WeightedAverageNumberOfDilutedSharesOutstanding: 'sh' };
  for (const [c, p, rows] of frames) {
    const m = p.match(/^CY(\d{4})(?:Q(\d)(I?))?$/), yr = +m[1], q = m[2] ? +m[2] : 0;
    for (const [cik, val, end] of rows) {
      const o = g(cik), M = q ? o.q : o.y, k = q ? yr * 4 + q - 1 : yr;
      let r = M.get(k); if (!r) M.set(k, r = { end: 0, rp: -1 });
      const d = Math.floor(Date.parse(end) / 864e5); if (d > r.end) r.end = d;
      if (c in pri) { if (pri[c] > r.rp || (r.rev || 0) < val * 0.5) { r.rev = val; r.rp = pri[c]; } } else r[key[c]] = val;
    }
  }
  for (const o of co.values()) {
    for (const [y, a] of o.y) { // derive the missing quarter (usually Q4) from the annual figure
      const ks = [0, 1, 2, 3].map(i => y * 4 + i);
      for (const f of ['rev', 'ni', 'gp', 'oi']) {
        if (a[f] == null) continue;
        const miss = ks.filter(k => o.q.get(k)?.[f] == null);
        if (miss.length !== 1) continue;
        let r = o.q.get(miss[0]); if (!r) o.q.set(miss[0], r = { end: a.end, rp: 0 });
        r[f] = a[f] - ks.filter(k => k !== miss[0]).reduce((s, k) => s + o.q.get(k)[f], 0); r.late = true;
      }
    }
    for (const r of o.q.values()) r.avail = r.end + (r.late ? 90 : 50); // conservative filing lag
    for (const r of o.y.values()) r.avail = r.end + 90;
  }
  return co;
}
// Put share counts on today's split basis. SEC may or may not have restated them, so choose whichever is continuous.
export function fixShares(o, splits) {
  const ks = [...o.q.keys()].filter(k => o.q.get(k).sh > 0).sort((a, b) => b - a); let next = null;
  for (const k of ks) { const r = o.q.get(k), f = splitFactorAfter(splits, r.end);
    if (next == null || f === 1) r.sha = r.sh * f; else r.sha = Math.abs(Math.log(r.sh / next)) < Math.abs(Math.log(r.sh * f / next)) ? r.sh : r.sh * f;
    next = r.sha; }
}
export function fundFeatures(out, o, day, price, { valuation = true } = {}) {
  if (!o) return null;
  let k = -1; for (const [kk, r] of o.q) if (r.avail <= day && kk > k && (r.ni != null || r.rev != null)) k = kk;
  if (k < 0 || day - o.q.get(k).end > 300) return null;
  const Q = o.q, val = (kk, f) => Q.get(kk)?.[f];
  const ttm = (kk, f) => { let s = 0; for (let j = 0; j < 4; j++) { const x = val(kk - j, f); if (x == null) return NA; s += x; } return s; };
  const inst = (kk, f) => { for (let j = 0; j < 3; j++) { const x = val(kk - j, f); if (x != null) return x; } return NA; };
  const ni = ttm(k, 'ni'), rev = ttm(k, 'rev'), rev0 = ttm(k - 4, 'rev'), gp = ttm(k, 'gp'), oi = ttm(k, 'oi');
  const as = inst(k, 'as'), as0 = inst(k - 4, 'as'), eq = inst(k, 'eq'), sh = inst(k, 'sha'), sh0 = inst(k - 4, 'sha');
  let ya = null; for (const [y, r] of o.y) if (r.avail <= day && r.ocf != null && (!ya || y > ya.y)) ya = { y, ...r };
  const mc = valuation && sh > 0 ? sh * price : NA;
  out[F.ep] = ni / mc; out[F.sp] = rev / mc; out[F.bp] = eq / mc;
  out[F.fcfp] = ya ? (ya.ocf - (ya.capex || 0)) / mc : NA;
  out[F.gpa] = gp / as; out[F.roe] = eq > 0 ? ni / eq : NA; out[F.opm] = rev > 0 ? oi / rev : NA;
  out[F.revg] = rev0 > 0 ? rev / rev0 - 1 : NA;
  const n0 = val(k, 'ni'), n4 = val(k - 4, 'ni'); out[F.nichg] = n0 != null && n4 != null ? (n0 - n4) / as : NA;
  out[F.assetg] = as0 > 0 ? as / as0 - 1 : NA; out[F.issu] = sh0 > 0 ? sh / sh0 - 1 : NA;
  out[F.accr] = ya ? (ni - ya.ocf) / as : NA;
  return { ni, rev, gp, oi, as, eq, sh, mc, revg: out[F.revg], ocf: ya?.ocf, capex: ya?.capex, end: Q.get(k).end };
}

// Convert one cross-section of raw rows to 0..254 percentile bins; missing -> 127 (neutral).
export function rankBins(rows) {
  const n = rows.length, X = rows.map(() => new Uint8Array(NF).fill(127));
  const idx = new Int32Array(n), vals = new Float64Array(n);
  for (let f = 0; f < NF; f++) {
    let m = 0; for (let i = 0; i < n; i++) { const x = rows[i][f]; vals[i] = x; if (Number.isFinite(x)) idx[m++] = i; }
    if (m < 20) continue;
    const s = idx.subarray(0, m).sort((a, b) => vals[a] - vals[b]);
    for (let j = 0; j < m;) { let e = j; while (e + 1 < m && vals[s[e + 1]] === vals[s[j]]) e++; const b = Math.min(254, Math.floor(((j + e) / 2 + 0.5) / m * 255)); for (; j <= e; j++) X[s[j]][f] = b; }
  }
  return X;
}

export const ELIGIBLE = { US: { price: 5, adv: 5e6 }, CA: { price: 3, adv: 2e6 } };
