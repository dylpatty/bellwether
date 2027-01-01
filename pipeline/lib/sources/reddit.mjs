// How often each stock is mentioned on Reddit's stock boards, from ApeWisdom's public keyless API. Counts only, no posts and no users.
const UA = "BellwetherResearch/1.0 (personal research tool)";
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(u, { tries = 3, ms = 30000 } = {}) { let e; for (let i = 0; i < tries; i++) { try { const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "*/*" }, signal: AbortSignal.timeout(ms) }); if (r.ok) return await r.text(); e = new Error("HTTP " + r.status); if (r.status < 500 && r.status !== 429) break; } catch (x) { e = x; } if (i < tries - 1) await sleep(1500 * 2 ** i); } throw new Error(`${e.message} :: ${u.slice(0, 120)}`); }
// Tickers that are also everyday words, trading slang or place names get counted by mistake, so they are marked "unsure" and never given a surge.
const WORDS = new Set("A AI ALL AM AN ANY ARE AS AT BE BIG BY CAN CC CEO DD DTE EU EV FOR FUN GO GOOD HAS HE HOPE ICE IP IQ IT ITM JOB LOVE LOW MA ME NEXT NICE NOW OI ON ONE OPEN OR OTM OUT PM PSA REAL RH RUN SAFE SEE SO TA TP TV UK US USA VERY WELL YOU".split(" "));
// pages: 100 stocks each, busiest first
export async function redditBuzz({ pages = 3, minMentions = 5 } = {}) {
  const R = []; let total = 0; for (let p = 1; p <= pages; p++) { const j = JSON.parse(await get(`https://apewisdom.io/api/v1.0/filter/all-stocks/page/${p}`)); if (!Array.isArray(j.results)) throw new Error("ApeWisdom changed its format"); total = j.count; R.push(...j.results); if (p >= j.pages) break; await sleep(1000); }
  if (R.length < 20) throw new Error("ApeWisdom returned too few stocks"); const all = R.reduce((a, x) => a + +x.mentions, 0), old = R.reduce((a, x) => a + +(x.mentions_24h_ago || 0), 0) || 1;
  // surge compares a stock's share of all mentions with a day earlier, so quiet weekends and holidays do not look like a drop in every stock
  return { at: new Date().toISOString(), tracked: total, mentions: all, mentionsDayBefore: old, stocks: R.filter(x => +x.mentions >= minMentions).map(x => { const m = +x.mentions, b = +(x.mentions_24h_ago || 0); return { t: x.ticker, m, before: b, up: +x.upvotes, rank: +x.rank, rankBefore: x.rank_24h_ago == null ? null : +x.rank_24h_ago, ...(WORDS.has(x.ticker) ? { unsure: 1, surge: null } : { surge: +(((m + 3) / (all + 300)) / ((b + 3) / (old + 300))).toFixed(1) }) }; }) };
}
