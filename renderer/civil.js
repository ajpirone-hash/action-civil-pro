/* ==========================================================================
   ACTION CIVIL: takeoff, calculators and the unit-price item list.
   Loaded after index.html's main script. The takeoff is a tab in Build the bid:
   each line is qty x material $/unit (plus waste) and qty x labor hours/unit.
   bidBuild() adds the material (taxed, marked up) and the hours (priced at the
   Labor rate) into the same totals as the rest of the bid.
   ========================================================================== */
'use strict';

/* Unit-price items from the company Recap Sheet (CIVIL, CONCRETE, STEEL tabs).
   [section, item, unit, material $ per unit, labor hours per unit] */
const CIVIL_ITEMS = [
  ['General','Mobilization','LOT',0,8],
  ['General','Miscellaneous','LOT',0,8],
  ['General','Dumpster','Load',400,0],
  ['General','Cleanup','LOT',100,8],
  ['Sitework','Excavate by hand','CY',0,6],
  ['Sitework','Backfill & compact w/ wacker packer','CY',0,1],
  ['Sitework','Backfill & compact w/ drum packer','CY',0,0.5],
  ['Sitework','Stone: crusher run','Ton',25,1],
  ['Forms','Form & strip slab','LF',2,0.25],
  ['Forms','Form & strip walls','SF',2.75,0.25],
  ['Forms','Form & strip curb, two sided','LF',3,0.25],
  ['Forms','Chamfer strip','LF',0.4,0.05],
  ['Forms','Keyway','LF',1.5,0.05],
  ['Forms','Plastic 6 mil 20\'x100\'','Ea',98,2],
  ['Forms','Caulk NP-1','Tube',6.43,0.15],
  ['Forms','Caulk SP-1','Tube',22,0.05],
  ['Forms','Water stop PVC 6" x 3/8" ribbed','50 Ft',155,0.06],
  ['Forms','Water stop Vulclay primer','Gal',60,0.05],
  ['Forms','Water stop Vulclay 1"x3/4"x100\'','100 Ft',270,0.05],
  ['Forms','Expansion joint 6"','LF',0.48,0.05],
  ['Forms','Anchor bolts','Set',50,2],
  ['Concrete','Concrete 3000 psi','CY',200,2],
  ['Concrete','Concrete 4000 psi','CY',200,2],
  ['Concrete','Concrete 4000 psi #7 stone','CY',200,2],
  ['Concrete','Concrete 4000 psi pump mix','CY',200,2],
  ['Concrete','Minimum concrete charge','Load',300,0],
  ['Concrete','Grout 5-Star','Bag',22,0.25],
  ['Concrete','Sackrete 80# bag 5000 psi','Bag',7.5,0.15],
  ['Concrete','Kure-N-Seal','5 Gal',86,0],
  ['Concrete','Rub walls','SF',0.1,0.05],
  ['Concrete','Grout columns','EA',25,1],
  ['Steel','Rebar #3','Ft',0.24,0.015],
  ['Steel','Rebar #4','Ft',0.42,0.015],
  ['Steel','Rebar #5','Ft',0.65,0.0143],
  ['Steel','Rebar #6','Ft',0.92,0.02],
  ['Steel','Rebar #7','Ft',1.16,0.021],
  ['Steel','Rebar #8','Ft',1.51,0.022],
  ['Steel','Rebar #9','Ft',1.91,0.023],
  ['Steel','Rebar #10','Ft',2.42,0.024],
  ['Steel','Rebar #11','Ft',2.99,0.03],
  ['Steel','Dowels #4 rebar','Ea',1.3,0.08],
  ['Steel','Epoxy dowels #4 rebar','Ea',6.5,0.2],
  ['Steel','WWF 4x4-4 ga. 8x20 sheet','Sheet',94.5,2],
  ['Steel','WWF 6x6-6 ga. 8x20 sheet','Sheet',46.13,2],
  ['Steel','Chair, individual','EA',0.58,0],
  ['Steel','Standee #4','EA',2.5,0.08],
  ['Steel','Bolsters 3"','Ft',0.4,0]
];

/* Prices the estimator has typed in win over the list above, item by item. */
function civilItem(name){
  const own = ((Store.settings.itemPrices)||{})[name];
  const base = CIVIL_ITEMS.find(x=>x[1]===name);
  const it = base ? {sec:base[0], item:base[1], unit:base[2], mu:base[3], hu:base[4]} : {sec:'', item:name, unit:'', mu:0, hu:0};
  return own ? Object.assign(it, own) : it;
}
const tline = (name, qty, over) => Object.assign(civilItem(name), {qty: Math.round((+qty||0)*100)/100, waste:'Yes'}, over||{});
const up = x => Math.ceil(Math.round((+x||0)*1000)/1000);
const n = v => +v || 0;

/* Calculators: dimensions in, takeoff lines out. Each line takes the item list's
   price when it has one; anything with no price comes in at $0 for you to fill.
   Field: [key, label, default, options?] */
const CALCS = [
  {id:'slab', label:'Concrete slab / pad', fields:[['L','Length (ft)',20],['W','Width (ft)',20],['T','Thickness (in)',6],['mix','Mix','Concrete 4000 psi',['Concrete 3000 psi','Concrete 4000 psi','Concrete 4000 psi #7 stone','Concrete 4000 psi pump mix']],['wwf','Wire mesh','None',['None','WWF 6x6-6 ga. 8x20 sheet','WWF 4x4-4 ga. 8x20 sheet']],['vb','Vapor barrier','No',['No','Yes']]],
    lines:v=>{ const A = n(v.L)*n(v.W), cy = A*n(v.T)/12/27, P = 2*(n(v.L)+n(v.W));
      const L = [tline(v.mix, cy), tline('Form & strip slab', P, {waste:'No'})];
      if(v.wwf!=='None') L.push(tline(v.wwf, up(A/160)));
      if(v.vb==='Yes') L.push(tline('Plastic 6 mil 20\'x100\'', up(A/2000)));
      return L; }},
  {id:'curb', label:'Curb', fields:[['LF','Length (LF)',100],['H','Height (in)',18],['W','Width (in)',6],['mix','Mix','Concrete 3000 psi',['Concrete 3000 psi','Concrete 4000 psi']]],
    lines:v=>[tline(v.mix, n(v.LF)*n(v.H)/12*n(v.W)/12/27), tline('Form & strip curb, two sided', n(v.LF), {waste:'No'}), tline('Expansion joint 6"', up(n(v.LF)/20)*n(v.H)/12)]},
  {id:'wall', label:'Concrete wall', fields:[['L','Length (ft)',40],['H','Height (ft)',4],['T','Thickness (in)',8],['mix','Mix','Concrete 4000 psi',['Concrete 3000 psi','Concrete 4000 psi','Concrete 4000 psi pump mix']],['bar','Rebar','#5',['None','#4','#5','#6']],['sp','Rebar spacing (in, each way)',12]],
    lines:v=>{ const L = [tline(v.mix, n(v.L)*n(v.H)*n(v.T)/12/27), tline('Form & strip walls', 2*n(v.L)*n(v.H), {waste:'No'}), tline('Chamfer strip', 2*n(v.L))];
      if(v.bar!=='None' && n(v.sp)>0){ const s = n(v.sp)/12; L.push(tline('Rebar '+v.bar, (up(n(v.L)/s)+1)*n(v.H) + (up(n(v.H)/s)+1)*n(v.L))); }
      return L; }},
  {id:'rebar', label:'Rebar grid', fields:[['L','Length (ft)',20],['W','Width (ft)',20],['bar','Bar size','#4',['#3','#4','#5','#6','#7','#8']],['sp','Spacing (in, each way)',12],['layers','Layers',1]],
    lines:v=>{ const s = n(v.sp)/12; if(!s) return []; const lf = ((up(n(v.W)/s)+1)*n(v.L) + (up(n(v.L)/s)+1)*n(v.W))*Math.max(1,n(v.layers));
      return [tline('Rebar '+v.bar, lf), tline('Chair, individual', up(n(v.L)*n(v.W)/16)*Math.max(1,n(v.layers)), {waste:'No'})]; }},
  {id:'trench', label:'Trenching', fields:[['LF','Length (LF)',100],['W','Width (in)',18],['D','Depth (in)',24],['cut','Sawcut and remove paving','No',['No','Asphalt','Concrete']],['PT','Paving thickness (in)',4]],
    lines:v=>{ const cy = n(v.LF)*n(v.W)/12*n(v.D)/12/27;
      const L = [tline('Excavate trench (machine)', cy, {sec:'Sitework', unit:'CY', waste:'No'}), tline('Backfill & compact w/ wacker packer', cy, {waste:'No'}), tline('Haul off spoils', cy*0.25, {sec:'Sitework', unit:'CY', waste:'No'})];
      if(v.cut!=='No'){ L.push(tline('Sawcut '+v.cut.toLowerCase(), 2*n(v.LF), {sec:'Demo', unit:'LF', waste:'No'}));
        L.push(tline('Remove '+v.cut.toLowerCase()+' paving', n(v.LF)*n(v.W)/12, {sec:'Demo', unit:'SF', waste:'No'}));
        L.push(v.cut==='Asphalt' ? tline('Asphalt patch', n(v.LF)*n(v.W)/12*n(v.PT)/12*145/2000, {sec:'Paving', unit:'Ton'}) : tline('Concrete 4000 psi', n(v.LF)*n(v.W)/12*n(v.PT)/12/27)); }
      return L; }},
  {id:'excav', label:'Excavation', fields:[['L','Length (ft)',30],['W','Width (ft)',30],['D','Depth (ft)',2],['swell','Swell (%)',25],['haul','Haul off','Yes',['Yes','No']]],
    lines:v=>{ const cy = n(v.L)*n(v.W)*n(v.D)/27; const L = [tline('Excavate (machine)', cy, {sec:'Sitework', unit:'CY', waste:'No'})];
      if(v.haul==='Yes') L.push(tline('Haul off spoils', cy*(1+n(v.swell)/100), {sec:'Sitework', unit:'CY', waste:'No'}));
      return L; }},
  {id:'demo', label:'Demo (concrete / asphalt)', fields:[['SF','Area (SF)',500],['T','Thickness (in)',6],['mat','Material','Concrete',['Concrete','Asphalt']],['saw','Sawcut (LF)',0]],
    lines:v=>{ const cy = n(v.SF)*n(v.T)/12/27, tons = cy*(v.mat==='Concrete'?2.0:1.95);
      const L = [tline('Demo & remove '+v.mat.toLowerCase(), n(v.SF), {sec:'Demo', unit:'SF', waste:'No'}), tline('Dumpster', up(cy*1.3/20), {waste:'No'})];
      if(n(v.saw)) L.unshift(tline('Sawcut '+v.mat.toLowerCase(), n(v.saw), {sec:'Demo', unit:'LF', waste:'No'}));
      L.push(tline('Debris (for reference)', Math.round(tons*10)/10, {sec:'Demo', unit:'Ton', waste:'No', mu:0, hu:0}));
      return L; }},
  {id:'asphalt', label:'Asphalt paving', fields:[['SF','Area (SF)',1000],['T','Thickness (in)',2],['stone','Stone base (in)',6]],
    lines:v=>{ const L = [tline('Asphalt surface', n(v.SF)*n(v.T)/12*145/2000, {sec:'Paving', unit:'Ton'})];
      if(n(v.stone)) L.push(tline('Stone: crusher run', n(v.SF)*n(v.stone)/12*1.5/27*1.35*27/27*1));
      return L; }},
  {id:'bollard', label:'Bollards', fields:[['N','How many',4],['dia','Pipe size (in)',6],['H','Height above grade (ft)',4],['D','Footing depth (ft)',3],['FD','Footing diameter (in)',18],['cover','Bollard covers','Yes',['Yes','No']]],
    lines:v=>{ const ft = Math.PI*Math.pow(n(v.FD)/24,2)*n(v.D), fill = Math.PI*Math.pow(n(v.dia)/24,2)*n(v.H);
      const L = [tline(`Bollard ${n(v.dia)}" pipe, ${n(v.H)+n(v.D)} ft`, n(v.N), {sec:'Bollards', unit:'EA', waste:'No'}),
        tline('Excavate by hand', ft*n(v.N)/27, {waste:'No'}), tline('Concrete 3000 psi', (ft+fill)*n(v.N)/27)];
      if(v.cover==='Yes') L.push(tline('Bollard cover', n(v.N), {sec:'Bollards', unit:'EA', waste:'No'}));
      return L; }},
  {id:'framing', label:'Framing / partition wall', fields:[['L','Wall length (ft)',40],['H','Height (ft)',10],['sp','Stud spacing (in)',16],['sides','Drywall sides',2],['ins','Insulation','No',['No','Yes']]],
    lines:v=>{ const studs = up(n(v.L)*12/Math.max(1,n(v.sp)))+1, A = n(v.L)*n(v.H);
      const L = [tline('Metal studs', studs, {sec:'Framing', unit:'EA'}), tline('Metal track', 2*n(v.L), {sec:'Framing', unit:'LF'})];
      if(n(v.sides)) L.push(tline('Drywall 5/8"', A*n(v.sides), {sec:'Framing', unit:'SF'}), tline('Tape, finish & screws', A*n(v.sides), {sec:'Framing', unit:'SF', waste:'No'}));
      if(v.ins==='Yes') L.push(tline('Batt insulation', A, {sec:'Framing', unit:'SF'}));
      return L; }},
  {id:'paint', label:'Paint', fields:[['SF','Area (SF)',2000],['coats','Coats',2],['cov','Coverage (SF per gal)',350],['prime','Primer coat','No',['No','Yes']]],
    lines:v=>{ const L = [tline('Paint', n(v.SF)*n(v.coats)/Math.max(1,n(v.cov)), {sec:'Paint', unit:'Gal'}), tline('Paint labor', n(v.SF)*n(v.coats), {sec:'Paint', unit:'SF', waste:'No'})];
      if(v.prime==='Yes') L.push(tline('Primer', n(v.SF)/Math.max(1,n(v.cov)), {sec:'Paint', unit:'Gal'}));
      return L; }},
  {id:'ceiling', label:'Ceiling grid & tile', fields:[['L','Room length (ft)',60],['W','Room width (ft)',50],['tile','Tile size','2x4',['2x4','2x2']],['type','Tile type','Vinyl-clad',['Vinyl-clad','Standard','Clean room']],['demo','Demo existing','Yes',['Yes','No']]],
    lines:v=>{ const A = n(v.L)*n(v.W), P = 2*(n(v.L)+n(v.W)), tA = v.tile==='2x4' ? 8 : 4;
      const L = [];
      if(v.demo==='Yes') L.push(tline('Demo & dispose ceiling tile and grid', A, {sec:'Ceilings', unit:'SF', waste:'No'}));
      L.push(tline(`Ceiling tile ${v.tile} ${v.type.toLowerCase()}`, up(A/tA), {sec:'Ceilings', unit:'EA'}),
        tline('Main tee 12\'', up(A/4/12), {sec:'Ceilings', unit:'EA'}),
        tline('Cross tee 4\'', up(A/8), {sec:'Ceilings', unit:'EA'}));
      if(v.tile==='2x2') L.push(tline('Cross tee 2\'', up(A/8), {sec:'Ceilings', unit:'EA'}));
      L.push(tline('Wall angle 12\'', up(P/12), {sec:'Ceilings', unit:'EA'}), tline('Hanger wire & anchors', up(A/16), {sec:'Ceilings', unit:'EA'}),
        tline('Install grid & tile', A, {sec:'Ceilings', unit:'SF', waste:'No'}));
      return L; }},
  {id:'tile', label:'Floor / wall tile', fields:[['SF','Area (SF)',500],['size','Tile size (in, e.g. 12x24)','12x24'],['thin','Thinset coverage (SF per bag)',50],['grout','Grout coverage (SF per bag)',100]],
    lines:v=>{ const m = String(v.size).match(/(\d+(?:\.\d+)?)\s*[xX×]\s*(\d+(?:\.\d+)?)/), ta = m ? (+m[1])*(+m[2])/144 : 1;
      return [tline(`Tile ${v.size}`, up(n(v.SF)/ta), {sec:'Tile', unit:'EA'}), tline('Thinset', up(n(v.SF)/Math.max(1,n(v.thin))), {sec:'Tile', unit:'Bag'}),
        tline('Grout', up(n(v.SF)/Math.max(1,n(v.grout))), {sec:'Tile', unit:'Bag'}), tline('Install tile', n(v.SF), {sec:'Tile', unit:'SF', waste:'No'})]; }},
  {id:'epoxy', label:'Epoxy floor', fields:[['SF','Area (SF)',1500],['coats','Coats',2],['cov','Coverage (SF per gal)',160],['prep','Prep','Grind',['Grind','Shot blast','None']]],
    lines:v=>{ const L = [];
      if(v.prep!=='None') L.push(tline(v.prep+' floor prep', n(v.SF), {sec:'Epoxy', unit:'SF', waste:'No'}));
      L.push(tline('Epoxy', n(v.SF)*n(v.coats)/Math.max(1,n(v.cov)), {sec:'Epoxy', unit:'Gal'}), tline('Apply epoxy', n(v.SF)*n(v.coats), {sec:'Epoxy', unit:'SF', waste:'No'}));
      return L; }},
  {id:'imp', label:'Insulated metal panels (IMP)', fields:[['L','Wall length (ft)',60],['H','Height (ft)',20],['PW','Panel width (in)',42],['open','Openings to deduct (SF)',0]],
    lines:v=>{ const A = Math.max(0, n(v.L)*n(v.H)-n(v.open));
      return [tline('Insulated metal panel', A, {sec:'IMP', unit:'SF'}), tline('IMP panels (count)', up(n(v.L)*12/Math.max(1,n(v.PW))), {sec:'IMP', unit:'EA', waste:'No', mu:0, hu:0}),
        tline('IMP trim & flashing', 2*(n(v.L)+n(v.H)), {sec:'IMP', unit:'LF'}), tline('IMP fasteners & sealant', A, {sec:'IMP', unit:'SF'})]; }},
  {id:'pvc', label:'PVC wall / ceiling panels', fields:[['L','Wall length (ft)',60],['H','Height (ft)',12],['PW','Panel width (in)',16],['PL','Panel length (ft)',12]],
    lines:v=>{ const A = n(v.L)*n(v.H), pa = n(v.PW)/12*n(v.PL);
      return [tline(`PVC panel ${n(v.PW)}" x ${n(v.PL)}'`, up(A/Math.max(0.1,pa)), {sec:'PVC panels', unit:'EA'}), tline('PVC trim', 2*(n(v.L)+n(v.H)), {sec:'PVC panels', unit:'LF'}),
        tline('Install PVC panels', A, {sec:'PVC panels', unit:'SF', waste:'No'})]; }},
  {id:'doors', label:'Doors', fields:[['N','How many',2],['type','Door','HM 3070',['HM 3070','HM 6070 pair','Wood 3070','Overhead']],['frame','Frame','Yes',['Yes','No']],['hw','Hardware set','Yes',['Yes','No']]],
    lines:v=>{ const L = [tline(`Door ${v.type}`, n(v.N), {sec:'Doors', unit:'EA', waste:'No'})];
      if(v.frame==='Yes') L.push(tline(`Frame ${v.type}`, n(v.N), {sec:'Doors', unit:'EA', waste:'No'}));
      if(v.hw==='Yes') L.push(tline('Hardware set', n(v.N), {sec:'Doors', unit:'EA', waste:'No'}));
      return L; }},
];

const CIV = { calc: 'slab', vals: {} };
try{ CIV.calc = localStorage.getItem('civCalc') || 'slab'; }catch(_){}

function takeoffLine(r, j){
  const w = r.waste==='No' ? 0 : n(j.markup.waste)/100;
  return {mat: n(r.qty)*n(r.mu)*(1+w), hrs: n(r.qty)*n(r.hu)};
}
function takeoffTotals(j){
  return (j.takeoff||[]).reduce((a,r)=>{ const t = takeoffLine(r,j); a.mat += t.mat; a.hrs += t.hrs; return a; }, {mat:0, hrs:0});
}
/* Labor cost of the takeoff hours: the Labor classification's rate */
function takeoffLabor(j, hrs){
  const r = rateFor('Labor', j);
  return hrs*r.st*(1+jobRates(j).ins) + hrs*r.hw;
}

function calcPanel(j){
  const C = CALCS.find(c=>c.id===CIV.calc) || CALCS[0], v = CIV.vals[C.id] = CIV.vals[C.id] || {};
  C.fields.forEach(([k,,d])=>{ if(v[k]===undefined) v[k] = d; });
  const fld = ([k,label,,o]) => `<div class="f"><label>${esc(label)}</label>${o
    ? `<select data-cv="${k}">${o.map(x=>`<option ${String(v[k])===x?'selected':''}>${esc(x)}</option>`).join('')}</select>`
    : `<input data-cv="${k}" ${typeof v[k]==='number'||/^[\d.]+$/.test(String(v[k]))?'type="number" step="any"':''} value="${esc(v[k])}">`}</div>`;
  let L = []; try{ L = C.lines(v).filter(x=>x.qty>0 || x.mu===0); }catch(_){}
  const prev = L.map(x=>`<tr><td>${esc(x.item)}</td><td class="num">${x.qty}</td><td>${esc(x.unit)}</td><td class="num">${x.mu?money(x.mu,2):'<span class="note">set price</span>'}</td><td class="num">${x.hu||''}</td></tr>`).join('');
  const sec = [...new Set(CIVIL_ITEMS.map(x=>x[0]))];
  return `<div class="civcalc">
    <div class="civrow"><label class="civlbl">Calculator <select id="civCalc">${CALCS.map(c=>`<option value="${c.id}" ${c.id===C.id?'selected':''}>${esc(c.label)}</option>`).join('')}</select></label>
      <label class="civlbl">Waste ${pin('waste',j)}%</label></div>
    <div class="form civform">${C.fields.map(fld).join('')}</div>
    <div class="tscroll"><table class="civprev"><thead><tr><th>Will add</th><th class="num">Qty</th><th>Unit</th><th class="num">Material $/unit</th><th class="num">Hrs/unit</th></tr></thead><tbody>${prev||'<tr><td colspan="5" class="note">Enter sizes above.</td></tr>'}</tbody></table></div>
    <div class="civrow"><button class="btn primary sm" id="civAdd" ${L.length?'':'disabled'}>Add ${L.length} line${L.length===1?'':'s'} to the takeoff</button>
      <span class="civlbl">or pick from the item list <select id="civItem"><option value="">Choose an item…</option>${sec.map(s=>`<optgroup label="${esc(s)}">${CIVIL_ITEMS.filter(x=>x[0]===s).map(x=>`<option>${esc(x[1])}</option>`).join('')}</optgroup>`).join('')}</select>
      qty <input id="civQty" type="number" step="any" style="width:80px"> <button class="btn sm" id="civItemAdd">Add</button></span></div>
    <div class="note">Prices you change on a takeoff line are remembered for the next bid. Labor hours are priced at the Labor rate (${money(rateFor('Labor', j).st,2)}/hr).</div>
  </div>`;
}

function bindCalc(j){
  const D = document.getElementById('drawer'); if(!D || !D.querySelector('.civcalc')) return;
  const C = CALCS.find(c=>c.id===CIV.calc) || CALCS[0], v = CIV.vals[C.id];
  const sel = D.querySelector('#civCalc'); if(sel) sel.onchange = ()=>{ CIV.calc = sel.value; try{ localStorage.setItem('civCalc', sel.value); }catch(_){} renderDrawer(); };
  D.querySelectorAll('[data-cv]').forEach(el=>el.onchange=()=>{ v[el.dataset.cv] = el.type==='number' ? (+el.value||0) : el.value; renderDrawer(); });
  const add = D.querySelector('#civAdd'); if(add) add.onclick = ()=>{
    const L = C.lines(v).filter(x=>x.qty>0 || x.mu===0);
    L.forEach(x=>{ x.calc = C.label; j.takeoff.push(x); });
    changed(); toast(`${L.length} line${L.length===1?'':'s'} added from ${C.label}`);
  };
  const ia = D.querySelector('#civItemAdd'); if(ia) ia.onclick = ()=>{
    const name = D.querySelector('#civItem').value, q = +D.querySelector('#civQty').value;
    if(!name) return toast('Choose an item'); if(!q) return toast('Type a quantity');
    j.takeoff.push(tline(name, q)); changed(); toast(name + ' added');
  };
}

/* remember prices typed on takeoff lines */
function rememberPrice(row){
  if(!row || !row.item) return;
  const P = Store.settings.itemPrices = Store.settings.itemPrices || {};
  P[row.item] = {sec:row.sec||'', unit:row.unit||'', mu:n(row.mu), hu:n(row.hu)};
}

/* Equipment list and rates from the company Recap Sheet (EQUIPMENT tab). [equipment, per, rate] */
const CIVIL_EQUIP = [["Backhoe","Day",345],["Backhoe","Week",825],["Backhoe","Month",1645],["Bobcat","Day",285],["Bobcat","Week",660],["Bobcat","Month",1400],["Mini excavator","Day",340],["Mini excavator","Week",795],["Mini excavator","Month",1735],["Excavator 35,000","Day",520],["Excavator 35,000","Week",1200],["Excavator 35,000","Month",4000],["Dump truck","Day",260],["Dump truck","Week",720],["Dump truck","Month",1500],["Hydraulic hoe breaker","Day",260],["Hydraulic hoe breaker","Week",660],["Hydraulic hoe breaker","Month",1000],["Compactor drum","Day",325],["Compactor drum","Week",840],["Compactor drum","Month",2000],["Wacker packer","Day",70],["Wacker packer","Week",180],["Wacker packer","Month",420],["Trash hopper 2 yd","Day",80],["Air compressor 185 CFM","Day",115],["Air compressor 185 CFM","Week",300],["Air compressor 185 CFM","Month",650],["Air compressor 375 CFM","Day",205],["Air compressor 375 CFM","Week",550],["Air compressor 375 CFM","Month",1400],["Jack hammer & hose","Day",65],["Jack hammer & hose","Week",155],["Jack hammer & hose","Month",250],["Forklift 5,000","Day",240],["Forklift 5,000","Week",550],["Forklift 5,000","Month",1200],["Forklift 8,000","Day",300],["Forklift 8,000","Week",720],["Forklift 8,000","Month",1700],["Lull 8000","Day",420],["Lull 8000","Week",1000],["Lull 8000","Month",2600],["Scissor lift 26'","Day",200],["Scissor lift 26'","Week",375],["Scissor lift 26'","Month",750],["Scissor lift 32'","Day",550],["Scissor lift 32'","Week",720],["Scissor lift 32'","Month",1200],["Knuckle lift 30' elec","Day",290],["Knuckle lift 30' elec","Week",630],["Knuckle lift 30' elec","Month",1400],["Knuckle lift 40' elec","Day",325],["Knuckle lift 40' elec","Week",740],["Knuckle lift 40' elec","Month",1750],["Zoom boom 40'","Day",360],["Zoom boom 40'","Week",755],["Zoom boom 40'","Month",1600],["Concrete trowel machine","Day",100],["Concrete trowel machine","Week",260],["Concrete trowel machine","Month",480],["Concrete vibrator","Day",60],["Concrete vibrator","Week",150],["Concrete vibrator","Month",400],["Georgia buggy motor","Day",130],["Georgia buggy motor","Week",275],["Georgia buggy motor","Month",650],["Concrete / mortar mixer","Day",85],["Concrete / mortar mixer","Week",260],["Concrete / mortar mixer","Month",565],["Trash pump","Day",75],["Trash pump","Week",190],["Trash pump","Month",500],["Dumpster","Load",550],["2-man auger","Day",50],["Coring rig 10\" bit","Day",50],["Demo concrete saw","Day",150],["Chainsaw demo saw","Day",150],["Pick up & delivery","Trip",155],["Heavy equipment delivery","Trip",500],["Fuel","Lot",100]];

function equipPanel(j){
  const names = [...new Set(CIVIL_EQUIP.map(x=>x[0]))];
  return `<span class="bf civeq">Add from the equipment list <select id="eqName"><option value="">Choose…</option>${names.map(x=>`<option>${esc(x)}</option>`).join('')}</select>
    <select id="eqPer"></select> qty <input id="eqQty" type="number" step="any" value="1" style="width:56px"> × <input id="eqDur" type="number" step="any" value="1" style="width:56px"> <button class="btn sm" id="eqAdd">Add</button></span>`;
}
function bindEquip(j){
  const nm = document.getElementById('eqName'); if(!nm) return;
  const per = document.getElementById('eqPer');
  const fill = ()=>{ const L = CIVIL_EQUIP.filter(x=>x[0]===nm.value); per.innerHTML = L.map(x=>`<option value="${esc(x[1])}">${esc(x[1])} · ${money(x[2])}</option>`).join(''); };
  nm.onchange = fill; fill();
  document.getElementById('eqAdd').onclick = ()=>{
    const e = CIVIL_EQUIP.find(x=>x[0]===nm.value && x[1]===per.value); if(!e) return toast('Choose the equipment');
    j.rentals.push({equip:e[0], qty:+document.getElementById('eqQty').value||1, per:e[1], rate:e[2], dur:+document.getElementById('eqDur').value||1, use:'Yes'});
    changed(); toast(e[0] + ' added');
  };
}

/* ==========================================================================
   PROPOSAL: the company proposal (templates/proposal.docx) filled in.
   Wording and the standard clarifications come from the company's own
   proposals. Each one made is kept on the job (j.proposal.made) and saved
   as a new file, never over an older one.
   ========================================================================== */
const PROPOSAL_CLAR = [
  'The work area will remain clean throughout work.',
  'All work is based on unhindered access to the work area and performed during standard business hours (Monday-Friday 7am-3:30pm) No holidays or premium hours included.',
  'The quote does not include any permits, testing, engineered drawings, any work on alarm system, sprinklers, painting or floor coatings not described above.'
];
const Proposal = {
  longDate(d){ const x = d ? new Date(d+'T12:00:00') : new Date(); return x.toLocaleDateString('en-US', {month:'long', day:'numeric', year:'numeric'}); },
  form(j){
    const c = Object.assign({}, DEFAULT_SETTINGS.civil, Store.settings.civil), b = bidBuild(j);
    const P = j.proposal = Object.assign({est:'', date:today(), attn:'', addr:'', re:j.name||'', greeting:'', summary:j.recapDesc||'',
      scope:'Clean and remove all debris associated with this project.', clar:PROPOSAL_CLAR.join('\n'), total:0, made:null, history:[]}, j.proposal||{});
    if(!P.total) P.total = +j.bidTotal || Math.round(b.suggested);
    return {P, c};
  },
  intro(P){ const s = String(P.summary||'').trim().replace(/\.$/,'');
    return `The Action Civil Department is pleased to provide this proposal${s?' to '+s:''} at the above location based on our conversations and plans. Action will provide all labor, material, and equipment for the following:`; },
  open(j){
    const {P, c} = this.form(j);
    const v = k => esc(P[k]==null?'':P[k]);
    $('#pickBox').innerHTML = `<h3>Proposal · ${esc(j.name)}</h3>
      <div class="form">
        <div class="f"><label>EST #</label><input data-pp="est" value="${v('est')}" placeholder="${esc(c.estPrefix||'')}26-___"></div>
        <div class="f"><label>Date</label><input data-pp="date" type="date" value="${v('date')}"></div>
        <div class="f"><label>Attn</label><input data-pp="attn" value="${v('attn')}" placeholder="Name"></div>
        <div class="f"><label>Greeting</label><input data-pp="greeting" value="${v('greeting')}" placeholder="Mr. Smith,"></div>
        <div class="f wide"><label>Company and address (one line each)</label><textarea data-pp="addr" rows="3">${v('addr')}</textarea></div>
        <div class="f wide"><label>RE:</label><input data-pp="re" value="${v('re')}"></div>
        <div class="f wide"><label>This proposal is to… (finishes the opening sentence)</label><input data-pp="summary" value="${v('summary')}" placeholder="demo and replace all the ceiling tile and grid in the Conti Mix Room"></div>
        <div class="f wide"><label>Scope of Work (one item per line)</label><textarea data-pp="scope" rows="8">${v('scope')}</textarea></div>
        <div class="f wide"><label>Clarifications (one per line; the pricing / terms line is added last)</label><textarea data-pp="clar" rows="4">${v('clar')}</textarea></div>
        <div class="f"><label>Total cost</label><input data-pp="total" type="number" step="any" value="${v('total')}"></div>
        <div class="f"><label>Pricing good for (days)</label><input value="${esc(c.proposalValidDays)}" disabled></div>
      </div>
      <div class="note" style="margin-top:6px">Signed by ${esc(c.signName||'(set your name in Rates & settings)')}${c.signTitle?', '+esc(c.signTitle):''}. Bid builder total: ${money(bidBuild(j).suggested)}.</div>
      <div class="note" style="margin-top:6px">${(P.history||[]).length ? 'Made before: ' + P.history.map(h=>esc(h.file)+' ('+fdate(h.at.slice(0,10))+')').join(', ') : ''}</div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn" id="ppClose">Close</button><button class="btn primary" id="ppMake">Make Word proposal</button></div>`;
    $('#pick').classList.add('open');
    $('#pickBox').querySelectorAll('[data-pp]').forEach(el=>el.onchange=()=>{ P[el.dataset.pp] = el.type==='number' ? (+el.value||0) : el.value; Store.save(); });
    $('#ppClose').onclick = ()=>{ $('#pick').classList.remove('open'); if(openId===j.id) renderDrawer(); };
    $('#ppMake').onclick = async ()=>{
      $('#pickBox').querySelectorAll('[data-pp]').forEach(el=>{ P[el.dataset.pp] = el.type==='number' ? (+el.value||0) : el.value; });
      try{ await this.make(j); }catch(e){ console.error(e); toast('Could not make the proposal: ' + (e.message||e)); }
    };
  },
  xesc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); },
  values(j){
    const {P, c} = this.form(j);
    const lines = t => String(t||'').split(/\r?\n/).map(x=>x.replace(/^\s*(\d+[.)]|[-•*])\s*/,'').trim()).filter(Boolean);
    return {
      est: P.est||'', date: this.longDate(P.date), attn: P.attn||'', re: P.re||'', greeting: P.greeting||'', intro: this.intro(P),
      total: '$' + (+P.total||0).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2}),
      valid: String(c.proposalValidDays||30), signName: c.signName||'', signTitle: c.signTitle||'', signEmail: c.signEmail||'', signCell: c.signCell||'',
      lists: {addr: lines(P.addr), scope: lines(P.scope), clar: lines(P.clar)}
    };
  },
  /* fills document.xml: {{key}} text, and repeats each {{list:name}} paragraph once per line */
  fillXml(xml, V){
    xml = xml.replace(/<w:p\b(?:(?!<w:p\b)[\s\S])*?\{\{list:(\w+)\}\}[\s\S]*?<\/w:p>/g, (para, name)=>
      (V.lists[name]||[]).map(t=>para.replace('{{list:'+name+'}}', this.xesc(t))).join(''));
    return xml.replace(/\{\{(\w+)\}\}/g, (_, k)=> this.xesc(V[k]!=null ? V[k] : ''));
  },
  async build(j){
    const buf = await (await fetch('templates/proposal.docx')).arrayBuffer();
    const ents = Zip.read(buf), doc = ents.find(x=>x.name==='word/document.xml');
    await Zip.setText(doc, this.fillXml(await Zip.text(doc), this.values(j)));
    return new Blob([await Zip.write(ents).arrayBuffer()], {type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  },
  fileName(j){
    const P = j.proposal, base = `${(P.est||j.sv||'').trim()} ${j.name||'Proposal'} Proposal`.trim().replace(/[\\/:*?"<>|]+/g,'-');
    const n = (P.history||[]).filter(h=>h.base===base).length;           // never over an older one: Rev 1, Rev 2 ...
    return {base, file: base + (n ? ` Rev ${n}` : '') + '.docx'};
  },
  async make(j){
    const blob = await this.build(j), {base, file} = this.fileName(j);
    await JobFiles.deliver(j, '01 Estimating & Proposals', file, blob);
    const at = new Date().toISOString(), P = j.proposal;
    P.history = (P.history||[]).concat({base, file, at, total:+P.total||0});
    P.made = {at, file};
    Store.save(); toast(file + ' saved' + (JobFiles.on() ? ' in ' + CIVIL_SUBS[0] : '')); if(openId===j.id) renderDrawer(); this.open(j);
  }
};

/* ==========================================================================
   RECAP SHEET: read a filled company Recap Sheet into the bid builder, and
   make a filled Recap Sheet from the bid builder (templates/recap.xlsx).
   The recap's own formulas are worked out (XLCalc) and its TOTAL BID (K77)
   is compared with the builder's total, so you see right away if they agree.
   ========================================================================== */
const CivilRecap = {
  DB_TABS: [['GENERAL',3,30,true],['CIVIL',3,30,true],['CONCRETE',3,25,true],['STEEL',3,25,false],['PAINT',3,20,false]],
  LAB_ROWS: [[18,29,'Straight Time'],[32,43,'Overtime'],[46,51,'Double Time']],
  EXP_ROWS: {55:'Permit',56:'Drug testing',57:'Per diem',58:'Motel',59:'Travel',60:'Office and storage',61:'Telephones',62:'Project manager trips'},

  async load(buf){
    const ents = Zip.read(buf), {map} = await XL.sheets(ents);
    if(!map['RECAP'] || !map['QUOTED MATERIAL'] || !map['EQUIPMENT']) throw new Error('This doesn\'t look like the Recap Sheet: it needs the RECAP, QUOTED MATERIAL and EQUIPMENT tabs.');
    const sheets = {}; for(const [nm, e] of Object.entries(map)) if(e) sheets[nm] = {xml: await Zip.text(e)};
    const sst = ents.find(x=>x.name==='xl/sharedStrings.xml');
    XLCalc.run(sheets, sst ? await Zip.text(sst) : '');
    return {ents, map, sheets};
  },
  v(sheet, ref){ let x = XLCalc.get(sheet, ref); if(XLCalc.isErr(x)) x = null; return x; },
  num(sheet, ref){ const x = this.v(sheet, ref); return typeof x==='number' && isFinite(x) ? x : (typeof x==='string' && x.trim()!=='' && !isNaN(+x) ? +x : 0); },
  str(sheet, ref){ const x = this.v(sheet, ref); return x==null ? '' : String(x).trim(); },

  /* recap -> builder lines */
  parse(){
    const N = (s,r)=>this.num(s,r), S = (s,r)=>this.str(s,r), out = {quotes:[], takeoff:[], estLabor:[], estOther:[], rentals:[], subs:[], markup:{}};
    out.name = S('RECAP','C2'); out.est = S('RECAP','C3'); out.recapTotal = N('RECAP','K77');
    out.markup.salesTax = Math.round(N('RECAP','K6')*10000)/100; out.markup.op = Math.round(N('RECAP','K7')*10000)/100;
    out.markup.gasPct = N('RECAP','C63')*100; out.markup.waste = 0;
    for(let r=2;r<=20;r++){ const amt = N('QUOTED MATERIAL','B'+r), d = S('QUOTED MATERIAL','A'+r); if(amt) out.quotes.push({supplier:'', quote:'', desc:d, date:'', amount:amt, use:'Yes'}); }
    for(const [tab, r0, r1] of this.DB_TABS) for(let r=r0;r<=r1;r++){ const q = N(tab,'B'+r); if(!q) continue;
      out.takeoff.push({sec:tab.charAt(0)+tab.slice(1).toLowerCase(), item:S(tab,'A'+r)||'Item', qty:q, unit:S(tab,'D'+r), mu:N(tab,'C'+r), hu:N(tab,'F'+r), waste:'No'}); }
    for(const [r0, r1, tt] of this.LAB_ROWS) for(let r=r0;r<=r1;r++){ const h = N('RECAP','C'+r); if(!h) continue;
      out.estLabor.push({cls:S('RECAP','B'+r)||S('RECAP','A'+r), timeType:tt, hours:h, rate:N('RECAP','D'+r), ti:N('RECAP','F'+r), fb:N('RECAP','H'+r), notes:'From recap ('+S('RECAP','A'+r)+')'}); }
    for(let r=55;r<=62;r++){ const q = N('RECAP','C'+r), u = N('RECAP','E'+r); if(q && u) out.estOther.push({desc:this.EXP_ROWS[r]||'Other', notes:S('RECAP','B'+r), qty:q, unit:u}); }
    for(const [a,b,c,d] of [['A','B','C','D'],['F','G','H','I'],['K','L','M','N']]) for(let r=3;r<=35;r++){ const q = N('EQUIPMENT',b+r); if(!q) continue;
      out.rentals.push({equip:S('EQUIPMENT',a+r)||'Equipment', qty:q, per:(S('EQUIPMENT',d+r)||'Day').replace(/^./,x=>x.toUpperCase()).replace(/(?<=.)\w+/,w=>w.toLowerCase()), rate:N('EQUIPMENT',c+r), dur:1, use:'Yes'}); }
    for(let r=5;r<=12;r++){ const p = N('SUBCONTRACTORS','B'+r); if(p) out.subs.push({company:S('SUBCONTRACTORS','A'+r), trade:'', type:'Outside sub', amount:p, status:'Selected'}); }
    for(let r=17;r<=24;r++){ const p = N('SUBCONTRACTORS','B'+r); if(p) out.subs.push({company:S('SUBCONTRACTORS','A'+r), trade:'', type:'Action trade', amount:p, status:'Selected'}); }
    for(let r=29;r<=36;r++){ const p = N('SUBCONTRACTORS','B'+r); if(p) out.subs.push({company:S('SUBCONTRACTORS','A'+r)||'Other', trade:'Other', type:'Outside sub', amount:p, status:'Selected'}); }
    return out;
  },
  /* what the builder total would be with these lines (no change to the job) */
  preview(j, P){ const x = normalizeJob(Object.assign(structuredClone(j), {quotes:P.quotes, takeoff:P.takeoff, estLabor:P.estLabor, estOther:P.estOther, rentals:P.rentals, subs:P.subs}, {markup:Object.assign({}, j.markup, P.markup)})); return bidBuild(x); },
  apply(j, P, file){
    if(['takeoff','quotes','estLabor','estOther','rentals','subs'].some(k=>(j[k]||[]).length))
      j.revisions.push({n:j.revisions.length, date:today(), savedAt:Date.now(), note:`Bid builder before importing "${file}"`, sent:false, total:bidBuild(j).suggested, snap:snapOf(j)});
    Object.assign(j, {quotes:P.quotes, takeoff:P.takeoff, estLabor:P.estLabor, estOther:P.estOther, rentals:P.rentals, subs:P.subs});
    j.markup = Object.assign({}, j.markup, P.markup);
    if(P.est){ j.proposal = Object.assign({}, j.proposal||{}, {est: (j.proposal&&j.proposal.est) || P.est}); }
    (j.recapImports = j.recapImports||[]).push({file, at:Date.now(), total:P.recapTotal});
  },
  pick(j){
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx,.xlsm';
    inp.onchange = async ()=>{ const f = inp.files[0]; if(!f) return;
      try{ await this.load(await f.arrayBuffer()); this.review(j, this.parse(), f.name); }
      catch(e){ console.error(e); toast('Could not read that Recap Sheet: ' + (e.message||e)); } };
    inp.click();
  },
  review(j, P, file){
    const b = this.preview(j, P), d = b.suggested - P.recapTotal, ok = Math.abs(d) < 1;
    const cnt = (k,l)=>P[k].length ? `<li>${P[k].length} ${l}</li>` : '';
    $('#pickBox').innerHTML = `<h3>Import Recap Sheet</h3>
      <div class="note">${esc(file)}${P.name?' · '+esc(P.name):''}${P.est?' · '+esc(P.est):''}</div>
      <ul style="margin:10px 0 10px 18px">${cnt('takeoff','takeoff items')}${cnt('quotes','quoted material lines')}${cnt('estLabor','labor lines')}${cnt('estOther','expense lines')}${cnt('rentals','equipment lines')}${cnt('subs','subcontractor lines')}</ul>
      <div class="note">Tax ${P.markup.salesTax}% · O&amp;P ${P.markup.op}% · Gas, oil &amp; expendables ${Math.round(P.markup.gasPct*100)/100}% of labor</div>
      <div class="sum" style="margin-top:10px"><div class="r"><span>Recap TOTAL BID</span><b>${money(P.recapTotal,2)}</b></div><div class="r"><span>Bid builder after import</span><b>${money(b.suggested,2)}</b></div>
      <div class="r"><span>${ok?'✓ They match':'Difference'}</span><b>${ok?'':money(d,2)}</b></div></div>
      <div class="note" style="margin-top:6px">The bid builder's current lines are replaced. If it has lines now, they are saved in Revision history first.</div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn" id="crCancel">Cancel</button><button class="btn primary" id="crGo">Import</button></div>`;
    $('#pick').classList.add('open');
    $('#crCancel').onclick = ()=>$('#pick').classList.remove('open');
    $('#crGo').onclick = ()=>{ this.apply(j, P, file); $('#pick').classList.remove('open'); bidTab = 'bt'; changed(); toast(`Imported ${file}`); };
  },

  /* ---------- builder -> a filled Recap Sheet ---------- */
  /* sets a cell, adding it (and its row) when the form has it empty; refuses formula cells */
  put(xml, ref, val){
    if(val==null || val==='') return xml;
    if(XL.has(xml, ref)) return XL.set(xml, ref, val);
    const row = +ref.match(/\d+$/)[0], col = XLCalc.colNum(ref.match(/^[A-Z]+/)[0]);
    const xmlEsc = t => String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    const cell = typeof val==='string' ? `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(val)}</t></is></c>` : `<c r="${ref}"><v>${+val}</v></c>`;
    const rm = xml.match(new RegExp(`<row r="${row}"[^>]*?(?:/>|>([\\s\\S]*?)</row>)`));
    if(!rm){ // new row, in order
      const rows = [...xml.matchAll(/<row r="(\d+)"/g)], nxt = rows.find(m=>+m[1] > row);
      const r = `<row r="${row}">${cell}</row>`;
      if(nxt) return xml.slice(0, nxt.index) + r + xml.slice(nxt.index);
      return xml.replace('</sheetData>', r + '</sheetData>').replace('<sheetData/>', `<sheetData>${r}</sheetData>`);
    }
    if(rm[0].endsWith('/>')) return xml.slice(0, rm.index) + rm[0].replace(/\/>$/, `>${cell}</row>`) + xml.slice(rm.index + rm[0].length);
    const inner = rm[1], cells = [...inner.matchAll(/<c r="([A-Z]+)\d+"/g)], after = cells.find(m=>XLCalc.colNum(m[1]) > col);
    const ni = after ? inner.slice(0, after.index) + cell + inner.slice(after.index) : inner + cell;
    const start = rm.index + rm[0].indexOf('>') + 1;
    return xml.slice(0, start) + ni + xml.slice(start + inner.length);
  },
  async fill(j, opt={}){
    try{
      const buf = await (await fetch('templates/recap.xlsx')).arrayBuffer(), ents = Zip.read(buf), {map} = await XL.sheets(ents);
      const X = {}; for(const nm of ['RECAP','QUOTED MATERIAL','GENERAL','CIVIL','CONCRETE','STEEL','EQUIPMENT','SUBCONTRACTORS']) X[nm] = await Zip.text(map[nm]);
      const put = (sh, ref, v) => { X[sh] = this.put(X[sh], ref, v); };
      const m = j.markup, b = bidBuild(j), w = (+m.waste||0)/100, P = j.proposal||{};
      put('RECAP','C2', j.name||''); put('RECAP','C3', P.est||j.sv||''); put('RECAP','K6', (+m.salesTax||0)/100); put('RECAP','K7', (+m.op||0)/100);
      put('RECAP','C63', (+m.gasPct||0)/100);
      // quoted material
      j.quotes.filter(x=>x.use!=='No').slice(0,19).forEach((q,i)=>{ const r = 2+i; put('QUOTED MATERIAL','A'+r, [q.supplier, q.desc].filter(Boolean).join(' - ')||'Quoted material'); put('QUOTED MATERIAL','B'+r, +q.amount||0);
        put('QUOTED MATERIAL','C'+r, (+m.salesTax||0)/100); put('QUOTED MATERIAL','D'+r, (+m.op||0)/100); });
      // takeoff lines go to the GENERAL tab (waste put into the quantity); their hours go on the labor rows below
      let g = 3; const misc = (j.takeoff||[]).map(t=>[t, (+t.qty||0)*(t.waste==='No'?1:1+w)]);
      misc.forEach(([t, qty])=>{ if(g>30) return; put('GENERAL','A'+g, t.item); put('GENERAL','B'+g, Math.round(qty*1000)/1000); put('GENERAL','C'+g, +t.mu||0); put('GENERAL','D'+g, t.unit||''); put('GENERAL','F'+g, 0); put('GENERAL','G'+g, t.unit||''); g++; });
      // labor: rows the form leaves open for typing (rate in D is a plain number there)
      const groups = {}, add = (key, h, wage, ti, fb) => { const G = groups[key] = groups[key] || {h:0, e:0, ti:0, fb:0}; G.h += h; G.e += h*wage; G.ti += h*wage*ti; G.fb += h*fb; };
      const ins = jobRates(j).ins;
      j.estLabor.forEach(l=>{ const c = laborLine(l, j), h = +l.hours||0, ti = (l.ti!=null&&l.ti!=='') ? +l.ti : ins;
        add((/super/i.test(l.cls)?'S':'L') + (l.timeType==='Straight Time'?'ST':'OT'), h, c.wage, ti, c.hw); });
      if(b.takeoffHrs){ const r = rateFor('Labor', j); add('LST', b.takeoffHrs, r.st, ins, r.hw); }
      const ROW = {SST:18, LST:20, SOT:32, LOT:33};
      for(const [k, G] of Object.entries(groups)){ if(!G.h) continue; const r = ROW[k];
        put('RECAP','C'+r, Math.round(G.h*1000)/1000); put('RECAP','D'+r, Math.round(G.e/G.h*10000)/10000); put('RECAP','F'+r, G.e ? G.ti/G.e : 0); put('RECAP','H'+r, G.fb/G.h); }
      // expenses
      const used = new Set();
      j.estOther.forEach(o=>{ let r = +Object.keys(this.EXP_ROWS).find(k=>this.EXP_ROWS[k]===o.desc && !used.has(+k));
        if(!r) r = [60,61,55,56].find(k=>!used.has(k)); if(!r) return; used.add(r);
        const q = (+o.qty && +o.unit) ? +o.qty : 1, u = (+o.qty && +o.unit) ? +o.unit : (+o.amount||0);
        if(this.EXP_ROWS[r]!==o.desc) put('RECAP','B'+r, (o.desc==='Other' ? (o.notes||'Other') : o.desc).toUpperCase());
        put('RECAP','C'+r, q); put('RECAP','E'+r, u); });
      // equipment: spare rows 31-35 of the first column take every line, with its own rate
      j.rentals.filter(x=>x.use!=='No').slice(0,5).forEach((x,i)=>{ const r = 31+i; put('EQUIPMENT','A'+r, x.equip||'Equipment');
        put('EQUIPMENT','B'+r, (+x.qty||1)*(+x.dur||0)); put('EQUIPMENT','C'+r, (+x.rate||0) + ((+x.freight||0)/Math.max(1,(+x.qty||1)*(+x.dur||0)))); put('EQUIPMENT','D'+r, x.per||''); });
      // subs
      const sel = j.subs.filter(x=>x.status==='Selected'), act = s => s.type==='Action trade' || s.type==='Action dept';
      sel.filter(s=>!act(s)).slice(0,4).forEach((s,i)=>{ put('SUBCONTRACTORS','A'+(5+i), s.company||s.trade||'Subcontractor'); put('SUBCONTRACTORS','B'+(5+i), +s.amount||0); put('SUBCONTRACTORS','C'+(5+i), (+m.op||0)/100); });
      sel.filter(act).slice(0,8).forEach((s,i)=>{ put('SUBCONTRACTORS','A'+(17+i), s.company||s.trade||'Action trade'); put('SUBCONTRACTORS','B'+(17+i), +s.amount||0); });

      // work the form's formulas out and compare
      const sheets = {}; for(const [nm, e] of Object.entries(map)) if(e) sheets[nm] = {xml: X[nm] || await Zip.text(e)};
      const sst = ents.find(x=>x.name==='xl/sharedStrings.xml');
      XLCalc.run(sheets, sst ? await Zip.text(sst) : '');
      const recapTotal = this.num('RECAP','K77');
      // XLCalc.write gives back null when no saved value changed: then the sheet goes in as we filled it
      for(const nm of Object.keys(X)){ const w = XLCalc.write(nm, X[nm]); await Zip.setText(map[nm], typeof w==='string' && w ? w : X[nm]); }
      for(const e of ents) if(/\.(xml|rels)$/.test(e.name)){ const t = (await Zip.text(e)).trimStart(); if(!t.startsWith('<')) throw new Error('Part ' + e.name + ' came out empty'); }
      // make Excel recalculate when it opens the file
      const wbE = ents.find(x=>x.name==='xl/workbook.xml'); let wb = await Zip.text(wbE);
      wb = /<calcPr\b/.test(wb) ? wb.replace(/<calcPr\b([^>]*?)\/?>/, (m0, a)=>`<calcPr${a.replace(/\s*fullCalcOnLoad="[^"]*"/,'')} fullCalcOnLoad="1"/>`) : wb.replace('</workbook>', '<calcPr fullCalcOnLoad="1"/></workbook>');
      await Zip.setText(wbE, wb);
      const blob = new Blob([await Zip.write(ents).arrayBuffer()], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
      const n = (j.recaps = j.recaps||[]).filter(x=>x.kind==='made').length;
      const file = `${(P.est||j.sv||'').trim()} ${j.name||'Job'} Recap Sheet${n?' Rev '+n:''}.xlsx`.trim().replace(/[\\/:*?"<>|]+/g,'-');
      if(!opt.noSave) await JobFiles.deliver(j, '01 Estimating & Proposals', file, blob);
      j.recaps.push({kind:'made', file, at:new Date().toISOString(), total:b.suggested, recapTotal});
      Store.save();
      const ok = Math.abs(recapTotal - b.suggested) < 1;
      toast(ok ? `${file} made. Its TOTAL BID ${money(recapTotal,2)} matches the bid builder.` : `${file} made. Check it: the sheet shows ${money(recapTotal,2)}, the builder ${money(b.suggested,2)}.`);
      return {file, recapTotal, builder:b.suggested, blob};
    }catch(e){ console.error(e); toast('Could not make the Recap Sheet: ' + (e.message||e)); }
  }
};

/* ==========================================================================
   JOB FILES ON DISK (desktop program). Each job has a folder in the projects
   folder with the five civil folders. Proposals and recap sheets made here are
   saved straight into "01 Estimating & Proposals" as new files.
   ========================================================================== */
const CIVIL_SUBS = ['01 Estimating & Proposals','02 Purchasing','03 Project Management','04 Drawings & Photos','05 Closeout'];
const JobFiles = {
  on: () => !!(window.desktop && window.desktop.files),
  cache: {},
  setting: () => Store.settings.rootFolder,
  folder(j){
    const top = folderJob(j);
    if(!top.folderName){
      const nm = [top.sv || top.jobNo, top.name].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|\x00-\x1f]+/g,'-').replace(/\s+/g,' ').replace(/[. ]+$/,'').trim().slice(0,120);
      top.folderName = nm || 'Untitled job'; Store.save();
    }
    return top.folderName;
  },
  async save(j, sub, name, blob){
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const p = await window.desktop.files.save(this.setting(), this.folder(j), sub, name, bytes);
    delete this.cache[j.id]; return p;
  },
  /* desktop: into the job folder; browser: download */
  async deliver(j, sub, name, blob){
    if(this.on()){ const p = await this.save(j, sub, name, blob); if(openId) renderDrawer(); return p; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href), 60000); return name;
  },
  card(j){
    if(!this.on()) return '';
    const sub = this.sub = this.sub || CIVIL_SUBS[0];
    return `<div class="card njfiles" id="civFiles"><div class="njfh"><h4>Files</h4><div class="btns">
        <button class="btn sm" id="cfOpen">📁 Open job folder</button>
        <label class="btn sm">⬆ Add files<input type="file" multiple id="cfAdd" hidden></label>
        <select id="cfSub" class="inl" aria-label="Folder for added files">${CIVIL_SUBS.map(s=>`<option ${s===sub?'selected':''}>${esc(s)}</option>`).join('')}</select></div></div>
      <div class="njlist" id="cfList"><div class="njempty">Loading…</div></div>
      <div class="njfoot"><span>Job folder: <code id="cfPath">${esc(this.folder(j))}</code>. Files are never written over: a second copy gets a new name.</span></div></div>`;
  },
  async refresh(j){
    const box = document.getElementById('cfList'); if(!box) return;
    try{
      const L = await window.desktop.files.list(this.setting(), this.folder(j));
      const ago = t => new Date(t).toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'});
      box.innerHTML = L.length ? CIVIL_SUBS.concat(['']).map(s=>{ const F = L.filter(x=>(x.sub||'')===s || (s==='' && !CIVIL_SUBS.includes(x.sub))); if(!F.length) return '';
        return `<div class="note" style="margin:8px 0 4px;font-weight:600">${esc(s||'Other')}</div>` + F.map((x,i)=>`<div class="njrow" style="display:flex;gap:8px;align-items:center;padding:4px 0">
          <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.rel.includes('/')?x.rel.split('/').slice(1).join('/')+'/':'')}${esc(x.name)}</span>
          <span class="note">${ago(x.mtime)}</span><button class="btn sm" data-cfo="${esc(x.path)}">Open</button><button class="btn sm ghost" data-cfs="${esc(x.path)}">Show in folder</button></div>`).join(''); }).join('')
        : `<div class="njempty">No files yet. Proposals and recap sheets you make are saved here, in ${esc(CIVIL_SUBS[0])}.</div>`;
      box.querySelectorAll('[data-cfo]').forEach(b=>b.onclick=()=>window.desktop.files.open(this.setting(), b.dataset.cfo).catch(e=>toast('Could not open it: '+e.message)));
      box.querySelectorAll('[data-cfs]').forEach(b=>b.onclick=()=>window.desktop.files.show(this.setting(), b.dataset.cfs));
    }catch(e){ box.innerHTML = `<div class="njempty">Could not read the job folder: ${esc(e.message||e)}</div>`; }
  },
  wire(j){
    if(!document.getElementById('civFiles')) return;
    $('#cfOpen').onclick = ()=>window.desktop.files.openFolder(this.setting(), this.folder(j)).catch(e=>toast(e.message));
    $('#cfSub').onchange = e=>{ this.sub = e.target.value; };
    $('#cfAdd').onchange = async e=>{ const fs = [...e.target.files]; let n = 0;
      for(const f of fs){ try{ await this.save(j, this.sub, f.name, f); n++; }catch(err){ toast('Could not add '+f.name+': '+err.message); } }
      if(n) toast(`${n} file${n>1?'s':''} added to ${this.sub}`); this.refresh(j); };
    this.refresh(j);
  }
};
if(JobFiles.on()){
  window.civilFilesCard = j => JobFiles.card(j);
  const _rdCivil = renderDrawer;
  renderDrawer = function(){
    _rdCivil.apply(this, arguments);
    const j = Store.get(openId); if(!j) return;
    const bf = document.getElementById('bfCard'); if(bf) bf.remove();          // plumbing buyout tools are not part of the civil program
    const D = document.getElementById('drawer');
    D.querySelectorAll('.card > h4').forEach(h=>{ const c = h.parentElement; if(/material quotes/i.test(h.textContent) && !c.querySelector('.tabs.jt')) c.remove(); });
    D.querySelectorAll('#qTab').forEach(q=>{ const c = q.closest('.card'); if(!c || c.id==='civFiles') return; if(c.querySelector('.tabs.jt')) q.remove(); else c.remove(); });
    JobFiles.wire(j);
  };
}
