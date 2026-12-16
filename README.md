# Molecule Viewer

**[Open the viewer](https://moleculeviewer.org)**

An interactive 3D explorer of what things are made of. Start with something you could hold (a snowflake,
a grain of salt, a computer chip) and zoom in: its material, its molecules, their atoms, the nucleus, a
proton's quarks, and finally the Planck length. Thirty-two powers of ten in one continuous zoom, with
the scale kept human all the way down.

![The landing page with a snowflake and five levels of scale](docs/landing.jpg)

| Molecules as electron clouds | An atom's orbitals | A proton's quarks |
| --- | --- | --- |
| ![Caffeine](docs/molecule.jpg) | ![Oxygen atom](docs/atom.jpg) | ![Proton](docs/proton.jpg) |

| The periodic table | The particle zoo | Inside a Z80 |
| --- | --- | --- |
| ![Periodic table](docs/table.jpg) | ![Particle zoo](docs/particles.jpg) | ![Z80 die](docs/z80-die.jpg) |

## What's in it

- **A story to follow.** The landing page lays out five chapters along the scale (things you can hold,
  molecules, elements, particles, the Planck length). *Start the journey* is a captioned descent from a
  snowflake to the Planck length. Pause to read, step back or forward, or stop to explore the current model.
- **Find a model.** Press `/` on the opening screen or in the viewer. Try `Fe`, `H₂O`, `NH3`, `Z80` or
  `electron`. Use the arrow keys to choose a result and Enter to open it. Press `F` to fit the model back into view.
- **Journeys from real things.** A snowflake, a grain of salt, a diamond, a quartz crystal on its rock,
  pencil lead, a gold ring, a computer chip (a Zilog Z80 on its circuit board) and a cup of coffee, lit as
  studio objects. Composite things carry labelled hotspots: zoom into the chip's bond wire and land in gold, the
  coffee's caffeine and land in the molecule. Each hotspot shows the elements its part contains, and a
  part made of several materials (18/8 stainless steel, the chip's silica-filled package, 18-carat gold)
  opens a mixture view with each material and its share, side by side.
- **The computer chip, all the way down.** A Zilog Z80 on its board: the 40-pin package, then the die
  with its blocks labelled (decode PLA,
  control, timing, incrementer, register file, ALU), then one NMOS transistor cut open and switching,
  then each of its materials.
- **Real molecules.** 42 PubChem conformers, 10 experimental NIST geometries, a C60 cage based on electron diffraction and 13 crystal structures, plus live search across PubChem's 100+ million compounds. Draw them as
  shimmering electron clouds, ball and stick, space filling or skeleton; click atoms to measure: numbered
  tags on the atoms and a readout of each distance and the angle.
  In **Details**, choose **Measure** on any of the 11 reference models to pause rotation and inspect an example.
  Try benzene for equivalent bonds or C₆₀ for two different carbon–carbon distances.
- **Below the molecule.** Neutral atoms show approximate orbitals (hydrogen-like,
  scaled by Slater's rules), with drawn s, p, d and f shapes to show one type at a time, the nucleus its true proton and neutron counts (enlarged or at estimated scale),
  nucleons their quarks, electrons their field, and the Planck length Wheeler's quantum foam, labelled
  as a guess.
- **Scale you can feel.** A live magnification, a ruler from your height to 10⁻³⁵ m, and comparisons
  ("if this nucleus were as tall as you, the atom would be 100 km across").
- **The periodic table, reimagined.** 118 tiles that spiral in, and views that reshape it: weight
  (tiles rise as bars), gas/liquid/solid, what is in your body, orbital blocks (s, p, d, f: why the table
  has its shape), atom sizes (tiles scale to each atom's radius), the library's molecules, elements made by people. Hover for an animated atom card; click to
  fly inside. Each element links to the molecules it is in and where you meet it. Its card (shells
  with the bonding outer electrons highlighted, and how many bonds it usually makes) also appears for
  each element inside a molecule and when you hover an atom.
- **The particle zoo.** The Standard Model's 17 particles, each with mass, charge, spin and an icon.
- **Surprise me and Tour** jump or tour at random through everything. Keyboard throughout (`?` lists the
  keys), phone layout, picture export, and every place has a shareable address
  (`#caffeine`, `#element-Fe`, `#particle-mu`, `#thing-chip`, `#cid-2519`).

## Run it

A static site with no build step. Serve the folder and open it:

```
python3 -m http.server 8000
```

then go to http://localhost:8000. (Opening `index.html` straight from disk will not work: browsers block
ES modules over `file://`.)

## Test it

```
npm install
npx playwright install chromium
npm test
```

`tests/smoke.mjs` serves the site and drives it in Chromium: the landing page, every library entry in
every style, the full zoom to the Planck length, the periodic table's views and hover, every journey and
every composite part, the Z80 chain, the guided journey, search (including live PubChem, skipped when
offline), random, tour, and the phone layout. Any console error fails the run.

## How it's built

See [docs/architecture.md](docs/architecture.md) for the code layout, how levels chain together, and how
to add a molecule, a journey or a part.

## Data

See the [science review](docs/science.md) for reference values, limits of each model and audit results.
Open **Science sources** in the Details panel for links specific to the current view.

![Benzene with two equal carbon–carbon distances and a 120° angle](docs/measurement.jpg)

- Molecular structures come from [PubChem3D](https://pubchem.ncbi.nlm.nih.gov/docs/pubchem3d),
  [NIST CCCBDB](https://cccbdb.nist.gov/) and [C60 gas-phase diffraction](https://pubmed.ncbi.nlm.nih.gov/17742230/).
  Run `npm run build:library -- --reuse-conformers` to rebuild from existing PubChem records.
  Omit the flag to fetch fresh records.
- Element data use [CIAAW weights](https://ciaaw.org/abridged-atomic-weights.htm) where defined.
  Particle data use the [Particle Data Group tables](https://pdg.lbl.gov/2025/tables/contents_tables.html).
- Z80 die: the datapath layout follows Ken Shirriff's reverse engineering of Z80 die photos
  ([righto.com](https://www.righto.com/2014/10/how-z80s-registers-are-implemented-down.html)); the
  control area is drawn schematically. The journey objects and the transistor are drawn, not photographed.
- Summaries: Wikipedia's REST API, fetched live and shown with attribution; Wikipedia text is
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- Software: [three.js](https://threejs.org) r170 (MIT). Fonts: Big Shoulders Display and IBM Plex Sans
  via Google Fonts ([SIL Open Font License](https://openfontlicense.org)). Tests use Playwright (Apache 2.0).

## About this project

This is an experiment in building with AI: I have not written any of the code by hand. The first version
came from simple prompts and conversations with GitHub Copilot, Hugging Face Anychat (with DeepSeek) and
Google Gemini; this version was rebuilt in conversation with Anthropic's Claude. I know little about
chemistry or physics, so checking how accurate the results are has been part of the experiment. The data
is sourced and credited above so anyone can check it, and corrections are welcome.

## Contributing

Issues and pull requests are welcome, especially corrections with a source. See
[CONTRIBUTING.md](CONTRIBUTING.md).

## License

This project is licensed under the MIT License. See the LICENSE file for details.
