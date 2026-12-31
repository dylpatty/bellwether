// Prints go=yes when tonight's job still has something to do. Any check that fails counts as "not done", so it runs.
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { finishedDay, nightlyDue } from './lib/due.mjs';
const [event, cron] = process.argv.slice(2), day = finishedDay(), ask = async f => { try { return await f(); } catch { return null; } };
const recorded = await ask(() => JSON.parse(fs.readFileSync('history/days.json')).some(d => d.d === day));
const archived = await ask(() => execFileSync('gh', ['release', 'view', 'archive-' + day.slice(0, 4), '--json', 'assets', '--jq', '.assets[].name'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').includes(`bellwether-${day}.json.gz`));
const liveDay = await ask(async () => (await (await fetch('https://dylpatty.github.io/bellwether/data/picks.json?t=' + Date.now(), { signal: AbortSignal.timeout(15000) })).json()).day);
const go = nightlyDue({ event, cron, recorded, archived, liveDay }); console.error(`${day}: recorded ${recorded}, scores saved ${archived}, website shows ${liveDay} -> ${go ? 'run' : 'nothing to do'}`); console.log('go=' + (go ? 'yes' : 'no'));
