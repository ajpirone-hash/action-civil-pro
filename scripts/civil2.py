"""Second pass: take out the plumbing business content and put the civil estimate in.
Everything civil comes from the company's own Recap Sheet, proposals and forms."""
import sys, re
p = sys.argv[1]
s = open(p, encoding='utf-8').read()
def sub(old, new, count=1):
    global s
    n = s.count(old)
    if n != count: raise SystemExit(f'expected {count}, found {n}: {old[:90]!r}')
    s = s.replace(old, new)
def resub(pat, new, flags=re.S):
    global s
    s2, n = re.subn(pat, new, s, count=1, flags=flags)
    if n != 1: raise SystemExit('pattern not found: ' + pat[:90])
    s = s2

# ---------- settings defaults: only civil numbers ----------
sub("""  hotelRate: 200,
  perDiem: 75,""", """  hotelRate: 0,
  perDiem: 0,""")
resub(r"  recap: \{ consumablesPerMH: 0.*?\},\n  civil: \{ wastePct: 10, markupPct: 20, proposalValidDays: 30, docFont: 'Arial', docFontSize: 11 \},",
 """  // From the company Recap Sheet: 8% sales tax on material and equipment, one O&P % on every part of the bid.
  recap: { op: 20, salesTax: 8, waste: 10, gasPct: 0 },
  civil: { proposalValidDays: 30, docFont: 'Arial', docFontSize: 11, signName: '', signTitle: 'Project Manager', signEmail: '', signCell: '', estPrefix: 'GC' },""")
sub("bidTotal:0, bidStatus:'Estimating', awardDate:'', federal:false,", "bidTotal:0, bidStatus:'Estimating', awardDate:'', federal:false, takeoff:[], proposal:null,")

# ---------- the estimate: civil recap structure ----------
resub(r"/\* Payment & performance bond – same formula.*?\nfunction bidBuild\(j\)\{.*?\n\}\n(?=/\* Linked change orders)", r'''/* Civil jobs carry no bond. Kept as stubs so older screens that ask get "none". */
const bondApplies = () => false;
function bondFor(){ return {lines:[], total:0}; }

/* Bid build-up, following the company Recap Sheet (RECAP tab):
   Material  = takeoff items (with waste) + quoted material, + sales tax, + O&P
   Labor     = labor estimate hours + takeoff hours at the labor rates, + O&P
   Expenses  = job expenses + gas, oil & expendables (% of labor), + O&P
   Equipment = equipment lines, + sales tax, + O&P
   Subs      = outside subs + O&P; Action trades at their own price (no markup)
   Total bid = all of the above                                               */
function rentalLine(r){ return (+r.qty||1)*(+r.rate||0)*(+r.dur||0) + (+r.freight||0); }
function expenseLine(o){ return (+o.qty && +o.unit) ? (+o.qty)*(+o.unit) : (+o.amount||0); }
function bidBuild(j){
  const m = j.markup, op = (+m.op||0)/100, taxR = (+m.salesTax||0)/100;
  const T = takeoffTotals(j);
  const quoted = j.quotes.filter(x=>x.use!=='No').reduce((a,x)=>a+(+x.amount||0),0);
  const matSub = T.mat + quoted, tax = matSub*taxR, matCost = matSub + tax, matOP = matCost*op, matPrice = matCost + matOP;

  const hours = j.estLabor.reduce((a,l)=>a+(+l.hours||0),0) + T.hrs;
  const labCost = j.estLabor.reduce((a,l)=>a+laborLine(l,j).cost,0) + takeoffLabor(j, T.hrs);
  const labOP = labCost*op;
  const otherExp = j.estOther.reduce((a,o)=>a+expenseLine(o),0);
  const gas = (labCost+labOP)*(+m.gasPct||0)/100;
  const expenses = otherExp + gas, expOP = expenses*op;
  const labExpOP = labOP + expOP, labExpPrice = labCost + expenses + labExpOP;

  const equipBase = j.rentals.filter(x=>x.use!=='No').reduce((a,x)=>a+rentalLine(x),0);
  const equipTax = equipBase*taxR, equipCost = equipBase + equipTax, equipOP = equipCost*op;
  const sel = j.subs.filter(x=>x.status==='Selected');
  const actionDepts = sel.filter(x=>x.type==='Action trade' || x.type==='Action dept').reduce((a,x)=>a+(+x.amount||0),0);
  const outside = sel.filter(x=>!(x.type==='Action trade' || x.type==='Action dept')).reduce((a,x)=>a+(+x.amount||0),0);
  const subOutOP = outside*op;
  const subOP = subOutOP + equipOP, subPrice = actionDepts + outside + subOutOP + equipCost + equipOP;

  const price = matPrice + labExpPrice + subPrice;
  const markupTotal = matOP + labExpOP + subOP;
  return {takeoffMat:T.mat, takeoffHrs:T.hrs, quoted, tax, matCost, matOP, matPrice, hours, labCost, labOP, gas, otherExp, expenses, expOP, labExpOP, labExpPrice,
          equipBase, equipTax, equipCost, equipOP, actionDepts, outside, subOutOP, subOP, subPrice, rentals:equipCost, markupTotal,
          price, bond:{lines:[], total:0}, suggested: price, civilOnly: price - actionDepts,
          mat: T.mat + quoted, subs: actionDepts + outside, lab: labCost, other: expenses};
}
''')
# job costing log: a plain expense log instead of hotel nights / per diem days
sub("""function travelLine(t){
  const s = Store.settings, hotel=(+t.nights||0)*s.hotelRate, pd=(+t.days||0)*s.perDiem;
  return {hotel, pd, total: hotel+pd};
}""", """function travelLine(t){
  const s = Store.settings, hotel=(+t.nights||0)*(+s.hotelRate||0), pd=(+t.days||0)*(+s.perDiem||0);   // older lines
  return {hotel, pd, total: (+t.amount||0) + hotel + pd};
}""")
resub(r"  trav:\{label:'Hotel & Per Diem', key:'travel',\n    cols:\[.*?\],\n    extraHead:.*?\n", """  trav:{label:'Job expenses', key:'travel',
    cols:[['Date','date','date'],['Expense','desc','select','EXPENSES'],['Details','notes'],['Amount','amount','money']],
""")
s = s.replace("['trav','Hotel & Per Diem','Hotel & Per Diem']", "['trav','Job expenses','Permits, per diem, motel, travel and other job costs']")

# ---------- bid builder tabs ----------
resub(r"  bq:\{label:'Supplier Quotes', key:'quotes',\n    cols:\[.*?\],\n    total:j=>bidBuild\(j\)\.mat, totalLabel:'Quotes used in bid'\},",
"""  bt:{label:'Takeoff', key:'takeoff', editNum:true,
    cols:[['Section','sec'],['Item','item'],['Qty','qty','number'],['Unit','unit'],['Material $/unit','mu','number'],['Labor hrs/unit','hu','number'],['Waste','waste','select',['Yes','No']]],
    extraHead:['Material','Hours'], extra:(r,j)=>{ const t = takeoffLine(r,j); return [money(t.mat,2), (Math.round(t.hrs*100)/100).toLocaleString()]; },
    total:j=>takeoffTotals(j).mat, totalLabel:'Takeoff material (with waste)'},
  bq:{label:'Quoted Material', key:'quotes',
    cols:[['Supplier','supplier'],['Quote #','quote'],['Description','desc'],['Date','date','date'],['Amount','amount','money'],['Use in bid','use','select',['Yes','No']]],
    total:j=>bidBuild(j).quoted, totalLabel:'Quoted material used in bid'},""")
resub(r"    cols:\[\['Company','company'\],\['Trade / scope','trade','select','TRADES'\],\['Type','type','select',\['Outside sub','Action dept'\]\],",
      "    cols:[['Company','company'],['Scope','trade'],['Type','type','select',['Outside sub','Action trade']],")
resub(r"  br:\{label:'Equipment Rentals', key:'rentals',\n    cols:\[.*?\],\n", """  br:{label:'Equipment', key:'rentals',
    cols:[['Equipment','equip'],['Qty','qty','number'],['Rate per','per','select',['Day','Week','Month','Load','Trip','Lot']],['Rate','rate','money'],['How many (days, weeks…)','dur','number'],['Use in bid','use','select',['Yes','No']]],
""")
sub("total:j=>bidBuild(j).rentals, totalLabel:'Rentals used in bid'},", "total:j=>bidBuild(j).equipBase, totalLabel:'Equipment before tax'},")
resub(r"  bo:\{label:'Job Expenses', key:'estOther',\n    cols:\[.*?\],\n", """  bo:{label:'Expenses', key:'estOther',
    cols:[['Expense','desc','select','EXPENSES'],['Details','notes'],['Quantity','qty','number'],['Unit cost','unit','money']],
    extraHead:['Total'], extra:r=>[money(expenseLine(r),2)],
""")
# lists: only the civil recap's own
resub(r"const TRADES = \[.*?\];", "const TRADES = [];")
resub(r"const EXPENSES = \[.*?\];", "const EXPENSES = ['Permit','Drug testing','Per diem','Motel','Travel','Office and storage','Telephones','Project manager trips','Other'];")

# builder card: civil tabs, settings strip, totals box
resub(r"  const SET = \{\n    bq:.*?\n  \};\n  const bond = bondApplies\(j,b\.price\);\n", """  const SET = {
    bt: calcPanel(j),
    bq: `${f(`Sales tax ${pin('salesTax',j)}%`, b.tax)}${f(`O&amp;P ${pin('op',j)}%`, b.matOP)}`,
    bs: `${f(`O&amp;P on outside subs ${pin('op',j)}%`, b.subOutOP)}<span class="bf">Action trades are added at their own price.</span>`,
    br: equipPanel(j) + `${f(`Sales tax ${pin('salesTax',j)}%`, b.equipTax)}${f(`O&amp;P ${pin('op',j)}%`, b.equipOP)}`,
    bl: `<span class="bf">Takeoff hours <b>${(Math.round(b.takeoffHrs*10)/10).toLocaleString()}</b> are priced at the Labor rate</span>${f(`O&amp;P ${pin('op',j)}%`, b.labOP)}`,
    bo: `${f(`Gas, oil &amp; expendables ${pin('gasPct',j)}% of labor`, b.gas)}${f(`O&amp;P ${pin('op',j)}%`, b.expOP)}`
  };
""")
resub(r"    <div class=\"tabs\">\$\{\['bq','bs','br','bl','bo'\]", "    <div class=\"tabs\">${['bt','bq','bl','br','bs','bo']")
resub(r"""      <div class="bt3">\n.*?<div class="bbtns">\n        <button class="btn primary" id="useBid">Use as bid total</button>\n.*?</div>\n""", """      <div class="bt3 civtot">
        <div><span>Material</span><b>${money(b.matPrice)}</b></div>
        <div><span>Labor</span><b>${money(b.labCost+b.labOP)}</b></div>
        <div><span>Expenses</span><b>${money(b.expenses+b.expOP)}</b></div>
        <div><span>Equipment</span><b>${money(b.equipCost+b.equipOP)}</b></div>
        <div><span>Subcontractors</span><b>${money(b.actionDepts+b.outside+b.subOutOP)}</b></div>
      </div>
      <div class="note bnote">Total hours ${(Math.round(b.hours*10)/10).toLocaleString()} · O&amp;P ${money(b.markupTotal)}${b.actionDepts?` · Civil only (less Action trades) ${money(b.civilOnly)}`:''}</div>
      <div class="r big"><span>Total bid</span><b>${money(b.suggested)}</b></div>
      <div class="bbtns">
        <button class="btn primary" id="useBid">Use as bid total</button>
        <button class="btn" id="propBtn">📄 Proposal</button>
      </div>
""")
sub("let bidTab = 'bq';", "let bidTab = 'bt';")
sub("const SNAP_KEYS = ['quotes','subs','rentals','estLabor','estOther','markup','rates','federal','bidBond','bidTotal'];",
    "const SNAP_KEYS = ['takeoff','quotes','subs','rentals','estLabor','estOther','markup','rates','bidTotal'];")
sub("""  const rows = [['Material price','matPrice'],['Labor & expenses','labExpPrice'],['Subcontracts & rentals','subPrice'],['Bond','bondT'],['Total','suggested']];""",
    """  const rows = [['Material','matPrice'],['Labor & expenses','labExpPrice'],['Equipment & subs','subPrice'],['Total','suggested']];""")
# a typed price on a takeoff line is remembered
sub("  wrap.querySelectorAll('[data-edit]').forEach(s=>s.onchange=()=>{ j[L.key][+s.dataset.edit][s.dataset.ek] = s.type==='number' ? +s.value : s.value; changed();",
    "  wrap.querySelectorAll('[data-edit]').forEach(s=>s.onchange=()=>{ j[L.key][+s.dataset.edit][s.dataset.ek] = s.type==='number' ? +s.value : s.value; if(L.key==='takeoff' && (s.dataset.ek==='mu'||s.dataset.ek==='hu')) rememberPrice(j[L.key][+s.dataset.edit]); changed();")
sub("  $('#useBid').onclick = ()=>{", "  bindCalc(j); bindEquip(j); if($('#propBtn')) $('#propBtn').onclick = ()=>Proposal.open(j);\n  $('#useBid').onclick = ()=>{")

# ---------- New bid: no federal question; the steps are Details, Takeoff, Proposal ----------
resub(r"""        <div class="fedq" id="njFed"><b>Is this a federal job\?</b>.*?</div>\n        </div>\n""", "")
sub("""      const name = $('#nName').value.trim(), fed = document.querySelector('input[name=nFed]:checked'), err = $('#njErr');""",
    """      const name = $('#nName').value.trim(), err = $('#njErr');""")
sub("""      if(!fed){ err.textContent = 'Answer: is this a federal job?'; $('#njFed').classList.add('njneed'); return; }\n""", "")
s = s.replace("bidStatus:'Estimating', federal: fed.value==='yes',", "bidStatus:'Estimating', federal: false,")
sub("""      Store.jobs.unshift(j); Store.save(); filter = 'Active'; bidTab = 'bq'; render(); openJob(j.id);
      this.recapStep(j);""", """      Store.jobs.unshift(j); Store.save(); filter = 'Active'; bidTab = 'bt'; render(); this.close(); openJob(j.id);
      toast('Bid created. Start the takeoff with a calculator.');""")
sub("""  resume(j){ const n = stage(j); if(n<3) this.recapStep(j); else this.letterStep(j); },""",
    """  resume(j){ const n = stage(j); if(n<2){ bidTab = 'bt'; renderDrawer(); const c = $('#drawer .civcalc'); if(c) c.scrollIntoView({block:'center', behavior:'smooth'}); } else Proposal.open(j); },""")
sub("const LAB = ['Details','Recap','Review','Quote letter'];", "const LAB = ['Details','Takeoff','Proposal'];")
sub("<div class=\"njstepm\">Step <b>${cur+1} of 4</b>", "<div class=\"njstepm\">Step <b>${cur+1} of 3</b>")
sub("const STEPS = ['Details','Import recap','Review','Quote letter'];\nfunction stage(j){ return (j.letter && j.letter.made) ? 4 : (j.recapImports||[]).length ? 3 : 1; }",
    "const STEPS = ['Details','Takeoff','Proposal'];\nfunction stage(j){ return (j.proposal && j.proposal.made) ? 3 : (j.takeoff||[]).length ? 2 : 1; }")
sub("  const n = stage(j); if(j.bidStatus==='Bid Sent' && n>=4) return '';", "  const n = stage(j); if(j.bidStatus==='Bid Sent' && n>=3) return '';")
sub("    ${n>=4 ? `<span class=\"pill ok\">Ready to send</span>`", "    ${n>=3 ? `<span class=\"pill ok\">Ready to send</span>`")

# ---------- Actions menu: civil items only ----------
sub("""    h += it('letter','✉','Quote letter','Word + PDF, saved to Files');
    h += it('rfi','?','RFI (request for information)', (j.rfis||[]).length ? (j.rfis.length+' on this job · new one or the log') : 'Company RFI form, Word + PDF, saved to Files');
    h += it('recap','⬇','Import a recap (.xlsx)','Fills the bid builder, copy saved to Files');
""", """    h += it('proposal','📄','Proposal','Word, from the company proposal');
""")
sub("    if(a==='complete') return completeJob(j);", "    if(a==='proposal') return Proposal.open(j);\n    if(a==='complete') return completeJob(j);")
sub("'Mark job completed','Removes quote PDFs online. PC files stay.')", "'Mark job completed','Marks the job completed')")
sub("""    if(window.Walk) h += it('walk','✓','Site walkthrough', esc(Walk.sum(j)));\n""", "")
sub("""  if(!ed && window.Walk) h += `<div class="sep"></div><div class="grp">Field</div>` + it('walk','✓','Site walkthrough', esc(Walk.sum(j)));\n""", "")

# ---------- Project Manager: no plumbing phases ----------
resub(r"""        <button type="button" class="pmopt" data-pmstart="phases"><b>By plumbing phase</b>.*?</button>\n""", "")

# ---------- settings: no bond text, no hotel/per diem, civil fields ----------
resub(r"""    <h4 style="margin:16px 0 6px;font-size:13px;color:var\(--muted\);text-transform:uppercase">Payment &amp; performance bond \(federal jobs\)</h4>\n    <div class="note">.*?</div>\n""", "")
sub("""      <div class="f"><label>Hotel rate / night</label><input data-s="hotelRate" type="number" step="any" value="${s.hotelRate}"></div>
      <div class="f"><label>Per diem / day</label><input data-s="perDiem" type="number" step="any" value="${s.perDiem}"></div>
""", "")
# change orders: no federal question either
resub(r"""    <div class="fedq"><b>Is this a federal job\?</b>\n      <div class="note" id="ncoFedNote">.*?</div>\n    </div>\n""", "")
sub("""      $('#ncoFedNote').textContent = `The main job is ${P.federal?'federal':'not federal'}. Federal jobs get the payment & performance bond added to the bid automatically.`;\n""", "")
sub("""    const P = chosen && Store.get(chosen), name = $('#ncoName').value.trim(), fed = document.querySelector('input[name=ncoFed]:checked');""", """    const P = chosen && Store.get(chosen), name = $('#ncoName').value.trim();""")
sub("""    if(!fed){ toast('Answer: is this a federal job?'); return; }
    const j = normalizeJob({id:'job-'+Date.now(), sv:$('#ncoSv')""", """    const j = normalizeJob({id:'job-'+Date.now(), sv:$('#ncoSv')""")
sub("""      federal: fed.value==='yes', parentId: P.id,""", """      federal: false, parentId: P.id,""")
sub("""    $('#newCO').classList.remove('open'); bidTab='bq'; render(); openJob(j.id);""", """    $('#newCO').classList.remove('open'); bidTab='bt'; render(); openJob(j.id);""")
open(p, 'w', encoding='utf-8').write(s)
print('ok')
