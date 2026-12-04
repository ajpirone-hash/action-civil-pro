/* Action Civil PRO: Main Dashboard (home screen).
   Tiles: active projects, outstanding estimates & proposals, upcoming projects & site walks,
   employee schedules, outstanding sub quotes, materials to order, delivery status,
   equipment rentals, reminders & tasks, job-ready status, plus one search bar for
   every project and every document in the job folders.
   Data it adds to a job (all optional): workStart, workEnd, siteWalks[], crew[], orders[],
   onRent[], tasks[], ready{}. Settings: employees[], tasks[] (tasks with no job). */
(function(){
const q1 = s => document.querySelector(s);
const E = s => (typeof esc === 'function' ? esc(s) : String(s==null?'':s));
const rid = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
const iso = d => { const x = new Date(d); return new Date(x - x.getTimezoneOffset()*6e4).toISOString().slice(0,10); };
const TODAY = () => iso(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const fd = s => s ? new Date(s + 'T12:00:00').toLocaleDateString('en-US', {month:'short', day:'numeric'}) : '';
const fdw = s => s ? new Date(s + 'T12:00:00').toLocaleDateString('en-US', {weekday:'short', month:'short', day:'numeric'}) : '';
const ft = t => { if(!t) return ''; const [h, m] = t.split(':').map(Number); return ((h % 12) || 12) + ':' + String(m).padStart(2,'0') + (h < 12 ? ' AM' : ' PM'); };
const days = s => Math.round((new Date(s + 'T12:00:00') - new Date(TODAY() + 'T12:00:00')) / 864e5);
const when = s => { if(!s) return ''; const n = days(s); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n < 0 ? `${-n} days ago` : n < 7 ? fdw(s) : fd(s); };
const tag = j => (typeof jid === 'function' ? jid(j) : j.sv) || '';
const live = j => !['Lost','No Bid'].includes(j.bidStatus) && !j.completedDate;
const isKid = j => typeof isChild === 'function' && isChild(j);

function ensure(j){
  ['siteWalks','crew','orders','onRent','tasks'].forEach(k => { if(!Array.isArray(j[k])) j[k] = []; });
  if(!j.ready || typeof j.ready !== 'object') j.ready = {};
  if(j.workStart === undefined) j.workStart = ''; if(j.workEnd === undefined) j.workEnd = '';
  return j;
}
const S = () => { const s = Store.settings; if(!Array.isArray(s.employees)) s.employees = []; if(!Array.isArray(s.tasks)) s.tasks = []; return s; };
const jobs = () => Store.jobs.filter(j => !isKid(j)).map(ensure);
const save = () => { if(typeof changed === 'function') changed(); else { Store.save(); Dash.render(); } };

/* ---------- what each entry form asks ---------- */
const EQUIP_NAMES = () => typeof CIVIL_EQUIP !== 'undefined' ? [...new Set(CIVIL_EQUIP.map(x => x[0]))] : [];
const KIND = {
  walk:  {label:'Site walk', key:'siteWalks', f:[['date','Date','date',1],['time','Time','time'],['who','Who is going'],['notes','Notes','area'],['done','Walk done','check']]},
  crew:  {label:'Crew schedule', key:'crew', f:[['emp','Employee','emp',1],['from','From','date',1],['to','To (blank = one day)','date'],['notes','Notes / shift']]},
  order: {label:'Material order', key:'orders', f:[['item','Material','text',1],['qty','Quantity'],['supplier','Supplier'],['needBy','Needed on site','date'],['status','Status',['To order','Ordered','Delivered']],['po','PO #'],['eta','Delivery date','date']]},
  rent:  {label:'Equipment rental', key:'onRent', f:[['equip','Equipment','equip',1],['vendor','Rental company'],['from','On rent','date'],['to','Off rent','date'],['status','Status',['Booked','On rent','Off rent']],['notes','Notes']]},
  task:  {label:'Task or reminder', key:'tasks', f:[['text','Task','text',1],['due','Due','date'],['done','Done','check']], general:true},
  sub:   {label:'Sub quote request', key:'subs', f:[['company','Company','text',1],['trade','Scope'],['contact','Contact'],['phone','Phone / email'],['due','Quote due','date'],['amount','Quote $ (when it comes in)','num'],['status','Status',['Invited','Quoted','Selected','Declined']]]},
  dates: {label:'Project dates', single:true, f:[['workStart','Project start','date'],['workEnd','Project finish','date']]}
};

/* ---------- derived lists ---------- */
function outstandingSubs(){
  const L = [];
  jobs().filter(live).forEach(j => (j.subs||[]).forEach((s, i) => { if(s.status === 'Invited' || (!+s.amount && !['Declined','Selected'].includes(s.status))) L.push({j, s, i}); }));
  return L.sort((a, b) => String(a.s.due||'9999').localeCompare(String(b.s.due||'9999')));
}
function events(){
  const t = TODAY(), L = [];
  jobs().filter(live).forEach(j => {
    j.siteWalks.forEach((w, i) => { if(!w.done && w.date && w.date >= addDays(t, -14)) L.push({date:w.date, time:w.time, kind:'walk', j, i, text:'Site walk' + (w.who ? ' · ' + w.who : '')}); });
    if(j.bidStatus === 'Awarded' && j.workStart && j.workStart >= t) L.push({date:j.workStart, kind:'start', j, text:'Project starts' + (j.workEnd ? ' · finishes ' + fd(j.workEnd) : '')});
  });
  return L.sort((a, b) => (a.date + (a.time||'')).localeCompare(b.date + (b.time||'')));
}
function ready(j){
  ensure(j);
  const eqNeeded = (j.rentals||[]).some(r => r.use !== 'No');
  const C = [
    {k:'dates', label:'Start date set', ok:!!j.workStart, kind:'dates'},
    {k:'walk', label:'Site walk done', ok:j.siteWalks.length ? j.siteWalks.every(w => w.done) : !!j.ready.walk, manual:!j.siteWalks.length, kind:'walk'},
    {k:'crew', label:'Crew scheduled', ok:j.crew.length > 0, kind:'crew'},
    {k:'mat', label:'Materials ordered', ok:j.orders.length > 0 && !j.orders.some(o => o.status === 'To order'), kind:'order'},
    {k:'subs', label:'Subs confirmed', ok:!(j.subs||[]).some(s => s.status === 'Invited' || s.status === 'Quoted'), kind:'sub'},
    {k:'eq', label:'Equipment booked', ok:eqNeeded ? j.onRent.length > 0 : true, kind:'rent'},
    {k:'permit', label:'Permits / approvals', ok:!!j.ready.permit, manual:true},
  ];
  return {C, n:C.filter(c => c.ok).length};
}
function weekStart(s){ const d = new Date(s + 'T12:00:00'); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return iso(d); }
function crewOn(name, date){
  const L = [];
  jobs().forEach(j => j.crew.forEach((c, i) => { if(c.emp === name && c.from && date >= c.from && date <= (c.to || c.from)) L.push({j, c, i}); }));
  return L;
}

/* ---------- page ---------- */
const Dash = window.Dash = {
  week: null, q: '', docs: null, docQ: '',
  on(){ return document.body.classList.contains('dashon'); },
  show(){
    document.body.classList.add('dashon'); document.body.classList.remove('pmon');
    if(typeof closeJob === 'function' && openId) closeJob();
    this.nav(); this.render(); window.scrollTo({top:0});
  },
  hide(){ document.body.classList.remove('dashon'); this.nav(); },
  nav(){
    const on = this.on();
    const b = q1('#btnDash'); if(b) b.classList.toggle('on', on);
    if(on){ const a = q1('#btnJobs'), p = q1('#btnPM'); if(a) a.classList.remove('on'); if(p) p.classList.remove('on'); }
  },
  render(){
    if(!this.on()) return;
    const el = q1('#dashPage'); if(!el) return;
    if(!el.querySelector('.dsearch')) this.frame(el);
    const ae = document.activeElement;
    const box = el.querySelector('#dashBody');
    if(ae && box.contains(ae) && /INPUT|SELECT|TEXTAREA/.test(ae.tagName)) return;
    box.innerHTML = this.body(); this.wire(box);
  },
  frame(el){
    el.innerHTML = `<div class="dash">
      <div class="dhead"><div><h1>Dashboard</h1><p id="dashDate"></p></div>
        <div class="dsearch"><input id="dashQ" type="search" placeholder="Search all projects and documents (name, SV #, customer, item, words inside proposals, recaps, PDFs…)" autocomplete="off" spellcheck="false">
          <div id="dashRes" class="dres" hidden></div></div></div>
      <div id="dashBody"></div></div>`;
    const inp = el.querySelector('#dashQ'), res = el.querySelector('#dashRes');
    let h;
    inp.oninput = () => { this.q = inp.value; clearTimeout(h); this.results(res); h = setTimeout(() => this.searchDocs(res), 300); };
    inp.onkeydown = e => { if(e.key === 'Escape'){ inp.value = ''; this.q = ''; res.hidden = true; } };
    document.addEventListener('click', e => { if(!el.querySelector('.dsearch').contains(e.target)) res.hidden = true; });
    inp.onfocus = () => { if(this.q) res.hidden = false; };
  },
  /* project + document search */
  hay(j){
    const p = j.proposal || {};
    return [j.name, j.sv, typeof jnum === 'function' ? jnum(j) : '', j.recapLocation, j.recapDesc, j.notes, j.bidStatus, p.est, p.attn, p.addr, p.re, p.summary, p.scope,
      ...(j.subs||[]).map(s => s.company + ' ' + (s.trade||'')), ...(j.quotes||[]).map(x => x.supplier + ' ' + (x.desc||'')),
      ...(j.takeoff||[]).map(x => x.item), ...j.orders.map(o => o.item + ' ' + (o.supplier||'') + ' ' + (o.po||'')),
      ...j.onRent.map(r => r.equip + ' ' + (r.vendor||'')), ...j.tasks.map(t => t.text), ...j.crew.map(c => c.emp)].filter(Boolean).join(' • ').toLowerCase();
  },
  results(res){
    const w = this.q.toLowerCase().split(/\s+/).filter(Boolean);
    if(!w.length){ res.hidden = true; return; }
    const P = Store.jobs.map(ensure).filter(j => { const h = this.hay(j); return w.every(x => h.includes(x)); }).slice(0, 12);
    const D = this.docQ === this.q && this.docs ? this.docs : null;
    res.innerHTML = `<div class="dgrp">Projects <span>${P.length}</span></div>` +
      (P.length ? P.map(j => `<button class="drow" data-oj="${E(j.id)}"><b>${E(tag(j))}</b> ${E(j.name)} <span class="dmeta">${E(j.bidStatus)}${+j.bidTotal ? ' · ' + money(j.bidTotal) : ''}</span></button>`).join('') : '<div class="dnone">No projects match.</div>') +
      `<div class="dgrp">Documents ${D ? `<span>${D.length}</span>` : '<span>searching…</span>'}</div>` +
      (D ? (D.length ? D.map((f, i) => `<div class="drow doc"><div class="dmain"><b>${E(f.name)}</b><div class="dmeta">${E(f.job || 'Projects folder')}${f.sub ? ' / ' + E(f.sub) : ''}${f.snippet ? ' · “' + E(f.snippet) + '”' : ''}</div></div>
          <button class="btn sm" data-dopen="${i}">Open</button><button class="btn sm ghost" data-dshow="${i}">Show in folder</button></div>`).join('') : '<div class="dnone">No documents match.</div>') : '');
    res.hidden = false;
    res.querySelectorAll('[data-oj]').forEach(b => b.onclick = () => { res.hidden = true; openJob(b.dataset.oj); });
    const root = Store.settings.rootFolder;
    res.querySelectorAll('[data-dopen]').forEach(b => b.onclick = () => window.desktop.files.open(root, D[+b.dataset.dopen].path).catch(e => toast('Could not open it: ' + e.message)));
    res.querySelectorAll('[data-dshow]').forEach(b => b.onclick = () => window.desktop.files.show(root, D[+b.dataset.dshow].path));
  },
  async searchDocs(res){
    const q = this.q; if(!q.trim() || !(window.desktop && window.desktop.files && window.desktop.files.search)) { this.docs = []; this.docQ = q; this.results(res); return; }
    try{ const D = await window.desktop.files.search(Store.settings.rootFolder, q); if(q !== this.q) return; this.docs = D; this.docQ = q; }
    catch(e){ this.docs = []; this.docQ = q; }
    this.results(res);
  },

  body(){
    const t = TODAY(), J = jobs();
    q1('#dashDate').textContent = new Date().toLocaleDateString('en-US', {weekday:'long', month:'long', day:'numeric', year:'numeric'});
    const active = J.filter(j => j.bidStatus === 'Awarded' && !j.completedDate);
    const est = J.filter(j => ['Estimating','Bid Sent'].includes(j.bidStatus));
    const ev = events(), subs = outstandingSubs();
    const toOrder = [], deliv = [], rent = [], tasks = [];
    J.filter(live).forEach(j => {
      j.orders.forEach((o, i) => { if(o.status === 'To order' || !o.status) toOrder.push({j, o, i}); else if(o.status === 'Ordered' || (o.status === 'Delivered' && o.eta && o.eta >= addDays(t, -7))) deliv.push({j, o, i}); });
      j.onRent.forEach((r, i) => { if(r.status !== 'Off rent') rent.push({j, r, i}); });
      j.tasks.forEach((x, i) => { if(!x.done) tasks.push({j, x, i}); });
    });
    S().tasks.forEach((x, i) => { if(!x.done) tasks.push({j:null, x, i}); });
    toOrder.sort((a, b) => String(a.o.needBy||'9999').localeCompare(String(b.o.needBy||'9999')));
    deliv.sort((a, b) => String(a.o.eta||'9999').localeCompare(String(b.o.eta||'9999')));
    rent.sort((a, b) => String(a.r.to||'9999').localeCompare(String(b.r.to||'9999')));
    tasks.sort((a, b) => String(a.x.due||'9999').localeCompare(String(b.x.due||'9999')));
    const due = s => s && s < t ? 'late' : s && days(s) <= 3 ? 'soon' : '';
    const jl = j => j ? `<button class="jl" data-oj="${E(j.id)}">${E(tag(j) || j.name)}</button>` : '<span class="jl gen">General</span>';
    const empty = (txt, kind) => `<div class="dempty">${txt}${kind ? ` <button class="lnk" data-add="${kind}">Add one</button>` : ''}</div>`;
    const tile = (id, title, n, inner, add, cls='') => `<section class="dt ${cls}" id="dt-${id}"><div class="dth"><h3>${title}</h3>${n !== null ? `<span class="dn">${n}</span>` : ''}<span class="sp"></span>${add || ''}</div><div class="dtb">${inner}</div></section>`;
    const addBtn = (kind, txt='+ Add') => `<button class="btn sm" data-add="${kind}">${txt}</button>`;
    const val = active.reduce((a, j) => a + (+j.bidTotal||0), 0), estVal = est.reduce((a, j) => a + (+j.bidTotal||0), 0);

    const stats = `<div class="dstats">
      <div><span>Active projects</span><b>${active.length}</b><small>${money(val)} under contract</small></div>
      <div><span>Open estimates & proposals</span><b>${est.length}</b><small>${money(estVal)} bid</small></div>
      <div><span>Next 14 days</span><b>${ev.filter(e => e.date <= addDays(t, 14)).length}</b><small>site walks & starts</small></div>
      <div><span>Waiting on</span><b>${subs.length + toOrder.length}</b><small>${subs.length} sub quote${subs.length===1?'':'s'} · ${toOrder.length} to order</small></div>
      <div><span>Tasks due</span><b>${tasks.filter(x => x.x.due && x.x.due <= addDays(t, 3)).length}</b><small>${tasks.filter(x => x.x.due && x.x.due < t).length} late</small></div></div>`;

    // 1 active projects
    const actT = active.length ? `<table class="dtab"><tbody>${active.map(j => { const r = ready(j);
      return `<tr data-pmj="${E(j.id)}" class="click"><td><b>${E(tag(j))}</b> ${E(j.name)}<div class="dmeta">${j.workStart ? fd(j.workStart) + (j.workEnd ? ' – ' + fd(j.workEnd) : '') : 'Start date not set'}</div></td>
        <td class="num">${money(j.bidTotal)}</td><td class="num"><span class="rb ${r.n === r.C.length ? 'ok' : r.n >= r.C.length - 2 ? 'mid' : 'no'}">${r.n}/${r.C.length} ready</span></td></tr>`; }).join('')}</tbody></table>`
      : empty('No awarded projects yet. Mark a bid Awarded and it shows here.');
    // 2 estimates
    const estT = est.length ? `<table class="dtab"><tbody>${est.sort((a, b) => (a.bidStatus === b.bidStatus ? 0 : a.bidStatus === 'Estimating' ? -1 : 1) || String(b.startDate).localeCompare(String(a.startDate))).map(j => {
      const p = j.proposal || {}, st = j.bidStatus === 'Bid Sent' ? `Sent ${when(j.sentDate)}` : p.made ? 'Proposal made' : 'Estimating';
      return `<tr data-oj="${E(j.id)}" class="click"><td><b>${E(tag(j))}</b> ${E(j.name)}<div class="dmeta">${E(p.est ? p.est + ' · ' : '')}${E(st)}</div></td>
        <td><span class="st" style="--c:${typeof sColor === 'function' ? sColor(j.bidStatus) : '#888'}">${E(j.bidStatus)}</span></td><td class="num">${+j.bidTotal ? money(j.bidTotal) : '<span class="dmeta">no total</span>'}</td></tr>`; }).join('')}</tbody></table>`
      : empty('No open estimates. Press + New bid to start one.');
    // 3 upcoming
    const evT = ev.length ? `<ul class="dlist">${ev.slice(0, 12).map(e => `<li class="${e.date < t ? 'late' : ''}"><span class="dd"><b>${when(e.date)}</b>${e.time ? '<br>' + ft(e.time) : ''}</span>
        <span class="dmain"><span class="ic ${e.kind}">${e.kind === 'walk' ? 'Site walk' : 'Start'}</span> ${jl(e.j)} ${E(e.j.name)}<div class="dmeta">${E(e.text)}</div></span>
        ${e.kind === 'walk' ? `<button class="btn sm" data-walkdone="${E(e.j.id)}|${e.i}">Done</button><button class="btn sm ghost" data-edit="walk|${E(e.j.id)}|${e.i}">Edit</button>` : `<button class="btn sm ghost" data-edit="dates|${E(e.j.id)}">Edit</button>`}</li>`).join('')}</ul>`
      : empty('Nothing coming up. Add a site walk, or set a start date on an awarded project.', 'walk');
    // 4 employee schedule
    const ws = this.week || weekStart(t), dd = [0,1,2,3,4,5,7,8,9,10,11,12].map(n => addDays(ws, n)), emps = S().employees;
    const schT = emps.length ? `<div class="dweek"><button class="btn sm ghost" data-wk="-7">‹</button><b>${fd(ws)} – ${fd(addDays(ws, 12))}</b><button class="btn sm ghost" data-wk="7">›</button>${ws !== weekStart(t) ? '<button class="lnk" data-wk="0">This week</button>' : ''}</div>
      <div class="tscroll"><table class="dsched"><thead><tr><th></th>${dd.map((d, di) => `<th class="${d === t ? 'tod' : ''} ${di === 6 ? 'wk2' : ''}">${new Date(d + 'T12:00:00').toLocaleDateString('en-US', {weekday:'short'})}<br><span>${fd(d)}</span></th>`).join('')}</tr></thead>
      <tbody>${emps.map((e, ei) => `<tr><th>${E(e.name)}${e.trade ? `<span>${E(e.trade)}</span>` : ''}</th>${dd.map((d, di) => { const L = crewOn(e.name, d);
        return `<td class="${d === t ? 'tod' : ''} ${di === 6 ? 'wk2' : ''}" data-cell="${ei}|${d}">${L.map(x => `<button class="cj" data-edit="crew|${E(x.j.id)}|${x.i}" title="${E(x.j.name + (x.c.notes ? ' · ' + x.c.notes : ''))}">${E(tag(x.j) || x.j.name)}</button>`).join('') || '<span class="free">+</span>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`
      : empty('Add your crew once, then schedule them on jobs.') + '<div style="margin-top:8px"><button class="btn sm primary" data-emps>Add employees</button></div>';
    // 5 sub quotes
    const subT = subs.length ? `<table class="dtab"><tbody>${subs.map(x => `<tr><td><b>${E(x.s.company || 'Sub')}</b> ${E(x.s.trade || '')}<div class="dmeta">${jl(x.j)} ${x.s.contact ? E(x.s.contact) + ' · ' : ''}${E(x.s.phone || '')}</div></td>
        <td class="${due(x.s.due)}">${x.s.due ? 'Due ' + when(x.s.due) : '<span class="dmeta">no due date</span>'}</td><td><button class="btn sm ghost" data-edit="sub|${E(x.j.id)}|${x.i}">Edit</button></td></tr>`).join('')}</tbody></table>`
      : empty('No sub quotes outstanding.', 'sub');
    // 6 materials to order
    const ordT = toOrder.length ? `<table class="dtab"><tbody>${toOrder.map(x => `<tr><td><b>${E(x.o.item)}</b>${x.o.qty ? ' · ' + E(x.o.qty) : ''}<div class="dmeta">${jl(x.j)} ${E(x.o.supplier || '')}</div></td>
        <td class="${due(x.o.needBy)}">${x.o.needBy ? 'Need ' + when(x.o.needBy) : ''}</td><td class="nowrap"><button class="btn sm" data-ordered="${E(x.j.id)}|${x.i}">Ordered</button> <button class="btn sm ghost" data-edit="order|${E(x.j.id)}|${x.i}">Edit</button></td></tr>`).join('')}</tbody></table>`
      : empty('Nothing waiting to be ordered.', 'order');
    // 7 delivery status
    const delT = deliv.length ? `<table class="dtab"><tbody>${deliv.map(x => { const late = x.o.status === 'Ordered' && x.o.eta && x.o.eta < t;
      return `<tr><td><b>${E(x.o.item)}</b>${x.o.qty ? ' · ' + E(x.o.qty) : ''}<div class="dmeta">${jl(x.j)} ${E(x.o.supplier || '')}${x.o.po ? ' · PO ' + E(x.o.po) : ''}</div></td>
        <td>${x.o.status === 'Delivered' ? '<span class="pillok">Delivered</span>' : late ? `<span class="pilllate">Late · was ${fd(x.o.eta)}</span>` : x.o.eta ? 'Arrives ' + when(x.o.eta) : '<span class="dmeta">no date yet</span>'}</td>
        <td class="nowrap">${x.o.status === 'Ordered' ? `<button class="btn sm" data-delivered="${E(x.j.id)}|${x.i}">Delivered</button> ` : ''}<button class="btn sm ghost" data-edit="order|${E(x.j.id)}|${x.i}">Edit</button></td></tr>`; }).join('')}</tbody></table>`
      : empty('No deliveries on the way. Mark a material Ordered and it shows here.');
    // 8 rentals
    const renT = rent.length ? `<table class="dtab"><tbody>${rent.map(x => { const off = x.r.to && x.r.status === 'On rent' && days(x.r.to) <= 2;
      return `<tr><td><b>${E(x.r.equip)}</b><div class="dmeta">${jl(x.j)} ${E(x.r.vendor || '')}</div></td>
        <td><span class="${x.r.status === 'On rent' ? 'pillon' : 'pillbk'}">${E(x.r.status || 'Booked')}</span> <span class="dmeta">${x.r.from ? fd(x.r.from) : ''}${x.r.to ? ' – ' + fd(x.r.to) : ''}</span>${off ? `<div class="${x.r.to < t ? 'late' : 'soon'}">Call off rent ${when(x.r.to)}</div>` : ''}</td>
        <td class="nowrap"><button class="btn sm" data-rentnext="${E(x.j.id)}|${x.i}">${x.r.status === 'On rent' ? 'Off rent' : 'On rent'}</button> <button class="btn sm ghost" data-edit="rent|${E(x.j.id)}|${x.i}">Edit</button></td></tr>`; }).join('')}</tbody></table>`
      : empty('No equipment on rent.', 'rent');
    // 9 tasks
    const tskT = tasks.length ? `<ul class="dlist tasks">${tasks.map(x => `<li class="${due(x.x.due)}"><label class="chk"><input type="checkbox" data-taskdone="${x.j ? E(x.j.id) : ''}|${x.i}"></label>
        <span class="dmain">${E(x.x.text)}<div class="dmeta">${jl(x.j)} ${x.x.due ? 'Due ' + when(x.x.due) : ''}</div></span><button class="btn sm ghost" data-edit="task|${x.j ? E(x.j.id) : ''}|${x.i}">Edit</button></li>`).join('')}</ul>`
      : empty('No open tasks.', 'task');
    // 10 job ready
    const rdy = J.filter(j => j.bidStatus === 'Awarded' && !j.completedDate && (!j.workStart || j.workStart >= addDays(t, -30)));
    const rdyT = rdy.length ? rdy.map(j => { const r = ready(j);
      return `<div class="rj"><div class="rjh">${jl(j)} <b>${E(j.name)}</b><span class="sp"></span><span class="rb ${r.n === r.C.length ? 'ok' : r.n >= r.C.length - 2 ? 'mid' : 'no'}">${r.n === r.C.length ? 'Job ready' : r.n + ' of ' + r.C.length}</span></div>
        <div class="rjc">${r.C.map(c => `<button class="rc ${c.ok ? 'ok' : ''}" data-ready="${E(j.id)}|${c.k}|${c.manual ? 1 : 0}|${c.kind || ''}" title="${c.manual ? 'Click to tick or untick' : c.ok ? '' : 'Click to add'}">${c.ok ? '✓' : '○'} ${E(c.label)}</button>`).join('')}</div></div>`; }).join('')
      : empty('Job-ready checks show here for awarded projects.');

    return stats + `<div class="dgrid">
      ${tile('act', 'Active projects', active.length, actT)}
      ${tile('est', 'Outstanding estimates & proposals', est.length, estT)}
      ${tile('up', 'Upcoming projects & site walks', ev.length, evT, addBtn('walk', '+ Site walk') + ' ' + addBtn('dates', '+ Start date'))}
      ${tile('sch', 'Employee schedules', null, schT, emps.length ? addBtn('crew', '+ Schedule') + ' <button class="btn sm ghost" data-emps>Employees</button>' : '', 'wide')}
      ${tile('sub', 'Outstanding subcontractor quotes', subs.length, subT, addBtn('sub', '+ Request'))}
      ${tile('ord', 'Materials to order', toOrder.length, ordT, addBtn('order'))}
      ${tile('del', 'Material delivery status', deliv.length, delT)}
      ${tile('rent', 'Equipment rentals', rent.length, renT, addBtn('rent'))}
      ${tile('task', 'Project reminders & tasks', tasks.length, tskT, addBtn('task'))}
      ${tile('ready', 'Job-ready status', rdy.length, rdyT, '', 'wide')}
    </div>`;
  },
  wire(box){
    const at = s => { const [id, i] = s.split('|'); const j = id ? Store.get(id) : null; return {j, i:+i}; };
    box.querySelectorAll('[data-oj]').forEach(b => b.onclick = e => { e.stopPropagation(); openJob(b.dataset.oj); });
    box.querySelectorAll('[data-pmj]').forEach(b => b.onclick = () => { if(window.PM){ Dash.hide(); PM.show(b.dataset.pmj); } else openJob(b.dataset.pmj); });
    box.querySelectorAll('[data-add]').forEach(b => b.onclick = () => this.form(b.dataset.add));
    box.querySelectorAll('[data-edit]').forEach(b => b.onclick = e => { e.stopPropagation(); const [k, id, i] = b.dataset.edit.split('|'); this.form(k, id || null, i === undefined ? null : +i); });
    box.querySelectorAll('[data-emps]').forEach(b => b.onclick = () => this.employees());
    box.querySelectorAll('[data-wk]').forEach(b => b.onclick = () => { const n = +b.dataset.wk; this.week = n ? addDays(this.week || weekStart(TODAY()), n) : null; this.render(); });
    box.querySelectorAll('[data-cell]').forEach(c => c.onclick = e => { if(e.target.closest('.cj')) return; const [ei, d] = c.dataset.cell.split('|'); this.form('crew', null, null, {emp:S().employees[+ei].name, from:d, to:d}); });
    box.querySelectorAll('[data-walkdone]').forEach(b => b.onclick = () => { const {j, i} = at(b.dataset.walkdone); j.siteWalks[i].done = true; save(); toast('Site walk marked done'); });
    box.querySelectorAll('[data-ordered]').forEach(b => b.onclick = () => { const {j, i} = at(b.dataset.ordered); const o = j.orders[i]; o.status = 'Ordered'; save(); toast(o.item + ' marked ordered'); this.form('order', j.id, i); });
    box.querySelectorAll('[data-delivered]').forEach(b => b.onclick = () => { const {j, i} = at(b.dataset.delivered); const o = j.orders[i]; o.status = 'Delivered'; o.eta = TODAY(); save(); toast(o.item + ' delivered'); });
    box.querySelectorAll('[data-rentnext]').forEach(b => b.onclick = () => { const {j, i} = at(b.dataset.rentnext); const r = j.onRent[i];
      if(r.status === 'On rent'){ r.status = 'Off rent'; r.to = r.to && r.to < TODAY() ? r.to : TODAY(); } else { r.status = 'On rent'; if(!r.from) r.from = TODAY(); } save(); });
    box.querySelectorAll('[data-taskdone]').forEach(c => c.onchange = () => { const {j, i} = at(c.dataset.taskdone); (j ? j.tasks : S().tasks)[i].done = true; save(); toast('Task done'); });
    box.querySelectorAll('[data-ready]').forEach(b => b.onclick = () => { const [id, k, man, kind] = b.dataset.ready.split('|'); const j = Store.get(id);
      if(man === '1'){ ensure(j).ready[k] = !j.ready[k]; save(); } else if(kind) this.form(kind, id); });
  },

  /* ---------- entry forms ---------- */
  form(kind, jobId = null, idx = null, preset = {}){
    const K = KIND[kind]; if(!K) return;
    const J = jobs().filter(j => live(j) || j.id === jobId).sort((a, b) => (a.bidStatus === 'Awarded' ? -1 : 0) - (b.bidStatus === 'Awarded' ? -1 : 0) || String(a.name).localeCompare(String(b.name)));
    const job = jobId ? Store.get(jobId) : null; if(job) ensure(job);
    const list = job ? (K.key ? job[K.key] : null) : (kind === 'task' && jobId === null && idx !== null ? S().tasks : null);
    const cur = K.single ? (job || {}) : (idx !== null && list ? list[idx] : null) || {};
    const v = Object.assign({}, cur, preset);
    if(kind === 'order' && !v.status) v.status = 'To order';
    if(kind === 'rent' && !v.status) v.status = 'Booked';
    if(kind === 'sub' && !v.status) v.status = 'Invited';
    const fld = ([k, label, type = 'text', req]) => {
      const val = v[k] == null ? '' : v[k];
      if(Array.isArray(type)) return `<div class="f"><label>${E(label)}</label><select data-k="${k}">${type.map(o => `<option ${o === val ? 'selected' : ''}>${E(o)}</option>`).join('')}</select></div>`;
      if(type === 'check') return `<div class="f fchk"><label><input type="checkbox" data-k="${k}" ${val ? 'checked' : ''}> ${E(label)}</label></div>`;
      if(type === 'area') return `<div class="f full"><label>${E(label)}</label><textarea data-k="${k}" rows="2">${E(val)}</textarea></div>`;
      if(type === 'emp') return `<div class="f"><label>${E(label)}${req ? ' *' : ''}</label><input data-k="${k}" list="dEmpL" value="${E(val)}"><datalist id="dEmpL">${S().employees.map(e => `<option value="${E(e.name)}">`).join('')}</datalist></div>`;
      if(type === 'equip') return `<div class="f"><label>${E(label)}${req ? ' *' : ''}</label><input data-k="${k}" list="dEqL" value="${E(val)}"><datalist id="dEqL">${EQUIP_NAMES().map(e => `<option value="${E(e)}">`).join('')}</datalist></div>`;
      return `<div class="f"><label>${E(label)}${req ? ' *' : ''}</label><input data-k="${k}" type="${type === 'num' ? 'number' : type}" ${type === 'num' ? 'step="any"' : ''} value="${E(val)}"></div>`;
    };
    const edit = idx !== null && !K.single;
    let m = q1('#dashModal'); if(!m){ m = document.createElement('div'); m.className = 'modal'; m.id = 'dashModal'; m.innerHTML = '<div class="box" style="width:min(560px,94%)"></div>'; document.body.appendChild(m); }
    const bx = m.querySelector('.box');
    bx.innerHTML = `<h3>${edit ? 'Edit ' : ''}${E(K.label)}</h3>
      <div class="form dform">
        <div class="f full"><label>Project</label><select id="dfJob" ${edit ? 'disabled' : ''}>${K.general ? `<option value="">No project (general)</option>` : '<option value="">Choose a project…</option>'}${J.map(j => `<option value="${E(j.id)}" ${job && job.id === j.id ? 'selected' : ''}>${E((tag(j) ? tag(j) + ' · ' : '') + j.name)} (${E(j.bidStatus)})</option>`).join('')}</select></div>
        ${K.f.map(fld).join('')}</div>
      <div class="dfoot">${edit ? '<button class="btn danger" id="dfDel">Delete</button>' : ''}<span class="sp"></span><button class="btn" id="dfNo">Cancel</button><button class="btn primary" id="dfOk">${edit ? 'Save' : 'Add'}</button></div>`;
    m.classList.add('open');
    const close = () => m.classList.remove('open');
    bx.querySelector('#dfNo').onclick = close;
    m.onclick = e => { if(e.target === m) close(); };
    const first = bx.querySelector('[data-k]'); if(first) setTimeout(() => first.focus(), 30);
    if(edit) bx.querySelector('#dfDel').onclick = () => { list.splice(idx, 1); close(); save(); toast(K.label + ' deleted'); };
    bx.querySelector('#dfOk').onclick = () => {
      const jid2 = bx.querySelector('#dfJob').value, j = jid2 ? ensure(Store.get(jid2)) : null;
      if(!j && !K.general) return toast('Choose a project');
      const o = {}; bx.querySelectorAll('[data-k]').forEach(i => { o[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? (i.value === '' ? '' : +i.value) : i.value.trim(); });
      const miss = K.f.find(f => f[3] && !o[f[0]]); if(miss) return toast(miss[1] + ' is needed');
      if(kind === 'crew'){
        if(o.to && o.to < o.from) return toast('The To date is before the From date');
        if(!S().employees.some(e => e.name.toLowerCase() === o.emp.toLowerCase())) S().employees.push({name:o.emp, trade:''});
        else o.emp = S().employees.find(e => e.name.toLowerCase() === o.emp.toLowerCase()).name;
      }
      if(K.single) Object.assign(j, o);
      else if(edit) Object.assign(list[idx], o);
      else { o.id = rid(); if(kind === 'sub'){ o.type = 'Outside sub'; if(o.amount === '') o.amount = 0; } (j ? j[K.key] : S().tasks).push(o); }
      close(); save(); toast(K.label + (edit ? ' saved' : ' added'));
    };
  },
  employees(){
    let m = q1('#dashModal'); if(!m){ m = document.createElement('div'); m.className = 'modal'; m.id = 'dashModal'; m.innerHTML = '<div class="box" style="width:min(560px,94%)"></div>'; document.body.appendChild(m); }
    const bx = m.querySelector('.box');
    bx.innerHTML = `<h3>Employees</h3><p class="note" style="margin:0 0 10px">One per line: name, then a comma and their trade if you like. For example <i>Mike Ross, Carpenter Foreman</i>.</p>
      <textarea id="dfEmps" rows="10" style="width:100%">${E(S().employees.map(e => e.name + (e.trade ? ', ' + e.trade : '')).join('\n'))}</textarea>
      <div class="dfoot"><span class="sp"></span><button class="btn" id="dfNo">Cancel</button><button class="btn primary" id="dfOk">Save</button></div>`;
    m.classList.add('open');
    const close = () => m.classList.remove('open');
    bx.querySelector('#dfNo').onclick = close;
    bx.querySelector('#dfOk').onclick = () => {
      Store.settings.employees = bx.querySelector('#dfEmps').value.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [name, ...t] = l.split(','); return {name:name.trim(), trade:t.join(',').trim()}; });
      close(); save(); toast('Employees saved');
    };
  },

  /* job drawer card: the same entries for one job */
  card(j){
    ensure(j);
    const sec = (kind, title, items, line) => `<div class="pts"><div class="ptsh"><b>${title}</b> <span class="dn">${items.length}</span><span class="sp"></span><button class="btn sm" data-padd="${kind}">+ Add</button></div>
      ${items.length ? items.map((x, i) => `<button class="ptr" data-pedit="${kind}|${i}">${line(x)}</button>`).join('') : ''}</div>`;
    const r = ready(j);
    return `<div class="card" id="dashJobCard"><h4>Project tracking <span class="sp" style="flex:1"></span><span class="rb ${r.n === r.C.length ? 'ok' : r.n >= r.C.length - 2 ? 'mid' : 'no'}">${r.n}/${r.C.length} job ready</span></h4>
      <div class="ptdates"><span>Project start <b>${j.workStart ? fd(j.workStart) : '—'}</b></span><span>Finish <b>${j.workEnd ? fd(j.workEnd) : '—'}</b></span><button class="btn sm ghost" data-padd="dates">Set dates</button></div>
      <div class="ptgrid">
      ${sec('walk', 'Site walks', j.siteWalks, w => `${w.done ? '✓ ' : ''}${fdw(w.date)}${w.time ? ' ' + ft(w.time) : ''}${w.who ? ' · ' + E(w.who) : ''}`)}
      ${sec('crew', 'Crew', j.crew, c => `${E(c.emp)} · ${fd(c.from)}${c.to && c.to !== c.from ? ' – ' + fd(c.to) : ''}`)}
      ${sec('order', 'Material orders', j.orders, o => `${E(o.item)}${o.qty ? ' · ' + E(o.qty) : ''} · <i>${E(o.status || 'To order')}</i>`)}
      ${sec('rent', 'Equipment on rent', j.onRent, x => `${E(x.equip)} · <i>${E(x.status || 'Booked')}</i>${x.to ? ' · off ' + fd(x.to) : ''}`)}
      ${sec('task', 'Tasks', j.tasks, x => `${x.done ? '✓ ' : ''}${E(x.text)}${x.due ? ' · ' + fd(x.due) : ''}`)}
      </div>
      <div class="rjc" style="margin-top:10px">${r.C.map(c => `<button class="rc ${c.ok ? 'ok' : ''}" data-pready="${c.k}|${c.manual ? 1 : 0}|${c.kind || ''}">${c.ok ? '✓' : '○'} ${E(c.label)}</button>`).join('')}</div></div>`;
  },
  wireCard(j){
    const c = q1('#dashJobCard'); if(!c) return;
    c.querySelectorAll('[data-padd]').forEach(b => b.onclick = () => this.form(b.dataset.padd, j.id));
    c.querySelectorAll('[data-pedit]').forEach(b => b.onclick = () => { const [k, i] = b.dataset.pedit.split('|'); this.form(k, j.id, +i); });
    c.querySelectorAll('[data-pready]').forEach(b => b.onclick = () => { const [k, man, kind] = b.dataset.pready.split('|'); if(man === '1'){ j.ready[k] = !j.ready[k]; save(); } else if(kind) this.form(kind, j.id); });
  }
};

/* ---------- styles ---------- */
const css = document.createElement('style'); css.textContent = `
#dashPage{display:none}
body.dashon main>:not(#dashPage){display:none!important}
body.dashon main::before{display:none!important}
body.dashon #dashPage{display:block}
header .btn#btnDash.on{background:rgba(255,255,255,.1);color:#fff}
@media (min-width:1181px){ header .btn#btnDash{order:2} }
.dash{color:var(--ink)}
.dhead{display:flex;align-items:flex-end;gap:18px;flex-wrap:wrap;margin:0 0 14px}
.dhead h1{margin:0;font:600 26px/1.2 var(--font);letter-spacing:-.02em}
.dhead p{margin:4px 0 0;color:var(--muted);font-size:14px}
.dsearch{flex:1;min-width:320px;position:relative}
.dsearch input{width:100%;box-sizing:border-box;background:var(--field);border:1px solid var(--line2);border-radius:12px;padding:11px 14px 11px 38px;font:inherit;font-size:14.5px;color:var(--ink);
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23889' stroke-width='2.2'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-3.5-3.5'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:13px 50%}
.dsearch input:focus{outline:0;box-shadow:0 0 0 3px var(--focus);border-color:var(--accent)}
.dres{position:absolute;left:0;right:0;top:calc(100% + 6px);z-index:30;background:var(--panel-solid,var(--panel));backdrop-filter:blur(18px);border:1px solid var(--line2);border-radius:12px;box-shadow:0 18px 40px -12px rgba(0,0,0,.35);max-height:70vh;overflow:auto;padding:6px}
.dgrp{font-size:11.5px;font-weight:650;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;padding:10px 10px 4px;display:flex;gap:6px}
.dgrp span{font-weight:500;text-transform:none;letter-spacing:0}
.drow{display:flex;gap:8px;align-items:center;width:100%;text-align:left;background:none;border:0;border-radius:8px;padding:8px 10px;font:inherit;font-size:14px;color:var(--ink);cursor:pointer}
.drow:hover{background:var(--accent-soft)}
.drow.doc{cursor:default}
.dmain{flex:1;min-width:0}
.dmeta{color:var(--muted);font-size:12.5px;font-weight:400}
.drow .dmeta{margin-left:auto}
.drow.doc .dmeta{margin-left:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dnone{color:var(--muted);font-size:13px;padding:6px 10px 10px}
.dstats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin:0 0 14px}
.dstats>div{background:var(--panel);border:1px solid var(--line);border-radius:var(--r);padding:12px 14px;box-shadow:var(--shadow);min-width:0}
.dstats span{display:block;font-size:12.5px;color:var(--muted);font-weight:550}
.dstats b{display:block;font-size:24px;font-weight:650;margin-top:2px}
.dstats small{display:block;color:var(--muted);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start}
@media (min-width:1500px){.dgrid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:900px){.dgrid,.dstats{grid-template-columns:1fr}}
.dt{background:var(--panel);border:1px solid var(--line);border-radius:var(--r);box-shadow:var(--shadow);min-width:0;display:flex;flex-direction:column}
.dt.wide{grid-column:1/-1}
.dt .dth{display:flex;align-items:center;gap:8px;padding:11px 14px;border-bottom:1px solid var(--line)}
.dt h3{margin:0;font-size:13px;font-weight:650;text-transform:uppercase;letter-spacing:.04em;color:var(--ink2)}
.dt .sp,.dfoot .sp,.rjh .sp,.ptsh .sp{flex:1}
.dn{background:var(--accent-soft);color:var(--accent);font-size:12px;font-weight:650;border-radius:999px;padding:1px 8px}
.dtb{padding:6px 14px 12px;max-height:360px;overflow:auto}
.dt.wide .dtb{max-height:none}
.dempty{color:var(--muted);font-size:13.5px;padding:10px 0}
.lnk{background:none;border:0;color:var(--accent);font:inherit;font-weight:600;cursor:pointer;padding:0}
.dtab{width:100%;border-collapse:collapse;font-size:13.5px}
.dtab td{padding:8px 6px;border-bottom:1px solid var(--line);vertical-align:middle}
.dtab tr:last-child td{border-bottom:0}
.dtab tr.click{cursor:pointer}.dtab tr.click:hover td{background:var(--accent-soft)}
.dtab .num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.nowrap{white-space:nowrap;text-align:right}
.late,.dtab td.late{color:var(--lost,#c0392b);font-weight:600}
.soon,.dtab td.soon{color:var(--sent,#d98a00);font-weight:600}
.jl{background:var(--fill,#f2f4f7);border:1px solid var(--line2);border-radius:6px;padding:0 6px;font:600 11.5px/18px var(--font);color:var(--ink2);cursor:pointer;margin-right:4px}
.jl.gen{cursor:default;display:inline-block}
.st{font-size:11.5px;font-weight:650;color:var(--c);border:1px solid var(--c);border-radius:999px;padding:1px 8px;white-space:nowrap}
.rb{font-size:11.5px;font-weight:650;border-radius:999px;padding:2px 9px;white-space:nowrap}
.rb.ok{background:rgba(22,163,74,.13);color:var(--won)}.rb.mid{background:rgba(217,119,6,.13);color:var(--sent)}.rb.no{background:rgba(220,38,38,.1);color:var(--lost)}
.pillok{color:var(--won);font-weight:600}.pilllate{color:var(--lost);font-weight:600}.pillon{color:var(--accent);font-weight:650}.pillbk{color:var(--muted);font-weight:600}
.dlist{list-style:none;margin:0;padding:0}
.dlist li{display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line);font-size:13.5px}
.dlist li:last-child{border-bottom:0}
.dlist .dd{width:86px;flex:none;font-size:12.5px;color:var(--muted)}.dlist .dd b{color:var(--ink);font-weight:650}
.dlist li.late .dd b{color:var(--lost)}
.ic{font-size:11px;font-weight:700;border-radius:5px;padding:1px 6px;margin-right:4px}
.ic.walk{background:rgba(124,58,237,.12);color:var(--est)}.ic.start{background:rgba(22,163,74,.13);color:var(--won)}
.dlist.tasks li.late .dmain{color:var(--lost)}
.chk input{width:17px;height:17px;cursor:pointer}
.dweek{display:flex;align-items:center;gap:8px;margin:4px 0 8px}
.dsched{width:100%;border-collapse:separate;border-spacing:0;font-size:13px}
.dsched th,.dsched td{border-bottom:1px solid var(--line);padding:6px;text-align:left;vertical-align:top;font-family:var(--font);text-transform:none;letter-spacing:0;background:none}
.dsched th.wk2,.dsched td.wk2{border-left:2px solid var(--line2)}
.dsched thead th{font-size:12px;color:var(--ink2);font-weight:650}
.dsched thead th span{font-weight:400;color:var(--muted)}
.dsched tbody th{width:170px;font-weight:600;white-space:nowrap}
.dsched tbody th span{display:block;font-weight:400;font-size:12px;color:var(--muted)}
.dsched td{cursor:pointer;min-width:78px}.dsched td:hover{background:var(--accent-soft)}
.dsched .tod{background:rgba(232,163,23,.08)}
.dsched .free{color:var(--line2);font-weight:700}
.cj{display:block;width:100%;text-align:left;margin:0 0 3px;background:var(--accent);color:var(--accent-ink);border:0;border-radius:6px;padding:3px 7px;font:600 12px var(--font);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rj{padding:8px 0;border-bottom:1px solid var(--line)}.rj:last-child{border-bottom:0}
.rjh{display:flex;align-items:center;gap:6px;font-size:13.5px;margin-bottom:6px}
.rjc{display:flex;flex-wrap:wrap;gap:6px}
.rc{background:var(--fill,#f3f4f6);border:1px dashed var(--line2);color:var(--muted);border-radius:999px;padding:3px 10px;font:500 12.5px var(--font);cursor:pointer}
.rc.ok{background:rgba(22,163,74,.1);border:1px solid rgba(22,163,74,.35);color:var(--won)}
.dform{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px}
.dform .f{display:flex;flex-direction:column;gap:4px}.dform .full{grid-column:1/-1}
.dform label{font-size:12px;color:var(--muted);font-weight:600}
.dform .fchk{justify-content:flex-end}.dform .fchk label{font-size:14px;color:var(--ink);display:flex;gap:8px;align-items:center;text-transform:none;letter-spacing:0;font-weight:500;cursor:pointer}
.dform .fchk input{width:18px!important;height:18px;flex:none;margin:0;padding:0;border:0;background:none;box-shadow:none;appearance:auto;-webkit-appearance:checkbox}
.dform input,.dform select,.dform textarea,#dfEmps{background:var(--field);border:1px solid var(--line2);border-radius:var(--rs,7px);padding:8px 10px;font:inherit;font-size:14px;color:var(--ink);box-sizing:border-box}
.dfoot{display:flex;gap:8px;margin-top:16px;align-items:center}
#dashJobCard .ptdates{display:flex;gap:18px;align-items:center;font-size:13.5px;margin-bottom:8px;color:var(--muted)}
#dashJobCard .ptdates b{color:var(--ink)}
.ptgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}
.pts{border:1px solid var(--line);border-radius:8px;padding:8px 10px}
.ptsh{display:flex;align-items:center;gap:6px;font-size:13px;margin-bottom:4px}
.ptr{display:block;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line);padding:5px 0;font:inherit;font-size:12.5px;color:var(--ink);cursor:pointer}
.ptr:hover{color:var(--accent)}
`;
document.head.appendChild(css);

/* ---------- hook into the app ---------- */
const main = q1('main');
if(main && !q1('#dashPage')){ const s = document.createElement('section'); s.id = 'dashPage'; s.setAttribute('aria-label', 'Dashboard'); main.appendChild(s); }
const jb = q1('#btnJobs');
if(jb && !q1('#btnDash')){ const b = document.createElement('button'); b.className = 'btn'; b.id = 'btnDash'; b.textContent = '🏠 Dashboard'; jb.parentNode.insertBefore(b, jb); b.onclick = () => Dash.show(); }
const wrapBtn = id => { const b = q1(id); if(!b) return; const was = b.onclick; b.onclick = function(){ Dash.hide(); if(was) return was.apply(this, arguments); }; };
wrapBtn('#btnJobs'); wrapBtn('#btnPM');
if(window.PM && PM.show){ const ps = PM.show.bind(PM); PM.show = function(){ Dash.hide(); return ps.apply(PM, arguments); }; }
const _render = render;
render = function(){ const r = _render.apply(this, arguments); try{ Dash.render(); }catch(e){ console.warn('dashboard', e); } return r; };
const _rd = renderDrawer;
renderDrawer = function(){
  const r = _rd.apply(this, arguments);
  try{
    const j = Store.get(openId); if(!j) return r;
    const D = q1('#drawer'), files = D.querySelector('#civFiles');
    const html = Dash.card(j), at = files || D.querySelector('.card');
    if(at){ at.insertAdjacentHTML(files ? 'afterend' : 'beforebegin', html); Dash.wireCard(j); }
  }catch(e){ console.warn('project tracking', e); }
  return r;
};
// close the drawer: the dashboard may need fresh numbers
const _cj = closeJob;
closeJob = function(){ const r = _cj.apply(this, arguments); try{ Dash.render(); }catch(_){} return r; };
// home screen on start (unless a link asked for another page)
if(!/^#pm/.test(location.hash)) Dash.show();
})();
