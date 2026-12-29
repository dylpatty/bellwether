// SEC EDGAR XBRL "frames": one request returns one accounting line for every US filer.
import fs from 'node:fs'; import path from 'node:path';
import { get, pool, sleep } from './net.mjs';

export const FLOW = ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues', 'NetIncomeLoss', 'GrossProfit', 'OperatingIncomeLoss'];
export const ANNUAL_ONLY = ['NetCashProvidedByUsedInOperatingActivities', 'PaymentsToAcquirePropertyPlantAndEquipment'];
export const INSTANT = ['Assets', 'StockholdersEquity'];
export const SHARES = 'WeightedAverageNumberOfDilutedSharesOutstanding';

export function frameJobs(fromYear, toYear, toQ) {
  const jobs = [];
  for (let y = fromYear; y <= toYear; y++) {
    for (const c of [...FLOW, ...ANNUAL_ONLY]) if (y < toYear) jobs.push([c, 'USD', `CY${y}`]);
    if (y <= 2018) jobs.push(['SalesRevenueNet', 'USD', `CY${y}`]);
    for (let q = 1; q <= 4; q++) {
      if (y === toYear && q > toQ) break;
      for (const c of FLOW) jobs.push([c, 'USD', `CY${y}Q${q}`]);
      if (y <= 2018) jobs.push(['SalesRevenueNet', 'USD', `CY${y}Q${q}`]);
      jobs.push([SHARES, 'shares', `CY${y}Q${q}`]);
      for (const c of INSTANT) jobs.push([c, 'USD', `CY${y}Q${q}I`]);
    }
  }
  return jobs;
}

// Fetch frames; returns rows [concept, period, [[cik, value, endDate], ...]]
export async function fetchFrames(jobs, conc = 5) {
  const out = await pool(jobs, conc, async ([c, u, p]) => {
    const j = await get(`https://data.sec.gov/api/xbrl/frames/us-gaap/${c}/${u}/${p}.json`, { soft: false, tries: 4 }).catch(e => { if (/404/.test(e.message)) return null; throw e; });
    return j ? [c, p, j.data.map(d => [d.cik, d.val, d.end])] : null;
  }, { label: 'sec frames', every: 100 });
  return out.filter(Boolean);
}
export async function cikMap() {
  const j = await get('https://www.sec.gov/files/company_tickers_exchange.json');
  const m = {}; for (const [cik, , t] of j.data) m[t] = cik; // ticker uses BRK-B style
  return m;
}

// Cached frames: old quarters are refreshed monthly, recent ones every 3 days, paced well under SEC's limit. A failed refresh falls back to the saved copy.
export async function cachedFrames(jobs, file, latestYear, latestQ) { let C = {}; try { C = JSON.parse(fs.readFileSync(file)); } catch {} const today = Math.floor(Date.now() / 864e5), key = j => j[0] + '|' + j[2], idx = p => { const m = p.match(/^CY(\d{4})(?:Q(\d))?/); return +m[1] * 4 + (m[2] ? +m[2] : 4); }, now = latestYear * 4 + latestQ, stale = jobs.filter(j => { const c = C[key(j)]; return !c || today - c.at >= (now - idx(j[2]) <= 2 ? 3 : 30); });
  let missing = stale; for (let pass = 0; pass < 3 && missing.length; pass++) { if (pass) await sleep(20000); const fail = []; let i = 0; await Promise.all([0, 1].map(async () => { while (i < missing.length) { const j = missing[i++], t = Date.now(); try { const r = await get(`https://data.sec.gov/api/xbrl/frames/us-gaap/${j[0]}/${j[1]}/${j[2]}.json`, { tries: 1 }); C[key(j)] = { at: today, d: r.data.map(d => [d.cik, d.val, d.end]) }; } catch (e) { if (/404/.test(e.message)) C[key(j)] = { at: today, d: [] }; else fail.push(j); } await sleep(Math.max(0, 420 - (Date.now() - t))); } })); missing = fail; }
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(C)); const gone = jobs.filter(j => !C[key(j)]); return { frames: jobs.filter(j => C[key(j)]?.d.length).map(j => [j[0], j[2], C[key(j)].d]), refreshed: stale.length - missing.length, gone: gone.map(key) }; }
