// Research data: full daily history for every currently listed common stock (US + TSX), stored compactly.
// Output goes to .cache/research (never committed).
import fs from 'node:fs';
import path from 'node:path';
import { get, pool, stats } from '../lib/net.mjs';
import { usQuotes, canadian } from '../lib/universe.mjs';

const DIR = process.env.RESEARCH_DIR || '.cache/research';
// ERA=early pulls 2003-2013 for the second, untouched exam. PART/PARTS lets halves run side by side.
const early = process.env.ERA === 'early', PX = early ? 'px0' : 'px', PART = +(process.env.PART || 0), PARTS = +(process.env.PARTS || 1);
const START = Math.floor(Date.UTC(early ? 2003 : 2012, 0, 1) / 1000), END = early ? Math.floor(Date.UTC(2013, 11, 31) / 1000) : Math.floor(Date.now() / 1000);

fs.mkdirSync(path.join(DIR, PX), { recursive: true });
let uni; if (early) uni = JSON.parse(fs.readFileSync(path.join(DIR, 'universe.json')));
else { const [us, ca] = await Promise.all([usQuotes(), canadian()]); uni = [...us.filter(r => r.t === 'stock'), ...ca.filter(r => r.t === 'stock' && r.x === 'TSX')]; fs.writeFileSync(path.join(DIR, 'universe.json'), JSON.stringify(uni)); }
console.log('research universe', uni.length);

const extra = ['SPY', 'QQQ', 'IWM', 'XIU.TO', '^VIX', '^TNX', 'CAD=X', 'HYG', 'IEF', 'RSP'].map(y => ({ y }));
const file = y => path.join(DIR, PX, y.replace(/[\^=]/g, '_') + '.json');
await pool([...extra, ...uni].filter((_, i) => i % PARTS === PART), early ? 7 : 10, async r => {
  if (fs.existsSync(file(r.y))) return;
  const j = await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(r.y)}?period1=${START}&period2=${END}&interval=1d&events=split`);
  const d = j.chart.result?.[0]; if (!d?.timestamp) { if (early) return; throw new Error('no data ' + r.y); };
  const q = d.indicators.quote[0], a = d.indicators.adjclose?.[0]?.adjclose || q.close;
  const f = (x, n = 5) => x == null ? null : +x.toPrecision(n);
  const splits = Object.values(d.events?.splits || {}).map(s => [Math.floor(s.date / 86400), s.numerator / s.denominator]);
  fs.writeFileSync(file(r.y), JSON.stringify({ cur: d.meta.currency, type: d.meta.instrumentType, ex: d.meta.exchangeName, splits,
    t: d.timestamp.map(t => Math.floor((t + (d.meta.gmtoffset || 0)) / 86400)), o: q.open.map(x => f(x)), h: q.high.map(x => f(x)), l: q.low.map(x => f(x)), c: q.close.map(x => f(x, 6)), a: a.map(x => f(x, 6)), v: q.volume }));
}, { label: 'history', every: 2000 });
console.log(stats);
