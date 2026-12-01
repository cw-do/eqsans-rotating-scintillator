# EQ-SANS with a rotating scintillator

An interactive three.js model of the **EQ-SANS** small-angle neutron scattering instrument (Beamline 6, Spallation
Neutron Source, Oak Ridge National Laboratory) with a rotating-scintillator imaging detector behind the sample.

**Live page:** https://cw-do.github.io/eqsans-rotating-scintillator/

The detector concept is Fumiaki Funama's (Neutron Technologies Division, ORNL): a silicon wafer turns once per
source pulse, with a scintillator on one sector. At the disc every wavelength of a pulse arrives at its own time, so
the sector is a wavelength window. Neutrons that arrive while it is in the beam are stopped and make an image; the
rest meet bare silicon and go on to the SANS detector. This page asks how the two share the EQ-SANS band.

## What it shows

- **The band, split.** The measured BL-6 spectrum, coloured by what the disc does with each wavelength: imaging,
  clean SANS, the wavelengths lost while the sector edge sweeps across the scattering, and frame overlap.
- **Two ways to choose the band.** One detector frame (what EQ-SANS runs today), or as wide as the choppers pass:
  wavelengths stopped in the scintillator never reach the detector, so they cannot overlap there, and the band can
  be wider than a detector frame by exactly what the scintillator takes.
- **Time-distance diagram** with the disc as a station: lines that end on the amber bar made the image.
- **The 3D beam.** Neutron beads stop in the scintillator or fly on; a camera image of the sample and the SANS
  pattern build up together. The reduced I(Q) keeps only the clean wavelengths.
- **Controls:** where the imaging band sits and how wide it is, detector distance, disc size, distance from the
  sample, how much the scintillator stops, and an absorber sector behind it.

## What it finds

With the detector at 4 m, a disc 5 cm behind the sample and its axis 80 mm from the beam, compared with a plain
2.5 to 6.16 A frame:

| Case | Imaging | Clean SANS | SANS neutrons kept |
|---|---|---|---|
| Same band, imaging takes the first 0.5 A | 2.50 to 3.00 A | 3.18 to 6.16 A | 63 % |
| Band moved to start at 1.5 A, imaging takes the first 0.7 A | 1.50 to 2.20 A | 2.38 to 5.16 A | 96 % |
| Band widened, imaging takes the surplus | 1.74 to 2.32 A | 2.50 to 5.90 A | 98 % |

The flux below 2 A is small at BL-6, so giving the short end to imaging costs SANS little. Three conditions apply.
The widened band needs a scintillator that is opaque in its band, or an absorber sector turning behind it; a thin
scintillator lets most of its band through, and those neutrons land on the long end of the SANS band. The sector
edge has to sweep across everything heading for the detector, not only the direct beam, so the disc should be
large. And the image has the field and blur the SANS collimation gives it: about 10 mm and 0.15 to 0.26 mm.

## Accuracy

A feasibility sketch, not a design. Component positions along the beam follow Zhao, Gao & Liu, *J. Appl. Cryst.*
**43** (2010) 1068. The disc, mirror and camera are drawn from a concept. Choppers are ideal (sharp edges, no
emission-time spread). Scattering and absorption in the wafer, mirror and enclosure windows are not modelled.
The spectrum is the measured BL-6 flux, normalised to its peak. Time is slowed 180 times.

## Files

- `imaging.js`: the wavelength bookkeeping, in real units, with no dependency. `node budget_cli.mjs scenarios.json`
  prints the same numbers the page shows.
- `main.js`: the 3D model, built on [EQ-SANS in 3D](https://github.com/cw-do/eqsans-model) v1.0.
- `spectrum.js`: the spectrum table.

## Run locally

A static site with no build step. Serve the folder with any web server:

```
python3 -m http.server 8080
```

three.js r170 is vendored in `vendor/three` (MIT licence, see `vendor/three/LICENSE`).
