/* Action Civil PRO: Project Management inside the job window.
   - A "Project" card at the top of every job: customer & contacts, estimate / SV / job numbers,
     project manager, location, start & completion dates, status, scope of work.
   - Tabs in that card: Overview, Site walks (notes + pictures), Change orders, Daily reports,
     Punch list, History.
   - Project notes in a bar that stays at the top of the job window whatever you scroll or open.
   - Project history: every change to a job is logged automatically when it is saved.
   Job fields it uses: customer{}, contacts[], projectManager, phase, scopeText, workStart, workEnd,
   siteWalks[] (+photos), changeOrders[] (existing), daily[], punch[], history[]. */
(function(){
const q1 = s => document.querySelector(s);
const E = s => (typeof esc === 'function' ? esc(s) : String(s==null?'':s));
const rid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
const iso = d => { const x = new Date(d); return new Date(x - x.getTimezoneOffset()*6e4).toISOString().slice(0,10); };
const TODAY = () => iso(new Date());
const fd = s => s ? new Date(s + 'T12:00:00').toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'}) : '';
const fdw = s => s ? new Date(s + 'T12:00:00').toLocaleDateString('en-US', {weekday:'short', month:'short', day:'numeric'}) : '';
const ft = t => { if(!t) return ''; const [h, m] = t.split(':').map(Number); return ((h % 12) || 12) + ':' + String(m).padStart(2,'0') + (h < 12 ? ' AM' : ' PM'); };
const fdt = ms => new Date(ms).toLocaleString('en-US', {month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit'});
const PHASES = ['Not started','Mobilizing','In progress','On hold','Punch list','Complete'];
const root = () => Store.settings.rootFolder;
const me = () => (Store.settings.civil && Store.settings.civil.signName) || 'You';
const desk = () => !!(window.desktop && window.desktop.files && typeof JobFiles !== 'undefined' && JobFiles.on());

function ensure(j){
  if(!j.customer || typeof j.customer !== 'object') j.customer = {company:'', address:'', phone:'', email:''};
  ['contacts','siteWalks','changeOrders','daily','punch','history'].forEach(k => { if(!Array.isArray(j[k])) j[k] = []; });
  if(j.projectManager === undefined) j.projectManager = '';
  if(j.phase === undefined) j.phase = '';
  if(j.workStart === undefined) j.workStart = ''; if(j.workEnd === undefined) j.workEnd = '';
  // first time: fill the customer from the proposal, so nothing is typed twice
  const p = j.proposal || {};
  if(!j.customer.company && p.addr){ const L = String(p.addr).split('\n').map(x => x.trim()).filter(Boolean); j.customer.company = L[0] || ''; j.customer.address = L.slice(1).join('\n'); }
  if(!j.contacts.length && p.attn) j.contacts.push({id:rid(), name:p.attn, role:'Customer contact', phone:'', email:''});
  return j;
}
const save = () => { if(typeof changed === 'function') changed(); else Store.save(); };

/* ---------- small modal form ---------- */
function modal(title, fields, v, onSave, onDelete){
  let m = q1('#pmxModal'); if(!m){ m = document.createElement('div'); m.className = 'modal'; m.id = 'pmxModal'; m.innerHTML = '<div class="box" style="width:min(620px,94%)"></div>'; document.body.appendChild(m); }
  const bx = m.querySelector('.box');
  const fld = ([k, label, type = 'text', opt]) => {
    const val = v[k] == null ? '' : v[k];
    if(type === 'select') return `<div class="f"><label>${E(label)}</label><select data-k="${k}">${opt.map(o => `<option ${o === val ? 'selected' : ''}>${E(o)}</option>`).join('')}</select></div>`;
    if(type === 'area') return `<div class="f full"><label>${E(label)}</label><textarea data-k="${k}" rows="${opt || 3}">${E(val)}</textarea></div>`;
    if(type === 'check') return `<div class="f fchk"><label><input type="checkbox" data-k="${k}" ${val ? 'checked' : ''}> ${E(label)}</label></div>`;
    if(type === 'people') return `<div class="f"><label>${E(label)}</label><input data-k="${k}" list="pmxPeople" value="${E(val)}"></div>`;
    return `<div class="f ${type === 'wide' ? 'full' : ''}"><label>${E(label)}</label><input data-k="${k}" type="${type === 'wide' ? 'text' : type}" ${type === 'number' ? 'step="any"' : ''} value="${E(val)}"></div>`;
  };
  const people = [...new Set([me(), ...((Store.settings.employees||[]).map(e => e.name))].filter(Boolean))];
  bx.innerHTML = `<h3>${E(title)}</h3><datalist id="pmxPeople">${people.map(p => `<option value="${E(p)}">`).join('')}</datalist>
    <div class="form dform">${fields.map(fld).join('')}</div>
    <div class="dfoot">${onDelete ? '<button class="btn danger" id="pxDel">Delete</button>' : ''}<span class="sp"></span><button class="btn" id="pxNo">Cancel</button><button class="btn primary" id="pxOk">Save</button></div>`;
  m.classList.add('open');
  const close = () => m.classList.remove('open');
  bx.querySelector('#pxNo').onclick = close; m.onclick = e => { if(e.target === m) close(); };
  if(onDelete) bx.querySelector('#pxDel').onclick = () => { close(); onDelete(); };
  setTimeout(() => { const f = bx.querySelector('[data-k]'); if(f) f.focus(); }, 30);
  bx.querySelector('#pxOk').onclick = () => {
    const o = {}; bx.querySelectorAll('[data-k]').forEach(i => { o[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? (i.value === '' ? '' : +i.value) : i.value.trim(); });
    if(onSave(o) !== false) close();
  };
}

/* ---------- pictures into the job folder ---------- */
async function addPhotos(j, files, folder){
  const out = [];
  for(const f of files){
    try{ const p = await JobFiles.save(j, '04 Drawings & Photos/' + folder, f.name, f); out.push({name: p.split(/[\\/]/).pop(), path: p}); }
    catch(e){ toast('Could not save ' + f.name + ': ' + e.message); }
  }
  return out;
}
async function loadThumbs(box){
  if(!desk()) return;
  for(const img of box.querySelectorAll('img[data-thumb]')){
    if(img.src) continue;
    try{ const d = await window.desktop.files.thumb(root(), img.dataset.thumb, 360); if(d) img.src = d; else img.alt = 'Picture'; }catch(_){ img.alt = 'Picture not found'; }
  }
  box.querySelectorAll('[data-popen]').forEach(b => b.onclick = () => window.desktop.files.open(root(), b.dataset.popen).catch(e => toast('Could not open it: ' + e.message)));
}
const photoStrip = (L) => L && L.length ? `<div class="pxph">${L.map(p => `<button class="pxthumb" data-popen="${E(p.path)}" title="${E(p.name)}"><img data-thumb="${E(p.path)}" alt=""></button>`).join('')}</div>` : '';

/* ---------- the card ---------- */
const PMX = window.PMX = {
  tab: 'overview',
  rerender(){ if(window.PM){ PM._force = true; PM.render(); } },
  card(j){
    ensure(j);
    const kids = typeof childrenOf === 'function' ? childrenOf(j.id) : [];
    const coN = j.changeOrders.length + kids.length, punchOpen = j.punch.filter(x => !x.done).length;
    const T = [['overview','Overview'],['walks','Site walks',j.siteWalks.length],['co','Change orders',coN],['daily','Daily reports',j.daily.length],['punch','Punch list',punchOpen ? punchOpen + ' open' : j.punch.length],['hist','History',j.history.length],['bill','Billing']];
    const tab = this.tab;
    return `<div class="card pxcard" id="pxCard"><h4 class="pxtitle"><span class="pxid">${E((typeof jidLabel === 'function' ? jidLabel(j) : j.sv) || '')}</span> ${E(j.name)} <span class="sp" style="flex:1"></span><button class="btn sm" id="pxOpenJob">Open job</button><span class="pill" style="--c:${typeof sColor === 'function' ? sColor(j.bidStatus) : '#888'}">${E(j.bidStatus)}${j.phase ? ' · ' + E(j.phase) : ''}</span></h4>
      ${this.head(j)}
      <div class="tabs pxtabs">${T.map(([k, l, n]) => `<button class="tab ${k === tab ? 'on' : ''}" data-pxtab="${k}">${l}${n !== undefined && n !== 0 && n !== '' ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</div>
      <div class="pxbody">${tab === 'bill' ? '' : tab === 'walks' ? this.walks(j) : tab === 'co' ? this.cos(j, kids) : tab === 'daily' ? this.dailyTab(j) : tab === 'punch' ? this.punchTab(j) : tab === 'hist' ? this.histTab(j) : this.overview(j)}</div></div>`;
  },
  head(j){
    const p = j.proposal || {}, c = j.customer, kids = typeof childrenOf === 'function' ? childrenOf(j.id) : [];
    const cell = (label, val, edit) => `<div class="pxf"><span>${label}</span><b>${val || '<i class="pxnone">—</i>'}</b>${edit ? `<button class="lnk" data-pxedit="${edit}">Edit</button>` : ''}</div>`;
    return `<div class="pxhead">
      ${cell('Customer', E(c.company) + (j.contacts[0] ? `<small>${E(j.contacts[0].name)}${j.contacts[0].phone ? ' · ' + E(j.contacts[0].phone) : ''}</small>` : ''), 'customer')}
      ${cell('Estimate #', E(p.est || ''), 'numbers')}
      ${cell('SV #', E(j.sv || ''), 'numbers')}
      ${cell('Job #', E(j.jobNo || ''), 'numbers')}
      ${cell('Project manager', E(j.projectManager), 'pm')}
      ${cell('Location', E(j.recapLocation || ''), 'loc')}
      ${cell('Start', j.workStart ? fd(j.workStart) : '', 'dates')}
      ${cell('Completion', j.workEnd ? fd(j.workEnd) : '', 'dates')}
      <div class="pxf"><span>Project status</span><select id="pxPhase">${['', ...PHASES].map(x => `<option value="${x}" ${x === j.phase ? 'selected' : ''}>${x || (j.bidStatus === 'Awarded' ? 'Set status…' : j.bidStatus)}</option>`).join('')}</select></div>
    </div>`;
  },
  overview(j){
    const c = j.customer, p = j.proposal || {};
    const scope = j.scopeText != null && j.scopeText !== '' ? j.scopeText : (p.scope || '');
    return `<div class="pxov">
      <div class="pxsec"><div class="pxsh"><b>Customer & contacts</b><span class="sp"></span><button class="btn sm" data-pxedit="customer">Edit customer</button> <button class="btn sm" data-pxadd="contact">+ Contact</button></div>
        <div class="pxcust"><div><b>${E(c.company) || '<i class="pxnone">No customer yet</i>'}</b><div class="pxpre">${E(c.address)}</div>${c.phone ? `<div>${E(c.phone)}</div>` : ''}${c.email ? `<div>${E(c.email)}</div>` : ''}</div></div>
        ${j.contacts.length ? `<table class="pxt"><thead><tr><th>Name</th><th>Role</th><th>Phone</th><th>Email</th><th></th></tr></thead><tbody>${j.contacts.map((x, i) => `<tr><td><b>${E(x.name)}</b></td><td>${E(x.role)}</td><td>${E(x.phone)}</td><td>${x.email ? `<a href="mailto:${E(x.email)}">${E(x.email)}</a>` : ''}</td><td class="r"><button class="btn sm ghost" data-pxcontact="${i}">Edit</button></td></tr>`).join('')}</tbody></table>` : '<div class="pxempty">No contacts yet.</div>'}
      </div>
      <div class="pxsec"><div class="pxsh"><b>Scope of work</b><span class="note">${j.scopeText ? '' : p.scope ? 'From the proposal. Edit it here once the job changes.' : ''}</span></div>
        <textarea id="pxScope" rows="${Math.min(12, Math.max(4, scope.split('\n').length + 1))}" placeholder="One item per line">${E(scope)}</textarea></div>
    </div>`;
  },
  walks(j){
    const L = j.siteWalks.map((w, i) => ({w, i})).sort((a, b) => String(b.w.date).localeCompare(String(a.w.date)));
    return `<div class="pxsh"><span class="note">Pictures are saved in the job's <b>04 Drawings & Photos</b> folder, one folder per walk.</span><span class="sp"></span><button class="btn sm primary" data-pxadd="walk">+ Site walk</button></div>
      ${L.length ? L.map(({w, i}) => `<div class="pxitem"><div class="pxih"><b>${fdw(w.date)}${w.time ? ' · ' + ft(w.time) : ''}</b>${w.who ? `<span class="note">${E(w.who)}</span>` : ''}${w.done ? '<span class="pillok">Done</span>' : '<span class="pillbk">Planned</span>'}<span class="sp"></span>
        ${desk() ? `<label class="btn sm">📷 Add pictures<input type="file" accept="image/*" multiple hidden data-wphoto="${i}"></label>` : ''} <button class="btn sm ghost" data-pxwalk="${i}">Edit notes</button></div>
        ${w.notes ? `<div class="pxpre">${E(w.notes)}</div>` : '<div class="pxempty">No notes yet.</div>'}${photoStrip(w.photos)}</div>`).join('') : '<div class="pxempty">No site walks yet.</div>'}`;
  },
  cos(j, kids){
    const tot = j.changeOrders.reduce((a, c) => a + (c.status === 'Rejected' ? 0 : +c.amount||0), 0) + kids.reduce((a, c) => a + (c.bidStatus === 'Lost' || c.bidStatus === 'No Bid' ? 0 : +c.bidTotal||0), 0);
    return `<div class="pxsh"><span class="note">Priced change orders get their own bid and recap. Logged ones are a number, a description and an amount.</span><span class="sp"></span>
        <button class="btn sm primary" id="pxNewCO">+ Priced change order</button> <button class="btn sm" data-pxadd="co">+ Log a change order</button></div>
      ${kids.length + j.changeOrders.length ? `<table class="pxt"><thead><tr><th>CO</th><th>Date</th><th>Description</th><th>Status</th><th class="r">Amount</th><th></th></tr></thead><tbody>
        ${kids.map(c => `<tr><td><b>${E((typeof jid === 'function' ? jid(c) : c.sv) || 'CO')}</b></td><td>${fd(c.sentDate || c.startDate)}</td><td>${E(c.name)} <span class="pill co">priced</span></td><td>${E(c.bidStatus)}</td><td class="r">${money(c.bidTotal, 2)}</td><td class="r"><button class="btn sm ghost" data-openjob="${E(c.id)}">Open</button></td></tr>`).join('')}
        ${j.changeOrders.map((c, i) => `<tr><td><b>${E(c.no || '')}</b></td><td>${fd(c.date)}</td><td>${E(c.desc)}</td><td>${E(c.status || 'Pending')}</td><td class="r">${money(c.amount, 2)}</td><td class="r"><button class="btn sm ghost" data-pxco="${i}">Edit</button></td></tr>`).join('')}
        </tbody><tfoot><tr><td colspan="4">Approved + pending</td><td class="r"><b>${money(tot, 2)}</b></td><td></td></tr></tfoot></table>` : '<div class="pxempty">No change orders yet.</div>'}`;
  },
  dailyTab(j){
    const L = j.daily.map((d, i) => ({d, i})).sort((a, b) => String(b.d.date).localeCompare(String(a.d.date)));
    return `<div class="pxsh"><span class="note">Crew is filled in from the schedule for that day. Pictures go in 04 Drawings & Photos.</span><span class="sp"></span><button class="btn sm primary" data-pxadd="daily">+ Daily report</button></div>
      ${L.length ? L.map(({d, i}) => `<div class="pxitem"><div class="pxih"><b>${fdw(d.date)}</b><span class="note">${E(d.by || '')}${d.weather ? ' · ' + E(d.weather) : ''}${+d.hours ? ' · ' + d.hours + ' crew hrs' : ''}</span><span class="sp"></span>
          ${desk() ? `<label class="btn sm">📷 Add pictures<input type="file" accept="image/*" multiple hidden data-dphoto="${i}"></label>` : ''} <button class="btn sm ghost" data-pxdaily="${i}">Edit</button></div>
        <div class="pxgrid">${[['Crew on site','crew'],['Work done','work'],['Materials delivered','materials'],['Equipment on site','equipment'],['Visitors / inspections','visitors'],['Delays / problems','issues'],['Safety','safety']].filter(([, k]) => d[k]).map(([l, k]) => `<div><span>${l}</span><div class="pxpre">${E(d[k])}</div></div>`).join('')}</div>
        ${photoStrip(d.photos)}</div>`).join('') : '<div class="pxempty">No daily reports yet.</div>'}`;
  },
  punchTab(j){
    const open = j.punch.filter(x => !x.done).length;
    return `<div class="pxsh"><b>${open} open</b><span class="note">of ${j.punch.length}</span><span class="sp"></span></div>
      <div class="pxpadd"><input id="pxPItem" placeholder="Punch item, e.g. Patch curb at NE corner"><input id="pxPLoc" placeholder="Location"><input id="pxPWho" list="pmxPeople2" placeholder="Assigned to"><input id="pxPDue" type="date"><button class="btn sm primary" id="pxPAdd">Add</button>
        <datalist id="pmxPeople2">${(Store.settings.employees||[]).map(e => `<option value="${E(e.name)}">`).join('')}</datalist></div>
      ${j.punch.length ? `<table class="pxt"><thead><tr><th style="width:30px"></th><th>Item</th><th>Location</th><th>Assigned</th><th>Due</th><th></th></tr></thead><tbody>${j.punch.map((x, i) => ({x, i})).sort((a, b) => (a.x.done - b.x.done) || String(a.x.due||'9').localeCompare(String(b.x.due||'9'))).map(({x, i}) => `<tr class="${x.done ? 'pxdone' : x.due && x.due < TODAY() ? 'pxlate' : ''}"><td><input type="checkbox" data-pdone="${i}" ${x.done ? 'checked' : ''}></td><td>${E(x.item)}${x.done && x.doneDate ? `<div class="note">Done ${fd(x.doneDate)}</div>` : ''}</td><td>${E(x.loc)}</td><td>${E(x.who)}</td><td>${fd(x.due)}</td><td class="r"><button class="btn sm ghost" data-pxpunch="${i}">Edit</button></td></tr>`).join('')}</tbody></table>` : '<div class="pxempty">No punch items yet.</div>'}`;
  },
  histTab(j){
    const H = j.history.slice().reverse();
    return H.length ? `<ul class="pxhist">${H.slice(0, 300).map(h => `<li><span class="pxwhen">${fdt(h.at)}</span><span class="pxwhat">${E(h.what)}</span><span class="note">${E(h.who || '')}</span></li>`).join('')}</ul>` : '<div class="pxempty">Changes to this job are logged here automatically.</div>';
  },

  wire(j){
    const c = q1('#pxCard'); if(!c) return;
    c.querySelectorAll('[data-pxtab]').forEach(b => b.onclick = () => { this.tab = b.dataset.pxtab; this.rerender(); });
    const oj = c.querySelector('#pxOpenJob'); if(oj) oj.onclick = () => openJob(j.id);
    const ph = c.querySelector('#pxPhase'); if(ph) ph.onchange = () => { j.phase = ph.value; save(); };
    c.querySelectorAll('[data-pxedit]').forEach(b => b.onclick = () => this.edit(j, b.dataset.pxedit));
    c.querySelectorAll('[data-pxadd]').forEach(b => b.onclick = () => this.add(j, b.dataset.pxadd));
    c.querySelectorAll('[data-openjob]').forEach(b => b.onclick = () => openJob(b.dataset.openjob));
    const sc = c.querySelector('#pxScope'); if(sc) sc.onchange = () => { j.scopeText = sc.value; save(); };
    const nco = c.querySelector('#pxNewCO'); if(nco) nco.onclick = () => newChangeOrder(folderJob(j).id);
    c.querySelectorAll('[data-pxcontact]').forEach(b => b.onclick = () => this.contact(j, +b.dataset.pxcontact));
    c.querySelectorAll('[data-pxwalk]').forEach(b => b.onclick = () => this.walk(j, +b.dataset.pxwalk));
    c.querySelectorAll('[data-pxco]').forEach(b => b.onclick = () => this.co(j, +b.dataset.pxco));
    c.querySelectorAll('[data-pxdaily]').forEach(b => b.onclick = () => this.daily(j, +b.dataset.pxdaily));
    c.querySelectorAll('[data-pxpunch]').forEach(b => b.onclick = () => this.punch(j, +b.dataset.pxpunch));
    c.querySelectorAll('[data-wphoto]').forEach(inp => inp.onchange = async () => { const w = j.siteWalks[+inp.dataset.wphoto];
      const got = await addPhotos(j, [...inp.files], 'Site walk ' + (w.date || TODAY())); w.photos = (w.photos || []).concat(got); if(got.length) toast(`${got.length} picture${got.length > 1 ? 's' : ''} saved in 04 Drawings & Photos`); save(); });
    c.querySelectorAll('[data-dphoto]').forEach(inp => inp.onchange = async () => { const d = j.daily[+inp.dataset.dphoto];
      const got = await addPhotos(j, [...inp.files], 'Daily ' + (d.date || TODAY())); d.photos = (d.photos || []).concat(got); if(got.length) toast(`${got.length} picture${got.length > 1 ? 's' : ''} saved`); save(); });
    c.querySelectorAll('[data-pdone]').forEach(x => x.onchange = () => { const p = j.punch[+x.dataset.pdone]; p.done = x.checked; p.doneDate = x.checked ? TODAY() : ''; save(); });
    const pa = c.querySelector('#pxPAdd'); if(pa){ const add = () => { const it = c.querySelector('#pxPItem').value.trim(); if(!it) return toast('Type the punch item');
        j.punch.push({id:rid(), item:it, loc:c.querySelector('#pxPLoc').value.trim(), who:c.querySelector('#pxPWho').value.trim(), due:c.querySelector('#pxPDue').value, done:false}); save();
        setTimeout(() => { const f = q1('#pxPItem'); if(f) f.focus(); }, 30); };
      pa.onclick = add; c.querySelector('#pxPItem').onkeydown = e => { if(e.key === 'Enter') add(); }; }
    loadThumbs(c);
  },
  edit(j, what){
    const p = j.proposal = j.proposal || {};
    if(what === 'customer') return modal('Customer', [['company','Company','wide'],['address','Address','area',3],['phone','Main phone'],['email','Email','email']], j.customer, o => { Object.assign(j.customer, o); save(); });
    if(what === 'numbers') return modal('Estimate and job numbers', [['est','Estimate # (on the proposal)'],['sv','SV #'],['jobNo','Job # (once awarded)']], {est:p.est, sv:j.sv, jobNo:j.jobNo}, o => { p.est = o.est; j.sv = o.sv; j.jobNo = o.jobNo; save(); });
    if(what === 'pm') return modal('Project manager', [['projectManager','Assigned project manager','people']], j, o => { j.projectManager = o.projectManager; save(); });
    if(what === 'loc') return modal('Project location', [['recapLocation','Location / site address','wide']], j, o => { j.recapLocation = o.recapLocation; save(); });
    if(what === 'dates') return modal('Start and completion', [['workStart','Start date','date'],['workEnd','Completion date','date']], j, o => { if(o.workStart && o.workEnd && o.workEnd < o.workStart){ toast('Completion is before the start'); return false; } j.workStart = o.workStart; j.workEnd = o.workEnd; save(); });
  },
  add(j, kind){
    if(kind === 'contact') return this.contact(j, -1);
    if(kind === 'walk') return this.walk(j, -1);
    if(kind === 'co') return this.co(j, -1);
    if(kind === 'daily') return this.daily(j, -1);
  },
  contact(j, i){
    const v = i >= 0 ? j.contacts[i] : {};
    modal(i >= 0 ? 'Edit contact' : 'Add contact', [['name','Name'],['role','Role (e.g. Plant engineer, GC super)'],['phone','Phone','tel'],['email','Email','email']], v,
      o => { if(!o.name){ toast('Type a name'); return false; } if(i >= 0) Object.assign(j.contacts[i], o); else j.contacts.push(Object.assign({id:rid()}, o)); save(); },
      i >= 0 ? () => { j.contacts.splice(i, 1); save(); } : null);
  },
  walk(j, i){
    const v = i >= 0 ? j.siteWalks[i] : {date:TODAY(), who:j.projectManager || me()};
    modal(i >= 0 ? 'Site walk' : 'New site walk', [['date','Date','date'],['time','Time','time'],['who','Who walked it','people'],['done','Walk done','check'],['notes','Notes (what you saw, measurements, access, questions)','area',7]], v,
      o => { if(!o.date){ toast('Pick a date'); return false; } if(i >= 0) Object.assign(j.siteWalks[i], o); else j.siteWalks.push(Object.assign({id:rid(), photos:[]}, o)); save(); },
      i >= 0 ? () => { j.siteWalks.splice(i, 1); save(); toast('Site walk deleted. Its pictures stay in the job folder.'); } : null);
  },
  co(j, i){
    const n = j.changeOrders.length + 1;
    const v = i >= 0 ? j.changeOrders[i] : {no:'CO-' + String(n).padStart(2, '0'), date:TODAY(), status:'Pending'};
    modal(i >= 0 ? 'Change order' : 'Log a change order', [['no','CO #'],['date','Date','date'],['desc','Description','wide'],['status','Status','select',['Pending','Approved','Rejected']],['amount','Amount ($)','number'],['notes','Notes','area',2]], v,
      o => { if(!o.desc){ toast('Type a description'); return false; } if(i >= 0) Object.assign(j.changeOrders[i], o); else j.changeOrders.push(o); save(); },
      i >= 0 ? () => { j.changeOrders.splice(i, 1); save(); } : null);
  },
  daily(j, i){
    const d = TODAY();
    const crewToday = date => { const L = []; (j.crew || []).forEach(c => { if(c.from && date >= c.from && date <= (c.to || c.from)) L.push(c.emp + ' 8 hrs'); }); return L.join('\n'); };
    const v = i >= 0 ? j.daily[i] : {date:d, by:j.projectManager || me(), crew:crewToday(d), hours:((j.crew||[]).filter(c => c.from && d >= c.from && d <= (c.to || c.from)).length * 8) || ''};
    modal(i >= 0 ? 'Daily report' : 'New daily report', [['date','Date','date'],['by','Report by','people'],['weather','Weather'],['hours','Total crew hours','number'],['crew','Crew on site','area',3],['work','Work done today','area',4],['materials','Materials delivered','area',2],['equipment','Equipment on site','area',2],['visitors','Visitors / inspections','area',2],['issues','Delays / problems','area',2],['safety','Safety notes','area',2]], v,
      o => { if(!o.date){ toast('Pick a date'); return false; } if(i >= 0) Object.assign(j.daily[i], o); else j.daily.push(Object.assign({id:rid(), photos:[]}, o)); save(); },
      i >= 0 ? () => { j.daily.splice(i, 1); save(); } : null);
  },
  punch(j, i){
    modal('Punch item', [['item','Item','wide'],['loc','Location'],['who','Assigned to','people'],['due','Due','date'],['done','Done','check'],['notes','Notes','area',2]], j.punch[i],
      o => { if(!o.item){ toast('Type the item'); return false; } const p = j.punch[i]; if(o.done && !p.done) o.doneDate = TODAY(); if(!o.done) o.doneDate = ''; Object.assign(p, o); save(); },
      () => { j.punch.splice(i, 1); save(); });
  },

  /* always-visible notes */
  notesBar(j){
    return `<div class="pxnotes" id="pxNotes"><span class="pxnl">📌 Project notes</span><textarea id="pxNotesT" rows="1" placeholder="Notes everyone should see on this job (gate codes, contacts, hours, hazards…)">${E(j.notes || '')}</textarea></div>`;
  },
  wireNotes(j){
    const t = q1('#pxNotesT'); if(!t) return;
    const fit = () => { t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; };
    fit(); t.oninput = fit;
    t.onchange = () => { j.notes = t.value; const f = q1('#drawer [name="notes"],#drawer [data-f="notes"]'); if(f && f !== t) f.value = t.value; save(); };
  }
};

/* ---------- automatic project history ---------- */
const LISTS = {
  siteWalks:['Site walk', x => fd(x.date)], crew:['Crew', x => `${x.emp} ${fd(x.from)}${x.to && x.to !== x.from ? '–' + fd(x.to) : ''}`], orders:['Material order', x => x.item],
  onRent:['Rental', x => x.equip], tasks:['Task', x => x.text], subs:['Subcontractor', x => x.company], quotes:['Supplier quote', x => x.supplier + (x.amount ? ' ' + money(x.amount) : '')],
  changeOrders:['Change order', x => [x.no, x.desc].filter(Boolean).join(' ')], daily:['Daily report', x => fd(x.date)], punch:['Punch item', x => x.item], contacts:['Contact', x => x.name],
  estLabor:['Labor line', x => x.cls + ' ' + (x.hours || 0) + ' hrs'], rentals:['Equipment line', x => x.equip], estOther:['Expense line', x => x.desc]
};
const STATUS_OF = {orders:'status', onRent:'status', subs:'status', changeOrders:'status', punch:'done', siteWalks:'done', tasks:'done'};
const FIELDS = [['bidStatus','Bid status'],['phase','Project status'],['projectManager','Project manager'],['sv','SV #'],['jobNo','Job #'],['name','Job name'],['recapLocation','Location'],
  ['workStart','Start date', fd],['workEnd','Completion date', fd],['bidTotal','Bid total', v => money(v, 2)],['awardDate','Award date', fd],['completedDate','Completed', fd]];
function snap(j){
  const s = {f:{}, l:{}, notes:j.notes || '', scope:j.scopeText || '', cust:JSON.stringify(j.customer || {}), est:(j.proposal||{}).est || '', made:((j.proposal||{}).made||{}).file || '', take:(j.takeoff||[]).length, photos:0};
  FIELDS.forEach(([k]) => s.f[k] = j[k] == null ? '' : String(j[k]));
  Object.keys(LISTS).forEach(k => { const L = Array.isArray(j[k]) ? j[k] : []; s.l[k] = L.map((x, i) => ({id:x.id || ('#' + i), label:(() => { try{ return LISTS[k][1](x) || ''; }catch(_){ return ''; } })(), st:STATUS_OF[k] ? String(x[STATUS_OF[k]] === true ? 'done' : x[STATUS_OF[k]] === false ? 'open' : x[STATUS_OF[k]] || '') : ''}));
    if(k === 'siteWalks' || k === 'daily') L.forEach(x => s.photos += (x.photos || []).length); });
  return s;
}
function diff(a, b){
  const out = [];
  FIELDS.forEach(([k, label, f]) => { if(a.f[k] !== b.f[k]){ const v = x => x === '' ? 'blank' : f ? f(x) : x; out.push(`${label}: ${v(a.f[k])} → ${v(b.f[k])}`); } });
  if(a.est !== b.est) out.push(`Estimate #: ${a.est || 'blank'} → ${b.est || 'blank'}`);
  if(a.cust !== b.cust) out.push('Customer details updated');
  if(a.scope !== b.scope) out.push('Scope of work edited');
  if(a.notes !== b.notes) out.push('Project notes edited');
  if(a.made !== b.made && b.made) out.push('Proposal made: ' + b.made);
  if(a.take !== b.take) out.push(`Takeoff: ${b.take > a.take ? (b.take - a.take) + ' line' + (b.take - a.take > 1 ? 's' : '') + ' added' : (a.take - b.take) + ' line' + (a.take - b.take > 1 ? 's' : '') + ' removed'}`);
  if(b.photos > a.photos) out.push(`${b.photos - a.photos} picture${b.photos - a.photos > 1 ? 's' : ''} added`);
  Object.keys(LISTS).forEach(k => {
    const A = a.l[k], B = b.l[k], name = LISTS[k][0];
    const byId = L => new Map(L.map(x => [x.id, x]));
    const mA = byId(A), mB = byId(B);
    const useIdx = A.some(x => x.id[0] === '#') || B.some(x => x.id[0] === '#');
    if(useIdx){
      if(B.length > A.length) B.slice(A.length).forEach(x => out.push(`${name} added: ${x.label}`));
      else if(A.length > B.length) out.push(`${name} removed${A.length - B.length > 1 ? ' (' + (A.length - B.length) + ')' : ''}`);
      else B.forEach((x, i) => { if(A[i] && x.st !== A[i].st && x.st) out.push(`${name} ${x.label}: ${A[i].st || 'blank'} → ${x.st}`); });
      return;
    }
    B.forEach(x => { const o = mA.get(x.id); if(!o) out.push(`${name} added: ${x.label}`); else if(o.st !== x.st && STATUS_OF[k]) out.push(`${name} ${x.label}: ${x.st === 'done' ? 'done' : x.st === 'open' ? 'reopened' : (o.st || 'blank') + ' → ' + x.st}`); });
    A.forEach(x => { if(!mB.has(x.id)) out.push(`${name} removed: ${x.label}`); });
  });
  return out;
}
const SNAP = new Map();
function seed(){ Store.jobs.forEach(j => SNAP.set(j.id, snap(j))); }
function record(){
  const now = Date.now(), who = me();
  Store.jobs.forEach(j => {
    if(!Array.isArray(j.history)) j.history = [];
    const b = snap(j), a = SNAP.get(j.id);
    if(!a){ if(!j.history.length) j.history.push({at:now, who, what:'Job created'}); SNAP.set(j.id, b); return; }
    const D = diff(a, b);
    D.forEach(what => {
      const last = j.history[j.history.length - 1];
      // typing in one field saves several times; keep one line per field for 10 minutes
      const key = what.split(':')[0];
      if(last && now - last.at < 10 * 60e3 && last.who === who && last.what.split(':')[0] === key && /edited|updated|→/.test(what)){
        if(/→/.test(what) && /→/.test(last.what)){ const from = last.what.split('→')[0], to = what.split('→').pop(); last.what = from + '→' + to; }
        last.at = now; return;
      }
      j.history.push({at:now, who, what});
    });
    if(j.history.length > 600) j.history.splice(0, j.history.length - 600);
    SNAP.set(j.id, b);
  });
}

/* ---------- styles ---------- */
const css = document.createElement('style'); css.textContent = `
.pxnotes{position:sticky;top:8px;z-index:6;display:flex;gap:10px;align-items:flex-start;margin:0 0 12px;padding:9px 12px;border-radius:10px;background:#fff7d6;border:1px solid #f1d27a;box-shadow:0 6px 14px -10px rgba(0,0,0,.35)}
[data-theme="dark"] .pxnotes,.dark .pxnotes{background:#3a3112;border-color:#6b5a1c}
.pxnl{font:650 12px var(--font);color:#8a6100;white-space:nowrap;padding-top:6px}
.pxnotes textarea{flex:1;min-height:30px;resize:none;border:0;background:transparent;font:inherit;font-size:14px;color:var(--ink);padding:5px 0;outline:0;line-height:1.4}
.pxcard{margin:0 0 14px;background:var(--panel)}
.pxtitle{font-size:18px!important;text-transform:none!important;letter-spacing:0!important;color:var(--ink)!important;font-weight:650}
.pxid{font-size:13px;color:var(--muted);font-weight:600}
.pxcard h4 .pill{background:none;border:1px solid var(--c);color:var(--c)}
.pxhead{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px 14px;margin:0 0 12px}
.pxf{display:flex;flex-direction:column;gap:2px;min-width:0;border-bottom:1px solid var(--line);padding-bottom:6px;position:relative}
.pxf>span{font-size:11.5px;color:var(--muted);font-weight:600;text-transform:uppercase;letter-spacing:.03em}
.pxf b{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:34px}
.pxf b small{display:block;font-weight:400;font-size:12.5px;color:var(--muted)}
.pxf .lnk{position:absolute;right:0;top:0;font-size:12px}
.pxf select{font:inherit;font-size:14px;padding:3px 6px;border:1px solid var(--line2);border-radius:6px;background:var(--field);color:var(--ink)}
.pxnone{color:var(--muted);font-weight:400}
.lnk{background:none;border:0;color:var(--accent);font:inherit;font-weight:600;cursor:pointer;padding:0}
.pxtabs{margin:4px 0 10px}
.pxsh{display:flex;align-items:center;gap:8px;margin:0 0 8px;font-size:13.5px}
.pxsh .sp,.pxih .sp{flex:1}
.pxsec{margin:0 0 14px}
.pxcust{padding:4px 0 8px;font-size:14px}
.pxpre{white-space:pre-wrap;font-size:13.5px;line-height:1.45}
.pxempty{color:var(--muted);font-size:13.5px;padding:8px 0}
.pxt{width:100%;border-collapse:collapse;font-size:13.5px}
.pxt th{font-size:11.5px;color:var(--muted);text-align:left;font-weight:600;padding:6px;border-bottom:1px solid var(--line)}
.pxt td{padding:7px 6px;border-bottom:1px solid var(--line);vertical-align:top}
.pxt .r{text-align:right;white-space:nowrap}
.pxt tfoot td{border-bottom:0;font-weight:600}
.pxt tr.pxdone td{color:var(--muted);text-decoration:line-through}.pxt tr.pxdone td:first-child,.pxt tr.pxdone td:last-child{text-decoration:none}
.pxt tr.pxlate td{color:var(--lost)}
#pxScope{width:100%;box-sizing:border-box;font:inherit;font-size:14px;line-height:1.45;padding:8px 10px;border:1px solid var(--line2);border-radius:8px;background:var(--field);color:var(--ink)}
.pxitem{border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:0 0 10px}
.pxih{display:flex;align-items:center;gap:8px;margin:0 0 6px;flex-wrap:wrap}
.pillok{color:var(--won);font-weight:600;font-size:12px}.pillbk{color:var(--muted);font-weight:600;font-size:12px}
.pxph{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.pxthumb{padding:0;border:1px solid var(--line2);border-radius:8px;overflow:hidden;cursor:pointer;background:var(--fill,#eee);width:132px;height:96px}
.pxthumb img{width:100%;height:100%;object-fit:cover;display:block}
.pxgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px 16px}
.pxgrid span{font-size:11.5px;color:var(--muted);font-weight:600;text-transform:uppercase;letter-spacing:.03em}
.pxpadd{display:grid;grid-template-columns:2fr 1fr 1fr 150px auto;gap:6px;margin:0 0 10px}
.pxpadd input{font:inherit;font-size:13.5px;padding:7px 9px;border:1px solid var(--line2);border-radius:7px;background:var(--field);color:var(--ink);min-width:0}
.pxhist{list-style:none;margin:0;padding:0;max-height:420px;overflow:auto}
.pxhist li{display:grid;grid-template-columns:170px 1fr auto;gap:10px;padding:6px 0;border-bottom:1px solid var(--line);font-size:13.5px}
.pxwhen{color:var(--muted);font-size:12.5px}
.dform{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px}
.dform .f{display:flex;flex-direction:column;gap:4px}.dform .full{grid-column:1/-1}
.dform label{font-size:12px;color:var(--muted);font-weight:600}
.dform input,.dform select,.dform textarea{background:var(--field);border:1px solid var(--line2);border-radius:var(--rs,7px);padding:8px 10px;font:inherit;font-size:14px;color:var(--ink);box-sizing:border-box}
.dform .fchk{justify-content:flex-end}.dform .fchk label{font-size:14px;color:var(--ink);display:flex;gap:8px;align-items:center;text-transform:none;letter-spacing:0;font-weight:500;cursor:pointer}
.dform .fchk input{width:18px!important;height:18px;flex:none;margin:0;padding:0;border:0;background:none;box-shadow:none;appearance:auto;-webkit-appearance:checkbox}
.dfoot{display:flex;gap:8px;margin-top:16px;align-items:center}.dfoot .sp{flex:1}
#pxmodal .box,#pmxModal .box{max-height:90vh;overflow:auto}
`;
document.head.appendChild(css);

/* ---------- hook into the app ---------- */
const _save = Store.save.bind(Store);
Store.save = function(){ try{ record(); }catch(e){ console.warn('history', e); } return _save.apply(this, arguments); };
seed();
if(window.PM){
  PM.ideasHTML = () => '';   // the proposal list of future tools came from the old program
  const _jobHTML = PM.jobHTML.bind(PM), _wire = PM.wire.bind(PM), _render = PM.render.bind(PM);
  PM.jobHTML = function(j){
    ensure(j);
    const top = PMX.notesBar(j) + PMX.card(j);
    return top + (PMX.tab === 'bill' ? _jobHTML(j) : '');
  };
  PM.wire = function(el){
    const r = _wire(el);
    const j = PM.sel && Store.get(PM.sel);
    if(j){ PMX.wireNotes(j); PMX.wire(j); }
    return r;
  };
  PM.render = function(){
    const r = _render.apply(PM, arguments);
    const el = q1('#pmPage');
    if(el && document.body.classList.contains('pmon')){
      const h = el.querySelector('.pmhead h1'), p = el.querySelector('.pmhead p');
      if(h) h.textContent = 'Project Management';
      if(p) p.textContent = 'Awarded projects: customer, dates, site walks, change orders, daily reports, punch lists, history and billing';
      const e = el.querySelector('.pmmain .pmempty'); if(e) e.innerHTML = '<b>Pick a project</b>Choose an awarded job on the left.';
    }
    return r;
  };
  const nb = q1('#btnPM'); if(nb){ nb.textContent = '📐 Project Management'; nb.title = 'Customer, site walks, change orders, daily reports, punch lists, history and billing for awarded jobs'; }
}
})();
