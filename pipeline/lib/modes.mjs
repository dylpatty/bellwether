// The eight pick windows. n = trading days held. eng = which engine scores it.
export const MODES = [
  { id: 'h24', name: '24 hours', short: '24h', n: 1, eng: 'short', exit: 'open', every: 'daily', top: 3 },
  { id: 'w1', name: '1 week', short: '1W', n: 5, eng: 'short', exit: 'open', every: 'daily', top: 3 },
  { id: 'w2', name: '2 weeks', short: '2W', n: 10, eng: 'short', exit: 'open', every: 'daily', top: 3 },
  { id: 'm1', name: '1 month', short: '1M', n: 21, cost: .002, eng: 'long', exit: 'close', every: 'when the ratings change', top: 3 },
  { id: 'm3', name: '3 months', short: '3M', n: 63, cost: .002, eng: 'long', exit: 'close', every: 'when the ratings change', top: 3 },
  { id: 'm6', name: '6 months', short: '6M', n: 126, cost: .002, eng: 'long', exit: 'close', every: 'when the ratings change', top: 3 },
  { id: 'y1', name: '1 year', short: '1Y', n: 252, cost: .002, eng: 'long', exit: 'close', every: 'when the ratings change', top: 3 },
  { id: 'y2', name: 'Long term', short: 'Long', n: 504, cost: .002, eng: 'long', exit: 'close', every: 'when the ratings change', top: 3 },
];
