// Records a captioned video of a sample civil bid in the real program.
//   OUT=folder xvfb-run -s "-screen 0 1440x900x24" node scripts/record-demo.js
const { _electron: electron } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const W = 1440, H = 900;
(async () => {
  const out = process.env.OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'vid-')); fs.mkdirSync(out, { recursive: true });
  const vdir = fs.mkdtempSync(path.join(os.tmpdir(), 'raw-'));
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'acp-')), root = path.join(dataDir, 'Action Civil Projects');
  const app = await electron.launch({ args: process.platform === 'linux' ? ['.', '--no-sandbox'] : ['.'],
    env: { ...process.env, ACP_DATA_DIR: dataDir, ACP_NO_UPDATES: '1' } });
  const page = await app.firstWindow(); const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.waitForSelector('#btnNew', { timeout: 60000 });
  await app.evaluate(({ BrowserWindow }, [w, h]) => { const b = BrowserWindow.getAllWindows()[0]; b.unmaximize(); b.setBounds({ x: 0, y: 0, width: w, height: h }); }, [W, H]);
  await page.setViewportSize({ width: W, height: H }).catch(()=>{});
  // screen capture of the virtual display (run under Xvfb at WxH)
  const raw = path.join(vdir, 'raw.mp4');
  const rec = cp.spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'x11grab', '-framerate', '25', '-video_size', `${W}x${H}`, '-draw_mouse', '0', '-i', process.env.DISPLAY, '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '0', raw], { stdio: ['pipe', 'ignore', 'inherit'] });
  await new Promise(r => setTimeout(r, 1200));
  const wait = ms => page.waitForTimeout(ms);
  // caption bar + pointer, kept outside the app's own DOM so re-renders leave them alone
  await page.evaluate(() => {
    const s = document.createElement('style'); s.textContent = `
      #vCap{pointer-events:none;position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:99999;background:rgba(14,23,42,.92);color:#fff;
        font:600 20px Inter,Arial,sans-serif;padding:12px 22px;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.35);max-width:1100px;text-align:center;transition:opacity .3s}
      #vCap small{display:block;font-weight:400;font-size:15px;opacity:.8;margin-top:4px}
      #vPtr{position:fixed;left:0;top:0;width:22px;height:22px;z-index:100000;pointer-events:none;transition:transform .6s cubic-bezier(.4,0,.2,1)}
      #vPtr.click::after{content:'';position:absolute;left:-9px;top:-9px;width:40px;height:40px;border-radius:50%;background:rgba(234,179,8,.45);animation:vp .5s}
      @keyframes vp{from{transform:scale(.3)}to{transform:scale(1);opacity:0}}
      #vView{position:fixed;inset:0;z-index:99990;background:#525659;display:none;flex-direction:column;align-items:center}
      #vView .bar{width:100%;background:#2b2b2b;color:#eee;font:14px Inter,Arial;padding:10px 16px;box-sizing:border-box}
      #vView .pg{flex:1;overflow:auto;width:100%;text-align:center;padding:20px 0}
      #vView img{width:1000px;box-shadow:0 4px 20px rgba(0,0,0,.5);background:#fff}`;
    document.head.appendChild(s);
    const c = document.createElement('div'); c.id = 'vCap'; c.style.opacity = 0; document.documentElement.appendChild(c);
    const p = document.createElement('div'); p.id = 'vPtr';
    p.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M3 2l7 19 2.5-7.5L20 11z" fill="#111" stroke="#fff" stroke-width="1.5"/></svg>';
    p.style.transform = 'translate(720px,450px)'; document.documentElement.appendChild(p);
    const v = document.createElement('div'); v.id = 'vView'; v.innerHTML = '<div class="bar"></div><div class="pg"></div>'; document.documentElement.appendChild(v);
  });
  const cap = async (t, sub, ms = 2600) => { await page.evaluate(([t, s]) => { const c = document.getElementById('vCap'); c.innerHTML = t + (s ? `<small>${s}</small>` : ''); c.style.opacity = 1; }, [t, sub || '']); await wait(ms); };
  const point = async sel => { const b = await page.locator(sel).first().boundingBox(); if(!b) return;
    await page.evaluate(([x, y]) => { document.getElementById('vPtr').style.transform = `translate(${x}px,${y}px)`; }, [b.x + Math.min(b.width/2, 60), b.y + b.height/2]); await wait(750); };
  const tap = async sel => { await page.locator(sel).first().scrollIntoViewIfNeeded(); await point(sel);
    await page.evaluate(() => { const p = document.getElementById('vPtr'); p.classList.remove('click'); void p.offsetWidth; p.classList.add('click'); }); await page.click(sel); await wait(700); };
  const type = async (sel, text) => { await point(sel); await page.click(sel, { clickCount: 3 }); await page.type(sel, String(text), { delay: 55 }); await wait(250); };
  const field = async (k, val) => { const s = `[data-cv="${k}"]`; await page.locator(s).scrollIntoViewIfNeeded(); await point(s);
    await page.fill(s, ''); await page.type(s, String(val), { delay: 70 }); await page.dispatchEvent(s, 'change'); await wait(500); };
  const choose = async (sel, val) => { await point(sel); await page.selectOption(sel, val); await wait(700); };
  const tab = async k => tap(`[data-btab="${k}"]`);

  await page.evaluate(root => { Store.settings.rootFolder = root; Store.settings.civil = Object.assign({}, Store.settings.civil, {signName:'Sample PM', signTitle:'Project Manager', signEmail:'pm@example.com', signCell:'(770) 555-0123'}); Store.save(); }, root);
  await wait(800);
  await cap('Action Civil PRO · sample bid walkthrough', 'Trial 4 · a made-up job, start to finish', 3200);

  // 1. New bid
  await cap('1. Start a new bid', null, 1400);
  await tap('#btnNew');
  await type('#nName', 'Warehouse Dock Pad & Curb Replacement'); await type('#nSv', 'SV26-1042'); await type('#nLoc', 'Atlanta, GA');
  await wait(600); await tap('#njNext'); await wait(800);
  const id = await page.evaluate(() => openId);

  // 2. Takeoff calculators
  await tab('bt');
  await cap('2. Takeoff calculators', 'Slab: 40 x 24 ft, 8 in thick, 4000 psi, wire mesh, vapor barrier', 1600);
  await choose('#civCalc', 'slab');
  await field('L', 40); await field('W', 24); await field('T', 8);
  await choose('[data-cv="wwf"]', 'WWF 6x6-6 ga. 8x20 sheet'); await choose('[data-cv="vb"]', 'Yes');
  await page.locator('.civprev').scrollIntoViewIfNeeded(); await point('.civprev');
  await cap('Quantities come out with 10% waste included', 'Concrete, mesh, vapor barrier, forms and labor hours', 3000);
  await tap('#civAdd');
  await cap('Demo the old pad: 960 SF, 6 in thick', null, 1200);
  await choose('#civCalc', 'demo'); await field('SF', 960); await field('T', 6); await field('saw', 128);
  await tap('#civAdd');
  await cap('Curb: 180 LF, 6 x 18 in', null, 1200);
  await choose('#civCalc', 'curb'); await field('LF', 180); await field('H', 18); await field('W', 6);
  await tap('#civAdd');
  await page.evaluate(id => { const j = Store.get(id);
    const set = (re, mu, hu) => j.takeoff.filter(x=>re.test(x.item)).forEach(x=>{ x.mu = mu; x.hu = hu; rememberPrice(x); });
    set(/^Sawcut concrete/, 0, 0.05); set(/^Demo & remove concrete/, 0, 0.06); set(/^Debris/, 0, 0); changed(); }, id);
  await page.locator('[data-log="bt"]').scrollIntoViewIfNeeded().catch(()=>{});
  await cap('Every line lands in the takeoff', 'Prices you change here are remembered for the next bid', 3200);

  // 3. Quoted material + labor
  await page.evaluate(id => { const j = Store.get(id);
    j.quotes.push({supplier:'Ready Mix Supply', quote:'Q-5521', desc:'Pump truck, 4 hrs', date:today(), amount:1250, use:'Yes'}); changed(); }, id);
  await tab('bq');
  await cap('3. Supplier quotes', 'Pump truck quote, $1,250', 2600);
  await page.evaluate(id => { const j = Store.get(id); j.estLabor.push({cls:'Supervision', timeType:'Straight Time', hours:40, notes:'Superintendent, 5 days'}); changed(); }, id);
  await tab('bl');
  await cap('4. Labor', '40 hours of supervision. Crew hours come from the takeoff lines', 3000);

  // 4. Equipment from the list
  await tab('br');
  await cap('5. Equipment from your Recap Sheet rates', 'Bobcat for a week, hoe breaker for 2 days, heavy delivery', 1800);
  const eq = async (name, per, dur) => { await choose('#eqName', name); const o = await page.$$eval('#eqPer option', (os, per) => (os.find(x => x.textContent.startsWith(per)) || os[0]).value, per); await choose('#eqPer', o);
    await type('#eqDur', dur); await tap('#eqAdd'); };
  await eq('Bobcat', 'Week', 1); await eq('Hydraulic hoe breaker', 'Day', 2); await eq('Heavy equipment delivery', 'Trip', 1);
  await cap('Rates fill in from the equipment list', null, 2200);

  // 5. Expenses + subs
  await page.evaluate(id => { const j = Store.get(id); j.estOther.push({desc:'Project manager trips', notes:'', qty:3, unit:125}); changed(); }, id);
  await tab('bo'); await cap('6. Job expenses', 'PM trips: 3 x $125', 2400);
  await page.evaluate(id => { const j = Store.get(id); j.subs.push({company:'Atlanta Saw & Core', trade:'Sawcutting', type:'Outside sub', amount:1800, status:'Selected'}); changed(); }, id);
  await tab('bs'); await cap('7. Subcontractors', 'Atlanta Saw & Core, $1,800 (outside sub, gets O&P)', 2600);

  // 6. Totals
  await page.evaluate(id => { const j = Store.get(id); j.proposal = Object.assign(j.proposal||{}, {est:'GC26-812'}); changed(); }, id);
  await page.locator('.btot').scrollIntoViewIfNeeded(); await point('.btot');
  await cap('8. Totals, the Recap Sheet way', 'Material + 8% tax, labor, expenses, equipment, subs, 20% O&P', 3800);
  await tap('#useBid').catch(()=>{});
  await wait(600);

  // 7. Recap Sheet
  await page.locator('#civRecapFill').scrollIntoViewIfNeeded().catch(()=>{});
  await cap('9. Make the Recap Sheet', 'Fills your own Recap Sheet template and saves it to the job folder', 1600);
  await tap('#civRecapFill'); await wait(1800);
  await page.evaluate(() => { const p = document.getElementById('pick'); if(p) p.classList.remove('open'); });

  // 8. Proposal
  await page.evaluate(id => { const j = Store.get(id);
    j.proposal = Object.assign(j.proposal||{}, {est:'GC26-812', attn:'Jordan Ellis', addr:'Southside Distribution LLC\n1450 Industrial Pkwy\nAtlanta, GA 30336', greeting:'Mr. Ellis,',
      summary:'demo and replace the concrete dock pad and 180 linear feet of curb at the shipping entrance',
      scope:'Mobilize labor, equipment, and materials required to complete the civil work.\nSawcut and demo the existing 40\' x 24\' concrete dock pad and dispose of offsite.\nForm and pour a new 8" 4000 psi concrete pad with 6x6 wire mesh over a 6 mil vapor barrier.\nForm and pour 180 linear feet of 6" x 18" concrete curb.\nCure, strip forms and backfill along the new curb.\nClean and remove all debris associated with this project.',
      total: Math.round(bidBuild(j).suggested)}); Store.save(); }, id);
  await tap('#propBtn');
  await cap('10. Proposal', 'Customer, address, scope lines and total. Clarifications and terms come from your template', 3800);
  await tap('#ppMake'); await wait(1500);
  await page.evaluate(() => { const p = document.getElementById('pick'); if(p) p.classList.remove('open'); renderDrawer(); }); await wait(600);
  await page.locator('#civFiles').scrollIntoViewIfNeeded(); await point('#civFiles');
  await cap('11. Both files are in the job folder', '01 Estimating & Proposals. Nothing is ever overwritten', 3600);

  // 9. Open the files (rendered pages of the real files the run just made)
  const files = await page.evaluate(async id => (await window.desktop.files.list(Store.settings.rootFolder, JobFiles.folder(Store.get(id)))).map(f=>f.path), id);
  const rdir = fs.mkdtempSync(path.join(os.tmpdir(), 'rend-'));
  const shots = [];
  for(const f of files.filter(f=>/\.(docx|xlsx)$/i.test(f)).sort((a,b)=>/docx$/.test(a)?-1:1)){
    fs.copyFileSync(f, path.join(out, path.basename(f)));
    cp.execFileSync('soffice', ['--headless', '--convert-to', 'pdf', '--outdir', rdir, f], { stdio: 'ignore' });
    const pdf = path.join(rdir, path.basename(f).replace(/\.\w+$/, '.pdf'));
    let pg = 1;
    if(/xlsx$/i.test(f)){ const n = +(/Pages:\s+(\d+)/.exec(cp.execFileSync('pdfinfo', [pdf]).toString())||[0,1])[1];
      for(let i=1;i<=n;i++){ const t = cp.execFileSync('pdftotext', ['-f', String(i), '-l', String(i), pdf, '-']).toString(); if(/TOTAL BID/i.test(t)){ pg = i; break; } } }
    const base = path.join(rdir, 'p' + shots.length);
    cp.execFileSync('pdftoppm', ['-png', '-r', '150', '-f', String(pg), '-l', String(pg), '-singlefile', pdf, base]);
    shots.push({ name: path.basename(f), b64: fs.readFileSync(base + '.png').toString('base64') });
  }
  for(const s of shots){
    await page.evaluate(s => { const v = document.getElementById('vView'); v.querySelector('.bar').textContent = s.name; v.querySelector('.pg').innerHTML = `<img src="data:image/png;base64,${s.b64}">`; v.style.display = 'flex'; v.querySelector('.pg').scrollTop = 0; document.getElementById('vPtr').style.display = 'none'; }, s);
    await cap(/docx$/.test(s.name) ? '12. The proposal it made' : '13. The Recap Sheet it made', s.name, 2500);
    await page.evaluate(() => { const g = document.querySelector('#vView .pg'); const step = () => { if(g.scrollTop + g.clientHeight < g.scrollHeight) { g.scrollTop += 3; requestAnimationFrame(step); } }; step(); });
    await wait(6000);
  }
  await page.evaluate(() => { document.getElementById('vView').style.display = 'none'; document.getElementById('vPtr').style.display = ''; });
  const tot = await page.evaluate(id => bidBuild(Store.get(id)).suggested, id);
  await page.evaluate(() => closeJob()); await wait(600);
  await cap('Done', `Total bid $${tot.toLocaleString('en-US',{minimumFractionDigits:2, maximumFractionDigits:2})}, same as the Recap Sheet's TOTAL BID`, 3800);

  rec.stdin.write('q'); await new Promise(r => rec.on('exit', r));
  await app.close();
  const mp4 = path.join(out, process.env.NAME || 'Action Civil PRO - sample bid walkthrough.mp4');
  cp.execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-preset', 'medium', '-movflags', '+faststart', mp4]);
  console.log(JSON.stringify({ mp4, files: files.map(f=>path.basename(f)), tot, errors }, null, 1));
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
