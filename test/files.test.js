const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const F = require('../main/files');

test('only paths inside the projects folder count as inside', () => {
  const root = path.join(os.tmpdir(), 'Action Civil Projects');
  assert.ok(F.inside(root, path.join(root, 'SV1 - Job', 'a.docx')));
  assert.ok(!F.inside(root, path.join(root, '..', 'Other', 'a.docx')));
  assert.ok(!F.inside(root, path.join(os.tmpdir(), 'Action Civil Projects Old', 'a.docx')));
  assert.ok(!F.inside(root, '/etc/passwd'));
});
test('job folder gets the five civil folders, and a file is never written over', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'acpf-'));
  const name = F.jobFolderName({ sv: 'SV26-1', name: 'Dock: pad / ramp?' });
  assert.strictEqual(name, 'SV26-1 - Dock- pad - ramp-');
  const dir = F.ensureJob(root, name);
  assert.deepStrictEqual(fs.readdirSync(dir).sort(), F.SUBFOLDERS);
  const a = F.saveNew(root, name, '01 Estimating & Proposals', 'Proposal.docx', Buffer.from('one'));
  const b = F.saveNew(root, name, '01 Estimating & Proposals', 'Proposal.docx', Buffer.from('two'));
  assert.notStrictEqual(a, b);
  assert.strictEqual(fs.readFileSync(a, 'utf8'), 'one');
  assert.match(path.basename(b), /Proposal \(2\)\.docx/);
  assert.throws(() => F.ensureJob(root, '..'));
  assert.strictEqual(F.listJob(root, name).length, 2);
});
test('the default projects folder is under Documents', () => {
  assert.strictEqual(F.resolveRoot('Documents/Action Civil Projects', '/home/u/Documents'), path.join('/home/u/Documents', 'Action Civil Projects'));
});
test('photos can go in a named folder inside a job folder, never outside it', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'acpf-'));
  const p = F.saveNew(root, 'SV1 - Job', '04 Drawings & Photos/Site walk 2026-12-04', 'IMG_1.jpg', Buffer.from('x'));
  assert.strictEqual(path.basename(path.dirname(p)), 'Site walk 2026-12-04');
  const q = F.saveNew(root, 'SV1 - Job', '04 Drawings & Photos/../../..', 'evil.jpg', Buffer.from('x'));
  assert.ok(F.inside(path.join(root, 'SV1 - Job'), q));
});
