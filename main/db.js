'use strict';
/* Local data store: one SQLite file (sql.js, no native build needed).
   Jobs are JSON rows keyed by id; settings, trash and intake are kept beside them.
   Every save writes to a temp file and renames it, so a crash never leaves half a file. */
const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, json TEXT NOT NULL, updated TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS trash (tid TEXT PRIMARY KEY, json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, json TEXT NOT NULL);
`;

class LocalDB {
  static async open(file){
    const SQL = await initSqlJs({ locateFile: f => require.resolve('sql.js/dist/' + f) });
    const bytes = fs.existsSync(file) ? fs.readFileSync(file) : null;
    const db = new LocalDB(file, bytes ? new SQL.Database(bytes) : new SQL.Database());
    db.db.run(SCHEMA);
    return db;
  }
  constructor(file, db){ this.file = file; this.db = db; }

  rows(sql){ const out = [], st = this.db.prepare(sql); while(st.step()) out.push(st.getAsObject()); st.free(); return out; }

  /* Returns the same shape the app saves, or null on a fresh install. */
  load(){
    const kv = Object.fromEntries(this.rows('SELECT key, json FROM kv').map(r => [r.key, JSON.parse(r.json)]));
    if(!kv.settings) return null;
    const jobs = this.rows('SELECT json FROM jobs ORDER BY rowid').map(r => JSON.parse(r.json));
    const trash = this.rows('SELECT json FROM trash ORDER BY rowid').map(r => JSON.parse(r.json));
    const out = Object.assign({}, kv.extra || {}, { version: 1, jobs, settings: kv.settings, trash });
    if(kv.intake) out.intake = kv.intake;
    return out;
  }

  /* data = {jobs:[], settings:{}, trash:[], intake:{}, ...} */
  save(data){
    if(!data || !Array.isArray(data.jobs)) throw new Error('Nothing to save');
    const now = new Date().toISOString();
    const { jobs, settings, trash, intake, version, savedAt, ...extra } = data;
    this.db.run('BEGIN');
    try{
      this.db.run('DELETE FROM jobs'); this.db.run('DELETE FROM trash');
      const sj = this.db.prepare('INSERT OR REPLACE INTO jobs (id, json, updated) VALUES (?,?,?)');
      jobs.forEach((j, i) => sj.run([String(j.id != null ? j.id : 'row' + i), JSON.stringify(j), now])); sj.free();
      const st = this.db.prepare('INSERT OR REPLACE INTO trash (tid, json) VALUES (?,?)');
      (trash || []).forEach((t, i) => st.run([String(t.tid || 'row' + i), JSON.stringify(t)])); st.free();
      const kv = this.db.prepare('INSERT OR REPLACE INTO kv (key, json) VALUES (?,?)');
      kv.run(['settings', JSON.stringify(settings || {})]);
      kv.run(['intake', JSON.stringify(intake || null)]);
      kv.run(['extra', JSON.stringify(extra)]);
      kv.run(['savedAt', JSON.stringify(now)]);
      kv.free();
      this.db.run('COMMIT');
    }catch(e){ this.db.run('ROLLBACK'); throw e; }
    this.flush();
  }

  flush(){
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, Buffer.from(this.db.export()));
    fs.renameSync(tmp, this.file);
  }
  close(){ this.db.close(); }
}

module.exports = { LocalDB };
