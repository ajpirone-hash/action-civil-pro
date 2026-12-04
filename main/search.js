// Document search across the projects folder: file names, plus the text inside
// Word (.docx), Excel (.xlsx), text-based PDFs and plain text files.
// Read-only. Text is cached by path + modified time so repeat searches are quick.
const fs = require('fs'), path = require('path'), zlib = require('zlib');

const MAX_FILES = 20000, MAX_BYTES = 40 * 1024 * 1024;
const cache = new Map();   // path -> {mtime, text}

/* ---- tiny zip reader (central directory + deflate), enough for Office files ---- */
function unzipEntries(buf, want) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) return [];
  const n = buf.readUInt16LE(eocd + 10); let p = buf.readUInt32LE(eocd + 16); const out = [];
  for (let k = 0; k < n && p + 46 <= buf.length; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20);
    const fl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + fl);
    p += 46 + fl + el + cl;
    if (!want(name)) continue;
    try {
      const lfl = buf.readUInt16LE(off + 26), lel = buf.readUInt16LE(off + 28), start = off + 30 + lfl + lel;
      const raw = buf.subarray(start, start + csize);
      out.push({ name, data: method === 8 ? zlib.inflateRawSync(raw) : method === 0 ? raw : Buffer.alloc(0) });
    } catch (_) {}
  }
  return out;
}
const unxml = s => s.replace(/<\/(w:p|a:p|row|si)>/g, '\n').replace(/<(w:tab|w:br)\/>/g, ' ').replace(/<[^>]+>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

function officeText(buf, ext) {
  const re = ext === '.docx' ? /^word\/(document|header\d*|footer\d*)\.xml$/ : ext === '.xlsx' || ext === '.xlsm' ? /^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/ : /^ppt\/slides\/slide\d+\.xml$/;
  return unzipEntries(buf, n => re.test(n)).map(e => {
    let s = e.data.toString('utf8');
    if (/worksheets/.test(e.name)) s = (s.match(/<is>.*?<\/is>|<v>[^<]*<\/v>/g) || []).filter(x => /<is>|<v>[^<]*[A-Za-z]/.test(x)).join('\n');
    return unxml(s);
  }).join('\n');
}

/* text-based PDFs: inflate content streams and pull the strings drawn with Tj / TJ */
function pdfText(buf) {
  const s = buf.toString('latin1'), out = [];
  const re = /stream\r?\n/g; let m, guard = 0;
  while ((m = re.exec(s)) && guard++ < 4000) {
    const start = m.index + m[0].length, end = s.indexOf('endstream', start); if (end < 0) break;
    const head = s.slice(Math.max(0, m.index - 300), m.index);
    let body = buf.subarray(start, end);
    if (/FlateDecode/.test(head)) { try { body = zlib.inflateSync(body); } catch (_) { try { body = zlib.inflateRawSync(body.subarray(2)); } catch (_) { re.lastIndex = end; continue; } } }
    else if (/Filter/.test(head)) { re.lastIndex = end; continue; }
    const t = body.toString('latin1');
    if (/T[Jj]/.test(t)) {
      const parts = t.match(/\((?:\\.|[^\\)])*\)\s*Tj|\[(?:[^\]]*)\]\s*TJ|T\*|Td|TD/g) || [];
      let line = '';
      for (const p of parts) {
        if (/^(T\*|Td|TD)$/.test(p)) { if (line.trim()) out.push(line); line = ''; continue; }
        (p.match(/\((?:\\.|[^\\)])*\)/g) || []).forEach(x => { line += x.slice(1, -1).replace(/\\([()\\])/g, '$1').replace(/\\n/g, ' '); });
      }
      if (line.trim()) out.push(line);
    }
    re.lastIndex = end;
  }
  return out.join('\n');
}

function textOf(p, st) {
  const c = cache.get(p); if (c && c.mtime === st.mtimeMs) return c.text;
  let text = '';
  const ext = path.extname(p).toLowerCase();
  if (st.size <= MAX_BYTES) {
    try {
      if (['.docx', '.xlsx', '.xlsm', '.pptx'].includes(ext)) text = officeText(fs.readFileSync(p), ext);
      else if (ext === '.pdf') text = pdfText(fs.readFileSync(p));
      else if (['.txt', '.csv', '.md', '.eml'].includes(ext)) text = fs.readFileSync(p, 'utf8');
    } catch (_) { text = ''; }
  }
  text = text.replace(/[ \t]+/g, ' ');
  cache.set(p, { mtime: st.mtimeMs, text });
  return text;
}

/* search(root, q) -> [{path, name, job, sub, rel, mtime, where:'name'|'text', snippet}] */
function search(root, q, limit = 60) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length || !root || !fs.existsSync(root)) return [];
  const hits = []; let seen = 0;
  const walk = (d, rel) => {
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch (_) { return; }
    for (const e of ents) {
      if (seen > MAX_FILES || e.name.startsWith('.') || e.name.startsWith('~$')) continue;
      const p = path.join(d, e.name), r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) { walk(p, r); continue; }
      seen++;
      let st; try { st = fs.statSync(p); } catch (_) { continue; }
      const parts = r.split('/'), hay = r.toLowerCase();
      let where = words.every(w => hay.includes(w)) ? 'name' : '', snippet = '';
      if (!where) {
        const t = textOf(p, st), low = t.toLowerCase();
        if (t && words.every(w => low.includes(w))) {
          where = 'text'; const i = low.indexOf(words[0]);
          snippet = t.slice(Math.max(0, i - 60), i + 120).replace(/\s+/g, ' ').trim();
        }
      }
      if (where) hits.push({ path: p, name: e.name, job: parts.length > 1 ? parts[0] : '', sub: parts.length > 2 ? parts[1] : '', rel: r, mtime: st.mtimeMs, where, snippet });
    }
  };
  walk(root, '');
  return hits.sort((a, b) => (a.where === b.where ? b.mtime - a.mtime : a.where === 'name' ? -1 : 1)).slice(0, limit);
}

module.exports = { search, officeText, pdfText };
