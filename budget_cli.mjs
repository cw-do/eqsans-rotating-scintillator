// node budget_cli.mjs scenarios.json  → the same budget the page shows, as JSON (band_budget.py compares it with its own)
import { readFileSync } from 'node:fs';
import { DEFAULTS, budget, place, spare, spectrum } from './imaging.js';
import { SPEC } from './spectrum.js';

const phi = spectrum(SPEC);
const out = JSON.parse(readFileSync(process.argv[2], 'utf8')).map((s) => {
  let p = { ...DEFAULTS, ...s.p };
  if (s.place) p = { ...p, ...place(p, s.place, s.place === 'spare' ? spare(p) : s.w) };
  const b = budget(p, phi);
  return {
    name: s.name, imgStart: p.imgStart, imgWidth: p.imgWidth, band: b.g.band, frameDet: b.g.frameDet, psiDeg: b.g.psi * 180 / Math.PI,
    sweepCone: b.g.sweepCone, sweepBeam: b.g.sweepBeam, wImg: b.width.img, wShadow: b.width.shadow, wOverlap: b.width.overlap, wClean: b.width.clean,
    cleanLo: b.cleanLo, cleanHi: b.cleanHi, qMin: b.qMin, qMax: b.qMax, sansKept: b.sansKept, frameUsed: b.frameUsed, imgShare: b.imgShare, leakRatio: b.leakRatio,
    imgFlux: b.flux.img, ref: b.ref, fits: b.g.fits,
  };
});
console.log(JSON.stringify(out));
