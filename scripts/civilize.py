"""One-time edits that turn the plumbing web app into the civil desktop renderer (Phase 1).
Each edit must match exactly once, so a changed source fails loudly instead of silently."""
import sys, re
p = sys.argv[1]
s = open(p, encoding='utf-8').read()

def sub(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        raise SystemExit(f'expected {count} match(es), found {n}: {old[:80]!r}')
    s = s.replace(old, new)

# --- head: local fonts, no web manifest, a strict content policy, new title
sub('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n', '')
sub('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500;600&display=swap">',
    '<meta http-equiv="Content-Security-Policy" content="default-src \'self\' blob: data:; script-src \'self\' \'unsafe-inline\' \'wasm-unsafe-eval\' blob:; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; font-src \'self\' data:; connect-src \'self\' blob: data:; worker-src \'self\' blob:; frame-src \'self\' blob: data:">\n<link rel="stylesheet" href="fonts/fonts.css">')
sub('<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">\n', '')
sub('<title>Action Project PRO</title>', '<title>Action Civil PRO</title>')
sub('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..700&family=JetBrains+Mono:wght@400;500&display=swap">\n', '')

# --- brand lockup
sub('<div class="wm">Action Project <span class="pro"><span>PRO</span></span></div>', '<div class="wm">Action Civil <span class="pro"><span>PRO</span></span></div>', 2)
sub('<span class="ver" style="opacity:.6;font-weight:400">· v0.79 (Navy Smoke look)</span>', '<span class="ver" style="opacity:.6;font-weight:400">· v1.0 desktop trial</span>')

# --- no cloud: the program keeps everything on this computer
s, n = re.subn(r'^const CLOUD_CONFIG = \{.*\};$', 'const CLOUD_CONFIG = null;   // desktop: no cloud, no sign-in', s, count=1, flags=re.M)
assert n == 1, 'CLOUD_CONFIG'

# --- data layer: the desktop database through the preload bridge (localStorage only when opened in a browser)
sub('''const LocalAdapter = {
  key: 'actionem.bidtracker.v1',
  mem: null,
  load(){
    try{ const s = localStorage.getItem(this.key); return s ? JSON.parse(s) : null; }
    catch(e){ return this.mem; }
  },
  save(data){
    try{ localStorage.setItem(this.key, JSON.stringify(data)); }
    catch(e){ this.mem = data; }
  }
};''', '''const LocalAdapter = {
  key: 'actioncivil.v1',
  mem: null, last: null, timer: null,
  desk: () => typeof window!=='undefined' && window.desktop && window.desktop.isDesktop,
  load(){
    if(this.desk()) return window.desktop.loadData();
    try{ const s = localStorage.getItem(this.key); return s ? JSON.parse(s) : null; }
    catch(e){ return this.mem; }
  },
  /* desktop: saves are gathered for a moment and written to the local database in one go */
  save(data){
    if(this.desk()){
      this.last = data; clearTimeout(this.timer);
      this.timer = setTimeout(()=>this.flush(), 250);
      return;
    }
    try{ localStorage.setItem(this.key, JSON.stringify(data)); }
    catch(e){ this.mem = data; }
  },
  flush(){
    if(!this.last) return; const d = this.last; this.last = null; clearTimeout(this.timer);
    window.desktop.saveData(JSON.parse(JSON.stringify(d))).catch(e=>{ console.error(e); if(typeof toast==='function') toast('Could not save. Your last change may not be stored.'); });
  },
  flushNow(){ if(this.desk() && this.last){ const d = this.last; this.last = null; clearTimeout(this.timer); window.desktop.saveDataNow(JSON.parse(JSON.stringify(d))); } }
};
if(typeof window!=='undefined') window.addEventListener('beforeunload', ()=>LocalAdapter.flushNow());''')

# --- civil defaults (Rates & settings can change every one)
sub('''  rootFolder: 'Documents/Action Projects',
  // Recap defaults (from the 2026 RECAP template). Each bid can override them.
  recap: { consumablesPerMH: 3, consumablesLump: 0, salesTax: 8.9, matOP: 20, labOP: 20, subOP: 20, cleanup: 0, toolTruckPerDay: 100, interOffice: 200, escHours: 0, escRate: 2.5 },
  laborRates: [
    {cls:'Project Manager / Supervision', st:131.60, hw:17.51},
    {cls:'General Foreman',  st:46.73, hw:17.51},
    {cls:'Foreman',          st:45.48, hw:17.51},
    {cls:'Journeyman',       st:43.23, hw:17.51},
    {cls:'Helper',           st:16.00, hw:2.70},
    {cls:'1st Yr Apprentice',st:null, pctJ:0.50, hw:11.55},
    {cls:'2nd Yr Apprentice',st:null, pctJ:0.55, hw:11.55},
    {cls:'3rd Yr Apprentice',st:null, pctJ:0.60, hw:11.55},
    {cls:'4th Yr Apprentice',st:null, pctJ:0.70, hw:11.55},
    {cls:'5th Yr Apprentice',st:null, pctJ:0.80, hw:11.55},
  ]
};''', '''  rootFolder: 'Documents/Action Civil Projects',
  // Civil Department defaults. A 20% markup on every part of the cost is the same as 20% on the total cost.
  // Civil labor and supervision are all-in hourly rates, so no insurance, H&W, consumables, tool & truck or inter office are added.
  recap: { consumablesPerMH: 0, consumablesLump: 0, salesTax: 0, matOP: 20, labOP: 20, subOP: 20, cleanup: 0, toolTruckPerDay: 0, interOffice: 0, escHours: 0, escRate: 0 },
  civil: { wastePct: 10, markupPct: 20, proposalValidDays: 30, docFont: 'Arial', docFontSize: 11 },
  laborRates: [
    {cls:'Supervision', st:100, hw:0},
    {cls:'Labor',       st:100, hw:0},
  ]
};''')
sub('  insuranceTaxes: 0.27,      // added on top of wages', '  insuranceTaxes: 0,         // civil rates are all-in')

# --- civil job folders
sub("subfolders: ['01 Bid Documents','02 Drawings & Specs','03 Change Orders','04 Material Quotes & POs','05 Labor & Timesheets','06 Travel & Receipts','07 Photos','08 Closeout'],",
    "subfolders: ['01 Estimating & Proposals','02 Purchasing','03 Project Management','04 Drawings & Photos','05 Closeout'],")
for old, new in [("'01 Bid Documents'", "'01 Estimating & Proposals'"), ("'02 Drawings & Specs'", "'04 Drawings & Photos'"),
                 ("'03 Change Orders'", "'01 Estimating & Proposals'"), ("'04 Material Quotes & POs'", "'02 Purchasing'"),
                 ("'05 Labor & Timesheets'", "'03 Project Management'"), ("'07 Photos'", "'04 Drawings & Photos'")]:
    s = s.replace(old, new)

# --- trial: hide the plumbing-only and cloud-only parts
sub('<button class="btn" id="btnWalk" title="Walk a job site: checklist, prints, photo folder, crew link">✓ Site walkthrough</button>',
    '<button class="btn" id="btnWalk" hidden title="Walk a job site">✓ Site walkthrough</button>')
sub(",['tools','🧰 Tools','Tool Requests']];", "];")
sub("    if(awarded) h += it('forms','▤','Warehouse forms','Truck Trip, Tool Request, Shop Stock from a tool list');\n", "")
sub("    ${chatCard(j)}\n", "")
sub("  init(){\n    if(document.getElementById('btnAssist')) return;", "  init(){\n    if(window.desktop) return;          // trial: the on-device Assistant is off in the desktop program\n    if(document.getElementById('btnAssist')) return;")

open(p, 'w', encoding='utf-8').write(s)
print('ok')
