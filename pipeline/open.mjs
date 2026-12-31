// Prints go=yes while New York or Toronto is open (from three minutes after the open) and prices are due, or when a person starts the run.
import { intradayDue } from './lib/due.mjs';
let liveAt = null; try { const l = await (await fetch('https://dylpatty.github.io/bellwether/data/live.json?t=' + Date.now(), { signal: AbortSignal.timeout(15000) })).json(); if (Object.keys(l.q || {}).length) liveAt = l.at; } catch { /* unknown age: refresh */ }
console.log('go=' + (intradayDue({ event: process.argv[2], liveAt }) ? 'yes' : 'no'));
