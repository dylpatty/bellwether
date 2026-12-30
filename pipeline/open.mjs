// Prints go=yes while New York or Toronto is open (from three minutes after the open), or when a person starts the run.
import { status, nyParts } from '../site/js/clock.js'; const m = nyParts().min, open = ['US', 'CA'].some(c => status(Date.now(), c).s === 'open') && m >= 573; console.log('go=' + (open || process.argv[2] === 'workflow_dispatch' ? 'yes' : 'no'));
