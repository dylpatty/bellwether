// Open-market insider buying from SEC Form 4, one filing day at a time. Company totals only: no person's name or number is ever returned.
// SEC posts each day's index at about 10:07pm New York time. A test on 2013-2026 data found the small edge only when used before the NEXT open.
const UA = "BellwetherResearch/1.0 (personal research tool)";
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(u, { tries = 3, ms = 30000 } = {}) { let e; for (let i = 0; i < tries; i++) { try { const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "*/*" }, signal: AbortSignal.timeout(ms) }); if (r.ok) return await r.text(); e = new Error("HTTP " + r.status); if (r.status < 500 && r.status !== 429) break; } catch (x) { e = x; } if (i < tries - 1) await sleep(1500 * 2 ** i); } throw new Error(`${e.message} :: ${u.slice(0, 120)}`); }
const ARC = "https://www.sec.gov/Archives/";
const idxUrl = d => `${ARC}edgar/daily-index/${d.slice(0, 4)}/QTR${Math.ceil(+d.slice(5, 7) / 3)}/form.${d.replace(/-/g, "")}.idx`;
// company number -> ticker for Nasdaq, NYSE and Cboe listings (first ticker listed wins)
async function listed() { const m = {}; for (const [c, , t, x] of JSON.parse(await get("https://www.sec.gov/files/company_tickers_exchange.json")).data) if (/Nasdaq|NYSE|CBOE/i.test(x || "")) m[c] ||= t; return m; }
const rowsOf = t => t.split("\n").map(l => l.match(/^(\S.*?)\s{2,}(.*?)\s{2,}(\d+)\s+(\d{8})\s+(edgar\/\S+)/)).filter(Boolean).map(m => ({ form: m[1], cik: +m[3], file: m[5] }));
// at most 2 running at once and about 5 requests a second, half of the limit SEC publishes
async function paced(a, fn) { let i = 0, bad = 0; await Promise.all([0, 1].map(async () => { while (i < a.length) { const x = a[i++], t = Date.now(); try { await fn(x); } catch { bad++; } await sleep(Math.max(0, 400 - (Date.now() - t))); } })); return bad; }
const tag = (x, n) => x.match(new RegExp(`<${n}>\\s*(?:<value>)?\\s*([^<]*)`))?.[1].trim();
// day: "YYYY-MM-DD" filing date. ciks: {companyNumber: ticker} to look at (default: all US-listed). minUsd: ignore smaller company totals.
export async function insiderBuys({ day, ciks, minUsd = 25000, max = 1500, index } = {}) {
  if (!/^\d{4}-\d\d-\d\d$/.test(day || "")) throw new Error("day must be YYYY-MM-DD");
  ciks ||= await listed(); const rows = rowsOf(index || await get(idxUrl(day))); if (rows.length < 50) throw new Error("SEC index for " + day + " looks empty");
  const files = [...new Set(rows.filter(r => r.form === "4" && ciks[r.cik]).map(r => r.file.replace(/^edgar\/data\/\d+\//, r.cik + "/")))], uniq = [...new Map(files.map(f => [f.split("/")[1], f])).values()], todo = uniq.slice(0, max), C = new Map();
  const failed = await paced(todo, async f => {
    const x = await get(`${ARC}edgar/data/${f}`, { tries: 2 }), cik = +tag(x, "issuerCik"); if (!ciks[cik]) return; let usd = 0, sh = 0;
    for (const t of x.match(/<nonDerivativeTransaction>[\s\S]*?<\/nonDerivativeTransaction>/g) || []) { if (tag(t, "transactionCode") !== "P" || tag(t, "transactionAcquiredDisposedCode") !== "A") continue; const n = +tag(t, "transactionShares"), p = +tag(t, "transactionPricePerShare"); if (n > 0 && p > 0) { usd += n * p; sh += n; } }
    if (!usd) return; const e = C.get(cik) || { who: new Set(), usd: 0, sh: 0, filings: 0, insiders: 0, bigHolders: 0, planned: 0 }, id = tag(x, "rptOwnerCik"), yes = n => /^(1|true)$/i.test(tag(x, n) || "");
    e.usd += usd; e.sh += sh; e.filings++; if (!e.who.has(id)) { e.who.add(id); yes("isOfficer") || yes("isDirector") ? e.insiders++ : e.bigHolders++; } if (yes("aff10b5One")) e.planned++; C.set(cik, e); });
  if (failed > Math.max(3, todo.length * .05)) throw new Error(`${failed} of ${todo.length} filings could not be read`);
  return { day, read: todo.length, skipped: uniq.length - todo.length, failed, buys: [...C].map(([cik, e]) => ({ t: ciks[cik], cik, usd: Math.round(e.usd), avg: +(e.usd / e.sh).toPrecision(4), filings: e.filings, insiders: e.insiders, bigHolders: e.bigHolders, ...(e.planned && { planned: e.planned }) })).filter(x => x.usd >= minUsd).sort((a, b) => b.insiders - a.insiders || b.usd - a.usd) };
}
