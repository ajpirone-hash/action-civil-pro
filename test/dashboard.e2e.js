// Dashboard walkthrough: seeds a few sample jobs, checks every tile has content,
// adds entries through the forms, searches projects + words inside documents.
//   OUT=folder node test/dashboard.e2e.js
const { _electron: electron } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const assert = (c, m) => { if(!c) throw new Error('FAIL: ' + m); };
(async () => {
  const out = process.env.OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'dash-')); fs.mkdirSync(out, { recursive: true });
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'acp-')), root = path.join(dataDir, 'Action Civil Projects');
  const app = await electron.launch({ args: process.platform === 'linux' ? ['.', '--no-sandbox'] : ['.'], env: { ...process.env, ACP_DATA_DIR: dataDir, ACP_NO_UPDATES: '1' } });
  const page = await app.firstWindow(); const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.waitForSelector('#btnNew');
  await app.evaluate(({ BrowserWindow }) => { const b = BrowserWindow.getAllWindows()[0]; b.unmaximize(); b.setBounds({ x: 0, y: 0, width: 1600, height: 1000 }); });
  await page.setViewportSize({ width: 1600, height: 1000 }).catch(()=>{});
  const shot = async (n, sel) => { await page.waitForTimeout(350); if(sel){ const el = await page.$(sel); if(el){ await el.scrollIntoViewIfNeeded(); await page.waitForTimeout(200); } } await page.screenshot({ path: path.join(out, n + '.png') }); };

  // home screen is the dashboard
  assert(await page.evaluate(() => document.body.classList.contains('dashon')), 'dashboard is the home screen');
  await shot('d0-empty');

  // seed sample jobs (dates relative to today)
  await page.evaluate(root => {
    const iso = n => { const d = new Date(); d.setDate(d.getDate() + n); return new Date(d - d.getTimezoneOffset()*6e4).toISOString().slice(0,10); };
    Store.settings.rootFolder = root;
    Store.settings.employees = [{name:'Mike Ross', trade:'Carpenter Foreman'}, {name:'Luis Ortega', trade:'Cement Mason'}, {name:'Dee Walker', trade:'Laborer'}, {name:'Sam Patel', trade:'Operator'}];
    const J = (o) => normalizeJob(Object.assign({id:'job-' + Math.random().toString(36).slice(2), estStatus:'In Progress', startDate:iso(-10)}, o));
    const a = J({sv:'SV26-1042', name:'Warehouse Dock Pad & Curb Replacement', bidStatus:'Awarded', bidTotal:47571, awardDate:iso(-6), workStart:iso(3), workEnd:iso(12),
      rentals:[{equip:'Bobcat', per:'Week', rate:660, dur:1, qty:1, use:'Yes'}],
      subs:[{company:'Atlanta Saw & Core', trade:'Sawcutting', type:'Outside sub', amount:1800, status:'Selected'}],
      crew:[{emp:'Mike Ross', from:iso(3), to:iso(7)}, {emp:'Luis Ortega', from:iso(4), to:iso(7)}, {emp:'Dee Walker', from:iso(3), to:iso(5)}],
      orders:[{item:'Concrete 4000 psi', qty:'27 CY', supplier:'Ready Mix Supply', needBy:iso(5), status:'Ordered', eta:iso(5), po:'P-2231'}, {item:'WWF 6x6-6 ga. sheets', qty:'7', supplier:'Builders Supply', needBy:iso(4), status:'To order'}, {item:'Form lumber 2x10', qty:'40 pcs', supplier:'Builders Supply', status:'Delivered', eta:iso(-1)}],
      onRent:[{equip:'Bobcat', vendor:'Sunbelt Rentals', from:iso(3), to:iso(8), status:'Booked'}],
      siteWalks:[{date:iso(-5), time:'09:00', who:'Mike Ross', done:true}],
      tasks:[{text:'Send the safety plan to the GC', due:iso(1)}, {text:'Confirm pump truck time', due:iso(4)}], ready:{permit:true},
      proposal:{est:'GC26-812', made:true}});
    const b = J({sv:'SV26-1051', name:'Mixing Room Epoxy Floor', bidStatus:'Awarded', bidTotal:38450, workStart:iso(-2), workEnd:iso(9),
      crew:[{emp:'Sam Patel', from:iso(-2), to:iso(2)}, {emp:'Dee Walker', from:iso(6), to:iso(8)}],
      orders:[{item:'Epoxy coating kit', qty:'12', supplier:'Coatings Direct', needBy:iso(-1), status:'Ordered', eta:iso(-1), po:'P-2219'}],
      onRent:[{equip:'Scissor lift 26\'', vendor:'United Rentals', from:iso(-2), to:iso(1), status:'On rent'}, {equip:'Trash hopper 2 yd', vendor:'United Rentals', from:iso(-2), to:iso(9), status:'On rent'}],
      subs:[{company:'Southeast Shot Blasting', trade:'Floor prep', type:'Outside sub', amount:0, status:'Invited', due:iso(2)}], tasks:[{text:'Get the plant shutdown dates in writing', due:iso(-1)}]});
    const c = J({sv:'SV26-1060', name:'Packaging Line Ceiling Grid / Tile Replacement', bidStatus:'Bid Sent', sentDate:iso(-4), bidTotal:63210, proposal:{est:'GC26-830', made:true}});
    const d = J({sv:'SV26-1066', name:'Loading Dock Bollards', bidStatus:'Estimating', bidTotal:12880,
      siteWalks:[{date:iso(1), time:'08:30', who:'Mike Ross', notes:'Meet plant engineer at gate 3'}],
      subs:[{company:'Metro Core Drilling', trade:'Core drilling', type:'Outside sub', amount:0, status:'Invited', due:iso(3), contact:'Tara', phone:'(404) 555-0142'}]});
    const e = J({sv:'SV26-1071', name:'Office Partition Walls - Building C', bidStatus:'Estimating', bidTotal:0,
      siteWalks:[{date:iso(6), time:'13:00', who:'Sample PM'}]});
    Store.jobs.push(a, b, c, d, e); Store.settings.tasks = [{text:'Renew the concrete supplier credit account', due:iso(9)}];
    Store.save(); render();
  }, root);
  // a proposal file inside a job folder, to find words inside it
  await page.evaluate(async () => { const j = Store.jobs.find(x => x.sv === 'SV26-1060');
    j.proposal = Object.assign(j.proposal || {}, {est:'GC26-830', attn:'Plant Engineer', addr:'Southside Foods Plant\n100 Example Pkwy\nAtlanta, GA 30336', greeting:'Hello,', summary:'demo and replace the packaging line ceiling grid and tile', scope:'Remove the existing ceiling grid and tile.\nInstall new washable vinyl-faced ceiling tile in a new grid.', total:63210});
    await Proposal.make(j); const pk = document.getElementById('pick'); if(pk) pk.classList.remove('open'); });
  await page.evaluate(() => Dash.show()); await page.waitForTimeout(500);

  const tiles = await page.$$eval('.dt', T => T.map(t => ({ id: t.id, n: (t.querySelector('.dn')||{}).textContent || '', empty: !!t.querySelector('.dempty') })));
  console.log('tiles', JSON.stringify(tiles));
  tiles.forEach(t => assert(!t.empty, t.id + ' has content'));
  await shot('d1-dashboard');
  await page.evaluate(() => window.scrollTo(0, 99999)); await shot('d2-dashboard-lower');
  await page.evaluate(() => window.scrollTo(0, 0));

  // search: a project by customer word, and a document by a word only inside the proposal
  await page.fill('#dashQ', 'mixing'); await page.waitForTimeout(1200);
  const r1 = await page.$$eval('#dashRes .drow', R => R.map(r => r.textContent.replace(/\s+/g, ' ').trim()));
  console.log('search mixing', JSON.stringify(r1));
  assert(r1.some(x => /Mixing Room Epoxy/.test(x)), 'project found by name');
  await shot('d3-search-projects');
  await page.fill('#dashQ', 'washable vinyl'); await page.waitForTimeout(1500);
  const r2 = await page.$$eval('#dashRes .drow.doc', R => R.map(r => r.textContent.replace(/\s+/g, ' ').trim()));
  console.log('search inside docs', JSON.stringify(r2));
  assert(r2.some(x => /Proposal\.docx/.test(x)), 'document found by a word inside it');
  await shot('d4-search-documents');
  await page.press('#dashQ', 'Escape');

  // add a site walk through the form
  await page.click('#dt-up [data-add="walk"]'); await page.waitForTimeout(300);
  await page.selectOption('#dfJob', { label: /Office Partition/ }).catch(async()=>{ const v = await page.$$eval('#dfJob option', O => O.find(o => /Office Partition/.test(o.textContent)).value); await page.selectOption('#dfJob', v); });
  await page.fill('[data-k="date"]', await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 2); return new Date(d - d.getTimezoneOffset()*6e4).toISOString().slice(0,10); }));
  await page.fill('[data-k="time"]', '10:30'); await page.fill('[data-k="who"]', 'Luis Ortega');
  await shot('d5-add-site-walk');
  await page.click('#dfOk'); await page.waitForTimeout(400);
  const walks = await page.evaluate(() => Store.jobs.find(j => /Office Partition/.test(j.name)).siteWalks.length);
  assert(walks === 2, 'site walk added');
  // mark the WWF ordered from the tile
  await page.click('#dt-ord [data-ordered]'); await page.waitForTimeout(300); await page.fill('[data-k="eta"]', await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 4); return new Date(d - d.getTimezoneOffset()*6e4).toISOString().slice(0,10); }));
  await page.click('#dfOk'); await page.waitForTimeout(300);
  // schedule someone by clicking an empty cell
  await page.click('#dt-sch td[data-cell^="3|"] .free'); await page.waitForTimeout(300);
  const v = await page.$$eval('#dfJob option', O => O.find(o => /Mixing Room/.test(o.textContent)).value); await page.selectOption('#dfJob', v);
  await page.click('#dfOk'); await page.waitForTimeout(300);
  await shot('d6-schedule', '#dt-sch');
  // job-ready: tick permits on the epoxy job
  await page.click('#dt-ready [data-ready$="|permit|1|"] >> nth=1').catch(()=>{});
  await shot('d7-job-ready', '#dt-ready');

  // job drawer card
  await page.click('#dt-act tr.click'); await page.waitForTimeout(700);
  await shot('d8-job-tracking', '#dashJobCard');
  await page.evaluate(() => closeJob());

  // restart: everything kept
  const before = await page.evaluate(() => JSON.stringify(Store.jobs.map(j => [j.siteWalks.length, j.crew.length, j.orders.map(o => o.status), j.onRent.length, j.tasks.length])));
  await app.close();
  const app2 = await electron.launch({ args: process.platform === 'linux' ? ['.', '--no-sandbox'] : ['.'], env: { ...process.env, ACP_DATA_DIR: dataDir, ACP_NO_UPDATES: '1' } });
  const p2 = await app2.firstWindow(); await p2.waitForSelector('#dashPage .dt');
  const after = await p2.evaluate(() => JSON.stringify(Store.jobs.map(j => [j.siteWalks.length, j.crew.length, j.orders.map(o => o.status), j.onRent.length, j.tasks.length])));
  assert(before === after, 'data kept after restart');
  await app2.close();
  console.log(JSON.stringify({ errors }));
  if(errors.length) throw new Error('page errors: ' + errors.join('; '));
  console.log('PASS');
})().catch(e => { console.error(e); process.exit(1); });
