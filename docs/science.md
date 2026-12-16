# Reading the models

Open **Details → Science sources** for references that follow the current model. To check a measurement yourself, open water, choose **Ball and stick** and select H, O, H in that order. The middle atom is the vertex. The readout rounds the angle to 104.5°.

## Molecules and solids

The December 2026 review compared all 53 molecular formulas and molar masses with the corresponding [PubChem records](https://pubchem.ncbi.nlm.nih.gov/). Formulas agreed and masses matched within rounding to 0.01 g/mol. The coordinates have three origins.

- **42 computed structures** use [PubChem3D conformers](https://pubchem.ncbi.nlm.nih.gov/docs/pubchem3d). A flexible molecule can adopt other shapes. A distance describes the selected geometry. A flat search result can omit hydrogens and has no physical length scale, so the viewer disables measurement.
- **Ten experimental geometries** come from NIST CCCBDB. Isolated water uses the [NIST experimental geometry](https://cccbdb.nist.gov/exp2x.asp?casno=7732185). Both O–H bonds measure 0.9578 Å and the H–O–H angle is 104.478°. The other nine are [carbon dioxide](https://cccbdb.nist.gov/exp2x.asp?casno=124389), [oxygen](https://cccbdb.nist.gov/exp2x.asp?casno=7782447), [ozone](https://cccbdb.nist.gov/exp2x.asp?casno=10028156), [ammonia](https://cccbdb.nist.gov/exp2x.asp?casno=7664417), [methane](https://cccbdb.nist.gov/exp2x.asp?casno=74828), [hydrogen peroxide](https://cccbdb.nist.gov/exp2x.asp?casno=7722841), [nitrous oxide](https://cccbdb.nist.gov/exp2x.asp?casno=10024972), [acetylene](https://cccbdb.nist.gov/exp2x.asp?casno=74862) and [benzene](https://cccbdb.nist.gov/exp2x.asp?casno=71432). Measurements use the tabulated Cartesian coordinates, so rounding may affect the final digit.
- **Buckminsterfullerene** uses the average lengths from [Hedberg et al.](https://pubmed.ncbi.nlm.nih.gov/17742230/). The 60 edges around pentagons measure 1.458 Å each. The 30 edges between hexagons measure 1.401 Å each. The geometry assumes icosahedral symmetry.

Use **Measure** in Details on these 11 models to pause rotation and select a bonded pair or angle. The viewer computes the result from atom positions. In [benzene](https://openstax.org/books/organic-chemistry/pages/15-2-structure-and-stability-of-benzene) and ozone the partial strokes illustrate delocalised bonding. Elsewhere the viewer retains the supplied bond orders, including conventional alternating single and double bonds in some aromatic rings.

The other 13 structures are finite [lattice models](https://openstax.org/books/chemistry-2e/pages/10-6-lattice-structures-in-crystalline-solids). The formula and molar mass refer to the bulk formula unit. Atom counts and mass fractions describe the fragment, whose edges can change the proportions. The ice fragment has 108 water molecules. Its roughly tetrahedral oxygen network and [hydrogen bonds](https://pmc.ncbi.nlm.nih.gov/articles/PMC7817168/) describe the arrangement **between** molecules. This is a different angle from H–O–H.

For each pair of atoms the viewer adds both van der Waals radii to the distance between their centres. The largest result gives the model span. [Atomic radii depend on their definition](https://doi.org/10.1039/C3DT50599E). The cloud gives a qualitative picture of shape. Its brightness cannot be used to measure electron density.

## Atoms and nuclei

All 84 available [CIAAW abridged standard atomic weights](https://ciaaw.org/abridged-atomic-weights.htm) were compared, including updated values for argon (39.95) and zirconium (91.222). The remaining 34 entries use bracketed example isotope mass numbers. A nucleus always needs a specific integer mass number. The examples for naturally occurring mixtures were checked against [CIAAW isotope abundances](https://ciaaw.org/isotopic-abundances.htm), which can vary by sample.

Neutral electron occupations agreed with all 108 records returned by the [NIST Atomic Spectra Database](https://physics.nist.gov/PhysRefData/ASD/ionEnergy.html) after expanding noble-gas cores. The final ten elements, Mt through Og, use predictions. Agreement with the database does not establish that every assignment was directly observed.

The orbital display uses hydrogen-like functions with [Slater shielding](https://doi.org/10.1103/PhysRev.36.57). The calculation now excludes the electron being modelled just once. For an oxygen 2p electron, the other five electrons in shell 2 and two in shell 1 give an effective charge of 8 − 5 × 0.35 − 2 × 0.85 = 4.55. The display dims inner shells to make outer shapes visible. The nucleus is enlarged by default.

The [nuclear radius estimate](https://openstax.org/books/physics/pages/22-2-nuclear-forces-and-radioactivity) uses 1.2 fm × ∛A and is particularly approximate for light nuclei. For hydrogen-1 the viewer uses twice the [proton rms charge radius](https://physics.nist.gov/cgi-bin/cuu/Value?rp), 2 × 0.84075 fm, as a reference width. A charge distribution has no sharp surface. The three visible quarks illustrate valence content. [Gluons and quark–antiquark pairs](https://www.energy.gov/science/doe-explainsquarks-and-gluons) also contribute.

## Particles and the Planck length

The chart groups antiparticles with their partners and the eight gluons under one label. Masses are rounded from the Particle Data Group tables for [quarks](https://pdg.lbl.gov/2025/tables/rpp2025-sum-quarks.pdf), [leptons](https://pdg.lbl.gov/2025/tables/rpp2025-sum-leptons.pdf) and [bosons](https://pdg.lbl.gov/2025/tables/rpp2025-sum-gauge-higgs-bosons.pdf). With c = 1, a mass labelled MeV corresponds to MeV/c². Quark masses depend on convention and energy scale. [Neutrino flavours mix mass states](https://pdg.lbl.gov/2025/reviews/rpp2025-rev-neutrino-mixing.pdf), so assigning one mass to each flavour would be misleading.

Particle artwork has no physical ruler. The [CODATA Planck length](https://physics.nist.gov/cuu/pdf/RevModPhys.97.025002.pdf#page=45), √(ℏG/c³) ≈ 1.616255 × 10⁻³⁵ m, is a scale built from constants. Whether space has a smallest length is [an open question in quantum gravity](https://plato.stanford.edu/archives/sum2024/entries/quantum-gravity/). The foam is speculative.

## Verification and limits

Run `node tests/science.mjs` for offline checks of element counts, subshell occupancy, selected constants, molecular formulas, geometry, ice connectivity and reference URL format. Run `npm test` to include browser checks of source switching, measurements and navigation. The offline checks do not query the reference datasets or test publisher availability.

The review covered the comparisons above and selected explanations in the journeys. Alloy proportions are illustrative, quartz stands in for glass in a simplified model, and the chip drawings are schematic. Individual lattice parameters, historical anecdotes and live Wikipedia summaries have not all been independently verified.
