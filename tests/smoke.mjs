// End-to-end smoke tests: serve the site, drive it in Chromium, and fail on any broken step or console
// error. Run with `npm test` (first time: `npm install && npx playwright install chromium`).
// Set CHROME_PATH to use an existing Chromium instead. PubChem and Wikipedia are live services; the one
// test that needs PubChem is skipped when it cannot be reached.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif' };

const server = http.createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  const file = path.endsWith('/') || path.endsWith('\\') ? `${path}index.html` : path;
  try {
    const body = await readFile(join(ROOT, file));
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--ignore-gpu-blocklist', '--use-angle=metal', '--enable-unsafe-swiftshader'],
});

let failures = 0, skips = 0;
const results = [];
async function test(name, fn, { viewport = { width: 1440, height: 900 }, mobile = false } = {}) {
  const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  const t0 = Date.now();
  try {
    await fn(page);
    if (errors.length) throw new Error(`console errors:\n    ${errors.join('\n    ')}`);
    results.push(`  ok    ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  } catch (err) {
    if (err.skip) { skips++; results.push(`  skip  ${name}: ${err.message}`); }
    else { failures++; results.push(`  FAIL  ${name}\n    ${err.message}`); }
  }
  console.log(results[results.length - 1]);
  await ctx.close();
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };
const wait = (page, ms) => page.waitForTimeout(ms);
const levels = page => page.evaluate(() => viewer.stage.levels.map(l => l.kind).join('>'));
const title = page => page.evaluate(() => document.querySelector('#name').textContent);
const settled = page => page.waitForFunction(() => !viewer.stage.transitioning, undefined, { timeout: 8000 });
const go = async (page, hash, ms) => {
  await page.goto(`${BASE}#${hash}`);
  await page.waitForFunction(key => window.viewer?.state.entry?.key === key && !!viewer.stage.current, hash);
  // The route changes before the label renderer attaches its hotspot buttons.
  if (hash.startsWith('thing-')) await page.waitForFunction(() => {
    const parts = viewer.stage.current.thing?.parts;
    return !parts || document.querySelectorAll('.hotspot').length >= parts.length;
  });
  if (ms) await wait(page, ms);
};
const clickHotspot = (page, label) => page.evaluate(l => {
  const h = [...document.querySelectorAll('.hotspot')].find(x => x.textContent.includes(l) && x.style.display !== 'none' && x.style.visibility !== 'hidden');
  h?.click();
  return !!h;
}, label);

// ------------------------------------------------------------------ the tests

await test('landing page shows over the snowflake', async page => {
  await page.goto(BASE);
  await wait(page, 2500);
  expect(await page.isVisible('#intro'), 'intro should be visible with no address');
  expect((await page.$$('.chapter')).length === 5, 'five chapters');
  expect(await levels(page) === 'snowflake', 'snowflake behind the intro');
  expect((await page.$$('.chapter [data-go^="element-"]')).length === 6, 'element shortcuts');
  expect((await page.$$('.chapter [data-go^="particle-"]')).length === 6, 'particle shortcuts');
  await page.click('#exploreFree');
  await wait(page, 2000);
  expect(!(await page.isVisible('#intro')), 'intro hides on Explore');
  expect(await title(page) === 'Caffeine', 'Explore opens caffeine');
});

await test('every library entry builds in every drawing style', async page => {
  await go(page, 'caffeine');
  const bad = await page.evaluate(async () => {
    const { LIBRARY } = await import('/molecules.js');
    const { buildModel } = await import('/js/structure.js');
    const out = [];
    for (const e of LIBRARY) for (const m of ['cloud', 'ball', 'space', 'stick']) {
      try { viewer.stage.showMolecule(buildModel(e), m); } catch (err) { out.push(`${e.key}/${m}: ${err.message}`); }
    }
    return { out, n: LIBRARY.length };
  });
  expect(bad.n >= 60, `library has ${bad.n} entries`);
  expect(!bad.out.length, bad.out.join('; '));
});

await test('powers of ten: molecule to the Planck length and back', async page => {
  await go(page, 'water');
  const chain = [];
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Enter');
    await page.waitForFunction(n => viewer.stage.levels.length === n && !viewer.stage.transitioning, i + 2, { timeout: 7000 });
    chain.push(await levels(page));
  }
  expect(chain[3] === 'molecule>atom>nucleus>nucleon>planck', `reached ${chain[3]}`);
  expect(/Magnified .* times/.test(await page.textContent('#mag')), 'magnification readout');
  expect((await page.textContent('#analogy')).includes('light-years'), 'Planck comparison');
  await page.click('#crumbs button[data-depth="0"]');
  await settled(page);
  expect(await levels(page) === 'molecule', 'breadcrumb returns to the molecule');
});

await test('electron and neutron choices from atom and nucleus', async page => {
  await go(page, 'element-O', 4500);
  expect(await levels(page) === 'table>atom', 'element route flies in from the table');
  await page.click('[data-dive="electron"]');
  await settled(page);
  expect(await title(page) === 'Electron', 'electron level');
  await page.keyboard.press('Escape');
  await settled(page);
  await page.click('[data-dive="nucleus"]');
  await settled(page);
  await page.click('[data-dive="neutron"]');
  await settled(page);
  expect(await title(page) === 'Neutron', 'neutron level');
  expect(await page.isVisible('#cornerCard'), 'element card in the corner');
});

await test('periodic table: views, steady hover, keyboard', async page => {
  await go(page, 'table', 3800);
  for (const v of ['mass', 'state', 'body', 'block', 'sizes', 'made', 'library', 'family']) {
    await page.click(`[data-view="${v}"]`);
    expect(await page.evaluate(() => viewer.stage.current.view) === v, `view ${v}`);
  }
  await page.mouse.move(690, 390);
  await wait(page, 800);
  const seen = new Set();
  for (let i = 0; i < 15; i++) { seen.add(await page.evaluate(() => viewer.stage.current.hover?.userData.element.symbol ?? '-')); await wait(page, 60); }
  expect(seen.size === 1 && !seen.has('-'), `hover should hold steady, saw ${[...seen]}`);
  await page.mouse.move(1000, 820);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await wait(page, 2800);
  expect(await levels(page) === 'table>atom', 'Enter dives into the highlighted element');
});

await test('landing shortcuts open an element and a particle', async page => {
  await page.goto(BASE);
  await wait(page, 2000);
  await page.click('.chapter [data-go="element-Fe"]');
  await wait(page, 4500);
  expect(await title(page) === 'Iron atom', `element shortcut opened ${await title(page)}`);
  await page.goto(BASE);
  await wait(page, 2000);
  await page.click('.chapter [data-go="particle-e"]');
  await wait(page, 4500);
  expect(await title(page) === 'Electron', `particle shortcut opened ${await title(page)}`);
});

await test('particle zoo', async page => {
  await go(page, 'particles');
  expect(await page.evaluate(() => viewer.stage.current.tiles.length) === 17, '17 particles');
  await go(page, 'particle-mu', 4200);
  expect(await title(page) === 'Muon', 'muon level');
});

await test('every journey opens and zooms in', async page => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { THINGS } = await (async () => { await go(page, 'caffeine'); return page.evaluate(async () => ({ THINGS: (await import('/js/things.js')).THINGS.map(t => t.key) })); })();
  expect(THINGS.length >= 8, `${THINGS.length} journeys`);
  for (const k of THINGS) {
    await go(page, `thing-${k}`);
    await page.keyboard.press('Enter');
    await settled(page);
    const lv = await levels(page);
    expect(lv.split('>').length === 2, `${k} should zoom one level, got ${lv}`);
  }
});

await test('composite parts lead to their own materials', async page => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const cases = [['chip', [['Gold bond wire', 'Gold'], ['Copper trace', 'Copper'], ['Black package', 'Black package'], ['Circuit board', 'Circuit board']]],
    ['coffee', [['Caffeine', 'Caffeine'], ['Water', 'Water']]], ['pencil', [['Eraser', 'Isoprene'], ['Graphite tip', 'Graphene']]]];
  for (const [thing, parts] of cases) {
    await go(page, `thing-${thing}`);
    for (const [label, expected] of parts) {
      expect(await clickHotspot(page, label), `${thing}: hotspot ${label}`);
      await settled(page);
      expect(await title(page) === expected, `${thing} / ${label} should open ${expected}, got ${await title(page)}`);
      await page.keyboard.press('Escape');
      await settled(page);
    }
  }
});

await test('Z80: package, die, transistor, material', async page => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await go(page, 'thing-chip');
  expect(await clickHotspot(page, 'Silicon die'), 'die hotspot');
  await settled(page);
  expect(await title(page) === 'The Z80 die', 'die level');
  expect(await clickHotspot(page, 'Register file'), 'register file hotspot');
  await settled(page);
  expect(await title(page) === 'One transistor', 'transistor level');
  expect(await clickHotspot(page, 'Gate oxide'), 'gate oxide hotspot');
  await settled(page);
  expect(await levels(page) === 'thing>thing>thing>molecule', 'four levels deep');
  expect(await title(page) === 'Quartz', 'gate oxide is silicon dioxide');
});

await test('hotspots show what each part is made of', async page => {
  await go(page, 'thing-chip');
  const badges = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.hotspot')].map(h => [h.querySelector('span').textContent, [...h.querySelectorAll('.el-badge')].map(b => b.textContent).join(' ')])));
  expect(badges['Gold bond wire'] === 'Au', `bond wire badges: ${badges['Gold bond wire']}`);
  expect(badges['Black package'] === 'C H O Si', `package badges: ${badges['Black package']}`);
});

await test('mixtures show each material and dive into one', async page => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await go(page, 'thing-coffee');
  expect(await clickHotspot(page, 'Steel spoon'), 'spoon hotspot');
  await settled(page);
  expect(await levels(page) === 'thing>mixture', `spoon opens a mixture, got ${await levels(page)}`);
  expect(await page.evaluate(() => viewer.stage.current.members.map(m => m.key).join()) === 'iron,chromium,nickel', '18/8 steel');
  expect(await page.evaluate(() => viewer.stage.current.members.reduce((sum, m) => sum + m.share, 0)) === 100, 'steel fractions total 100%');
  expect(await clickHotspot(page, 'Chromium'), 'chromium label');
  await settled(page);
  expect(await title(page) === 'Chromium', `chromium level, got ${await title(page)}`);
  await go(page, 'thing-gold');
  await page.keyboard.press('Enter');
  await settled(page);
  expect(await page.evaluate(() => viewer.stage.current.members.map(m => m.key).join()) === 'gold,silver,copper', '18-carat gold');
});

await test('element cards in a molecule, with orbiting electrons', async page => {
  await go(page, 'caffeine');
  const cards = await page.$$eval('.el-card', c => c.map(x => x.dataset.element).join(''));
  expect(cards === 'CNOH', `caffeine's element cards: ${cards}`);
  const durations = await page.$$eval('.el-card[data-element="C"] .orbit', g => g.map(x => getComputedStyle(x).animationDuration));
  expect(durations.length === 2 && durations.every(d => parseFloat(d) >= 1), `orbits animate: ${durations}`);
});

await test('orbital shapes: show only one type', async page => {
  await go(page, 'element-Fe', 4800);
  await page.click('[data-orbital="d"]');
  const vis = await page.evaluate(() => viewer.stage.current.data.subshells.filter(s => s.points.visible).map(s => s.label).join());
  expect(vis === '3d', `only 3d visible, got ${vis}`);
  await page.click('[data-truescale="1"]');
  expect(await page.getAttribute('[data-shell="1s"]', 'aria-pressed') === 'false', 'scale change retains hidden shells');
  expect(await page.getAttribute('[data-orbital="s"]', 'aria-pressed') === 'false', 'scale change retains shape filter');
  await page.click('[data-orbital="d"]');
  expect(await page.evaluate(() => viewer.stage.current.data.subshells.every(s => s.points.visible)), 'clicking again shows all');
});

await test('measuring reports distances and the angle', async page => {
  await go(page, 'water');
  await page.evaluate(() => { viewer.stage.toggleSelect(1); viewer.stage.toggleSelect(0); viewer.stage.toggleSelect(2); });
  await wait(page, 300);
  expect(await page.isVisible('#measureCard'), 'readout card');
  const rows = await page.$$eval('.mc-row b', b => b.map(x => x.textContent));
  expect(rows.length === 3, `two distances and an angle, got ${rows}`);
  const angle = parseFloat(rows[2]);
  expect(angle === 104.5, `water's angle ${angle}`);
  expect((await page.$$('.measure-tag')).length === 3, 'numbered tags');
  await page.click('#measureClear');
  expect(!(await page.isVisible('#measureCard')), 'Clear hides the readout');
});

await test('a finished dive clears the scroll hint', async page => {
  await go(page, 'thing-snowflake', 3000);
  await page.mouse.move(720, 450);
  for (let i = 0; i < 70; i++) { await page.mouse.wheel(0, -120); await wait(page, 25); }
  await wait(page, 3500); // wheel events still arriving at the end could re-show the hint; let them settle
  expect(await levels(page) === 'snowflake>molecule', `one gesture should stop at the ice, got ${await levels(page)}`);
  expect(await page.evaluate(() => document.querySelector('#push').style.opacity) === '0', 'hint hidden');
});

await test('guided journey descends with captions', async page => {
  await page.goto(BASE);
  await wait(page, 2000);
  await page.click('#startJourney');
  await page.waitForFunction(() => document.querySelector('#guideStep').textContent === '2 of 7', undefined, { timeout: 16000 });
  expect(await levels(page) === 'snowflake>molecule', `after the first step: ${await levels(page)}`);
  expect((await page.textContent('#caption span')).startsWith('Ice.'), 'ice caption');
  await page.click('#captionStop');
  expect(!(await page.isVisible('#caption')), 'Stop hides the caption');
});

await test('search finds elements and library molecules', async page => {
  await go(page, 'caffeine');
  await page.keyboard.press('/');
  await page.keyboard.type('iron', { delay: 30 });
  await wait(page, 300);
  const first = await page.textContent('#results li[data-i="0"] span');
  expect(first === 'Iron', `first result ${first}`);
  await page.keyboard.press('Enter');
  await wait(page, 4500);
  expect(await title(page) === 'Iron atom', 'Enter on the element flies into its atom');
});

await test('search reaches PubChem', async page => {
  await go(page, 'caffeine');
  const reachable = await page.evaluate(() => fetch('https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/2244/property/Title/JSON').then(r => r.ok, () => false));
  if (!reachable) throw Object.assign(new Error('PubChem not reachable'), { skip: true });
  await page.keyboard.press('/');
  await page.keyboard.type('psilocybin', { delay: 30 });
  await wait(page, 1500);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash.startsWith('#cid-'), undefined, { timeout: 12000 });
  expect(await title(page) === 'Psilocybin', `loaded ${await title(page)}`);
  expect((await page.evaluate(() => location.hash)).startsWith('#cid-'), 'shareable CID address');
});

await test('library folds away and back', async page => {
  await go(page, 'caffeine');
  await page.click('#collapseBtn');
  expect(await page.evaluate(() => document.body.classList.contains('lib-collapsed')), 'collapsed');
  await page.keyboard.press('[');
  expect(!(await page.evaluate(() => document.body.classList.contains('lib-collapsed'))), '[ expands it again');
});

await test('random and tour', async page => {
  await go(page, 'caffeine');
  for (let i = 0; i < 3; i++) { await page.keyboard.press('r'); await wait(page, 3500); }
  await page.click('#tourBtn');
  await wait(page, 1500);
  expect(await page.evaluate(() => !!viewer.state.tour), 'tour running');
  await page.keyboard.press('x');
  expect(await page.evaluate(() => !viewer.state.tour), 'any key stops the tour');
});

await test('phone layout', async page => {
  await go(page, 'caffeine');
  await page.tap('#sheetHandle');
  expect(await page.isVisible('#detailsBody'), 'details sheet opens');
  await page.tap('#sheetHandle');
  await page.tap('#libraryToggle');
  expect(await page.isVisible('#libraryList'), 'library drawer opens');
}, { viewport: { width: 430, height: 932 }, mobile: true });

await test('home search ranks formulas and symbols, keeps the chosen suggestion and cancels on Escape', async page => {
  await page.route('**/autocomplete/compound/**', async route => {
    await wait(page, 250);
    await route.fulfill({ json: { dictionary_terms: { compound: ['Extra result'] } } });
  });
  await page.goto(BASE);
  await page.waitForFunction(() => !!window.viewer);
  await page.keyboard.press('/');
  for (const [query, match] of [['Fe', 'Iron'], ['NH₃', 'Ammonia'], ['Z80', 'Computer chip'], ['electron', 'Electron'], ['H₂O', 'Water']]) {
    await page.fill('#search', query);
    expect(await page.textContent('#opt-0 span') === match, `first result for ${query}`);
  }
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => document.querySelector('#results').textContent.includes('Extra result'));
  expect(await page.getAttribute('#search', 'aria-activedescendant') === 'opt-1', 'selection survives live results');
  await page.fill('#search', 'iron');
  await page.keyboard.press('Escape');
  await wait(page, 650);
  expect(!(await page.isVisible('#results')), 'dismissed results stayed closed');
  await page.fill('#search', 'H₂O');
  await page.keyboard.press('Enter');
  expect(await title(page) === 'Water', 'subscript search opens water');
  expect(await page.isVisible('.library-head #search'), 'search follows the user into the viewer');
});

await test('guide can pause, step both ways and stop at the current model', async page => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(BASE);
  await page.click('#startJourney');
  await page.click('#guidePause');
  expect(await page.textContent('#guidePause') === 'Resume', 'paused');
  expect(!await page.evaluate(() => viewer.stage.autoRotate), 'reduced motion starts with spin off');
  for (let step = 2; step <= 7; step++) {
    await page.click('#guideNext');
    await page.waitForFunction(n => document.querySelector('#guideStep').textContent === `${n} of 7`, step);
  }
  expect(await title(page) === 'Planck length', 'last caption matches the view');
  await page.click('#guideBack');
  await page.waitForFunction(() => document.querySelector('#guideStep').textContent === '6 of 7');
  expect(await page.textContent('#guidePause') === 'Resume', 'manual steps preserve pause');
  await page.click('#guidePause');
  await page.click('#captionStop');
  expect(await title(page) === 'Proton' && await page.isVisible('#dock'), 'free exploration resumes on the proton');
});

await test('phone search, drawers and drawing controls', async page => {
  await page.goto(BASE);
  await page.fill('#search', 'caffeine');
  await page.tap('#opt-0');
  await page.waitForFunction(() => viewer.stage.current.kind === 'molecule');
  expect(await page.evaluate(() => {
    const modes = document.querySelector('#modes');
    return modes.scrollWidth <= modes.clientWidth + 1 && modes.getBoundingClientRect().right <= innerWidth;
  }), 'all four styles fit');
  await page.tap('#sheetHandle');
  await page.tap('#libraryToggle');
  expect(!await page.isVisible('#detailsBody'), 'opening library closes details');
  await page.fill('#search', 'water');
  await page.tap('#opt-0');
  expect(!await page.isVisible('#libraryPanel') && await title(page) === 'Water', 'selection dismisses the drawer');
}, { viewport: { width: 360, height: 740 }, mobile: true });

await test('measurements survive style changes and clear on leaving the model', async page => {
  await page.goto(BASE + '#water');
  await page.waitForFunction(() => !!window.viewer);
  await page.evaluate(() => { viewer.stage.toggleSelect(0); viewer.stage.toggleSelect(1); });
  await page.focus('[data-mode=cloud]');
  await page.keyboard.press('ArrowRight');
  expect(await page.evaluate(() => viewer.stage.current.style === 'ball' && viewer.stage.selection.length === 2), 'style and measurement');
  await page.focus('#fitBtn');
  await page.keyboard.press('Enter');
  expect(await levels(page) === 'molecule', 'Enter activates the focused control only');
  await page.keyboard.press('q');
  await page.waitForFunction(() => viewer.stage.current.kind === 'particles');
  expect(!await page.isVisible('#measureCard'), 'no stale measurement');
});

await test('a newer selection cancels a pending PubChem structure', async page => {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route('**/compound/name/delayed/SDF*', async route => {
    await pending;
    await route.fulfill({ status: 404 });
  });
  await go(page, 'water');
  await page.fill('#search', 'delayed');
  const fetching = page.waitForRequest('**/compound/name/delayed/SDF*');
  await page.keyboard.press('Enter');
  await fetching;
  await page.click('[data-key="caffeine"]');
  release();
  await wait(page, 300);
  expect(await title(page) === 'Caffeine', 'kept the newer model');
  expect(!await page.isVisible('#toast.on'), 'no stale progress or error');
});

await test('an element selection supersedes an earlier flight and the breadcrumb restores the table address', async page => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await go(page, 'element-Fe');
  await go(page, 'element-H');
  await page.waitForFunction(() => viewer.stage.current.kind === 'atom' && !viewer.stage.transitioning);
  expect(await title(page) === 'Hydrogen atom', 'latest atom selected');
  await page.keyboard.press('Enter');
  await settled(page);
  expect(await title(page) === 'Hydrogen-1' && !await page.isVisible('[data-dive="neutron"]'), 'no absent neutron choice');
  await page.click('#crumbs button[data-depth="0"]');
  await settled(page);
  expect(await page.evaluate(() => location.hash === '#table'), 'chart address restored');
});

await test('sources follow the model, with no physical measurements on a flat layout', async page => {
  await go(page, 'water');
  await page.click('.evidence summary');
  expect(await page.isVisible('.evidence a[href*="cccbdb.nist.gov"]'), 'experimental water reference');
  await page.evaluate(async () => {
    const { buildModel } = await import('/js/structure.js');
    const { LIBRARY } = await import('/molecules.js');
    viewer.stage.showMolecule(buildModel({ ...LIBRARY[0], key: 'cid-962', flat: true }));
    viewer.stage.toggleSelect(0);
  });
  expect(!await page.isVisible('#measureCard') && !await page.isVisible('#scalebar'), '2D scale suppressed');
  await page.keyboard.press('q');
  await page.waitForFunction(() => document.querySelector('.evidence a[href*="pdg.lbl.gov"]'));
  expect(!await page.isVisible('.evidence a[href*="cccbdb.nist.gov"]'), 'water sources replaced');
});

await test('reference measurements select real atoms and update the model', async page => {
  const examples = [
    ['water', '104.5°'], ['benzene', '120.0°'], ['carbon-dioxide', '180.0°'],
    ['buckminsterfullerene', '1.46 Å'], ['ozone', '116.8°'], ['ammonia', '106.7°'],
    ['methane', '109.5°'], ['oxygen', '1.21 Å'], ['hydrogen-peroxide', '94.8°'],
    ['acetylene', '180.0°'], ['nitrous-oxide', '180.0°'],
  ];
  for (const [key, expected] of examples) {
    await go(page, key);
    await page.click('[data-example]', { timeout: 3000 });
    const values = await page.locator('.mc-row b').allTextContents();
    expect(values.includes(expected), `${key} measured ${values}`);
    expect(await page.evaluate(() => viewer.stage.current.style === 'ball' && !viewer.stage.autoRotate), 'stationary ball and stick');
    if (key === 'buckminsterfullerene') expect(values.includes('1.40 Å'), 'short edge');
  }
});

await test('phone measurement closes details and keeps the model clear', async page => {
  await go(page, 'water');
  await page.click('#sheetHandle');
  await page.click('[data-example]', { timeout: 3000 });
  expect(!await page.isVisible('#details.open') && await page.isVisible('#measureCard'), 'phone measurement');
  const box = await page.locator('#measureCard').boundingBox();
  expect(box.y + box.height < 300, 'measurement should sit above the molecule');
  await page.click('#measureClear');
  expect(await page.isVisible('.specimen') && !await page.isVisible('#measureCard'), 'restore title');
}, { viewport: { width: 390, height: 844 }, mobile: true });

await browser.close();
server.close();
console.log(`\n${results.length - failures - skips} of ${results.length} passed${skips ? `, ${skips} skipped` : ''}${failures ? `, ${failures} failed` : ''}`);
process.exit(failures ? 1 : 0);
