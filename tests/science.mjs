// Reproducible, network-free checks. Reference datasets and limits in docs/science.md.
import assert from 'node:assert/strict';
import { LIBRARY } from '../molecules.js';
import { BY_Z, configuration, slaterZeff } from '../js/elements.js';
import { evidenceFor } from '../js/evidence.js';
import { PARTICLES } from '../js/particles.js';
import { nucleusDiameterFm, PLANCK_METRES } from '../js/scale.js';

const near = (a, b, tolerance = 1e-7) => assert.ok(Math.abs(a - b) <= tolerance, `${a} expected near ${b}`);
assert.equal(BY_Z.length, 118);
assert.equal(BY_Z.filter(e => e.standard).length, 84);
for (const [i, el] of BY_Z.entries()) {
  assert.equal(el.Z, i + 1);
  assert.ok(Number.isInteger(el.A) && el.A >= el.Z);
  const shells = configuration(el.symbol);
  assert.equal(shells.reduce((sum, [, , e]) => sum + e, 0), el.Z, el.symbol);
  for (const [n, l, e] of shells) {
    assert.ok(l < n && e > 0 && e <= 2 * (2 * l + 1));
    assert.ok(slaterZeff(el.Z, shells, n, l) > 0);
  }
}
assert.equal(BY_Z[17].mass, 39.95);
assert.equal(BY_Z[39].mass, 91.222);
// For either oxygen 2s or 2p, five other n=2 electrons and two 1s electrons shield it.
for (const l of [0, 1]) near(slaterZeff(8, configuration('O'), 2, l), 8 - 5 * 0.35 - 2 * 0.85);
near(nucleusDiameterFm(1), 1.6815);
near(nucleusDiameterFm(16), 6.048, 0.001);
near(PLANCK_METRES * 1e35, 1.616255);
assert.equal(PARTICLES.length, 17);
assert.equal(PARTICLES.filter(p => p.ghost && p.mass === 'mixed').length, 3);

assert.equal(LIBRARY.length, 66);
for (const mol of LIBRARY) {
  const counts = {};
  for (const [symbol, ...xyz] of mol.atoms) {
    assert.ok(xyz.length === 3 && xyz.every(Number.isFinite), mol.key);
    counts[symbol] = (counts[symbol] ?? 0) + 1;
  }
  for (const [a, b] of mol.bonds) assert.ok(mol.atoms[a] && mol.atoms[b] && a !== b, mol.key);
  if (!mol.crystal) {
    const formula = Object.fromEntries([...mol.formula.matchAll(/([A-Z][a-z]?)(\d*)/g)].map(([, s, n]) => [s, Number(n || 1)]));
    assert.deepEqual(counts, formula, mol.key);
  }
  for (const [label, link] of evidenceFor({ kind: 'molecule', mol })) {
    assert.ok(label && new URL(link).protocol === 'https:');
  }
}
const [o, a, b] = LIBRARY.find(e => e.key === 'water').atoms.map(t => t.slice(1));
const vectors = [a, b].map(h => h.map((x, i) => x - o[i]));
for (const v of vectors) near(Math.hypot(...v), 0.9578);
const dot = vectors[0].reduce((sum, v, i) => sum + v * vectors[1][i], 0);
near(Math.acos(dot / (Math.hypot(...vectors[0]) * Math.hypot(...vectors[1]))) * 180 / Math.PI, 104.478, 0.0001);
// Reference bond lengths in Å, in the order of the bonds in the small models.
const bondLengths = {
  'carbon-dioxide': [1.1621, 1.1621], oxygen: [1.2075], ozone: [1.278, 1.278],
  ammonia: Array(3).fill(1.0124), methane: Array(4).fill(1.087),
  'hydrogen-peroxide': [1.475, 0.95, 0.95], 'nitrous-oxide': [1.1282, 1.1842],
  acetylene: [1.2026, 1.0631, 1.0631], benzene: [...Array(6).fill(1.397), ...Array(6).fill(1.084)],
};
const distance = (mol, i, j) => Math.hypot(...mol.atoms[i].slice(1).map((v, k) => v - mol.atoms[j][k + 1]));
assert.equal(LIBRARY.filter(m => m.cas).length, 10);
for (const [key, lengths] of Object.entries(bondLengths)) {
  const mol = LIBRARY.find(m => m.key === key);
  assert.equal(mol.bonds.length, lengths.length);
  mol.bonds.forEach(([i, j], n) => near(distance(mol, i, j), lengths[n], 0.0001));
  const urls = evidenceFor({ kind: 'molecule', mol }).map(([, url]) => url);
  assert.ok(urls.includes('https://cccbdb.nist.gov/exp2x.asp?casno=' + mol.cas));
  assert.ok(!urls.some(url => url.endsWith('/pubchem3d')));
}
for (const [key, count] of [['benzene', 6], ['ozone', 2]]) {
  assert.equal(LIBRARY.find(m => m.key === key).bonds.filter(b => b[2] === 1.5).length, count);
}
const cage = LIBRARY.find(m => m.key === 'buckminsterfullerene');
assert.equal(cage.bonds.length, 90);
for (const [i, j, order] of cage.bonds) near(distance(cage, i, j), order === 2 ? 1.401 : 1.458, 0.000001);
cage.atoms.forEach((_, i) => {
  const orders = cage.bonds.filter(([a, b]) => a === i || b === i).map(b => b[2]);
  assert.deepEqual(orders.sort(), [1, 1, 2]);
});

const ice = LIBRARY.find(e => e.key === 'ice');
const neighbours = ice.atoms.map(() => []);
for (const [i, j, order] of ice.bonds) {
  neighbours[i].push([j, order]);
  neighbours[j].push([i, order]);
}
ice.atoms.forEach(([symbol], i) => {
  assert.equal(neighbours[i].filter(([, order]) => order === 1).length, symbol === 'O' ? 2 : 1);
  assert.ok(neighbours[i].length <= (symbol === 'O' ? 4 : 2));
});
for (const ring of ice.rings) {
  assert.equal(new Set(ring).size, 6);
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % 6];
    assert.ok(neighbours[a].some(([h]) => neighbours[h].some(([o]) => o === b)));
  });
}
console.log('Science checks passed for 118 elements, 66 structures, particles and scale.');
