// Real sectors for Canadian stocks (Yahoo search), mapped onto the same names the US list uses.
import fs from 'node:fs'; import { get, pool } from '../lib/net.mjs'; import { sectorName } from '../lib/universe.mjs';
const DIR = process.env.RESEARCH_DIR, f = DIR + '/universe.json', U = JSON.parse(fs.readFileSync(f)), ca = U.filter(u => u.c === 'CA');
await pool(ca, 8, async u => { const j = await get(`https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(u.y)}&newsCount=0&quotesCount=3`), q = j.quotes.find(q => q.symbol === u.y); if (q) { u.sec = sectorName(q.sector); u.ind = q.industry || ''; u.qt = q.quoteType; } }, { label: 'ca sectors' });
fs.writeFileSync(f, JSON.stringify(U)); const c = {}; for (const u of ca) c[u.sec || 'none'] = (c[u.sec || 'none'] || 0) + 1; console.log(c); const s = {}; for (const u of U) if (u.c === 'US') s[u.sec || 'none'] = (s[u.sec || 'none'] || 0) + 1; console.log(s);
