// Builds the full listing universe: NASDAQ, NYSE, NYSE American, TSX, TSXV and US ETFs.
import { get, sleep } from './net.mjs';

const num = s => { const v = parseFloat(String(s ?? '').replace(/[$,%\s]/g, '')); return Number.isFinite(v) ? v : null; };

export const usToYahoo = s => s.trim().replace(/\^/g, '-P').replace(/[/.]/g, '-');
export function tsxToYahoo(sym, venture) {
  // BMO.PR.E -> BMO-PE, BTCQ.U -> BTCQ-U, IGBT.UN -> IGBT-UN, XX.DB.A -> XX-DBA
  const p = sym.split('.');
  let base = p[0];
  if (p.length > 1) base += '-' + (p[1] === 'PR' || p[1] === 'PF' ? 'P' + (p[2] || '') : p.slice(1).join(''));
  return base + (venture ? '.V' : '.TO');
}

const US_NOT_COMMON = /\bwarrants?\b|\bunits?\b|\brights?\b|preferred|\bnotes?\b due|debenture|\bdue 20\d\d|% (series|senior|sub|notes|cum|fixed|perp)|depositary shares.*(preferred|1\/|interest in)|subordinated|trust preferred|perpetual/i;
export function classifyUS(sym, name) {
  if (/\^/.test(sym)) return 'pref';
  if (/\bwarrants?\b/i.test(name)) return 'warrant';
  if (/\brights?\b/i.test(name)) return 'right';
  if (/\bunits?\b/i.test(name) && !/common units|limited partner|depositary units|beneficial/i.test(name)) return 'unit';
  if (/american depositary|\bADS\b|\bADR\b/i.test(name)) return 'stock';
  if (US_NOT_COMMON.test(name) && !/common units|limited partner/i.test(name)) return 'pref';
  if (/closed.?end|municipal|income fund|\bfund\b(?!.*(management|corp))/i.test(name)) return 'fund';
  if (/acquisition (corp|company|co\b|inc|ltd|limited|holdings)|blank check/i.test(name)) return 'spac';
  return 'stock';
}
export function classifyCA(sym, name) {
  if (/\.(PR|PF)\./.test(sym) || /\bpr(ef)?\b.*(ser|cl)|pref/i.test(name)) return 'pref';
  if (/\.DB/.test(sym) || /deb(enture)?s?\b/i.test(name)) return 'debt';
  if (/\.(WT|WS)/.test(sym) || /\bwarrants?\b|\bwts?\b/i.test(name)) return 'warrant';
  if (/\.RT/.test(sym)) return 'right';
  if (/\.NT|\bnotes?\b/i.test(name)) return 'debt';
  if (/\.F$/.test(sym) || /\bETF|\bfund\b|index|ishares|bmo .*(fund|un$)|vanguard|horizons|global ?x|purpose|hamilton|evolve|harvest|ci .*(un$|etf)|mackenzie.*(un$|etf)|dynamic active|fidelity|franklin.*(un$)|desjardins.*(un$)|invesco|rbc .*(un$|etf)|td .*(etf|un$)|nbi |ninepoint|cdr\b|cad hedged|cdn hedged|bitcoin|ether|split|bond|treasury|money market/i.test(name)) return 'fund';
  return 'stock';
}

export const cleanName = n => n.replace(/\s+/g, ' ').replace(/\s*(Common Units|Units) (Represent|of ).*$/i, '').replace(/\s*\(?each representing.*$/i, '')
  .replace(/\s*(Class [A-Z] )?(Common (Stock|Shares?)|Ordinary Shares?|American Depositary Shares?|Depositary Shares?)\b.*$/i, m => { const c = m.match(/Class [A-Z]/i); return c ? ' ' + c[0] : ''; })
  .replace(/\s*\(.*?\)\s*$/, '').trim();

export async function usQuotes() {
  const base = 'https://api.nasdaq.com/api/screener/stocks?tableonly=true&limit=25&offset=0&download=true';
  const ex = new Map(), all = [];
  for (const [q, e] of [['NASDAQ', 'NASDAQ'], ['NYSE', 'NYSE'], ['AMEX', 'NYSE American']]) { const r = await get(`${base}&exchange=${q}`); for (const x of r.data.rows) if (!ex.has(x.symbol.trim())) { ex.set(x.symbol.trim(), e); all.push(x); } await sleep(700); }
  return all.map(r => {
    const s = r.symbol.trim();
    return { s: s.replace(/\^/g, '-').replace('/', '.'), y: usToYahoo(s), n: cleanName(r.name), raw: r.name, x: ex.get(s) || 'NASDAQ', c: 'US', t: classifyUS(s, r.name),
      p: num(r.lastsale), ch: num(r.pctchange), v: num(r.volume), mc: num(r.marketCap) || null, sec: r.sector || '', ind: r.industry || '', ctry: r.country || '' };
  });
}
export async function usEtfs() {
  const r = await get('https://api.nasdaq.com/api/screener/etf?download=true');
  return r.data.data.rows.map(e => ({ s: e.symbol.trim(), y: usToYahoo(e.symbol.trim()), n: e.companyName, x: 'US ETF', c: 'US', t: 'etf', p: num(e.lastSalePrice), ch: num(e.percentageChange), v: null, mc: null, sec: 'ETF', ind: '', ctry: '' }));
}
export async function canadian() {
  const out = [];
  for (const [ex, label] of [['tsx', 'TSX'], ['tsxv', 'TSXV']]) {
    const r = await get(`https://www.tsx.com/json/company-directory/search/${ex}/%5E*`);
    for (const c of r.results) for (const i of c.instruments) {
      const nm = i.symbol === c.symbol ? c.name : `${c.name} (${i.name})`;
      out.push({ s: i.symbol + (ex === 'tsx' ? ':TSX' : ':TSXV'), y: tsxToYahoo(i.symbol, ex === 'tsxv'), n: nm, x: label, c: 'CA', t: classifyCA(i.symbol, i.name + ' | ' + c.name), p: null, ch: null, v: null, mc: null, sec: '', ind: '', ctry: 'Canada' });
    }
  }
  return out;
}
const SEC = { 'Financial Services': 'Finance', Healthcare: 'Health Care', 'Consumer Cyclical': 'Consumer Discretionary', 'Consumer Defensive': 'Consumer Staples', 'Basic Materials': 'Basic Materials', 'Communication Services': 'Telecommunications', 'Real Estate': 'Real Estate', Technology: 'Technology', Industrials: 'Industrials', Energy: 'Energy', Utilities: 'Utilities' };
export const sectorName = s => SEC[s] || s || '';
