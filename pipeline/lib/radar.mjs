// 48-hour big-move radar inputs: the ranked next-day features plus one absolute volatility bin.
import { predictGBDT } from './gbdt.mjs';
export const volBin = v => Math.max(0, Math.min(254, Math.round((Math.log(v + 1e-4) - Math.log(.004)) / (Math.log(.15) - Math.log(.004)) * 254)));
export const radarProb = (model, bins, v21) => { const n = bins.length, vb = volBin(v21); return Math.max(.01, Math.min(.97, model.base + predictGBDT(model, f => f < n ? bins[f] : vb))); };
