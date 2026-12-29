// Usage: node pipeline/research/sec.mjs <part> <parts>   (parts run side by side; keep total under SEC's 10 req/s)
import fs from 'node:fs';
import { frameJobs, fetchFrames, cikMap } from '../lib/sec.mjs';
const DIR = process.env.RESEARCH_DIR || '.cache/research';
const [k, n] = process.argv.slice(2).map(Number);
if (k === 0) fs.writeFileSync(DIR + '/cik.json', JSON.stringify(await cikMap()));
const jobs = frameJobs(2013, 2026, 3).filter((_, i) => i % n === k);
const rows = await fetchFrames(jobs, 2);
fs.writeFileSync(`${DIR}/frames-${k}.json`, JSON.stringify(rows));
console.log('part', k, 'jobs', jobs.length, 'got', rows.length);
