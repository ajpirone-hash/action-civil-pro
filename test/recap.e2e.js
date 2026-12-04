// Checks the civil math against a real filled Recap Sheet:
//   RECAP_SAMPLE=path/to/filled.xlsx node test/recap.e2e.js
// 1) reads the recap into a job and compares the builder total with the recap's TOTAL BID (K77)
// 2) makes a Recap Sheet from that job and checks the sheet's own TOTAL BID matches the builder
// 3) makes a proposal (Word) to look at. Real job files are not kept in the repo.
const { _electron: electron } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
(async () => {
  const sample = process.env.RECAP_SAMPLE; if(!sample){ console.log('set RECAP_SAMPLE'); process.exit(2); }
  const out = process.env.OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'acp-out-'));
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'acp-'));
  const app = await electron.launch({ args: process.platform === 'linux' ? ['.', '--no-sandbox'] : ['.'], env: { ...process.env, ACP_DATA_DIR: dataDir, ACP_NO_UPDATES: '1' } });
  const page = await app.firstWindow(); const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.waitForLoadState('load'); await page.waitForTimeout(800);
  const b64 = fs.readFileSync(sample).toString('base64');
  const r = await page.evaluate(async b64 => {
    const u8 = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const j = normalizeJob({id:'t1', sv:'SV-TEST', name:'Recap test', bidStatus:'Estimating'}); Store.jobs.unshift(j);
    await CivilRecap.load(u8.buffer); const P = CivilRecap.parse();
    CivilRecap.apply(j, P, 'sample.xlsx'); Store.save();
    const b = bidBuild(j);
    const made = await CivilRecap.fill(j, {noSave:true});
    j.proposal = Object.assign(j.proposal||{}, {est:'GC26-TEST', attn:'Test Person', addr:'Test Company\n123 Main St\nAtlanta, GA 30339', greeting:'Mr. Person,', summary:'replace the ceiling tile and grid in the test room',
      scope:'Furnish and deliver lifts and dumpsters.\nDemo and dispose of the existing ceiling tile.\nFurnish and install new 2x4 vinyl-clad ceiling tiles.\nClean and remove all debris associated with this project.', total: Math.round(b.suggested)});
    Store.settings.civil = Object.assign({}, Store.settings.civil, {signName:'Test Signer', signEmail:'test@example.com', signCell:'(555) 555-5555'});
    const doc = await Proposal.build(j);
    const toB64 = async blob => { const u = new Uint8Array(await blob.arrayBuffer()); let s=''; for(let i=0;i<u.length;i+=0x8000) s += String.fromCharCode.apply(null, u.subarray(i,i+0x8000)); return btoa(s); };
    return {recapTotal:P.recapTotal, builder:b.suggested, lines:{q:P.quotes.length, l:P.estLabor.length, e:P.estOther.length, eq:P.rentals.length, s:P.subs.length, t:P.takeoff.length},
      parts:{mat:b.matPrice, lab:b.labCost, labOP:b.labOP, exp:b.expenses, expOP:b.expOP, eq:b.equipCost, eqOP:b.equipOP, subs:b.actionDepts+b.outside},
      madeTotal: made && made.recapTotal, recapB64: made ? await toB64(made.blob) : '', docB64: await toB64(doc)};
  }, b64);
  fs.writeFileSync(path.join(out, 'made-recap.xlsx'), Buffer.from(r.recapB64, 'base64'));
  fs.writeFileSync(path.join(out, 'proposal.docx'), Buffer.from(r.docB64, 'base64'));
  delete r.recapB64; delete r.docB64;
  console.log(JSON.stringify(r, null, 1)); console.log('files in', out);
  await app.close();
  const ok = Math.abs(r.recapTotal - r.builder) < 0.01 && Math.abs(r.madeTotal - r.builder) < 0.01 && !errors.length;
  if(errors.length) console.log(errors.join('\n'));
  console.log(ok ? 'PASS' : 'FAIL'); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
