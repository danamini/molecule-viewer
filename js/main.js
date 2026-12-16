import { LIBRARY } from '../molecules.js';
import { element, L_LETTER, FAMILY_COLORS, BY_Z, ELEMENTS, configuration } from './elements.js';
import { TABLE_VIEWS } from './worlds.js';
import { buildModel } from './structure.js';
import { createStage } from './stage.js';
import { ORBITAL_COLORS } from './cloud.js';
import { suggest, fetchCompound, wikipedia } from './sources.js';
import { magnification, analogy, RULER, RULER_MARKS, nucleusDiameterFm, pow10, formatHuman as formatHumanSize } from './scale.js';
import { evidenceFor } from './evidence.js';
import { WHERE } from './facts.js';
import { PARTICLES, PARTICLE_FAMILIES } from './particles.js';
import { THINGS, THING, THING_ICONS, partElements, elementBadges } from './things.js';

const $ = s => document.querySelector(s);
// The landing page's title is the one written in index.html (the one search results show).
const HOME_TITLE = document.title;
const hex = n => `#${n.toString(16).padStart(6, '0')}`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 2) => Number(n).toLocaleString('en-GB', { maximumFractionDigits: d });
// conventional order where Hill order reads oddly
const FORMULA_DISPLAY = { H3N: 'NH3' };
// lower-case ordinary words for mid-sentence use, keeping names and acronyms (Z80, PLA, ALU) as they are
const softLower = t => t.split(' ').map(w => (/^[A-Z][a-z]/.test(w) ? w.toLowerCase() : w)).join(' ');
const formulaHtml = f => esc(FORMULA_DISPLAY[f] || f).replace(/(\d+)/g, '<sub>$1</sub>');
const ZOOM_IC = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M11 8v6M8 11h6M16 16l5 5"/></svg>';

// Places that are not molecules in the library: the periodic table, the snowflake journey, single elements
const EXPLORE = [
  { key: 'table', name: 'Periodic table', meta: '118' },
  { key: 'particles', name: 'Particle zoo', meta: '17' },
];

const state = { entry: null, mode: 'cloud', tour: null, wikiAbort: null, labels: false, shown: null };

// ------------------------------------------------------------------ stage
let stage;
try {
  stage = createStage($('#stage'), {
    sideInset: () => innerWidth > 900 ? innerWidth - $('#details').getBoundingClientRect().left : 0,
    fullWidth: () => document.body.classList.contains('on-intro') || !!guide,
    onLevels: (levels, current) => { renderLevel(current); renderCrumbs(); guideArrived(); },
    onDiveStart: next => { previewLevel(next); },
    onHover: showTip,
    onPush: showPush,
    onFrame: updateScale,
    onMeasure: showMeasure,
  });
} catch (err) {
  $('#veil').classList.add('error');
  $('#veil span').textContent = 'This browser could not start WebGL, which the 3D view needs.';
  throw err;
}

// ------------------------------------------------------------------ library
// Each row carries a small drawing of the molecule itself: its real coordinates, flattened onto the plane
// it spreads out in most (its two principal axes), atoms in their element colours.
const glyphs = new Map();
function principalAxes(pts) {
  const n = pts.length, c = [0, 0, 0];
  pts.forEach(p => { c[0] += p[0] / n; c[1] += p[1] / n; c[2] += p[2] / n; });
  const q = pts.map(p => [p[0] - c[0], p[1] - c[1], p[2] - c[2]]);
  const C = [0, 1, 2].map(i => [0, 1, 2].map(j => q.reduce((s, p) => s + p[i] * p[j], 0)));
  const mul = v => C.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
  const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  let a = norm([1, 0.3, 0.2]);
  for (let i = 0; i < 40; i++) a = norm(mul(a));
  let b = norm([0.2, 1, 0.4]);
  for (let i = 0; i < 40; i++) {
    b = mul(b);
    const d = b[0] * a[0] + b[1] * a[1] + b[2] * a[2];
    b = norm([b[0] - d * a[0], b[1] - d * a[1], b[2] - d * a[2]]);
  }
  return { q, a, b };
}
function glyph(entry) {
  if (glyphs.has(entry.key)) return glyphs.get(entry.key);
  const heavyOnly = entry.atoms.length > 28;
  const keep = entry.atoms.map((a, i) => (!heavyOnly || a[0] !== 'H' ? i : -1)).filter(i => i >= 0);
  const { q, a, b } = principalAxes(entry.atoms.map(t => t.slice(1)));
  const xy = q.map(p => [p[0] * a[0] + p[1] * a[1] + p[2] * a[2], p[0] * b[0] + p[1] * b[1] + p[2] * b[2]]);
  let r = 0.8;
  keep.forEach(i => { r = Math.max(r, Math.abs(xy[i][0]), Math.abs(xy[i][1])); });
  const S = 17 / r, P = i => [(22 + xy[i][0] * S).toFixed(1), (22 - xy[i][1] * S).toFixed(1)];
  const set = new Set(keep);
  const lines = entry.bonds.filter(([i, j, o]) => o > 0 && set.has(i) && set.has(j))
    .map(([i, j]) => { const [x1, y1] = P(i), [x2, y2] = P(j); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; }).join('');
  const dot = Math.max(0.75, Math.min(3.4, 12 / Math.sqrt(keep.length)));
  const dots = keep.map(i => {
    const [x, y] = P(i), sym = entry.atoms[i][0];
    const col = sym === 'C' ? '#9aa6b8' : sym === 'H' ? '#dfe6f0' : hex(element(sym).color);
    return `<circle cx="${x}" cy="${y}" r="${(sym === 'H' ? dot * 0.7 : dot).toFixed(1)}" fill="${col}"/>`;
  }).join('');
  const svg = `<svg class="glyph" viewBox="0 0 44 44" aria-hidden="true"><g class="bonds">${lines}</g>${dots}</svg>`;
  glyphs.set(entry.key, svg);
  return svg;
}

// each group's colour and a small icon for its heading
const GROUP_STYLE = {
  Essentials: ['#7cc4ff', '<circle cx="8" cy="8" r="3"/><circle cx="3.5" cy="11.5" r="2"/><circle cx="12.5" cy="11.5" r="2"/>'],
  Everyday: ['#f2b45a', '<path d="M3 6h9v4a4 4 0 0 1-4 4h-1a4 4 0 0 1-4-4z"/><path d="M12 7h1.5a1.5 1.5 0 0 1 0 3H12M6 2v2M9 2v2"/>'],
  'Body and brain': ['#ff7a9a', '<path d="M8 14s-5.5-3.2-5.5-7A3 3 0 0 1 8 5a3 3 0 0 1 5.5 2c0 3.8-5.5 7-5.5 7z"/>'],
  DNA: ['#8ef0b0', '<path d="M4 2c0 4 8 8 8 12M12 2c0 4-8 8-8 12M5 5h6M5 11h6"/>'],
  Medicine: ['#e58cff', '<rect x="2.5" y="5.5" width="11" height="5" rx="2.5" transform="rotate(-35 8 8)"/><path d="M6 6l4 4" transform="rotate(10 8 8)"/>'],
  'Shapes and materials': ['#5fd6b4', '<path d="M8 2l5.2 3v6L8 14l-5.2-3V5z"/>'],
  Crystals: ['#b9d3ff', '<path d="M8 1.5l4.5 4-4.5 9-4.5-9z M3.5 5.5h9"/>'],
};

const GROUP_NOTES = {
  Essentials: 'Small, simple and everywhere',
  Everyday: 'In your kitchen, cupboard and coffee',
  'Body and brain': 'The chemistry running you right now',
  DNA: 'The four letters of the genetic code',
  Medicine: 'Molecules that changed how we live',
  'Shapes and materials': 'Rings, cages and chains',
  Crystals: 'Atoms stacked in repeating patterns',
};
const EXPLORE_ICONS = {
  table: '<svg viewBox="0 0 44 44" aria-hidden="true">' + [[0, 0], [8, 0], [0, 1], [1, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3]]
    .map(([c, r]) => `<rect x="${3 + c * 4.3}" y="${10 + r * 6}" width="3.4" height="5" rx="0.8" fill="${['#ff7a59', '#ffb04d', '#8fa6d8', '#8fa6d8', '#8fa6d8', '#6fb0c8', '#5fd6b4', '#9be36b', '#b48cff'][c]}"/>`).join('') + '</svg>',
  particles: '<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="17" fill="none" stroke="#5b6578" stroke-dasharray="2 3"/><circle cx="16" cy="18" r="5" fill="#ff4060"/><circle cx="28" cy="18" r="5" fill="#40ff8a"/><circle cx="22" cy="28" r="5" fill="#4f8bff"/></svg>',
  snowflake: '<svg viewBox="0 0 44 44" aria-hidden="true" stroke="#cfe8ff" stroke-width="1.6" stroke-linecap="round">' + [0, 60, 120, 180, 240, 300].map(d => `<g transform="rotate(${d} 22 22)"><line x1="22" y1="22" x2="22" y2="4"/><line x1="22" y1="11" x2="17" y2="7"/><line x1="22" y1="11" x2="27" y2="7"/></g>`).join('') + '</svg>',
};
const EXPLORE_NOTES = { table: 'Every element; click one to go inside it', particles: '17 Standard Model particle types' };

function renderLibrary() {
  const groups = [...new Set(LIBRARY.map(e => e.group))];
  $('#libraryList').innerHTML = `
    <div class="explore">${EXPLORE.map(e => `
      <button type="button" class="feature" data-key="${e.key}">${EXPLORE_ICONS[e.key]}<span><b>${esc(e.name)}</b><small>${esc(EXPLORE_NOTES[e.key])}</small></span></button>`).join('')}
    </div>
    <h2 style="--g:#cfe8ff"><svg class="gi" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5v13M2.4 4.8l11.2 6.4M13.6 4.8L2.4 11.2"/></svg><span>Journeys<small>Start with something you can hold</small></span><em>${THINGS.length}</em></h2>
    <ul style="--g:#cfe8ff">${THINGS.map(t => `
      <li><button type="button" data-key="thing-${t.key}"><svg class="glyph" viewBox="0 0 44 44" aria-hidden="true">${THING_ICONS[t.icon]}</svg><span class="txt"><span>${esc(t.name)}</span><small>${esc(t.note)}</small></span></button></li>`).join('')}
    </ul>
    ${groups.map(g => {
      const [col, icon] = GROUP_STYLE[g] || ['#8b96aa', '<circle cx="8" cy="8" r="4"/>'];
      const n = LIBRARY.filter(e => e.group === g).length;
      return `
    <h2 style="--g:${col}"><svg class="gi" viewBox="0 0 16 16" aria-hidden="true">${icon}</svg><span>${esc(g)}<small>${esc(GROUP_NOTES[g] || '')}</small></span><em>${n}</em></h2>
    <ul style="--g:${col}">${LIBRARY.filter(e => e.group === g).map(e => `
      <li><button type="button" data-key="${e.key}">${glyph(e)}<span class="txt"><span>${esc(e.name)}</span><small>${formulaHtml(e.formula)}</small></span></button></li>`).join('')}
    </ul>`;
    }).join('')}`;
}
$('#libraryList').addEventListener('click', e => {
  const b = e.target.closest('button[data-key]');
  if (!b) return;
  stopTour();
  go(b.dataset.key);
});
// the library can fold away to a slim rail; remembered between visits
function setLibraryCollapsed(on) {
  document.body.classList.toggle('lib-collapsed', on);
  $('#collapseBtn').setAttribute('aria-expanded', String(!on));
  try { localStorage.setItem('mv-lib-collapsed', on ? '1' : ''); } catch { /* private mode */ }
  requestAnimationFrame(() => { renderRuler(); stage.reframe(); });
}
$('#collapseBtn').addEventListener('click', () => setLibraryCollapsed(true));
$('#expandBtn').addEventListener('click', () => setLibraryCollapsed(false));
$('#railSearch').addEventListener('click', () => { setLibraryCollapsed(false); setTimeout(() => $('#search').focus(), 50); });
try { if (localStorage.getItem('mv-lib-collapsed')) document.body.classList.add('lib-collapsed'); } catch { /* private mode */ }

const phone = matchMedia('(max-width: 900px)');
function setDrawer(open) {
  if (open) setSheet(false);
  $('#library').classList.toggle('open', open);
  $('#libraryToggle').setAttribute('aria-expanded', String(open));
}
function setSheet(open) {
  if (open) setDrawer(false);
  $('#details').classList.toggle('open', open);
  $('#sheetHandle').setAttribute('aria-expanded', String(open));
}
$('#libraryToggle').addEventListener('click', () => setDrawer(!$('#library').classList.contains('open')));
$('#sheetHandle').addEventListener('click', () => setSheet(!$('#details').classList.contains('open')));
phone.addEventListener('change', () => { setDrawer(false); setSheet(false); });

function markCurrent() {
  const k = state.entry?.key ?? '';
  const key = k.startsWith('element-') ? 'table' : k.startsWith('particle-') ? 'particles' : k === 'snowflake' ? 'thing-snowflake' : k;
  document.querySelectorAll('#libraryList button').forEach(b => {
    const on = b.dataset.key === key;
    b.setAttribute('aria-current', String(on));
    if (on) b.scrollIntoView({ block: 'nearest' });
  });
}

// ------------------------------------------------------------------ loading
function setHash(key, title) {
  if (location.hash !== `#${key}`) history.replaceState(null, '', `#${key}`);
  document.title = `${title} · Molecule Viewer`;
}

let navigation;
function beginNavigation() {
  navigation?.abort();
  navigation = new AbortController();
  stopGuided();
  setSheet(false);
  setDrawer(false);
  return navigation.signal;
}

function go(key) {
  const signal = beginNavigation();
  if (key === 'table') return loadTable(signal);
  if (key === 'snowflake' || key === 'thing-snowflake') return loadSnowflake();
  if (key === 'thing-z80') key = 'thing-chip'; // the Z80 is now the computer chip; old links still work
  const tk = /^thing-(\w+)$/.exec(key)?.[1];
  if (tk && THING[tk]) return loadThing(tk);
  if (key === 'particles') return loadParticles(signal);
  const pk = /^particle-(\w+)$/.exec(key)?.[1];
  if (pk) return loadParticle(pk, signal);
  const sym = /^element-([A-Za-z]{1,3})$/.exec(key)?.[1];
  if (sym && ELEMENTS[sym]) return loadElement(sym, signal);
  const entry = LIBRARY.find(e => e.key === key);
  if (entry) return load(entry);
  const cid = /^cid-(\d+)$/.exec(key)?.[1];
  if (cid) return loadRemote({ cid: +cid }, signal);
}

function load(entry) {
  state.entry = entry;
  stage.showMolecule(buildModel(entry), state.mode);
  setHash(entry.key, entry.name);
  markCurrent();
}

async function loadTable(signal) {
  state.entry = { key: 'table', name: 'Periodic table' };
  setHash('table', 'Periodic table');
  markCurrent();
  await stage.showTable(elementCounts(), state.tableView, signal);
}
// how many library molecules each element appears in, for the table's 'In these molecules' view
function elementCounts() {
  const c = {};
  LIBRARY.filter(e => !e.crystal).forEach(e => new Set(e.atoms.map(a => a[0])).forEach(s => { c[s] = (c[s] || 0) + 1; }));
  return c;
}

// the table first, then the flight into the element, so you see where it lives
async function loadElement(sym, signal) {
  const el = ELEMENTS[sym];
  await loadTable(signal);
  if (signal.aborted) return;
  state.entry = { key: `element-${sym}`, name: el.name };
  setHash(state.entry.key, el.name);
  await new Promise(r => setTimeout(r, 1300));
  if (!signal.aborted && stage.current?.kind === 'table') stage.dive(el.Z - 1);
}

async function loadParticles(signal) {
  state.entry = { key: 'particles', name: 'Particle zoo' };
  setHash('particles', 'Particle zoo');
  markCurrent();
  await stage.showParticles(signal);
}

async function loadParticle(k, signal) {
  const i = PARTICLES.findIndex(p => p.key === k);
  if (i < 0) return loadParticles(signal);
  await loadParticles(signal);
  if (signal.aborted) return;
  state.entry = { key: `particle-${k}`, name: PARTICLES[i].name };
  setHash(state.entry.key, PARTICLES[i].name);
  await new Promise(r => setTimeout(r, 1100));
  if (!signal.aborted && stage.current?.kind === 'particles') stage.dive(i);
}

function loadThing(k) {
  const t = THING[k];
  state.entry = { key: `thing-${k}`, name: t.title };
  stage.showThing(t, key => LIBRARY.find(e => e.key === key));
  setHash(state.entry.key, t.title);
  markCurrent();
}

function loadSnowflake() {
  state.entry = { key: 'thing-snowflake', name: 'A snowflake' };
  stage.showSnowflake(LIBRARY.find(e => e.key === 'ice'), LIBRARY.find(e => e.key === 'water'));
  setHash('thing-snowflake', 'A snowflake');
  markCurrent();
}

async function loadRemote(query, signal = beginNavigation()) {
  stopTour();
  toast(`Fetching ${query.name ? `“${query.name}”` : `compound ${query.cid}`} from PubChem…`, 0);
  const dismiss = () => $('#toast').classList.remove('on');
  signal.addEventListener('abort', dismiss);
  try {
    const entry = await fetchCompound(query, signal);
    if (signal.aborted) return;
    if (entry.atoms.length > 1500) {
      toast(`${entry.name} has ${entry.atoms.length} atoms, too many to draw smoothly here.`);
      return;
    }
    load(entry);
    toast(entry.flat ? `${entry.name}: only a 2D layout was retrieved. Measurements are disabled.` : `${entry.name}, from PubChem.`);
  } catch (err) {
    if (signal.aborted) return;
    toast(err.message === 'not-found'
      ? `PubChem has no compound called “${query.name ?? query.cid}”. Check the spelling or try its common name.`
      : 'PubChem did not respond. Check your connection and try again.', 5000);
  } finally {
    signal.removeEventListener('abort', dismiss);
  }
}

// a random molecule, element or the snowflake journey
function randomPick() {
  const r = Math.random();
  if (r < 0.12) return { key: `thing-${THINGS[Math.floor(Math.random() * THINGS.length)].key}` };
  if (r < 0.18) return { key: `particle-${PARTICLES[Math.floor(Math.random() * PARTICLES.length)].key}` };
  if (r < 0.42) {
    const pool = BY_Z.filter(e => e.Z <= 94);
    return { key: `element-${pool[Math.floor(Math.random() * pool.length)].symbol}` };
  }
  return { key: LIBRARY[Math.floor(Math.random() * LIBRARY.length)].key };
}
function surprise() {
  stopTour();
  let pick;
  do pick = randomPick(); while (pick.key === state.entry?.key);
  go(pick.key);
}

// ------------------------------------------------------------------ the specimen label and details
function setSpecimen(name, formula, subline) {
  const s = $('.specimen');
  $('#name').textContent = name;
  $('#name').classList.toggle('long', name.length > 13);
  $('#formula').innerHTML = formula;
  $('#subline').textContent = subline;
  s.classList.remove('swap');
  void s.offsetWidth;
  s.classList.add('swap');
}

function composition(mol) {
  const mass = {}, count = {};
  for (const a of mol.atoms) {
    const el = element(a.symbol);
    mass[a.symbol] = (mass[a.symbol] || 0) + el.mass;
    count[a.symbol] = (count[a.symbol] || 0) + 1;
  }
  const total = Object.values(mass).reduce((s, x) => s + x, 0);
  return Object.keys(mass).sort((a, b) => mass[b] - mass[a]).map(s => ({ s, share: mass[s] / total, n: count[s], el: element(s) }));
}
const dotColor = el => hex(el.color === 0x909090 ? 0x9aa3b0 : el.color);
const parentOf = level => stage.levels[stage.levels.indexOf(level) - 1];

function toggleChip(id, label, on) {
  return `<button type="button" class="chip" id="${id}" aria-pressed="${on}">${label}</button>`;
}

// Select real atom indices. All readouts are calculated from the displayed coordinates.
function exampleAtoms(mol) {
  if (mol.flat) return null;
  if (mol.key === 'buckminsterfullerene') {
    const links = mol.atoms[0].bonds;
    const neighbour = order => {
      const b = links.find(b => b.order === order);
      return b.a === 0 ? b.b : b.a;
    };
    return [neighbour(1), 0, neighbour(2)];
  }
  if (!mol.cas) return null;
  if (mol.key === 'oxygen') return [0, 1];
  if (mol.key === 'nitrous-oxide') return [0, 1, 2];
  if (mol.key === 'benzene') return [5, 0, 1];
  return [1, 0, 2];
}

function renderMolecule(level) {
  const mol = level.mol;
  if (mol.key === 'ice') return renderIce(level);
  const inIce = parentOf(level)?.child;
  const example = exampleAtoms(mol);
  const bonds = mol.bonds.filter(b => b.order > 0).length;
  const comp = composition(mol);
  const weight = mol.weight ?? (mol.flat ? null : comp.reduce((s, c) => s + c.el.mass * c.n, 0));
  setSpecimen(mol.name, formulaHtml(mol.formula), mol.crystal ? `A fragment of the crystal, ${mol.atoms.length} atoms` : mol.flat ? '2D layout · distances unavailable' : `${fmt(weight)} g/mol`);
  const source = mol.cid
    ? `${esc(mol.source)}, <a href="https://pubchem.ncbi.nlm.nih.gov/compound/${mol.cid}" target="_blank" rel="noopener">CID ${mol.cid}</a>`
    : esc(mol.source);
  $('#detailsBody').innerHTML = `
    ${mol.flat ? '<p class="blurb">PubChem supplied a flat drawing. It may omit hydrogens. Only connectivity is shown, so measurements are disabled.</p>' : ''}
    ${mol.blurb ? `<p class="blurb">${esc(mol.blurb)}</p>` : ''}
    ${level.partOf ? `<p class="hint-line">${ZOOM_IC}<span>Inside the ${esc(softLower(level.partOf.part.label))} of ${esc(softLower(level.partOf.thing.title))}. ${esc(level.partOf.part.note)}</span></p>` : ''}
    ${example ? `<div class="chips"><button class="chip go" type="button" data-example>Measure ${example.map(i => mol.atoms[i].symbol).join('–')}${mol.key === 'buckminsterfullerene' ? ' · compare bonds' : example.length === 3 ? ' angle' : ' bond'}</button></div>` : ''}
    ${mol.bonds.some(b => b.order === 1.5) ? '<p class="note">In ball and stick, a dashed stroke marks a partial bond. The π electrons are shared across several atoms.</p>' : ''}
    ${inIce ? `<p class="hint-line">${ZOOM_IC}<span>Here the molecule is isolated. In ice, the roughly tetrahedral arrangement describes neighbouring oxygen atoms. It is a different angle from H–O–H within a molecule.</span></p>` : ''}
    <dl class="stats">
      <div><dt>Atoms</dt><dd>${mol.atoms.length}</dd></div>
      <div><dt>${mol.crystal && !bonds ? 'Contacts' : 'Bonds'}</dt><dd>${bonds || mol.bonds.length}</dd></div>
      ${weight == null ? '' : `<div><dt>Molar mass</dt><dd>${fmt(weight, 2)}<small>g/mol</small></dd></div>`}
      ${mol.flat ? '' : `<div><dt>Model span</dt><dd>≈${fmt(mol.extent / 10, 2)}<small>nm</small></dd></div>`}
    </dl>
    <p class="note">${mol.crystal ? 'The formula refers to the bulk material. Counts and percentages describe this cut-out, including its edges.' : mol.flat ? 'Counts refer to drawn atoms only.' : 'Measurements use this geometry. Other conformations may differ.'} Cloud brightness is qualitative.${mol.flat ? '' : ' Model span includes van der Waals radii.'}</p>
    <div>
      <div class="comp-bar" role="img" aria-label="Mass fractions of displayed atoms">${comp.map(c => `<i style="flex:${c.share};background:${dotColor(c.el)}"></i>`).join('')}</div>
      <p class="label-line" style="margin-top:12px">Elements in it</p>
      <div class="el-cards">${comp.map(c => `<button type="button" class="el-card" data-element="${c.s}" style="--c:${hex(FAMILY_COLORS[c.el.family])}" title="Go inside ${esc(c.el.name.toLowerCase())}">
        <span class="sym">${c.s}</span>${bohr(c.s)}<b>${esc(c.el.name)}</b><small>${c.n} atom${c.n > 1 ? 's' : ''}, ${Math.round(c.share * 100)}% of the mass</small></button>`).join('')}</div>
    </div>
    ${inIce ? '' : `<p class="hint-line">${ZOOM_IC}<span>Scroll in past the molecule, or double-click an atom, to go inside it: its orbitals, its nucleus, a proton.</span></p>`}
    ${mol.iupac ? `<p class="iupac">${esc(mol.iupac)}</p>` : ''}
    <div class="wiki" id="wiki"><div class="skeleton"></div><div class="skeleton"></div></div>
    <p class="source">Structure: ${source}</p>`;
  loadWiki(mol.wiki || mol.name);
}

function renderIce(level) {
  const journey = !!level.child;
  setSpecimen('Ice', 'H<sub>2</sub>O, hexagonal ice (ice I<sub>h</sub>)', 'Looking down the crystal’s six-fold axis');
  $('#detailsBody').innerHTML = `
    <p class="blurb">In the interior of ideal hexagonal ice each water molecule donates two hydrogen bonds and accepts two. Dashed blue lines mark those bonds. At the cut edges some neighbours are missing.</p>
    <p class="blurb">Trace a ring of <strong>six</strong> water molecules. Viewed along the crystal axis, these puckered rings form a hexagonal pattern. The same symmetry shapes many snow crystals.</p>
    <div class="chips">${toggleChip('ringsBtn', 'Show the hexagonal rings', true)}</div>
    <dl class="stats">
      <div><dt>Oxygen to oxygen</dt><dd>2.76<small>Å</small></dd></div>
      <div><dt>Bonds in bulk</dt><dd>4</dd></div>
      <div><dt>Molecules per ring</dt><dd>6</dd></div>
      <div><dt>Turns to repeat</dt><dd>60<small>°</small></dd></div>
    </dl>
    <p class="hint-line">${ZOOM_IC}<span>${journey ? 'Scroll in, or double-click an oxygen, to lift out one water molecule.' : 'Scroll in, or double-click an atom, to go inside it.'}</span></p>
    <p class="note">${level.mol.atoms.length / 3} molecules in an idealised ice Ih lattice. The model places hydrogen atoms along oxygen–oxygen links using the ice rules. Its internal angles are idealised.</p>`;
  stage.setRings(true);
  $('#ringsBtn').addEventListener('click', e => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on));
    stage.setRings(on);
  });
}

async function loadWiki(title) {
  state.wikiAbort?.abort();
  const ctrl = state.wikiAbort = new AbortController();
  try {
    const w = await wikipedia(title, ctrl.signal);
    const box = $('#wiki');
    if (!box) return;
    box.innerHTML = `<p>${esc(w.extract)}</p>
      <a class="more" href="${esc(w.url)}" target="_blank" rel="noopener">Read more on Wikipedia</a>
      <p class="note">Text from Wikipedia, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>.</p>`;
  } catch (err) {
    if (err.name === 'AbortError') return;
    const box = $('#wiki');
    if (box) box.innerHTML = `<p class="note">Wikipedia's summary could not be loaded.</p>`;
  }
}

const count = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;
function atomSize(el) { return 2 * el.vdw * 100; } // pm
function nucleusFm(el) { return nucleusDiameterFm(el.A); }
const findEntry = key => LIBRARY.find(e => e.key === key);
const foundIn = sym => LIBRARY.filter(e => e.atoms.some(a => a[0] === sym));

function renderAtom(level) {
  const { el, subshells } = level.data;
  const conf = subshells.map(s => `${s.label}<sup>${s.electrons}</sup>`).join(' ');
  setSpecimen(`${el.name} atom`, conf, `${count(el.Z, 'proton')}, ${count(el.A - el.Z, 'neutron')}, ${count(el.Z, 'electron')}`);
  const ratio = (atomSize(el) * 1e-12) / (nucleusFm(el) * 1e-15);
  const valence = subshells[subshells.length - 1];
  const found = foundIn(el.symbol);
  $('#detailsBody').innerHTML = `
    ${WHERE[el.symbol] ? `<p class="blurb where">${esc(WHERE[el.symbol])}</p>` : ''}
    ${found.length ? `<div><p class="label-line">Found in</p><div class="chips">${found.slice(0, 14).map(e => `<button type="button" class="chip link" data-go="${e.key}">${esc(e.name)}</button>`).join('')}${found.length > 14 ? `<span class="note">and ${found.length - 14} more</span>` : ''}</div></div>` : ''}
    <p class="blurb">This is a neutral ${el.name.toLowerCase()}-${el.A} atom in isolation. Dots sample approximate orbitals. Inner shells are dimmed to reveal the outer shapes. The ring diagram counts electrons by shell, without tracing their paths.</p>
    <ul class="shells" aria-label="Subshells: tap to show or hide">${subshells.map(s => `
      <li><button type="button" data-shell="${s.label}" aria-pressed="${s.points.visible}" style="--c:${hex(ORBITAL_COLORS[L_LETTER[s.l]])}">
        <b>${s.label}</b>${s.electrons} e<small>${s.orbitals.length > 1 && s.orbitals.length < 6 ? s.orbitals.join(' ') : ''}</small></button></li>`).join('')}
    </ul>
    <div><p class="label-line">Orbital shapes</p>
    <div class="orb-cards">${'spdf'.split('').map(l => {
      const mine = subshells.filter(sh => L_LETTER[sh.l] === l);
      const e = mine.reduce((t, sh) => t + sh.electrons, 0);
      return `<button type="button" class="orb-card${mine.length ? '' : ' absent'}" data-orbital="${l}" aria-pressed="${mine.some(sh => sh.points.visible)}" style="--c:${hex(ORBITAL_COLORS[l])}" ${mine.length ? '' : 'disabled'}>
        ${orbitalShape(l)}<b>${l} <span>${ORBITALS[l].shape}</span></b><small>${ORBITALS[l].count} orbital${ORBITALS[l].count > 1 ? 's' : ''}, up to ${ORBITALS[l].max} electrons</small>
        <em>${mine.length ? `${e} here, in ${mine.map(sh => sh.label).join(', ')}` : 'none in this atom'}</em></button>`;
    }).join('')}</div>
    <p class="note" id="orbNote"></p></div>
    <dl class="stats">
      <div><dt>Atomic number</dt><dd>${el.Z}</dd></div>
      <div><dt>${el.standard ? 'Atomic weight' : 'Mass number'}</dt><dd>${el.standard ? fmt(el.mass, 4) : `[${el.A}]`}</dd></div>
      <div><dt>${el.estimatedVdw ? 'Display width' : 'van der Waals width'}</dt><dd>≈${Math.round(atomSize(el))}<small>pm</small></dd></div>
      <div><dt>Estimated Z<sub>eff</sub></dt><dd>${fmt(valence.zeff, 2)}<small>of +${el.Z}</small></dd></div>
    </dl>
    <div class="seg small" role="radiogroup" aria-label="Nucleus size">
      <button type="button" role="radio" data-truescale="0" aria-checked="${!level.trueScale}">Nucleus enlarged</button>
      <button type="button" role="radio" data-truescale="1" aria-checked="${!!level.trueScale}">Estimated scale</button>
    </div>
    <p class="blurb" id="scaleNote">${level.trueScale
      ? `Using the model radii, the nucleus is about ${fmt(Math.round(ratio / 1000) * 1000, 0)} times narrower than the atom, far too small for one pixel. A pea in the middle of a football stadium.`
      : `The nucleus at the centre is drawn far too big. Switch to estimated scale to compare it with the atom.`}</p>
    <div class="chips"><button type="button" class="chip go" data-dive="nucleus">${ZOOM_IC}Zoom into the nucleus</button><button type="button" class="chip go" data-dive="electron">${ZOOM_IC}Zoom into an electron</button></div>
    <p class="note">${el.family}${el.predicted ? ' (predicted)' : ''}. Slater’s rules estimate the effective charge for each subshell. The value above is for ${valence.label}. ${el.estimatedVdw ? 'The 420 pm width is a drawing default. Size comparisons use that assumption.' : 'Atomic width here uses twice the van der Waals radius. The table uses covalent radii.'} ${el.Z > 103 ? 'The electron configuration is a prediction.' : ''}</p>`;
  const shellButtons = $('#detailsBody').querySelectorAll('[data-shell]');
  const shapes = $('#detailsBody').querySelectorAll('[data-orbital]:not([disabled])');
  function syncOrbitals() {
    shellButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(subshells[i].points.visible)));
    shapes.forEach(b => {
      const mine = subshells.filter(sh => L_LETTER[sh.l] === b.dataset.orbital);
      const visible = mine.filter(sh => sh.points.visible).length;
      b.setAttribute('aria-pressed', visible === mine.length ? 'true' : visible ? 'mixed' : 'false');
    });
    const solo = [...shapes].find(b => subshells.every(sh => sh.points.visible === (L_LETTER[sh.l] === b.dataset.orbital)));
    $('#orbNote').textContent = solo && shapes.length > 1
      ? `${ORBITALS[solo.dataset.orbital].note} Click it again to show every shape.`
      : `${ORBITALS.s.note} ${ORBITALS.p.note} Click a shape to show only it.`;
  }
  shellButtons.forEach((b, i) => b.addEventListener('click', () => {
    stage.setSubshellVisible(b.dataset.shell, !subshells[i].points.visible);
    syncOrbitals();
  }));
  shapes.forEach(b => b.addEventListener('click', () => {
    const matches = sh => L_LETTER[sh.l] === b.dataset.orbital;
    const restore = subshells.every(sh => sh.points.visible === matches(sh));
    subshells.forEach(sh => stage.setSubshellVisible(sh.label, restore || matches(sh)));
    syncOrbitals();
  }));
  syncOrbitals();
  $('#detailsBody').querySelectorAll('[data-truescale]').forEach(b => b.addEventListener('click', () => {
    stage.setTrueScale(b.dataset.truescale === '1');
    renderDetails(level);
  }));
}

function renderNucleus(level) {
  const el = element(level.parentSymbol);
  setSpecimen(`${el.name}-${level.A}`, `${count(level.protons, 'proton')} + ${count(level.neutrons, 'neutron')}`, `A nucleus about ${fmt(nucleusFm(el), 1)} femtometres across`);
  const ratio = (atomSize(el) * 1e-12) / (nucleusFm(el) * 1e-15);
  $('#detailsBody').innerHTML = `
    <p class="blurb">${level.A === 1 ? 'The nucleus of hydrogen-1 is a single proton. The width shown is twice its rms charge radius.' : 'The nucleus contains almost all the mass of the atom. The short-range nuclear force binds protons and neutrons together despite electrical repulsion between protons.'}</p>
    <dl class="stats">
      <div><dt><span class="dot" style="color:#e8432a;background:currentColor"></span> Protons</dt><dd>${level.protons}</dd></div>
      <div><dt><span class="dot" style="color:#6f8fc4;background:currentColor"></span> Neutrons</dt><dd>${level.neutrons}</dd></div>
      <div><dt>Across</dt><dd>${fmt(nucleusFm(el), 1)}<small>fm</small></dd></div>
      <div><dt>Smaller than the atom</dt><dd>${fmt(Math.round(ratio / 1000), 0)}k<small>×</small></dd></div>
    </dl>
    <div class="chips"><button type="button" class="chip go" data-dive="proton">${ZOOM_IC}Zoom into a proton</button>${level.neutrons ? `<button type="button" class="chip go" data-dive="neutron">${ZOOM_IC}Zoom into a neutron</button>` : ''}</div>
    <p class="note">This model uses ${el.name.toLowerCase()}-${el.A} as an example. ${level.A > 1 ? 'The diameter estimate uses 2 × 1.2 fm × ∛A, with A the total number of protons and neutrons. This rough rule is less accurate for light nuclei.' : ''} The positions illustrate counts, not fixed arrangements.</p>`;
}

function renderNucleon(level) {
  const proton = level.nucleon === 'proton';
  setSpecimen(proton ? 'Proton' : 'Neutron', proton ? 'up + up + down' : 'up + down + down', `Charge ${proton ? '+1' : '0'}`);
  const q = f => f === 'up' ? '+⅔' : '−⅓';
  $('#detailsBody').innerHTML = `
    <ul class="quarks">${level.flavours.map(f => `<li><b>${f === 'up' ? 'u' : 'd'}</b>${f}<br><small>${q(f)} charge</small></li>`).join('')}</ul>
    <p class="blurb">Three valence quarks, ${proton ? 'two up and one down, so the charges add to +1' : 'one up and two down, so the charges cancel to zero'}. They are never seen alone: pull one away and the energy makes new quarks instead.</p>
    <p class="blurb">Gluons and quark–antiquark pairs also contribute. Most of the mass comes from the energy of the quarks and gluons interacting.</p>
    <p class="note">The drawing uses twice the proton’s rms charge radius (about 1.68 fm) as a reference scale for both nucleons. Neither has a sharp surface.</p>
    <p class="hint-line">${ZOOM_IC}<span>Keep scrolling to fall to the Planck length, twenty powers of ten further down.</span></p>
    <div class="chips"><button type="button" class="chip link" data-go="particles">See all 17 fundamental particles</button></div>
    <p class="note">The changing colours symbolise colour charge in the strong interaction. The paths and colours are illustrative.</p>`;
}

function renderPlanck() {
  setSpecimen('Planck length', `1.616 × ${pow10(-35)} m`, 'A natural scale for quantum gravity');
  $('#detailsBody').innerHTML = `
    <p class="blurb">Combine the gravitational constant G, the reduced Planck constant ℏ and the speed of light c. The result √(ℏG/c³) is a length, about 20 orders of magnitude smaller than a proton’s charge diameter.</p>
    <p class="blurb">Physicists expect quantum effects of gravity to matter at this scale. Whether there is a smallest possible length remains an open question.</p>
    <p class="note">This scene imagines fluctuating spacetime, sometimes called quantum foam. No experiment has imaged it. The scale bar illustrates the chosen length unit.</p>`;
}

function renderSnowflake(level) {
  setSpecimen('Snowflake', 'H<sub>2</sub>O, frozen', 'About 3 millimetres across, six arms 60° apart');
  $('#detailsBody').innerHTML = `
    <p class="blurb">Star-shaped snowflakes have six arms, set 60° apart. The weather doesn't choose that angle: it comes from how water molecules hold on to each other. Zoom in to compare this pattern with the crystal lattice.</p>
    <div class="chips">${toggleChip('symBtn', 'Show the 60° symmetry', level.showSymmetry !== false)}</div>
    <dl class="stats">
      <div><dt>Across</dt><dd>3<small>mm</small></dd></div>
      <div><dt>Arms</dt><dd>6</dd></div>
      <div><dt>Between arms</dt><dd>60<small>°</small></dd></div>
      <div><dt>Ice structure</dt><dd>Ih</dd></div>
    </dl>
    <p class="hint-line">${ZOOM_IC}<span>Scroll in to see the ice crystal inside.</span></p>
    <p class="note">This is an idealised stellar crystal. Temperature and humidity influence growth. Snow crystals also form plates, needles, columns and irregular shapes.</p>`;
  $('#symBtn').addEventListener('click', e => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on));
    stage.setSymmetry(on);
  });
}

function renderTable(level) {
  setSpecimen('Periodic table', '118 elements', 'Click any element to go inside it');
  const view = level?.view || 'family';
  const families = Object.keys(FAMILY_COLORS);
  $('#detailsBody').innerHTML = `
    <p class="blurb">The 118 recognised elements are ordered by proton number. Similar outer electron arrangements help explain recurring chemical properties. Brackets indicate an example isotope’s mass number.</p>
    <div><p class="label-line">Show the table by</p>
    <div class="chips views">${Object.entries(TABLE_VIEWS).map(([k, v]) => `<button type="button" class="chip" data-view="${k}" aria-pressed="${k === view}">${esc(v.label)}</button>`).join('')}</div></div>
    <p class="blurb view-note" id="viewNote">${esc(TABLE_VIEWS[view].note)}</p>
    <ul class="families" aria-label="Families: point to highlight" ${view === 'family' ? '' : 'hidden'}>${families.map(f => `
      <li><button type="button" data-family="${esc(f)}"><span class="swatch" style="background:${hex(FAMILY_COLORS[f])}"></span>${esc(f)}<small>${BY_Z.filter(e => e.family === f).length}</small></button></li>`).join('')}
    </ul>
    <p class="hint-line">${ZOOM_IC}<span>Click an element to fly inside it. Arrow keys move along the table; Enter goes in.</span></p>`;
  $('#detailsBody').querySelectorAll('[data-family]').forEach(b => {
    b.addEventListener('pointerenter', () => stage.highlightFamily(b.dataset.family));
    b.addEventListener('pointerleave', () => stage.highlightFamily(null));
    b.addEventListener('focus', () => stage.highlightFamily(b.dataset.family));
    b.addEventListener('blur', () => stage.highlightFamily(null));
  });
  $('#detailsBody').querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => {
    state.tableView = b.dataset.view;
    stage.setTableView(b.dataset.view);
    renderDetails(stage.current);
  }));
}

// a little Bohr picture for the hover card: shells as rings, electrons circling at their own pace
function bohr(sym) {
  const shells = [];
  configuration(sym).forEach(([n, , e]) => { shells[n - 1] = (shells[n - 1] || 0) + e; });
  const N = shells.length, R = 52;
  const rings = shells.map((count, i) => {
    const r = 12 + (i + 1) * ((R - 12) / N);
    const outer = i === N - 1; // the outer shell's electrons are the ones that make bonds
    const dots = Array.from({ length: count }, (_, k) => {
      const a = (k / count) * Math.PI * 2;
      return `<circle cx="${(60 + Math.cos(a) * r).toFixed(1)}" cy="${(60 + Math.sin(a) * r).toFixed(1)}" r="${count > 18 ? 1.3 : outer ? 2.6 : 2}"/>`;
    }).join('');
    return `<circle class="ring${outer ? ' outer' : ''}" cx="60" cy="60" r="${r.toFixed(1)}"/><g class="orbit${outer ? ' outer' : ''}" style="--orbit:${(5 + i * 3).toFixed(1)}s;animation-duration:${(5 + i * 3).toFixed(1)}s;animation-direction:${i % 2 ? 'reverse' : 'normal'}">${dots}</g>`;
  }).join('');
  return `<svg class="bohr" viewBox="0 0 120 120" aria-hidden="true">${rings}<circle class="core" cx="60" cy="60" r="${Math.min(9, 4 + N)}"/></svg>`;
}
// The four orbital shapes, drawn as they are usually shown: the surface inside which an electron spends
// most of its time
const ORBITALS = {
  s: { shape: 'sphere', count: 1, max: 2, note: 's orbitals are spheres: the electron is equally likely in every direction.' },
  p: { shape: 'dumbbell', count: 3, max: 6, note: 'p orbitals are dumbbells, three of them at right angles (along x, y and z), with the nucleus in the gap.' },
  d: { shape: 'clover', count: 5, max: 10, note: 'd orbitals: four are four-leaf clovers, the fifth a dumbbell with a ring round its waist. They fill in the transition metals.' },
  f: { shape: 'many lobes', count: 7, max: 14, note: 'f orbitals mostly have six or eight lobes; one has two lobes and two rings. They fill in the lanthanides and actinides, the two rows below the table.' },
};
function orbitalShape(l) {
  const lobe = (a, len, w) => `<ellipse cx="30" cy="${30 - len / 2}" rx="${w}" ry="${len / 2}" transform="rotate(${a} 30 30)"/>`;
  const body = l === 's' ? '<circle cx="30" cy="30" r="17"/>'
    : l === 'p' ? lobe(0, 24, 8) + lobe(180, 24, 8)
      : l === 'd' ? [45, 135, 225, 315].map(a => lobe(a, 22, 6.5)).join('')
        : [0, 60, 120, 180, 240, 300].map(a => lobe(a, 21, 5)).join('');
  return `<svg class="orb-shape" viewBox="0 0 60 60" aria-hidden="true"><defs><radialGradient id="og-${l}"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".55" stop-color="currentColor" stop-opacity=".75"/><stop offset="1" stop-color="currentColor" stop-opacity=".25"/></radialGradient></defs><g fill="url(#og-${l})" stroke="currentColor" stroke-width=".8">${body}</g><circle cx="30" cy="30" r="2" fill="#f2b45a"/></svg>`;
}
const configHtml = (sym, start = 0) => configuration(sym).slice(start).map(([n, l, e]) => `<span style="color:${hex(ORBITAL_COLORS[L_LETTER[l]])}">${n}${L_LETTER[l]}<sup>${e}</sup></span>`).join(' ');

// How many bonds an element usually makes, from its outer electrons (main-group elements only)
const TYPICAL_BONDS = { H: 1, B: 3, C: 4, N: 3, O: 2, F: 1, Si: 4, P: 3, S: 2, Cl: 1, Br: 1, I: 1 };
const NOBLE = new Set(['He', 'Ne', 'Ar', 'Kr', 'Xe', 'Rn']);
function bondLine(sym) {
  const shells = [];
  configuration(sym).forEach(([n, , e]) => { shells[n - 1] = (shells[n - 1] || 0) + e; });
  const outer = shells[shells.length - 1];
  if (NOBLE.has(sym)) return `Its outer shell is full, so it hardly bonds at all.`;
  const b = TYPICAL_BONDS[sym];
  if (!b) return `${outer} electron${outer > 1 ? 's' : ''} in its outer shell (highlighted).`;
  if (sym === 'B') return '3 outer electrons (highlighted). It shares all 3, so it usually forms 3 bonds, ending up with 6, not 8.';
  const full = sym === 'H' ? 2 : 8;
  return `${outer} outer electron${outer > 1 ? 's' : ''} (highlighted). It needs ${b} more to make ${full}, so it usually forms ${b} bond${b > 1 ? 's' : ''}.`;
}

function elementCard(el, hover, extra = '') {
  const col = hex(FAMILY_COLORS[el.family]);
  return `<div class="card" style="--c:${col}">
    <div class="card-head"><span class="big">${el.symbol}</span><span><b>${esc(el.name)}</b><small>${esc(el.family)}${el.predicted ? ' (predicted)' : ''}</small></span><span class="z">${el.Z}</span></div>
    ${bohr(el.symbol)}
    <p class="config">${el.Z > 54 ? configHtml(el.symbol, -4) + ' <small>(outer)</small>' : configHtml(el.symbol)}</p>
    <p class="bonds">${esc(bondLine(el.symbol))}</p>
    ${extra}
    <dl><div><dt>${el.standard ? 'Atomic weight' : 'Mass number'}</dt><dd>${el.standard ? fmt(el.mass, 4) : `[${el.A}]`}</dd></div><div><dt>Electrons per shell</dt><dd>${shellLine(el.symbol)}</dd></div></dl>
    ${hover && WHERE[el.symbol] ? `<p>${esc(WHERE[el.symbol])}</p>` : ''}
    ${hover ? '<p class="go">Click to go inside</p>' : ''}</div>`;
}
function particleCard(p, hover) {
  const col = hex(PARTICLE_FAMILIES[p.family].color);
  return `<div class="card" style="--c:${col}">
    <div class="card-head"><span class="big">${esc(p.symbol)}${p.sub ? `<sub>${esc(p.sub)}</sub>` : ''}</span><span><b>${esc(p.name)}</b><small>${esc(PARTICLE_FAMILIES[p.family].name.replace(/s$/, ''))}, found ${esc(p.found)}</small></span></div>
    <dl class="three"><div><dt>Mass</dt><dd>${esc(p.mass)}</dd></div><div><dt>Charge</dt><dd>${esc(p.charge)}</dd></div><div><dt>Spin</dt><dd>${esc(p.spin)}</dd></div></dl>
    ${hover ? `<p>${esc(p.where)}</p><p class="go">Click to go inside</p>` : ''}</div>`;
}
// inside an element (its atom, nucleus, a nucleon, an electron) or a particle, its card stays in the corner
function updateCornerCard(level) {
  const box = $('#cornerCard');
  const sym = level.kind === 'atom' ? level.data.el.symbol : ['nucleus', 'nucleon', 'planck'].includes(level.kind) || (level.kind === 'particle' && level.parentSymbol) ? level.parentSymbol : null;
  const html = level.kind === 'particle' ? particleCard(level.particle) : sym ? elementCard(element(sym)) : '';
  if (!html) { box.hidden = true; box.dataset.key = ''; return; }
  const key = `${level.kind}-${sym}-${level.particle?.key}`;
  if (box.dataset.key !== key) { box.innerHTML = html; box.dataset.key = key; }
  box.hidden = false;
}

const shellLine = sym => {
  const shells = [];
  configuration(sym).forEach(([n, , e]) => { shells[n - 1] = (shells[n - 1] || 0) + e; });
  return shells.join(' · ');
};

function renderParticles() {
  setSpecimen('Particle zoo', '17 particle types', 'The Standard Model, grouped by family');
  $('#detailsBody').innerHTML = `
    <p class="blurb">This chart groups antiparticles with their partners and counts the eight gluons as one type. The quarks and leptons come in three generations. Forces are carried by bosons, and the Higgs field gives the quarks, the charged leptons and the W and Z their mass.</p>
    <ul class="families" aria-label="Families: point to highlight">${Object.entries(PARTICLE_FAMILIES).map(([k, f]) => `
      <li><button type="button" data-family="${k}"><span class="swatch" style="background:${hex(f.color)}"></span>${esc(f.name)}<small>${PARTICLES.filter(p => p.family === k).length}</small></button></li>`).join('')}
    </ul>
    <p class="hint-line">${ZOOM_IC}<span>Click a particle to fly in. Tiles use c = 1, so MeV means MeV/c² for mass. Charges are in units of e. “Mixed” indicates a neutrino flavour, a mixture of mass states.</span></p>
    <p class="note">Gravity is missing: no one has yet fitted it into this scheme. Its carrier, the graviton, is still hypothetical.</p>`;
  $('#detailsBody').querySelectorAll('[data-family]').forEach(b => {
    b.addEventListener('pointerenter', () => stage.highlightFamily(b.dataset.family));
    b.addEventListener('pointerleave', () => stage.highlightFamily(null));
  });
}

function renderParticle(level) {
  const p = level.particle;
  const fam = PARTICLE_FAMILIES[p.family];
  setSpecimen(p.name, `${esc(p.symbol)}${p.sub ? `<sub>${esc(p.sub)}</sub>` : ''}, ${fam.name.toLowerCase().replace(/s$/, '')}`, `Charge ${p.charge}, spin ${p.spin}, found ${p.found}`);
  const seen = p.ghost ? 'A neutrino barely touches anything: the faint line is its path straight through.'
    : p.key === 'H' ? 'A ripple in the Higgs field, which fills all of space. The Higgs field gives mass to the W and Z bosons, quarks and charged leptons.'
    : p.wave ? 'The ripples symbolise the interaction this particle mediates.'
      : p.colour ? 'The flicker around it is colour charge, the strong force’s version of electric charge.'
        : 'The lines represent an electric field. The flicker symbolises quantum fluctuations.';
  $('#detailsBody').innerHTML = `
    <p class="blurb where">${esc(p.where)}</p>
    <dl class="stats">
      <div><dt>Mass</dt><dd style="font-size:19px">${esc(p.mass)}</dd></div>
      <div><dt>Charge</dt><dd>${esc(p.charge)}</dd></div>
      <div><dt>Spin</dt><dd>${esc(p.spin)}</dd></div>
      <div><dt>Found</dt><dd>${esc(p.found)}</dd></div>
    </dl>
    <p class="blurb">The Standard Model treats this particle as pointlike. The scene is a schematic illustration without a size scale. ${seen}</p>
    <p class="hint-line">${ZOOM_IC}<span>Keep scrolling to fall to the Planck length.</span></p>
    <div class="chips"><button type="button" class="chip link" data-go="particles">All 17 particles</button></div>
    <p class="note">${p.ghost ? 'A neutrino flavour combines several mass states, so it has no single rest mass.' : 'Masses use c = 1, so GeV means GeV/c². Spin is given in units of ℏ.'} ${p.family === 'quark' ? 'Quark masses depend on the measurement convention and energy scale.' : ''} ${p.spin === '0' ? 'The Higgs has spin 0: none at all.' : `Spin is quantum: real angular momentum, though nothing is turning${p.q ? ', and it makes charged particles tiny magnets' : ''}.`}</p>`;
}

function renderThing(level) {
  const t = level.thing;
  setSpecimen(t.title, esc(t.formula), t.note);
  const within = level.partOf ? `<p class="hint-line">${ZOOM_IC}<span>Inside ${esc(softLower(level.partOf.thing.title).replace(/^(a|the) /i, 'the '))}: ${esc(level.partOf.part.note)}</span></p>` : '';
  $('#detailsBody').innerHTML = `
    ${within}
    <p class="blurb">${esc(t.blurb)}</p>
    <dl class="stats">${t.stats.map(([k, v, u]) => `<div><dt>${esc(k)}</dt><dd${v.length > 6 ? ' style="font-size:18px"' : ''}>${esc(v)}${u ? `<small>${esc(u)}</small>` : ''}</dd></div>`).join('')}</dl>
    ${t.compare ? `<p class="blurb where">${esc(t.compare)}</p>` : ''}
    ${t.made ? `<div><p class="label-line">Made of</p><div class="parts"><button type="button" class="part" data-dive-part="0"><b>${esc(t.made.map(([k, sh]) => `${findEntry(k).name} ${sh}%`).join(', '))} <span class="badges">${elementBadges(partElements({ made: t.made }, findEntry))}</span></b><small>${esc(t.madeNote || '')}</small></button></div></div>` : ''}
    ${t.parts ? `<div><p class="label-line">Zoom into a part</p><div class="parts">${t.parts.map((pt, i) => `
      <button type="button" class="part" data-dive-part="${i}"><b>${esc(pt.label)} <span class="badges">${elementBadges(partElements(pt, findEntry))}</span></b><small>${esc(pt.note)}</small>${pt.made?.length > 1 ? `<small class="mixline">${pt.made.map(([k, sh]) => `${esc(findEntry(k).name)} ${sh}%`).join(', ')}</small>` : ''}</button>`).join('')}</div></div>`
      : `<p class="hint-line">${ZOOM_IC}<span>Scroll in to see what it is made of.</span></p>`}
    <div ${t.inner ? 'hidden' : ''}><p class="label-line">Other journeys</p><div class="chips">${THINGS.filter(o => o.key !== t.key).map(o => `<button type="button" class="chip link" data-go="thing-${o.key}">${esc(o.name)}</button>`).join('')}</div></div>
    <p class="note">${t.source ? `${esc(t.source)} ` : ''}${t.inner ? 'A drawing to explain the structure, not a photograph; proportions are approximate.' : 'This drawing uses representative dimensions and materials. Percentages are examples by mass.'}</p>`;
}

function renderMixture(level) {
  const part = level.part;
  setSpecimen(part.label, level.members.map(m => esc(m.entry.formula)).join(' + '), 'A mixture: more than one material');
  $('#detailsBody').innerHTML = `
    <p class="blurb">${esc(part.note)}</p>
    <p class="blurb">These example percentages are by mass. Separate structures illustrate the ingredients. Actual alloys mix atoms, and glass and cured resin have different structures from the examples shown. Click one to zoom into it.</p>
    <div class="parts">${level.members.map((m, i) => `
      <button type="button" class="part" data-dive-part="${i}"><b>${esc(m.entry.name)} ${m.share}% <span class="badges">${elementBadges(partElements({ child: m.key }, findEntry))}</span></b><small>${esc(m.entry.blurb || '')}</small></button>`).join('')}
    </div>
    <div class="share-bar" role="img" aria-label="Share by weight">${level.members.map((m, i) => `<i style="flex:${m.share};--h:${i * 47}"></i>`).join('')}</div>`;
}

const RENDER = { mixture: renderMixture, thing: renderThing, particles: renderParticles, particle: renderParticle, atom: renderAtom, nucleus: renderNucleus, nucleon: renderNucleon, planck: renderPlanck, snowflake: renderSnowflake, table: renderTable, molecule: renderMolecule };
function renderDetails(level) {
  const panel = $('#detailsBody');
  const expanded = panel.querySelector('.evidence')?.open && state.shown === level && panel.dataset.kind === level.kind;
  RENDER[level.kind](level);
  panel.dataset.kind = level.kind;
  const links = evidenceFor(level);
  const sources = document.createElement('details');
  sources.className = 'evidence';
  sources.open = !!expanded;
  sources.innerHTML = `<summary>Science sources (${links.length})</summary>
    <ul>${links.map(([label, url]) => `<li><a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a></li>`).join('')}</ul>`;
  panel.firstElementChild?.after(sources);
}
function previewLevel(level) {
  // as a dive starts, show the destination's name at once
  state.wikiAbort?.abort();
  $('#detailsBody').scrollTop = 0;
  renderDetails(level);
  state.shown = level;
  updateCornerCard(level);
  $('#analogy').textContent = analogy(level);
  updateDock(level);
}

function renderLevel(level) {
  if (!level) return;
  // Returning from an element or particle should also restore the chart's address.
  if (level.tiles && stage.levels.length === 1 && state.entry?.key !== level.kind) {
    state.entry = EXPLORE.find(e => e.key === level.kind);
    setHash(state.entry.key, state.entry.name);
    markCurrent();
  }
  if (state.shown !== level) previewLevel(level);
  updateDock(level);
}

// links from the details panel: an element to its atom, a molecule to its page
$('#detailsBody').addEventListener('click', e => {
  if (e.target.closest('[data-dive],[data-dive-part]')) setSheet(false);
  if (e.target.closest('[data-example]')) {
    if (stage.transitioning || stage.current?.kind !== 'molecule') return;
    const indices = exampleAtoms(stage.current.mol);
    if (!indices) return;
    stopTour();
    setSheet(false);
    setMode('ball');
    if (stage.autoRotate) toggleSpin();
    stage.measureExample(indices);
    $('#measureClear').focus({ preventScroll: true });
    return;
  }
  const g = e.target.closest('[data-go]');
  if (g) { stopTour(); go(g.dataset.go); return; }
  const el = e.target.closest('[data-element]');
  if (el) { stopTour(); go(`element-${el.dataset.element}`); return; }
  const d = e.target.closest('[data-dive]');
  if (d) { stopTour(); stage.dive(d.dataset.dive); return; }
  const dp = e.target.closest('[data-dive-part]');
  if (dp) { stopTour(); stage.dive(+dp.dataset.divePart); }
});

const DIVE_LABEL = {
  molecule: l => (l.child ? 'Zoom into a water molecule' : 'Zoom into an atom'),
  atom: () => 'Zoom into the nucleus', nucleus: () => 'Zoom into a proton', nucleon: () => 'Zoom to the Planck length',
  planck: () => 'End of journey', snowflake: () => 'Zoom into the ice', table: () => 'Zoom into an element',
  particles: () => 'Zoom into a particle', particle: () => 'Zoom to the Planck length',
  mixture: l => `Zoom into the ${softLower(l.members[0].entry.name)}`,
  thing: l => (l.thing.made ? 'Zoom into what it is made of' : l.thing.parts ? `Zoom into the ${softLower(l.thing.parts[0].label)}` : l.childEntry?.crystal ? 'Zoom into the crystal' : 'Zoom into a molecule'),
};
function updateDock(level) {
  const kind = level.kind;
  $('#diveLabel').textContent = DIVE_LABEL[kind](level);
  $('#diveBtn').disabled = kind === 'planck' || stage.transitioning;
  $('#upBtn').disabled = stage.transitioning;
  $('#spinBtn').hidden = !!level.noSpin;
  if (kind === 'molecule') {
    state.mode = level.style;
    syncModes();
  }
  $('#upBtn').hidden = stage.levels.length < 2;
  // drawing styles and labels only apply to molecules
  $('#modes').hidden = $('#labelsBtn').hidden = kind !== 'molecule';
  $('#trail').classList.toggle('no-scale', !!level.noScale);
  $('.specimen').classList.toggle('compact', !!level.tiles); // a smaller title under the tables
  requestAnimationFrame(renderRuler); // the dock's width changes with the level
}

// ------------------------------------------------------------------ breadcrumb, scale and the ruler
function crumbName(l) {
  if (l.kind === 'molecule') return [l.mol.name, l.mol.flat ? '2D' : `≈${fmt(l.mol.extent / 10, 1)} nm`];
  if (l.kind === 'atom') { const el = l.data.el; return [`${el.name} atom`, el.estimatedVdw ? 'model' : `≈${Math.round(atomSize(el))} pm`]; }
  if (l.kind === 'nucleus') return ['Nucleus', `${fmt(nucleusFm(element(l.parentSymbol)), 1)} fm`];
  if (l.kind === 'nucleon') return [l.nucleon === 'proton' ? 'Proton' : 'Neutron', '≈1.7 fm'];
  if (l.kind === 'planck') return ['Planck length', `1.616 × ${pow10(-35)} m`];
  if (l.kind === 'snowflake') return ['Snowflake', '3 mm'];
  if (l.kind === 'particle') return [l.particle.name, 'schematic'];
  if (l.kind === 'particles') return ['Particle zoo', ''];
  if (l.kind === 'thing') return [l.thing.name, formatHumanSize(l.sizeMetres)];
  if (l.kind === 'mixture') return [l.part.label, 'mixture'];
  return ['Periodic table', ''];
}
function renderCrumbs() {
  const levels = stage.levels;
  $('#crumbs').innerHTML = levels.map((l, i) => {
    const [name, size] = crumbName(l);
    const last = i === levels.length - 1;
    return `<li><button type="button" data-depth="${i}" ${last ? 'aria-current="true"' : ''}>${esc(name)}<small>${size}</small></button></li>`;
  }).join('');
}
$('#crumbs').addEventListener('click', e => {
  const b = e.target.closest('button[data-depth]');
  if (b && !b.hasAttribute('aria-current')) { stopTour(); stage.surfaceTo(+b.dataset.depth); }
});

// Fit the ruler to its column, leaving room for the end ticks.
let RULER_W = 440;
const rulerX = log => ((RULER.top - log) / (RULER.top - RULER.bottom)) * RULER_W;
function renderRuler() {
  RULER_W = Math.max(220, Math.min(440, $('#ruler').clientWidth - 12));
  const ticks = [];
  for (let p = RULER.top; p >= RULER.bottom; p--) ticks.push(`<line x1="${rulerX(p)}" x2="${rulerX(p)}" y1="21" y2="${p % 5 === 0 ? 27 : 24}"/>`);
  const last = RULER_MARKS.length - 1;
  const marks = RULER_MARKS.map(([m, name], i) => {
    const x = rulerX(Math.log10(m)), up = i % 2 === 0 && i !== last;
    if (RULER_W < 400 && [1, 2, 4, 6].includes(i)) return '';
    return `<g class="mark"><circle cx="${x}" cy="21" r="2.2"/><text x="${x}" y="${up ? 13 : 39}" text-anchor="${i === 0 ? 'start' : i === last ? 'end' : 'middle'}">${name}</text></g>`;
  }).join('');
  $('#ruler').innerHTML = `<svg viewBox="-6 0 ${RULER_W + 12} 44" width="${RULER_W + 12}" height="44" aria-hidden="true">
    <line class="axis" x1="0" x2="${RULER_W}" y1="21" y2="21"/>${ticks.join('')}${marks}
    <g id="rulerMarker"><line y1="15" y2="27"/><path d="M-4 30 L4 30 L0 25 Z"/></g>
  </svg>`;
}
new ResizeObserver(renderRuler).observe($('#ruler'));

function updateScale() {
  const s = stage.scaleBar();
  if (!s) return;
  const width = `${s.px.toFixed(1)}px`;
  if ($('#scalebar i').style.width !== width) $('#scalebar i').style.width = width;
  if ($('#scalebar span').textContent !== s.label) $('#scalebar span').textContent = s.label;
  const mag = magnification(s.metresPerPx);
  const label = `Magnified ${mag.text}`;
  if ($('#mag').textContent !== label) $('#mag').textContent = label;
  const view = Math.log10(s.metresPerPx * 110);
  const marker = document.getElementById('rulerMarker');
  const transform = `translate(${Math.max(0, Math.min(RULER_W, rulerX(view))).toFixed(1)},0)`;
  if (marker && marker.getAttribute('transform') !== transform) marker.setAttribute('transform', transform);
}

// ------------------------------------------------------------------ dock
function setMode(mode) {
  if (stage.transitioning || stage.current?.style === mode) return;
  stage.setMode(mode);
}
function syncModes() {
  document.querySelectorAll('#modes button').forEach(b => {
    const selected = b.dataset.mode === state.mode;
    b.setAttribute('aria-checked', String(selected));
    b.tabIndex = selected ? 0 : -1;
    b.disabled = stage.transitioning;
  });
}
$('#modes').addEventListener('click', e => { const b = e.target.closest('button[data-mode]'); if (b) setMode(b.dataset.mode); });
$('#modes').addEventListener('keydown', e => {
  if (!e.key.startsWith('Arrow')) return;
  e.preventDefault();
  e.stopPropagation();
  const buttons = [...e.currentTarget.querySelectorAll('button')];
  const delta = ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1;
  const next = buttons[(buttons.indexOf(e.target) + delta + buttons.length) % buttons.length];
  next.focus();
  setMode(next.dataset.mode);
});
$('#labelsBtn').addEventListener('click', toggleLabels);
$('#spinBtn').addEventListener('click', toggleSpin);
$('#diveBtn').addEventListener('click', () => { stopTour(); stage.dive(); });
$('#upBtn').addEventListener('click', () => { stopTour(); stage.surface(); });
$('#randomBtn').addEventListener('click', surprise);
function toggleLabels() {
  state.labels = !state.labels;
  stage.setLabels(state.labels);
  $('#labelsBtn').setAttribute('aria-pressed', String(state.labels));
}
function toggleSpin() {
  if (stage.current?.noSpin) return;
  stage.setAutoRotate(!stage.autoRotate);
  $('#spinBtn').setAttribute('aria-pressed', String(stage.autoRotate));
}
$('#spinBtn').setAttribute('aria-pressed', String(stage.autoRotate));

// ------------------------------------------------------------------ pointer: hover, measure, dive
const canvas = stage.renderer.domElement;
let down = null, lastTap = null;
canvas.addEventListener('pointercancel', () => { down = lastTap = null; });
canvas.addEventListener('pointerdown', e => {
  if (!e.isPrimary) { down = lastTap = null; return; }
  if (phone.matches && ($('#library.open') || $('#details.open'))) {
    setDrawer(false); setSheet(false); down = null; return;
  }
  down = { x: e.clientX, y: e.clientY, t: performance.now() }; stopTour(); stopGuided(); });
canvas.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' && !e.buttons) {
    const h = stage.hoverAt(e.clientX, e.clientY);
    canvas.style.cursor = h ? 'pointer' : 'grab';
    positionTip(e.clientX, e.clientY);
  }
});
canvas.addEventListener('pointerleave', () => showTip(null));
canvas.addEventListener('pointerup', e => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  const quick = performance.now() - down.t < 450;
  down = null;
  if (moved > 6 || !quick) return;
  const hit = stage.pickAt(e.clientX, e.clientY);
  const now = performance.now();
  const double = lastTap && now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 24;
  lastTap = { t: now, x: e.clientX, y: e.clientY };
  if (!hit) { if (!double) stage.clearSelection(); return; }
  if (hit.kind === 'nucleon' || hit.kind === 'tile' || hit.kind === 'part') {
    if (hit.element) { state.entry = { key: `element-${hit.element.symbol}`, name: hit.element.name }; setHash(state.entry.key, hit.element.name); }
    if (hit.particle) { state.entry = { key: `particle-${hit.particle.key}`, name: hit.particle.name }; setHash(state.entry.key, hit.particle.name); }
    stage.dive(hit.kind === 'part' ? hit.part : hit.index);
    return;
  }
  if (double) { stage.clearSelection(); stage.dive(hit.journey && hit.atom.symbol !== 'O' ? undefined : hit.index); lastTap = null; return; }
  stage.toggleSelect(hit.index);

});

// the measurement readout: every distance and the angle, spelled out
function showMeasure(r) {
  const box = $('#measureCard');
  if (!r) { box.hidden = true; return; }
  const a = n => r.atoms[n - 1];
  box.innerHTML = `
    <div class="mc-head"><b>Measuring</b><span>${r.atoms.map(x => `<i>${x.n}</i>${esc(x.symbol)}`).join(' ')}</span><button type="button" id="measureClear" title="Clear (Esc)">Clear</button></div>
    ${r.distances.map(d => `<div class="mc-row"><span>${d.from} → ${d.to} <small>${esc(a(d.from).symbol)}–${esc(a(d.to).symbol)}${d.kind ? ', ' + d.kind : ''}</small></span><b>${d.d.toFixed(2)} Å</b><small>${(d.d / 10).toFixed(3)} nm</small></div>`).join('')}
    ${r.angle != null ? `<div class="mc-row"><span>Angle at ${2} <small>${esc(a(1).symbol)}–${esc(a(2).symbol)}–${esc(a(3).symbol)}</small></span><b>${r.angle.toFixed(1)}°</b><small></small></div>` : ''}
    <p>${r.atoms.length === 1 ? 'Click a second atom for the distance between them.' : r.atoms.length === 2 ? 'Click a third atom for the angle.' : 'A fourth click starts again from that atom.'} 1 Å (ångström) is a ten-billionth of a metre.</p>`;
  box.hidden = false;
  $('#measureClear').addEventListener('click', () => {
    stage.clearSelection();
    (phone.matches ? $('#sheetHandle') : $('[data-example]'))?.focus({ preventScroll: true });
  });
}

function showTip(h) {
  const tip = $('#tip');
  tip.classList.remove('tile-tip');
  if (!h) { tip.hidden = true; return; }
  if (h.kind === 'atom') {
    const n = h.atom.bonds.filter(b => b.order > 0).length;
    const shared = h.atom.bonds.some(b => b.order === 1.5);
    const here = n ? `<p class="here">Here: bonded to ${n} atom${n > 1 ? 's' : ''}${shared ? ' with delocalised π bonding' : ''}.</p>` : '';
    tip.innerHTML = elementCard(h.element, false, here) + `<p class="tip-hint">${stage.current?.mol?.flat ? '2D layout. Measurements unavailable.' : 'Click to measure.'} Double-click to go inside.</p>`;
    tip.classList.add('tile-tip');
  } else if (h.kind === 'part') {
    tip.innerHTML = h.part === 'nucleus'
      ? '<div class="el"><b>●</b>Nucleus</div><p>Click to go inside it.</p>'
      : '<div class="el"><b>e</b>Electron cloud</div><p>Click to zoom into one electron.</p>';
  } else if (h.particle) {
    tip.innerHTML = particleCard(h.particle, true);
    tip.classList.add('tile-tip');
  } else if (h.kind === 'tile') {
    tip.innerHTML = elementCard(h.element, true);
    tip.classList.add('tile-tip');
  } else {
    tip.innerHTML = `<div class="el"><b>${h.nucleon === 'proton' ? 'p' : 'n'}</b>${h.nucleon === 'proton' ? 'Proton' : 'Neutron'}</div><p>Click to see its quarks.</p>`;
  }
  tip.hidden = false;
}
function positionTip(x, y) {
  const tip = $('#tip');
  if (tip.hidden) return;
  y = Math.max(tip.offsetHeight / 2 + 70, Math.min(innerHeight - tip.offsetHeight / 2 - 20, y));
  const gap = tip.classList.contains('tile-tip') ? 90 : 0;
  const flip = x > innerWidth - tip.offsetWidth - 60 - gap;
  tip.style.left = `${flip ? x - tip.offsetWidth - 36 - gap : x + gap}px`;
  tip.style.top = `${y}px`;
}
const NEXT_NAME = { thing: 'what it is made of', mixture: 'one of its materials',  atom: 'the nucleus', nucleus: 'a proton', nucleon: 'the Planck length', particle: 'the Planck length', snowflake: 'the ice', table: 'an element', particles: 'a particle' };
function showPush(p, dir) {
  const el = $('#push');
  el.style.opacity = p > 0.02 ? '1' : '0';
  el.querySelector('.arc').style.strokeDashoffset = String(100.5 * (1 - p));
  const cur = stage.current;
  const next = cur?.kind === 'molecule' ? (cur.child ? 'a water molecule' : 'an atom') : NEXT_NAME[cur?.kind];
  el.querySelector('span').textContent = dir > 0 ? (next ? `Keep scrolling to enter ${next}` : '') : 'Keep scrolling to zoom out';
}

// ------------------------------------------------------------------ search
const input = $('#search'), results = $('#results'), searchBox = $('.search');
const normalise = text => text.normalize('NFKC').toLowerCase().trim();
const catalogue = [
  ...BY_Z.map(e => ({ key: `element-${e.symbol}`, label: e.name, meta: `${e.symbol} · Element ${e.Z}`, aliases: [e.symbol] })),
  ...LIBRARY.map(e => ({ key: e.key, label: e.name, meta: e.formula, formula: true, crystal: e.crystal,
    aliases: [e.key, e.formula, FORMULA_DISPLAY[e.formula] || e.formula] })),
  ...THINGS.map(t => ({ key: `thing-${t.key}`, label: t.name, meta: 'Journey', aliases: t.key === 'chip' ? ['z80'] : [] })),
  ...PARTICLES.map(p => ({ key: `particle-${p.key}`, label: p.name, meta: 'Particle' })),
  ...EXPLORE.map(e => ({ key: e.key, label: e.name, meta: 'Explore' })),
];
function localMatches(q) {
  const score = item => {
    const name = normalise(item.label);
    if (name === q) return 0;
    if (item.aliases?.some(a => normalise(a) === q)) return 1;
    if (name.startsWith(q)) return 2;
    return name.includes(q) ? 3 : 4;
  };
  return catalogue.map(item => ({ ...item, rank: score(item) })).filter(item => item.rank < 4)
    .sort((a, b) => a.rank - b.rank).slice(0, 8);
}
let suggestTimer, suggestions, items = [], active = -1;
function closeResults() {
  clearTimeout(suggestTimer);
  suggestions?.abort();
  results.hidden = true;
  input.setAttribute('aria-expanded', 'false');
  input.removeAttribute('aria-activedescendant');
  items = [];
  active = -1;
}
function search() {
  closeResults();
  const q = input.value.trim();
  if (!q) return;
  const near = localMatches(normalise(q));
  const seen = new Set(near.map(item => normalise(item.label)));
  if (!near.some(item => item.rank <= 1)) near.push({ label: q, meta: 'Search PubChem' });
  seen.add(normalise(q));
  renderResults(near, true);
  const ctrl = suggestions = new AbortController();
  suggestTimer = setTimeout(async () => {
    let terms = [];
    try { terms = await suggest(q, ctrl.signal); } catch { /* local results still work */ }
    if (ctrl.signal.aborted) return;
    const remote = terms.filter(t => !seen.has(normalise(t))).map(label => ({ label, meta: 'PubChem' }));
    renderResults([...near, ...remote], false);
  }, 200);
}
input.addEventListener('input', search);
input.addEventListener('focus', search);
function highlight(index) {
  active = index;
  results.querySelectorAll('[role=option]').forEach(li => li.setAttribute('aria-selected', String(+li.dataset.i === active)));
  input.setAttribute('aria-activedescendant', `opt-${active}`);
  results.children[active].scrollIntoView({ block: 'nearest' });
}
function renderResults(list, pending) {
  items = list;
  results.innerHTML = list.map((it, i) => `<li role="option" id="opt-${i}" data-i="${i}"><span>${esc(it.label)}${it.crystal ? ' crystal' : ''}</span><small>${it.formula ? formulaHtml(it.meta) : esc(it.meta)}</small></li>`).join('')
    + (pending ? '<li class="note" role="presentation">Searching PubChem…</li>' : '');
  results.hidden = false;
  input.setAttribute('aria-expanded', 'true');
  highlight(Math.max(0, active));
}
function choose(it) {
  if (!it) return;
  closeResults();
  input.value = '';
  input.blur();
  stopTour();
  if (!$('#intro').hidden) {
    hideIntro();
    if (!it.key) setHash(state.entry.key, state.entry.name);
  }
  if (it.key) go(it.key);
  else loadRemote({ name: it.label });
}
results.addEventListener('mousedown', e => e.preventDefault());
results.addEventListener('click', e => {
  const li = e.target.closest('[data-i]');
  if (li) choose(items[+li.dataset.i]);
});
input.addEventListener('keydown', e => {
  if (e.isComposing) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!items.length) return;
    highlight((active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    choose(items[active]);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    closeResults();
    input.blur();
  }
});
input.addEventListener('blur', closeResults);

// ------------------------------------------------------------------ tour: a random mix, each stop followed down a few levels
const TOUR_PACE = 1.6; // every pause in the tour, stretched so there is time to read and look
const sleep = (ms, token) => new Promise((res, rej) => {
  if (state.tour !== token) return rej(new Error('stopped'));
  const id = setTimeout(res, ms * TOUR_PACE);
  token.cancel = () => { clearTimeout(id); rej(new Error('stopped')); };
});
async function tour() {
  const token = {};
  state.tour = token;
  $('#tourBtn').setAttribute('aria-pressed', 'true');
  toast('Touring at random: molecules, elements and the snowflake. Drag, click or press any key to stop.');
  const down = async (steps, waits) => {
    for (let i = 0; i < steps; i++) { stage.dive(); await sleep(waits[i] ?? 4500, token); }
  };
  let first = true;
  try {
    for (;;) {
      const pick = first && state.entry ? { key: state.entry.key } : randomPick();
      first = false;
      if (!(pick.key === state.entry?.key && stage.levels.length === 1)) await go(pick.key);
      if (pick.key.startsWith('thing-')) {
        await sleep(5500, token);
        await down(3, [6000, 5000, 5000]);
      } else if (pick.key.startsWith('element-')) {
        await sleep(4500, token);
        await down(Math.random() < 0.3 ? 3 : 2, [4500, 4500, 5500]);
      } else {
        await sleep(7000, token);
        if (Math.random() < 0.6) await down(Math.random() < 0.3 ? 3 : 2, [5500, 4500, 4500]);
      }
      if (stage.levels.length > 1) { stage.surfaceTo(0); await sleep(2400, token); }
    }
  } catch { if (state.tour === token) stopTour(); }
}
function stopTour() {
  if (!state.tour) return;
  state.tour.cancel?.();
  state.tour = null;
  $('#tourBtn').setAttribute('aria-pressed', 'false');
}
$('#tourBtn').addEventListener('click', () => (state.tour ? stopTour() : tour()));

// ------------------------------------------------------------------ picture, help, toast, cinema
function photo() {
  const url = stage.screenshot();
  const a = document.createElement('a');
  const name = stage.levels.map(l => crumbName(l)[0]).pop();
  a.href = url;
  a.download = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
  a.click();
  toast('Picture saved.');
}
$('#fitBtn').addEventListener('click', () => stage.reframe());
$('#photoBtn').addEventListener('click', photo);
$('#helpBtn').addEventListener('click', () => $('#help').showModal());
let toastTimer;
function toast(msg, ms = 3200) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastTimer);
  if (ms) toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}

// ------------------------------------------------------------------ keyboard
addEventListener('keydown', e => {
  if (e.target.closest('input, textarea, dialog')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (!$('#intro').hidden) {
    if (e.key === '/') { e.preventDefault(); input.focus(); }
    return;
  }
  if (e.key === 'Escape' && document.body.classList.contains('cinema')) {
    document.body.classList.remove('cinema');
    return;
  }
  if (e.key === 'Escape' && $('#library.open')) { setDrawer(false); $('#libraryToggle').focus(); return; }
  if (e.key === 'Escape' && $('#details.open')) { setSheet(false); $('#sheetHandle').focus(); return; }
  if (e.target.closest('button, a, summary') && ['Enter', ' '].includes(e.key)) return;
  if (guide && e.key === 'Escape') { stopGuided(); return; }
  if (guide && ['/', 'enter', 'backspace', 'z', 'r', 't', 'e', 'q', 'h', '?'].includes(e.key.toLowerCase())) stopGuided();
  if (state.tour && e.key !== 't' && e.key !== 'T') stopTour();
  const idx = LIBRARY.indexOf(state.entry);
  const atRootMolecule = stage.levels.length === 1 && stage.current?.kind === 'molecule';
  if (stage.current?.kind === 'table' && e.key.startsWith('Arrow')) {
    e.preventDefault();
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    e.target.blur();
    const i = stage.tableMove(d[0], d[1]);
    if (i != null) {
      const el = BY_Z[i];
      showTip({ kind: 'tile', index: i, element: el });
      const at = stage.tileScreen(i);
      if (at) positionTip(at.x + 20, at.y);
    }
    return;
  }
  if (stage.current?.kind === 'table' && e.key === 'Enter' && !$('#tip').hidden) {
    const el = stage.current.hover?.userData.element;
    if (el) { showTip(null); state.entry = { key: `element-${el.symbol}`, name: el.name }; setHash(state.entry.key, el.name); stage.dive(el.Z - 1); return; }
  }
  switch (e.key) {
    case '/':
      e.preventDefault();
      if (document.body.classList.contains('lib-collapsed')) setLibraryCollapsed(false);
      if (phone.matches) setDrawer(true);
      input.focus(); // at once, so the next keystroke lands in the box
      break;
    case '[': setLibraryCollapsed(!document.body.classList.contains('lib-collapsed')); break;
    case 'ArrowRight': if (atRootMolecule) go(LIBRARY[(idx + 1) % LIBRARY.length].key); break;
    case 'ArrowLeft': if (atRootMolecule) go(LIBRARY[(idx < 0 ? LIBRARY.length - 1 : idx - 1 + LIBRARY.length) % LIBRARY.length].key); break;
    case '1': case '2': case '3': case '4': if (!guide && stage.current?.kind === 'molecule') setMode(['cloud', 'ball', 'space', 'stick'][+e.key - 1]); break;
    case 'Enter': case 'z': case 'Z': stage.dive(); break;
    case 'Escape': case 'Backspace':
      if (stage.selection.length) stage.clearSelection(); else stage.surface();
      break;
    case ' ': e.preventDefault(); toggleSpin(); break;
    case 'l': case 'L': if (stage.current?.kind === 'molecule') toggleLabels(); break;
    case 'r': case 'R': surprise(); break;
    case 'e': case 'E': stopTour(); go('table'); break;
    case 'q': case 'Q': stopTour(); go('particles'); break;
    case 't': case 'T': state.tour ? stopTour() : tour(); break;
    case 'f': case 'F': stage.reframe(); break;
    case 'p': case 'P': photo(); break;
    case 'h': case 'H': document.body.classList.toggle('cinema'); break;
    case '?': $('#help').showModal(); break;
    default: return;
  }
});
addEventListener('hashchange', () => { const k = location.hash.slice(1); if (!k) return showIntro(); if (!$('#intro').hidden || k !== state.entry?.key) { stopTour(); stopGuided(); hideIntro(); go(k); } });

// ------------------------------------------------------------------ the landing page and the guided journey
const CHAPTERS = [
  { size: '3 mm', title: 'Things you can hold', line: 'A snowflake, a grain of salt, a diamond. Each shape is a clue to what is inside.', c: '#cfe8ff', things: true },
  { size: '1 nm', title: 'Molecules', line: 'See how atoms fit together in water, caffeine and the letters of DNA.', molecules: ['water', 'caffeine', 'benzene', 'adenine'], c: '#7cc4ff', go: 'caffeine' },
  { size: '0.3 nm', title: 'Elements', line: 'Every molecule is built from just 118 kinds of atom.', c: '#f2b45a', go: 'table', elements: ['H', 'C', 'O', 'Fe', 'Au', 'U'] },
  { size: `${pow10(-15)} m`, title: 'Particles', line: 'Explore quarks, leptons and bosons. The scale here is roughly that of a proton.', c: '#b53cff', go: 'particles', particles: ['u', 'd', 'e', 'gamma', 'g', 'H'] },
  { size: `${pow10(-35)} m`, title: 'The Planck length', line: 'How might gravity work at quantum scales? Follow the guided journey to find out what remains unknown.', c: '#b48cff', guided: true },
];
function renderChapters() {
  $('#chapters').innerHTML = CHAPTERS.map((ch, i) => `
    <li style="--c:${ch.c}"><div class="chapter">
      <span class="size">${ch.size}</span><button class="chapter-title" type="button" data-chapter="${i}">${esc(ch.title)}</button><span class="line">${esc(ch.line)}</span>
      ${ch.molecules ? `<span class="icons">${ch.molecules.map(key => { const entry = findEntry(key); return `<button type="button" data-go="${key}" title="${esc(entry.name)}" aria-label="${esc(entry.name)}">${glyph(entry)}</button>`; }).join('')}</span>` : ''}
      ${ch.elements ? `<span class="icons">${ch.elements.map(sym => { const el = ELEMENTS[sym]; return `<button type="button" class="mini" data-go="element-${sym}" title="${esc(el.name)}" aria-label="${esc(el.name)}" style="--c:${hex(FAMILY_COLORS[el.family])}">${sym}</button>`; }).join('')}</span>` : ''}
      ${ch.particles ? `<span class="icons">${ch.particles.map(k => { const pt = PARTICLES.find(x => x.key === k); return `<button type="button" class="mini" data-go="particle-${k}" title="${esc(pt.name)}" aria-label="${esc(pt.name)}" style="--c:${hex(PARTICLE_FAMILIES[pt.family].color)}">${esc(pt.symbol)}${pt.sub ? `<sub>${esc(pt.sub)}</sub>` : ''}</button>`; }).join('')}</span>` : ''}
      ${ch.things ? `<span class="icons">${THINGS.map(t => `<button type="button" data-thing="${t.key}" title="${esc(t.title)}" aria-label="${esc(t.title)}"><svg viewBox="0 0 44 44">${THING_ICONS[t.icon]}</svg></button>`).join('')}</span>` : ''}
    </div></li>`).join('');
}
function showIntro() {
  beginNavigation();
  $('#homeSearch').append(searchBox);
  input.placeholder = 'Find a name or formula, like H₂O';
  stopTour();
  $('#intro').hidden = false;
  document.body.classList.add('on-intro');
  if (stage.current?.kind !== 'snowflake' || stage.transitioning) loadSnowflake();
  else stage.reframe();
  history.replaceState(null, '', location.pathname + location.search);
  document.title = HOME_TITLE;
}
function hideIntro() {
  closeResults();
  input.value = '';
  input.placeholder = 'Name or formula';
  $('.library-head').prepend(searchBox);
  $('#intro').hidden = true;
  document.body.classList.remove('on-intro');
}
$('#chapters').addEventListener('click', e => {
  const t = e.target.closest('[data-thing]');
  if (t) { hideIntro(); go(`thing-${t.dataset.thing}`); return; }
  const g = e.target.closest('[data-go]');
  if (g) { hideIntro(); go(g.dataset.go); return; }
  const c = e.target.closest('[data-chapter]');
  if (!c) return;
  const ch = CHAPTERS[+c.dataset.chapter];
  hideIntro();
  if (ch.guided) guided();
  else if (ch.things) go('thing-snowflake');
  else go(ch.go);
});
$('#startJourney').addEventListener('click', () => { hideIntro(); guided(); });
$('#exploreFree').addEventListener('click', () => { hideIntro(); go('caffeine'); });
$('.mark').addEventListener('click', e => { e.preventDefault(); showIntro(); });

// the guided journey: from a snowflake to the Planck length, a caption at every step
const GUIDE = [
  ['A snowflake, about 3 millimetres across. Six arms, each 60° from the next. Why six? Let’s look inside.', 9000],
  ['Ice. Water molecules holding on to each other in rings of six. The snowflake’s hexagon starts here, at a scale of a few tenths of a nanometre.', 10000],
  ['One isolated water molecule has an H–O–H angle of 104.5°. In ice, hydrogen bonds link its oxygen to four neighbouring oxygens in a roughly tetrahedral arrangement.', 9000],
  ['Now imagine an isolated, neutral oxygen atom. Its eight electrons occupy orbitals. The cloud shows where an electron might be found.', 10000],
  ['Oxygen-16 has eight protons and eight neutrons. Our estimate puts its nucleus at about one fifty-thousandth of the atom’s width.', 9000],
  ['A proton has three valence quarks. Most of its mass comes from the energy of the quarks and gluons interacting.', 10000],
  ['The Planck length, 1.616 × 10⁻³⁵ m. Here quantum gravity may become important. The foam is speculative, and whether a shortest length exists is unknown.', 0],
];
let guide = null;
function guided() {
  stopTour();
  beginNavigation();
  guide = { step: 0, paused: false };
  document.body.classList.add('guiding');
  $('#caption').hidden = false;
  loadSnowflake();
  $('#guidePause').focus({ preventScroll: true });
}
function scheduleGuide() {
  clearTimeout(guide.timer);
  if (guide.paused || stage.transitioning || document.hidden) return;
  const delay = GUIDE[guide.step][1];
  guide.timer = setTimeout(delay ? () => moveGuide(1) : stopGuided, delay || 14000);
}
// Only start the reading interval once the new level has arrived.
function guideArrived() {
  if (!guide) return;
  guide.step = stage.levels.length - 1;
  const span = $('#caption span');
  span.textContent = GUIDE[guide.step][0];
  span.classList.remove('swap');
  void span.offsetWidth;
  span.classList.add('swap');
  $('#guideStep').textContent = `${guide.step + 1} of ${GUIDE.length}`;
  $('#guideBack').disabled = guide.step === 0;
  $('#guideNext').disabled = guide.step === GUIDE.length - 1;
  $('#guidePause').textContent = guide.paused ? 'Resume' : 'Pause';
  scheduleGuide();
}
function moveGuide(direction) {
  if (!guide || stage.transitioning) return;
  const moved = direction < 0 ? stage.surface() : stage.dive(guide.step === 4 ? 'proton' : undefined);
  if (!moved) return;
  clearTimeout(guide.timer);
  $('#guideBack').disabled = $('#guideNext').disabled = true;
}
function stopGuided() {
  if (!guide) return;
  clearTimeout(guide.timer);
  guide = null;
  $('#caption').hidden = true;
  document.body.classList.remove('guiding');
  stage.reframe();
  requestAnimationFrame(renderRuler);
}
$('#guidePause').addEventListener('click', () => {
  guide.paused = !guide.paused;
  $('#guidePause').textContent = guide.paused ? 'Resume' : 'Pause';
  scheduleGuide();
});
$('#guideBack').addEventListener('click', () => moveGuide(-1));
$('#guideNext').addEventListener('click', () => moveGuide(1));
$('#captionStop').addEventListener('click', stopGuided);
document.addEventListener('visibilitychange', () => { if (guide) scheduleGuide(); });
canvas.addEventListener('wheel', () => { stopGuided(); stopTour(); }, { passive: true });
document.addEventListener('click', e => {
  if (!e.target.closest('#caption')) stopGuided();
  if (!e.target.closest('#tourBtn')) stopTour();
}, true);
// ------------------------------------------------------------------ start
renderLibrary();
renderRuler();
renderChapters();
// no address: the landing page, over a slowly turning snowflake
const startKey = location.hash.slice(1);
if (!startKey) showIntro();
else Promise.resolve(go(startKey)).then(() => { if (!state.entry) load(LIBRARY.find(e => e.key === 'caffeine')); });
requestAnimationFrame(() => requestAnimationFrame(() => {
  $('#veil').classList.add('gone');
  setTimeout(() => $('#veil').remove(), 1600);
}));
window.viewer = { stage, state }; // for poking at from the console
