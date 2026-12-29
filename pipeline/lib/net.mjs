// Small HTTP layer: retries, timeouts, and a concurrency pool.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const SEC_UA = 'BellwetherResearch/1.0 (personal research tool)';
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export const stats = { ok: 0, fail: 0, retried: 0, throttled: 0 };

export async function get(url, { json = true, tries = 4, timeout = 45000, soft = false } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, {
        headers: {
          'User-Agent': url.includes('sec.gov') ? SEC_UA : UA,
          Accept: json ? 'application/json,*/*' : '*/*',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: AbortSignal.timeout(timeout),
      });
      if (r.status === 429 || r.status >= 500) {
        if (r.status === 429) stats.throttled++;
        throw Object.assign(new Error('HTTP ' + r.status), { retry: true, status: r.status });
      }
      if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { retry: false, status: r.status });
      const out = json ? await r.json() : await r.text();
      stats.ok++;
      return out;
    } catch (e) {
      last = e;
      if (e.retry === false) break;
      if (i < tries - 1) {
        stats.retried++;
        await sleep((e.status === 429 ? 4000 : 600) * 2 ** i + Math.random() * 500);
      }
    }
  }
  stats.fail++;
  if (soft) return null;
  throw new Error(`${last?.message || 'failed'} :: ${url.slice(0, 140)}`);
}

// Run fn over items with at most n in flight. Errors become null.
export async function pool(items, n, fn, { label, every = 500 } = {}) {
  const out = new Array(items.length);
  let i = 0, done = 0, errs = 0;
  const t0 = Date.now();
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const k = i++;
      try { out[k] = await fn(items[k], k); } catch (e) { out[k] = null; errs++; if (errs <= 3) console.warn(`  [${label || 'pool'}] ${e.message}`); }
      done++;
      if (label && done % every === 0) console.log(`  [${label}] ${done}/${items.length} (${errs} failed, ${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    }
  }));
  if (label) console.log(`  [${label}] done ${done}, failed ${errs}, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  return out;
}

export const chunk = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
