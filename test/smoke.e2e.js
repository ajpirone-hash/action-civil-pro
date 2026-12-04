// End-to-end smoke test: starts the real program, checks it loads with no errors,
// imports a backup, and confirms the data survives a restart.
const { _electron: electron } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
(async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'acp-'));
  const shots = process.env.SHOTS || dataDir; fs.mkdirSync(shots, { recursive: true });
  const launch = () => electron.launch({ args: process.platform === 'linux' ? ['.', '--no-sandbox'] : ['.'], env: { ...process.env, ACP_DATA_DIR: dataDir, ACP_NO_UPDATES: '1' } });
  let app = await launch(), page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if(m.type() === 'error') errors.push(m.text()); });
  await page.waitForLoadState('load'); await page.waitForTimeout(1500);
  await page.setViewportSize({ width: 1400, height: 900 }).catch(()=>{});
  await page.screenshot({ path: path.join(shots, '1-home.png') });
  const info = await page.evaluate(() => ({ title: document.title, jobs: Store.jobs.length, folders: FileLayer && FileLayer.subfolders, rate: Store.settings.laborRates, civil: Store.settings.civil, desk: !!window.desktop }));
  console.log('loaded', JSON.stringify(info));

  // import a backup in the plumbing app's format
  const backup = process.env.BACKUP || path.join(__dirname, 'fixtures', 'sample-backup.json');
  await page.setInputFiles('#fileImport', backup);
  await page.waitForTimeout(1200);
  const after = await page.evaluate(() => ({ jobs: Store.jobs.length, total: Store.jobs.reduce((a, j) => a + (+j.bidTotal || 0), 0) }));
  console.log('after import', JSON.stringify(after));
  await page.screenshot({ path: path.join(shots, '2-imported.png') });
  // open a bid and an awarded job, and Rates & settings, to be sure the main screens draw without errors
  await page.evaluate(() => openJob('j1')); await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(shots, '3-bid.png') });
  await page.evaluate(() => closeJob());
  await page.evaluate(() => openJob('j2')); await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(shots, '4-awarded.png') });
  await page.evaluate(() => closeJob());
  // civil estimate: a calculator adds takeoff lines, the proposal is saved into the job folder on disk
  const root = path.join(dataDir, 'Projects');
  const est = await page.evaluate(async root => {
    Store.settings.rootFolder = root; const j = Store.get('j1'); openJob('j1'); bidTab = 'bt'; renderDrawer();
    CIV.calc = 'ceiling'; CIV.vals.ceiling = {L:60, W:50, tile:'2x4', type:'Vinyl-clad', demo:'Yes'}; renderDrawer();
    document.getElementById('civAdd').click(); await new Promise(r=>setTimeout(r,300));
    const b = bidBuild(j); await Proposal.make(j); await new Promise(r=>setTimeout(r,500));
    $('#pick').classList.remove('open');
    const files = await window.desktop.files.list(root, JobFiles.folder(j));
    return {lines: j.takeoff.length, tiles: (j.takeoff.find(x=>/Ceiling tile/.test(x.item))||{}).qty, total: b.suggested, files: files.map(f=>f.sub+'/'+f.name)};
  }, root);
  console.log('estimate', JSON.stringify(est));
  if(!(est.tiles === 375 && est.files.some(f=>/^01 Estimating & Proposals\/.*Proposal\.docx$/.test(f)))) errors.push('estimate/proposal check failed');
  await page.screenshot({ path: path.join(shots, '6-takeoff.png') });
  await page.evaluate(() => closeJob());
  await page.click('#btnSettings'); await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(shots, '5-settings.png') });
  await app.close();

  app = await launch(); page = await app.firstWindow(); await page.waitForLoadState('load'); await page.waitForTimeout(1000);
  const again = await page.evaluate(() => ({ jobs: Store.jobs.length, total: Store.jobs.reduce((a, j) => a + (+j.bidTotal || 0), 0) }));
  console.log('after restart', JSON.stringify(again));
  await app.close();
  const ok = after.jobs > 0 && again.jobs === after.jobs && Math.abs(again.total - after.total) < 0.01;
  if(errors.length) console.log('page errors:\n' + errors.join('\n'));
  console.log(ok ? 'PASS' : 'FAIL'); process.exit(ok && !errors.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
