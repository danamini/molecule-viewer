// References for the selected model. Keep structure provenance distinct from background reading.
const references = {
  pubchem: ['PubChem3D · how conformers are computed', 'https://pubchem.ncbi.nlm.nih.gov/docs/pubchem3d'],
  fullerene: ['Hedberg et al. · two C₆₀ bond lengths', 'https://pubmed.ncbi.nlm.nih.gov/17742230/'],
  benzene: ['OpenStax · benzene and delocalisation', 'https://openstax.org/books/organic-chemistry/pages/15-2-structure-and-stability-of-benzene'],
  ice: ['PNAS · hydrogen bonds and ice rules', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7817168/'],
  snow: ['Kenneth Libbrecht · snow crystal growth', 'https://www.snowcrystals.com/morphology/morphology.html'],
  crystals: ['OpenStax · crystal lattices and coordination', 'https://openstax.org/books/chemistry-2e/pages/10-6-lattice-structures-in-crystalline-solids'],
  quartz: ['IUCr · quartz lattice parameters', 'https://journals.iucr.org/m/issues/2021/05/00/lt5039/lt5039.pdf#page=6'],
  diamond: ['GIA · hardness and cleavage', 'https://www.gia.edu/gia-news-research/how-protect-diamond-chipping'],
  steel: ['worldstainless · 18/8 steel', 'https://worldstainless.org/wp-content/uploads/2025/02/What_is_Stainless_Steel_EN.pdf#page=2'],
  caffeine: ['Pharmacology review · caffeine and adenosine', 'https://pubmed.ncbi.nlm.nih.gov/27915051/'],
  retinal: ['Biochemistry · retinal and vision', 'https://pubmed.ncbi.nlm.nih.gov/28289214/'],
  atp: ['OpenStax · ATP hydrolysis', 'https://openstax.org/books/biology-2e/pages/6-4-atp-adenosine-triphosphate'],
  isoprene: ['Polymer chemistry · natural rubber', 'https://pubmed.ncbi.nlm.nih.gov/10803889/'],
  chip: ['Ken Shirriff · Z80 die and registers', 'https://www.righto.com/2014/10/how-z80s-registers-are-implemented-down.html'],
  ground: ['NIST · ground-state configurations', 'https://physics.nist.gov/PhysRefData/ASD/ionEnergy.html'],
  gold: ['GIA · gold content and carats', 'https://www.gia.edu/doc/Methods-for-Determining-Gold-Content-of-Jewelry-Metals.pdf#page=3'],
  colour: ['Michigan State · colour of metals', 'https://clue.chemistry.msu.edu/assets/sample/CLUE%20Text%20May%202017.pdf#page=78'],
  mos: ['Cornell · how an NMOS transistor works', 'https://www.csl.cornell.edu/courses/ece6745/handouts/ece6745-T01-basic-devices.pdf#page=4'],
  quarks: ['PDG · quark masses and conventions', 'https://pdg.lbl.gov/2025/tables/rpp2025-sum-quarks.pdf'],
  weights: ['CIAAW · standard atomic weights', 'https://ciaaw.org/abridged-atomic-weights.htm'],
  isotopes: ['CIAAW · isotope abundances', 'https://ciaaw.org/isotopic-abundances.htm'],
  shells: ['OpenStax · electron configurations', 'https://openstax.org/books/chemistry-2e/pages/6-4-electronic-structure-of-atoms-electron-configurations'],
  shielding: ['Slater · atomic shielding constants', 'https://doi.org/10.1103/PhysRev.36.57'],
  radii: ['Cordero et al. · covalent radii', 'https://doi.org/10.1039/B801115J'],
  vdw: ['Alvarez · van der Waals radii', 'https://doi.org/10.1039/C3DT50599E'],
  nuclei: ['OpenStax · nuclear forces and radius estimate', 'https://openstax.org/books/physics/pages/22-2-nuclear-forces-and-radioactivity'],
  proton: ['NIST · proton rms charge radius', 'https://physics.nist.gov/cgi-bin/cuu/Value?rp'],
  strong: ['US Department of Energy · quarks and gluons', 'https://www.energy.gov/science/doe-explainsquarks-and-gluons'],
  standard: ['CERN · the Standard Model', 'https://home.cern/science/physics/standard-model/'],
  pdg: ['Particle Data Group · particle properties', 'https://pdg.lbl.gov/2025/tables/contents_tables.html'],
  neutrinos: ['Particle Data Group · neutrino mixing', 'https://pdg.lbl.gov/2025/reviews/rpp2025-rev-neutrino-mixing.pdf'],
  constants: ['NIST CODATA · fundamental constants', 'https://physics.nist.gov/cuu/pdf/RevModPhys.97.025002.pdf#page=45'],
  planck: ['Stanford Encyclopedia · quantum gravity', 'https://plato.stanford.edu/archives/sum2024/entries/quantum-gravity/'],
};

const byLevel = {
  snowflake: ['snow', 'ice'],
  table: ['ground', 'weights', 'isotopes', 'shells', 'radii'],
  atom: ['ground', 'shells', 'shielding', 'vdw', 'weights', 'isotopes'],
  nucleus: ['isotopes', 'nuclei', 'proton'],
  nucleon: ['strong', 'proton', 'pdg'],
  particles: ['standard', 'pdg', 'neutrinos'],
  particle: ['standard', 'pdg'],
  planck: ['constants', 'planck'],
};

export function evidenceFor(level) {
  const { kind, mol, thing, particle } = level;
  const keys = [...(byLevel[kind] || [])];
  const links = [];
  if (mol) {
    if (mol.cid) links.push([`PubChem · compound ${mol.cid}`, `https://pubchem.ncbi.nlm.nih.gov/compound/${mol.cid}`]);
    if (mol.cas) links.unshift(['NIST · experimental geometry', `https://cccbdb.nist.gov/exp2x.asp?casno=${mol.cas}`]);
    else if (mol.key === 'buckminsterfullerene') keys.push('fullerene');
    else if (mol.key === 'ice') keys.push('ice', 'snow');
    else if (mol.crystal) keys.push('crystals');
    else if (!mol.flat) keys.push('pubchem');
    if (['benzene', 'quartz', 'diamond', 'caffeine', 'atp', 'retinal', 'isoprene'].includes(mol.key)) keys.unshift(mol.key);
    keys.push('vdw');
  }
  if (thing) {
    const topics = { coffee: ['caffeine', 'steel'], pencil: ['isoprene'], quartz: ['quartz'], diamond: ['diamond'],
      chip: ['chip'], 'z80-die': ['chip'], nmos: ['mos', 'chip'], gold: ['gold', 'colour'] };
    keys.push(...(topics[thing.key] || []), 'crystals');
  }
  if (kind === 'mixture') keys.push(level.members.some(m => m.key === 'chromium') ? 'steel' : 'crystals');
  if (level.members?.some(m => m.key === 'gold')) keys.push('gold', 'colour');
  if (particle?.family === 'quark') keys.unshift('quarks');
  if (particle?.ghost) keys.unshift('neutrinos');
  if (particle?.colour) keys.push('strong');
  return [...links, ...keys.map(k => references[k])];
}
