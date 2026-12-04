const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { LocalDB } = require('../main/db');

test('saves and loads the same data, including after reopening', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'acpdb-')), 'civil.sqlite');
  const db = await LocalDB.open(file);
  assert.strictEqual(db.load(), null);           // fresh install
  const data = { version: 1, savedAt: 'x', jobs: [{ id: 'a', name: 'Curbs', bidTotal: 1200.5, quotes: [{ amount: 5 }] }, { id: 'b', name: 'Pads' }],
                 settings: { civil: { wastePct: 10 } }, trash: [{ tid: 't1', kind: 'job', job: { id: 'z' } }], intake: { assign: {}, filed: [] } };
  db.save(data); db.close();
  const db2 = await LocalDB.open(file);
  const back = db2.load();
  assert.deepStrictEqual(back.jobs, data.jobs);
  assert.deepStrictEqual(back.settings, data.settings);
  assert.deepStrictEqual(back.trash, data.trash);
  assert.deepStrictEqual(back.intake, data.intake);
  db2.save({ ...data, jobs: [data.jobs[1]] });   // a deleted job is gone from the file
  assert.strictEqual(db2.load().jobs.length, 1);
  assert.ok(!fs.existsSync(file + '.tmp'));
});
