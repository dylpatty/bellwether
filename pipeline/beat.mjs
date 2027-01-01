// One heartbeat: says what is due now and how long to wait before the next look.
import { beat } from './lib/due.mjs'; for (const [k, v] of Object.entries(beat())) console.log(k + '=' + v);
