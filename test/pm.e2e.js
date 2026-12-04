// Project Management page (sidebar): header facts, customer & contacts, site walk with
// pictures saved to 04 Drawings & Photos, change orders, daily reports, punch list,
// always-visible notes, and the automatic history. Data must survive a restart.
//   OUT=folder node test/pm.e2e.js
const { _electron: electron } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const assert = (c, m) => { if(!c) throw new Error('FAIL: ' + m); };
(async () => {
  const out = process.env.OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'pm-')); fs.mkdirSync(out, { recursive: true });
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'acp-')), root = path.join(dataDir, 'Action Civil Projects');
  const launch = () => electron.launch({ args: process.platform === 'linux' ? ['.', '--no-sandbox'] : ['.'], env: { ...process.env, ACP_DATA_DIR: dataDir, ACP_NO_UPDATES: '1' } });
  let app = await launch(); let page = await app.firstWindow(); const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.waitForSelector('#btnNew');
  await app.evaluate(({ BrowserWindow }) => { const b = BrowserWindow.getAllWindows()[0]; b.unmaximize(); b.setBounds({ x: 0, y: 0, width: 1600, height: 1000 }); });
  const shot = async (n, sel) => { await page.waitForTimeout(400); if(sel){ const el = await page.$(sel); if(el){ await el.scrollIntoViewIfNeeded(); await page.waitForTimeout(200); } } await page.screenshot({ path: path.join(out, n + '.png') }); };
  const iso = n => { const d = new Date(); d.setDate(d.getDate() + n); return new Date(d - d.getTimezoneOffset()*6e4).toISOString().slice(0,10); };

  const id = await page.evaluate(([root, s, e]) => {
    Store.settings.rootFolder = root; Store.settings.civil = Object.assign({}, Store.settings.civil, {signName:'Sample PM'});
    Store.settings.employees = [{name:'Mike Ross', trade:'Carpenter Foreman'}, {name:'Luis Ortega', trade:'Cement Mason'}];
    const j = normalizeJob({id:'job-pm1', sv:'SV26-1042', name:'Warehouse Dock Pad & Curb Replacement', bidStatus:'Awarded', bidTotal:47571.16, awardDate:s, startDate:s, recapLocation:'Atlanta, GA',
      proposal:{est:'GC26-812', attn:'Jordan Ellis', addr:'Southside Distribution LLC\n1450 Industrial Pkwy\nAtlanta, GA 30336', scope:'Sawcut and demo the existing 40\' x 24\' concrete dock pad.\nForm and pour a new 8" 4000 psi pad with wire mesh.\nForm and pour 180 LF of 6" x 18" curb.'},
      crew:[{emp:'Mike Ross', from:s, to:e}, {emp:'Luis Ortega', from:s, to:e}]});
    Store.jobs.push(j); Store.save(); render(); return j.id; }, [root, iso(0), iso(4)]);
  // not in the job window
  await page.evaluate(id => openJob(id), id); await page.waitForTimeout(500);
  assert(!(await page.$('#drawer #pxCard')) && !(await page.$('#drawer #pxNotes')), 'job window has no project management card');
  await page.evaluate(() => closeJob());
  // the Project Management page, from the sidebar, then pick the job
  await page.click('#btnPM'); await page.waitForTimeout(400);
  await shot('p0-project-management-list');
  await page.click('[data-pmjob="' + id + '"]'); await page.waitForTimeout(600);
  assert(await page.$('#pmPage #pxCard'), 'project card shows on the Project Management page');
  assert(await page.$('#pxNotes'), 'notes bar shows');
  const cust = await page.textContent('#pxCard .pxhead');
  assert(/Southside Distribution/.test(cust) && /GC26-812/.test(cust) && /Jordan Ellis/.test(cust), 'customer and estimate # come from the proposal');

  // project manager, dates, status
  await page.click('[data-pxedit="pm"]'); await page.fill('#pmxModal [data-k="projectManager"]', 'Sample PM'); await page.click('#pxOk');
  await page.click('[data-pxedit="dates"] >> nth=0'); await page.fill('#pmxModal [data-k="workStart"]', iso(0)); await page.fill('#pmxModal [data-k="workEnd"]', iso(9)); await page.click('#pxOk');
  await page.selectOption('#pxPhase', 'Mobilizing');
  await page.click('[data-pxadd="contact"]'); await page.fill('#pmxModal [data-k="name"]', 'Dana Price'); await page.fill('#pmxModal [data-k="role"]', 'Plant engineer'); await page.fill('#pmxModal [data-k="phone"]', '(404) 555-0188'); await page.click('#pxOk');
  await page.fill('#pxNotesT', 'Gate 3 code 4512. Dock closed to trucks 6-9 AM. Call Dana before cutting.'); await page.press('#pxNotesT', 'Tab');
  await page.waitForTimeout(300);
  await shot('p1-project-overview', '#pxCard');

  // site walk with two pictures
  await page.click('[data-pxtab="walks"]'); await page.waitForTimeout(300);
  await page.click('[data-pxadd="walk"]'); await page.fill('#pmxModal [data-k="time"]', '09:00'); await page.check('#pmxModal [data-k="done"]');
  await page.fill('#pmxModal [data-k="notes"]', 'Existing pad is cracked through at the dock leveler. Rebar exposed at NE corner.\nTrucks can stage in the east lot. Power at the dock: 480V only, bring a generator.');
  await page.click('#pxOk'); await page.waitForTimeout(300);
  await page.setInputFiles('[data-wphoto="0"]', [path.join(__dirname, 'fixtures', 'site-walk-1.jpg'), path.join(__dirname, 'fixtures', 'site-walk-2.jpg')]);
  await page.waitForTimeout(1500);
  const photos = fs.readdirSync(path.join(root, 'SV26-1042 - Warehouse Dock Pad & Curb Replacement', '04 Drawings & Photos', 'Site walk ' + iso(0)));
  assert(photos.length === 2, 'two pictures saved in 04 Drawings & Photos/Site walk <date>');
  await page.waitForSelector('.pxthumb img[src^="data:"]');
  await shot('p2-site-walk', '#pxCard');

  // change orders
  await page.click('[data-pxtab="co"]'); await page.waitForTimeout(300);
  await page.click('[data-pxadd="co"]'); await page.fill('#pmxModal [data-k="desc"]', 'Extra 20 LF of curb at the trash enclosure'); await page.selectOption('#pmxModal [data-k="status"]', 'Approved'); await page.fill('#pmxModal [data-k="amount"]', '2350'); await page.click('#pxOk');
  await page.click('[data-pxadd="co"]'); await page.fill('#pmxModal [data-k="desc"]', 'Replace damaged bollard at dock 4'); await page.fill('#pmxModal [data-k="amount"]', '1180'); await page.click('#pxOk');
  await shot('p3-change-orders', '#pxCard');

  // daily report (crew comes from the schedule)
  await page.click('[data-pxtab="daily"]'); await page.waitForTimeout(300);
  await page.click('[data-pxadd="daily"]');
  const crew = await page.inputValue('#pmxModal [data-k="crew"]');
  assert(/Mike Ross/.test(crew) && /Luis Ortega/.test(crew), 'crew filled in from the schedule');
  await page.fill('#pmxModal [data-k="weather"]', 'Sunny, 58°F'); await page.fill('#pmxModal [data-k="work"]', 'Sawcut the pad perimeter (128 LF). Started demo with the Bobcat and hoe breaker; about half the pad is out.');
  await page.fill('#pmxModal [data-k="materials"]', 'Form lumber delivered 9:30 AM.'); await page.fill('#pmxModal [data-k="equipment"]', 'Bobcat, hoe breaker, 185 CFM compressor');
  await page.fill('#pmxModal [data-k="issues"]', 'Lost 1 hour waiting for the dock to clear.'); await page.click('#pxOk'); await page.waitForTimeout(300);
  await shot('p4-daily-report', '#pxCard');

  // punch list
  await page.click('[data-pxtab="punch"]'); await page.waitForTimeout(300);
  for(const [it, loc, who] of [['Patch spall at curb joint','NE corner','Luis Ortega'],['Seal sawcut joints','Dock pad','Mike Ross'],['Touch-up paint on bollards','Dock 2-4','Mike Ross']]){
    await page.fill('#pxPItem', it); await page.fill('#pxPLoc', loc); await page.fill('#pxPWho', who); await page.click('#pxPAdd'); await page.waitForTimeout(250); }
  await page.check('[data-pdone="1"]'); await page.waitForTimeout(300);
  await shot('p5-punch-list', '#pxCard');

  // history
  await page.click('[data-pxtab="hist"]'); await page.waitForTimeout(300);
  const hist = await page.$$eval('.pxhist li', L => L.map(l => l.textContent));
  console.log('history', hist.length, JSON.stringify(hist));
  assert(hist.some(h => /Project status: blank → Mobilizing/.test(h)) && hist.some(h => /Punch item Seal sawcut joints: done/.test(h)) && hist.some(h => /2 pictures added/.test(h)), 'history logs changes');
  await shot('p6-history', '#pxCard');

  // notes stay visible after scrolling to the bottom of the job window
  await page.click('[data-pxtab="bill"]'); await page.waitForTimeout(400);
  assert(await page.$('#pmPage [data-pmstart], #pmPage [data-pmtab]'), 'billing still there under Billing');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(300);
  const vis = await page.evaluate(() => { const r = document.querySelector('#pxNotes').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.height > 0; });
  assert(vis, 'notes visible after scrolling');
  await shot('p7-notes-stay-visible');

  const before = await page.evaluate(id => { const j = Store.get(id); return JSON.stringify([j.customer, j.contacts.length, j.projectManager, j.phase, j.siteWalks[0].photos.length, j.changeOrders.length, j.daily.length, j.punch.length, j.notes]); }, id);
  await app.close();
  app = await launch(); page = await app.firstWindow(); await page.waitForSelector('#btnNew');
  const after = await page.evaluate(id => { const j = Store.get(id); return JSON.stringify([j.customer, j.contacts.length, j.projectManager, j.phase, j.siteWalks[0].photos.length, j.changeOrders.length, j.daily.length, j.punch.length, j.notes]); }, id);
  assert(before === after, 'project data kept after restart');
  await app.close();
  if(errors.length) throw new Error('page errors: ' + errors.join('; '));
  console.log('PASS');
})().catch(e => { console.error(e); process.exit(1); });
