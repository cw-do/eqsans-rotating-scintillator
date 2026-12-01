// Rotating-scintillator imaging disc behind the EQ-SANS sample: which wavelengths it takes for imaging
// and which it leaves for SANS. Pure functions in real units (Å, m, s, rad); no three.js, so node can run it
// and band_budget.py checks its own numbers against it.
//
// The disc turns once per source pulse. A sector of it carries the scintillator; the rest is a bare Si wafer.
// At the disc every wavelength of a pulse arrives at its own time, so "the sector is in the beam" is a
// wavelength window. Three footprints on the disc decide how sharp that window is:
//   beam  – the direct beam (what the imaging camera wants covered),
//   cone  – everything scattered towards the SANS detector (what must be uncovered for clean SANS).
// A footprint of width w whose centre is rB from the disc axis subtends 2·asin(w / 2rB) of the turn, and the
// sector edge needs that long to sweep across it.

export const HM = 3956.034;                 // h/m_n in Å·m/s:  v[m/s] = HM / λ[Å]
const TAU = 2 * Math.PI;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const DEFAULTS = {
  Ls: 14.0,            // moderator → sample (m)
  sdd: 4.0,            // sample → SANS detector (m)
  freq: 60,            // source and disc frequency (Hz)
  dImg: 0.05,          // sample → scintillator (m)
  rB: 0.08,            // disc axis → beam axis (m)
  dSample: 0.010,      // sample aperture diameter (m)
  dSource: 0.020,      // source aperture diameter (m)
  Lcoll: 3.92,         // source aperture → sample (m)
  detHalf: 0.5,        // half side of the SANS detector (m)
  beamstopR: 0.025,    // beam-stop radius (m)
  lam0: 2.0,           // short edge of the chopper band (Å)
  extended: true,      // chopper band as wide as the choppers pass (true) or one detector frame (false)
  chopLimit: 129.6 / 360 / 5.7028,   // T1: opening fraction / distance; band ≤ chopLimit·HM/freq
  imgStart: 2.0,       // imaging band, full field: first wavelength (Å)
  imgWidth: 0.4,       // … and width (Å)
  a18: 0.30,           // scintillator absorption at 1.8 Å (1/v absorber)
  backstop: false,     // an absorbing sector turning with the scintillator, behind the mirror: nothing leaks through
  on: true,            // false = scintillator parked out of the beam
};

// 1/v absorber: fraction of neutrons of wavelength lam stopped in the scintillator
export const absorb = (lam, a18) => 1 - Math.pow(1 - a18, lam / 1.8);

export function geometry(p) {
  const T = 1 / p.freq, Ld = p.Ls + p.dImg, Ldet = p.Ls + p.sdd;
  const thMax = Math.atan(p.detHalf * Math.SQRT2 / p.sdd);                 // detector corner
  const wBeam = p.dSample + p.dImg * (p.dSource + p.dSample) / p.Lcoll;    // direct beam at the disc
  const wCone = p.dSample + 2 * p.dImg * Math.tan(thMax);                  // everything aimed at the detector
  const ang = (w) => 2 * Math.asin(Math.min(1, w / (2 * p.rB)));
  const frameDet = HM * T / Ldet, frameDisc = HM * T / Ld, chopMax = p.chopLimit * HM * T;
  const band = p.extended ? Math.min(frameDisc, chopMax) : frameDet;
  const kLam = frameDisc / TAU;                                            // Å of wavelength per radian of disc
  const aBeam = ang(wBeam), aCone = ang(wCone);
  const psi = p.imgWidth / kLam + aBeam;                                   // sector that keeps the beam covered for imgWidth
  return {
    T, Ld, Ldet, thMax, wBeam, wCone, aBeam, aCone, frameDet, frameDisc, chopMax, band, kLam, psi,
    lamC: p.imgStart + p.imgWidth / 2,
    sweepBeam: aBeam * kLam, sweepCone: aCone * kLam,                      // wavelength the edge takes to cross each footprint
    edgeSpeed: TAU * p.rB * p.freq,                                        // m/s, = µm/µs
    blur: p.dImg * p.dSource / p.Lcoll,                                    // image blur from the collimation (m)
    fits: psi + aCone < TAU,                                               // the sector must leave the cone once per turn
  };
}

// fraction of a footprint (angular width a) under the sector, for a neutron of wavelength lam
export function coverage(lam, g, a) {
  let d = ((lam - g.lamC) / g.kLam) % TAU;
  if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
  return clamp(((g.psi + a) / 2 - Math.abs(d)) / a, 0, Math.min(1, g.psi / a));
}

// Classify every wavelength of the chopper band and add up the spectrum.  phi(lam) is the flux per Å.
export function budget(p, phi, dl = 0.002) {
  const g = geometry(p);
  const lo = p.lam0, hi = p.lam0 + g.band, n = Math.round((hi - lo) / dl);
  const inBand = (l) => l >= lo - 1e-9 && l <= hi + 1e-9;
  const covC = (l) => (p.on ? coverage(l, g, g.aCone) : 0), covB = (l) => (p.on ? coverage(l, g, g.aBeam) : 0);
  const sum = { img: 0, imgFull: 0, clean: 0, shadow: 0, overlap: 0, band: 0, leak: 0 };
  const cls = new Array(n);
  let cleanLo = Infinity, cleanHi = -Infinity, leakOn = 0, leakWorst = 0;
  const segs = [];                                                          // contiguous runs: [class, from, to]
  for (let i = 0; i < n; i++) {
    const l = lo + (i + 0.5) * dl, f = phi(l) * dl, cc = covC(l), cb = covB(l);
    let c;
    if (cc > 0) c = cb >= 1 - 1e-9 ? 'img' : 'shadow';                      // scintillator somewhere in the cone
    else {
      // frame overlap at the SANS detector: another wavelength of the band arrives at the same time
      c = 'clean';
      let ghost = 0;
      for (const k of [-2, -1, 1, 2]) {
        const l2 = l + k * g.frameDet;
        if (!inBand(l2)) continue;
        const c2 = covC(l2);
        if (c2 < 1 - 1e-9) c = 'overlap';                                   // the partner is not fully behind the scintillator
        else if (!p.backstop) ghost += phi(l2) * (1 - absorb(l2, p.a18));                    // … or it is, and only its leak arrives
      }
      if (c === 'clean' && ghost > 0) { leakOn += f; sum.leak += ghost * dl; leakWorst = Math.max(leakWorst, ghost / phi(l)); }
    }
    cls[i] = c;
    sum.band += f;
    sum.img += f * cb * absorb(l, p.a18);                                   // neutrons stopped in the scintillator, in the beam
    if (c === 'img') sum.imgFull += f * absorb(l, p.a18);
    if (c === 'clean') { sum.clean += f; cleanLo = Math.min(cleanLo, l - dl / 2); cleanHi = Math.max(cleanHi, l + dl / 2); }
    if (c === 'shadow') sum.shadow += f;
    if (c === 'overlap') sum.overlap += f;
    const last = segs[segs.length - 1];
    if (last && last[0] === c) last[2] = l + dl / 2; else segs.push([c, l - dl / 2, l + dl / 2]);
  }
  // reference: the same short edge, one detector frame, scintillator parked
  const rlo = p.refLam0 ?? lo;
  let ref = 0;
  for (let l = rlo + dl / 2; l < rlo + g.frameDet; l += dl) ref += phi(l) * dl;
  const qOf = (r, lam) => 4 * Math.PI / lam * Math.sin(Math.atan(r / p.sdd) / 2);
  const width = (c) => segs.filter((s) => s[0] === c).reduce((a, s) => a + s[2] - s[1], 0);
  const has = cleanHi > cleanLo;
  return {
    g, segs, lo, hi,
    width: { img: width('img'), shadow: width('shadow'), overlap: width('overlap'), clean: width('clean') },
    cleanLo: has ? cleanLo : NaN, cleanHi: has ? cleanHi : NaN,
    qMin: has ? qOf(p.beamstopR, cleanHi) : NaN, qMax: has ? qOf(p.detHalf * Math.SQRT2, cleanLo) : NaN,
    refLo: rlo, refHi: rlo + g.frameDet,
    refQMin: qOf(p.beamstopR, rlo + g.frameDet), refQMax: qOf(p.detHalf * Math.SQRT2, rlo),
    flux: sum, ref,
    frameUsed: width('clean') / g.frameDet,                                 // share of one detector frame (the normal chopper setting) left clean
    sansKept: sum.clean / ref,                                              // clean SANS flux against the reference band
    imgShare: sum.img / sum.band,                                           // share of the chopper band's neutrons stopped for imaging
    leakRatio: sum.clean > 0 ? sum.leak / sum.clean : 0,                    // leaked short neutrons per clean SANS neutron
    leakWorst, leakOn: sum.clean > 0 ? leakOn / sum.clean : 0,
  };
}

// Put the imaging band at one end of the chopper band. The sector is made a little longer than the wanted band so
// that its far edge crosses the scattering cone while the choppers are closed: delta is half the difference between the
// cone sweep and the beam sweep.  w = width of the imaging band that actually has neutrons in it.
export function place(p, where, w) {
  const g = geometry({ ...p, imgWidth: 0.1 }), delta = (g.aCone - g.aBeam) / 2 * g.kLam;
  return where === 'long' ? { imgStart: p.lam0 + g.band - w, imgWidth: w + delta } : { imgStart: p.lam0 - delta, imgWidth: w + delta };
}
// Extended band, imaging at the short end: the width that hides exactly the wavelengths one detector frame cannot hold,
// so nothing that reaches the detector overlaps.
export function spare(p) {
  const g = geometry({ ...p, imgWidth: 0.1 });
  return Math.max(0, g.band - g.frameDet) + (g.aCone - g.aBeam) / 2 * g.kLam;
}

// linear interpolation of a tabulated spectrum [[lam, phi], …]
export function spectrum(table) {
  return (l) => {
    if (l <= table[0][0] || l >= table[table.length - 1][0]) return 0;
    let a = 0, b = table.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (table[m][0] <= l) a = m; else b = m; }
    const [x0, y0] = table[a], [x1, y1] = table[b];
    return y0 + (y1 - y0) * (l - x0) / (x1 - x0);
  };
}
