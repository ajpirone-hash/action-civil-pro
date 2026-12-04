'use strict';
/* Job folders on disk. Safety rules, enforced here in the main process:
   - the program only writes inside the projects root folder (default Documents\Action Civil Projects)
   - it never writes over a file: a second copy gets " (2)", " (3)" ...
   - everything outside the root is read only */
const fs = require('fs');
const path = require('path');

const SUBFOLDERS = ['01 Estimating & Proposals', '02 Purchasing', '03 Project Management', '04 Drawings & Photos', '05 Closeout'];
const clean = s => String(s || '').replace(/[\\/:*?"<>|\x00-\x1f]+/g, '-').replace(/\s+/g, ' ').replace(/[. ]+$/, '').trim().slice(0, 120);

function resolveRoot(setting, documentsDir){
  const s = String(setting || 'Documents/Action Civil Projects').trim();
  if(/^documents[\\/]/i.test(s)) return path.join(documentsDir, s.replace(/^documents[\\/]/i, ''));
  if(!path.isAbsolute(s)) return path.join(documentsDir, s);
  return path.normalize(s);
}
/* true only when p is the root or inside it (no .. tricks, no other drive) */
function inside(root, p){
  const rel = path.relative(path.resolve(root), path.resolve(p));
  return rel === '' || (!!rel && !rel.startsWith('..') && !path.isAbsolute(rel));
}
function jobFolderName(job){ return clean([job.sv || job.jobNo, job.name].filter(Boolean).join(' - ')) || 'Untitled job'; }

function ensureJob(root, folderName){
  const name = clean(folderName);
  if(!name) throw new Error('The job folder needs a name');
  const dir = path.join(root, name);
  if(!inside(root, dir) || path.resolve(dir) === path.resolve(root)) throw new Error('Folder is outside the projects folder');
  for(const s of SUBFOLDERS) fs.mkdirSync(path.join(dir, s), { recursive: true });
  return dir;
}
/* writes a new file; never replaces one that is there */
function saveNew(root, folderName, sub, fileName, bytes){
  const dir = ensureJob(root, folderName);
  // sub is one of the five folders, optionally with one named folder inside it ("04 Drawings & Photos/Site walk 2026-12-04")
  const [top, ...rest] = String(sub || '').split('/');
  const inner = clean(rest.join(' ')).replace(/^\.+/, '');
  const subDir = path.join(dir, SUBFOLDERS.includes(top) ? top : SUBFOLDERS[0], inner);
  if(!inside(dir, subDir) && subDir !== dir) throw new Error('Folder is outside the job folder');
  fs.mkdirSync(subDir, { recursive: true });
  const ext = path.extname(clean(fileName)), base = clean(fileName).slice(0, clean(fileName).length - ext.length) || 'File';
  let target = path.join(subDir, base + ext), n = 2;
  while(fs.existsSync(target)) target = path.join(subDir, `${base} (${n++})${ext}`);
  if(!inside(root, target)) throw new Error('File is outside the projects folder');
  fs.writeFileSync(target, Buffer.from(bytes), { flag: 'wx' });
  return target;
}
function listJob(root, folderName){
  const dir = path.join(root, clean(folderName)), out = [];
  if(!fs.existsSync(dir)) return out;
  const walk = (d, rel) => { for(const e of fs.readdirSync(d, { withFileTypes: true })){
    const p = path.join(d, e.name);
    if(e.isDirectory()) walk(p, rel ? rel + '/' + e.name : e.name);
    else { const st = fs.statSync(p); out.push({ sub: rel.split('/')[0] || '', rel, name: e.name, path: p, size: st.size, mtime: st.mtimeMs }); } } };
  walk(dir, '');
  return out.sort((a, b) => b.mtime - a.mtime);
}
module.exports = { SUBFOLDERS, clean, resolveRoot, inside, jobFolderName, ensureJob, saveNew, listJob };
