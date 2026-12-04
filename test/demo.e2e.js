// Walks through a sample civil bid in the real program and saves screenshots + the files it makes.
//   OUT=folder node test/demo.e2e.js
const { _electron: electron } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
(async () => {
  const out = process.env.OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'demo-')); fs.mkdirSync(out, { recursive: true });
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'acp-')), root = path.join(dataDir, 'Action Civil Projects');
  const app = await electron.launch({ args: process.platform === 'linux' ? ['.', '--no-sandbox'] : ['.'], env: { ...process.env, ACP_DATA_DIR: dataDir, ACP_NO_UPDATES: '1' } });
  const page = await app.firstWindow(); const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.waitForLoadState('load'); await page.waitForTimeout(800);
  await page.setViewportSize({ width: 1440, height: 900 }).catch(()=>{});
  const shot = async (n, sel) => { await page.waitForTimeout(400); if(sel){ const el = await page.$(sel); if(el){ await el.scrollIntoViewIfNeeded(); await page.waitForTimeout(250); } } await page.screenshot({ path: path.join(out, n + '.png') }); };
  await page.evaluate(root => { Store.settings.rootFolder = root; Store.settings.civil = Object.assign({}, Store.settings.civil, {signName:'Sample PM', signTitle:'Project Manager', signEmail:'pm@example.com', signCell:'(770) 555-0123'}); Store.save(); }, root);

  // 1. New bid
  await page.click('#btnNew'); await page.waitForTimeout(400);
  await page.fill('#nName', 'Warehouse Dock Pad & Curb Replacement'); await page.fill('#nSv', 'SV26-1042'); await page.fill('#nLoc', 'Atlanta, GA');
  await shot('1-new-bid');
  await page.click('#njNext'); await page.waitForTimeout(800);
  const id = await page.evaluate(() => openId);

  // 2. Takeoff: slab calculator
  const calc = async (cid, vals) => page.evaluate(([cid, vals]) => { CIV.calc = cid; CIV.vals[cid] = Object.assign({}, vals); bidTab = 'bt'; renderDrawer(); }, [cid, vals]);
  await calc('slab', {L:40, W:24, T:8, mix:'Concrete 4000 psi', wwf:'WWF 6x6-6 ga. 8x20 sheet', vb:'Yes'});
  await shot('2-slab-calculator', '.civcalc');
  await page.click('#civAdd'); await page.waitForTimeout(400);
  // demo of the old pad first
  await calc('demo', {SF:960, T:6, mat:'Concrete', saw:128});
  await page.click('#civAdd'); await page.waitForTimeout(300);
  await calc('curb', {LF:180, H:18, W:6, mix:'Concrete 3000 psi'});
  await page.click('#civAdd'); await page.waitForTimeout(300);
  // prices for the items the item list doesn't price (typed once, remembered next time)
  await page.evaluate(id => { const j = Store.get(id);
    const set = (re, mu, hu) => j.takeoff.filter(x=>re.test(x.item)).forEach(x=>{ x.mu = mu; x.hu = hu; rememberPrice(x); });
    set(/^Sawcut concrete/, 0, 0.05); set(/^Demo & remove concrete/, 0, 0.06); set(/^Debris/, 0, 0); changed(); }, id);
  await shot('3-takeoff-lines', '[data-log="bt"]');

  // 3. Quoted material, labor, equipment, expenses
  await page.evaluate(id => { const j = Store.get(id);
    j.quotes.push({supplier:'Ready Mix Supply', quote:'Q-5521', desc:'Pump truck, 4 hrs', date:today(), amount:1250, use:'Yes'});
    j.estLabor.push({cls:'Supervision', timeType:'Straight Time', hours:40, notes:'Superintendent, 5 days'}); j.proposal = Object.assign(j.proposal||{}, {est:'GC26-812'});
    j.rentals.push({equip:'Bobcat', qty:1, per:'Week', rate:660, dur:1, use:'Yes'}, {equip:'Hydraulic hoe breaker', qty:1, per:'Day', rate:260, dur:2, use:'Yes'}, {equip:'Heavy equipment delivery', qty:1, per:'Trip', rate:500, dur:1, use:'Yes'});
    j.estOther.push({desc:'Project manager trips', notes:'', qty:3, unit:125});
    j.subs.push({company:'Atlanta Saw & Core', trade:'Sawcutting', type:'Outside sub', amount:1800, status:'Selected'});
    bidTab = 'bl'; changed(); }, id);
  await shot('4-labor', '[data-log="bl"]');
  await page.evaluate(() => { bidTab = 'br'; renderDrawer(); });
  await shot('5-equipment', '[data-log="br"]');
  await page.evaluate(id => { const j = Store.get(id); j.bidTotal = Math.round(bidBuild(j).suggested*100)/100; bidTab = 'bt'; changed(); }, id);
  await shot('6-totals', '.btot');

  // 4. Recap Sheet + proposal, saved in the job folder
  const made = await page.evaluate(async id => { const j = Store.get(id); const r = await CivilRecap.fill(j); return {recap: r && r.recapTotal, builder: bidBuild(j).suggested}; }, id);
  await page.evaluate(id => { const j = Store.get(id);
    j.proposal = Object.assign(j.proposal||{}, {est:'GC26-812', attn:'Jordan Ellis', addr:'Southside Distribution LLC\n1450 Industrial Pkwy\nAtlanta, GA 30336', greeting:'Mr. Ellis,',
      summary:'demo and replace the concrete dock pad and 180 linear feet of curb at the shipping entrance',
      scope:'Mobilize labor, equipment, and materials required to complete the civil work.\nSawcut and demo the existing 40\' x 24\' concrete dock pad and dispose of offsite.\nForm and pour a new 8" 4000 psi concrete pad with 6x6 wire mesh over a 6 mil vapor barrier.\nForm and pour 180 linear feet of 6" x 18" concrete curb.\nCure, strip forms and backfill along the new curb.\nClean and remove all debris associated with this project.',
      total: Math.round(bidBuild(j).suggested)}); Store.save(); Proposal.open(j); }, id);
  await shot('7-proposal-form');
  await page.click('#ppMake'); await page.waitForTimeout(1200);
  await page.evaluate(() => $('#pick').classList.remove('open'));
  await page.evaluate(() => renderDrawer()); await page.waitForTimeout(800);
  await shot('8-job-files', '#civFiles');
  const files = await page.evaluate(async id => (await window.desktop.files.list(Store.settings.rootFolder, JobFiles.folder(Store.get(id)))).map(f=>f.path), id);
  for(const f of files) fs.copyFileSync(f, path.join(out, path.basename(f)));
  // 5. Jobs page
  await page.evaluate(() => closeJob()); await shot('9-jobs');
  console.log(JSON.stringify({made, files: files.map(f=>path.basename(f)), errors}, null, 1));
  await app.close(); process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
