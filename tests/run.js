// node tests/run.js : exercises google-backend/Code.gs itself against simulated Google services.
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path'), assert = require('assert');
let clock = Date.parse('2026-12-28T04:00:00Z'); // Monday 09:30 IST
const CID = 'test.apps.googleusercontent.com';

function world() {
  const props = {}, files = {}, sheets = {}, mails = [], tokens = {}, triggers = []; let n = 0, held = false;
  const blob = (bytes, type, name) => ({ getBytes: () => bytes, getDataAsString: () => Buffer.from(bytes).toString('utf8'), type, name });
  const folder = id => ({ getId: () => id, createFolder: () => folder('folder' + ++n), createFile: b => { const id = 'file' + ++n; files[id] = { b, trashed: false }; return { getId: () => id }; } });
  const sheet = name => { const s = sheets[name] = { name, rows: [] }; return api(s); };
  const api = s => ({
    getName: () => s.name, getLastRow: () => s.rows.length, getLastColumn: () => Math.max(0, ...s.rows.map(r => r.length)), getMaxRows: () => 1000, insertRowsAfter() {}, setFrozenRows() {},
    getRange: (r, c, nr, nc) => { const g = {
      setNumberFormat: () => g, setFontWeight: () => g,
      setValues: v => { v.forEach((row, i) => { assert.equal(row.length, nc); row.forEach(x => { assert.equal(typeof x, 'string'); assert(!/^[=+\-@']/.test(x), 'formula reached the Sheet: ' + x); }); s.rows[r - 1 + i] = row.slice(); }); return g; },
      clearContent: () => { assert.equal(r - 1 + nr, s.rows.length); s.rows.splice(r - 1, nr); return g; },
      getValues: () => s.rows.slice(r - 1, r - 1 + nr).map(x => x.slice()) }; return g; }
  });
  const book = { getId: () => 'book', getSheetByName: k => sheets[k] ? api(sheets[k]) : null, insertSheet: sheet, getSheets: () => Object.values(sheets).map(api), deleteSheet: s => delete sheets[s.getName()] };
  class D extends Date { constructor(...a) { a.length ? super(...a) : super(clock); } static now() { return clock; } }
  const g = {
    Date: D, console: { error: x => { g.lastError = x; } }, Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    DriveApp: { createFolder: () => folder('root'), getFolderById: folder, getFileById: id => ({ moveTo() {}, setTrashed: v => { files[id].trashed = v; }, getBlob: () => files[id].b }) },
    SpreadsheetApp: { create: () => { sheet('Sheet1'); return book; }, openById: () => book, flush() {} },
    LockService: { getScriptLock: () => ({ tryLock: () => { assert(!held, 'nested lock'); return held = true; }, waitLock: () => { assert(!held, 'nested lock'); held = true; }, releaseLock: () => { held = false; } }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(), base64Decode: s => Buffer.from(s, 'base64'), base64Encode: b => Buffer.from(b).toString('base64'),
      base64EncodeWebSafe: x => Buffer.from(x).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'), base64DecodeWebSafe: s => Buffer.from(s, 'base64url'),
      computeHmacSha256Signature: (v, k) => crypto.createHmac('sha256', k).update(v).digest(), newBlob: blob },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'Boss@Example.com' }) },
    ScriptApp: { getProjectTriggers: () => triggers.map(h => ({ getHandlerFunction: () => h })), deleteTrigger: () => triggers.pop(), newTrigger: h => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => triggers.push(h) }) }) }) },
    MailApp: { getRemainingDailyQuota: () => 100, sendEmail: m => mails.push(m) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ setMimeType: () => t }) },
    UrlFetchApp: { fetch: u => { const t = tokens[decodeURIComponent(u.split('id_token=')[1])]; return { getResponseCode: () => t ? 200 : 400, getContentText: () => JSON.stringify(t) }; } }
  };
  vm.createContext(g);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../google-backend/Code.gs'), 'utf8'), g);
  g.GOOGLE_CLIENT_ID = CID;
  const raw = o => JSON.parse(g.doPost({ postData: { contents: typeof o === 'string' ? o : JSON.stringify(o) } }));
  const google = (email, over) => { const k = 't' + ++n; tokens[k] = { sub: 'sub-' + email, email, email_verified: 'true', aud: CID, iss: 'https://accounts.google.com', exp: String(clock / 1000 + 3600), ...over }; return raw({ action: 'login', idToken: k }); };
  const signIn = email => { const r = google(email); assert(r.ok, r.message); return (action, payload) => raw({ action, token: r.result.token, payload }); };
  return { props, tokens, g, raw, google, signIn, sheets, files, mails, triggers };
}
const ok = r => { assert(r.ok, r.code + ': ' + r.message); return r.result; };
const no = (r, code, re) => { assert(!r.ok, 'should have been refused'); assert.equal(r.code, code, r.message); if (re) assert.match(r.message, re); };
const at = s => { clock = Date.parse(s + ':00+05:30'); };
const JPG = '/9j/' + 'A'.repeat(200);
const person = (email, o) => ({ email, name: email.split('@')[0], role: 'operator', department: 'Assembly', station: 'ASM-01', shift: 'General', reminder: '16:55', deadline: '17:00', ...o });
const sheet = o => ({ station: 'ASM-01', machine: 'MC-1', checks: { sort: true, set: true, shine: true, standardize: true, sustain: true }, confirm: true, poster: JPG, workstation: JPG, ...o });
const settings = o => ({ company: 'Plant', departments: ['Assembly'], stations: [], workdays: 'mon-sat', holidays: [], independentReview: true, ...o });

function team() {
  at('2026-12-28T09:30');
  const w = world(); w.g.setup(); w.g.setup();
  w.boss = w.signIn('boss@example.com');
  ok(w.boss('invite', person('op@x.com'))); ok(w.boss('invite', person('two@x.com', { station: 'ASM-02' }))); ok(w.boss('invite', person('sup@x.com', { role: 'supervisor', station: 'Office' })));
  w.op = w.signIn('op@x.com'); w.two = w.signIn('two@x.com'); w.sup = w.signIn('sup@x.com');
  w.id = Object.fromEntries(ok(w.boss('data')).members.map(m => [m.name, m.id]));
  return w;
}

const tests = {
  'setup is repeatable and the owner becomes administrator'() {
    const w = team(); assert.equal(w.triggers.length, 1); assert.equal(ok(w.boss('data')).me.role, 'admin'); assert(!w.sheets.Sheet1);
  },
  'sign-in refuses strangers and tokens not made for this app'() {
    const w = team();
    { const s = w.google('stranger@x.com').result; assert.equal(s.state, 'none'); for (const a of ['data', 'report', 'photo', 'handover', 'work', 'leave', 'plan', 'issue', 'issue-update', 'issue-escalate', 'issue-log', 'projects', 'invite', 'member', 'settings', 'request-decide']) no(w.raw({ action: a, token: s.token, payload: {} }), 'NO_ACCESS'); } no(w.google('op@x.com', { aud: 'other' }), 'SIGNED_OUT'); no(w.google('op@x.com', { email_verified: 'false' }), 'SIGNED_OUT');
    no(w.google('op@x.com', { exp: '1' }), 'SIGNED_OUT'); no(w.google('op@x.com', { sub: 'someone-else' }), 'NO_ACCESS'); no(w.raw({ action: 'login', idToken: 'junk' }), 'SIGNED_OUT');
  },
  'every request needs a genuine, unexpired session'() {
    const w = team(), t = w.google('op@x.com').result.token, forged = Buffer.from(JSON.stringify({ sub: 'sub-boss@example.com', exp: 9e15 })).toString('base64url');
    for (const x of ['', 'a', 'a.b', forged + '.' + t.split('.')[1], t.slice(0, -2)]) for (const a of ['data', 'report', 'photo', 'handover', 'member']) no(w.raw({ action: a, token: x }), 'SIGNED_OUT');
    assert.equal(w.raw('not json').code, 'SERVER'); no(w.op('constructor'), 'INVALID');
    clock += 31 * 86400000; no(w.raw({ action: 'data', token: t }), 'SIGNED_OUT');
  },
  'operators cannot reach supervisor or administrator actions'() {
    const w = team();
    for (const a of ['report', 'review', 'leave-review', 'invite', 'invite-revoke', 'member', 'settings']) no(w.op(a, { decision: 'approved', start: '2026-12-28', end: '2026-12-28' }), a === 'review' || a === 'leave-review' ? 'INVALID' : 'FORBIDDEN');
    const h = ok(w.two('handover', sheet({ station: 'ASM-02' })));
    no(w.op('review', { id: h.id, decision: 'approved' }), 'FORBIDDEN'); no(w.op('photo', { key: h.posterKey }), 'FORBIDDEN'); no(w.sup('photo', { key: 'book' }), 'FORBIDDEN');
    assert.equal(ok(w.sup('photo', { key: h.posterKey })).data, JPG);
    const d = ok(w.op('data')); assert(!d.team && !d.members && !d.pendingLeaves);
    for (const a of ['invite', 'member', 'settings']) no(w.sup(a, {}), 'FORBIDDEN');
  },
  'incomplete checksheets are refused and leave no photos'() {
    const w = team(), n = Object.keys(w.files).length;
    for (const [o, re] of [[{ checks: { sort: true } }, /five/], [{ confirm: false }, /Confirm/], [{ machine: ' ' }, /Machine/], [{ poster: '' }, /poster/], [{ workstation: 'iVBORw0KGgo=' }, /JPEG/], [{ abnormality: 'Other' }, /Remarks/]]) no(w.op('handover', sheet(o)), 'INVALID', re);
    no(w.op('handover', sheet({ station: 'ASM-02' })), 'FORBIDDEN'); assert.equal(Object.keys(w.files).length, n);
  },
  'submit, reject, correct next day, approve'() {
    const w = team(); at('2026-12-28T16:58');
    let h = ok(w.op('handover', sheet())); assert(h.onTime); assert.equal(h.date, '2026-12-28');
    no(w.op('handover', sheet()), 'CONFLICT'); no(w.sup('review', { id: h.id, decision: 'rejected' }), 'INVALID');
    ok(w.sup('review', { id: h.id, decision: 'rejected', note: 'Poster is blurred' })); no(w.sup('review', { id: h.id, decision: 'approved' }), 'CONFLICT');
    at('2026-12-29T08:30'); no(w.two('handover', sheet({ id: h.id })), 'FORBIDDEN');
    const again = ok(w.op('handover', sheet({ id: h.id }))); assert.equal(again.id, h.id); assert.equal(again.date, '2026-12-28'); assert.equal(again.attempts, 2); assert.equal(again.reviewNote, '');
    ok(w.sup('review', { id: h.id, decision: 'approved' })); no(w.op('handover', sheet({ id: h.id })), 'CONFLICT');
    assert.equal(ok(w.op('data')).myHandovers.length, 1);
  },
  'late submissions are marked; photos vanish when the save loses a race'() {
    const w = team(); at('2026-12-28T17:01'); assert(!ok(w.op('handover', sheet())).onTime);
    const live = () => Object.values(w.files).filter(f => !f.trashed).length, n = live();
    const l = w.g.LockService.getScriptLock; let fired = false;
    w.g.LockService.getScriptLock = () => { const k = l(); return { ...k, tryLock: () => { if (!fired) { fired = true; ok(w.two('handover', sheet({ station: 'ASM-02' }))); } return k.tryLock(); } }; };
    no(w.two('handover', sheet({ station: 'ASM-02' })), 'CONFLICT'); assert.equal(live(), n + 2);
  },
  'independent review rule'() {
    const w = team(), s = ok(w.sup('handover', sheet({ station: 'Office' }))), b = ok(w.boss('handover', sheet({ station: 'Office' })));
    no(w.sup('review', { id: s.id, decision: 'approved' }), 'FORBIDDEN'); no(w.boss('review', { id: b.id, decision: 'approved' }), 'FORBIDDEN');
    ok(w.boss('settings', settings({ independentReview: false }))); ok(w.boss('review', { id: b.id, decision: 'approved' })); no(w.sup('review', { id: s.id, decision: 'approved' }), 'FORBIDDEN');
  },
  'leave: overlap, replacement cover and exclusion'() {
    const w = team(), day = { type: 'Casual', start: '2026-12-29', end: '2026-12-29', duration: 'Full day', reason: '=HYPERLINK("x")' };
    const l = ok(w.op('leave', day)); assert.equal(l.reason, day.reason); no(w.op('leave', day), 'CONFLICT');
    no(w.op('leave', { ...day, start: '2027-01-02', end: '2027-01-03', duration: 'First half' }), 'INVALID'); no(w.op('leave', { ...day, start: '2027-02-30', end: '2027-03-01' }), 'INVALID');
    no(w.sup('leave-review', { id: l.id, decision: 'approved', backupId: w.id.op }), 'INVALID'); ok(w.sup('leave-review', { id: l.id, decision: 'approved', backupId: w.id.two }));
    no(w.two('handover', sheet()), 'FORBIDDEN'); at('2026-12-29T16:00');
    assert.equal(ok(w.op('data')).myStatus.status, 'leave'); assert.equal(ok(w.op('data')).myLeaves[0].reason, day.reason);
    assert.equal(ok(w.two('data')).cover[0].station, 'ASM-01'); ok(w.two('handover', sheet())); ok(w.two('handover', sheet({ station: 'ASM-02' })));
    const r = ok(w.sup('report', { start: '2026-12-29', end: '2026-12-29' })), d = r.days.find(x => x.memberId === w.id.two); assert.equal(d.extra, 1); assert.equal(d.sheets, 2);
    assert.equal(w.g.FiveS.summarize(r.days).due, 1);
  },
  'one work update a day, revisable'() {
    const w = team(); no(w.op('work', { status: 'On duty' }), 'INVALID'); no(w.op('work', { status: 'On duty', project: 'P', planned: 'x', progress: 101 }), 'INVALID');
    ok(w.op('work', { status: 'On duty', project: 'P', planned: 'x', progress: 20 })); ok(w.op('work', { status: 'On duty', project: 'P', planned: 'x', progress: 60 }));
    const d = ok(w.op('data')); assert.equal(d.myWork.length, 1); assert.equal(d.myWork[0].progress, 60);
  },
  'compliance follows the specification'() {
    const w = team(); at('2026-12-28T16:00');
    const a = ok(w.op('handover', sheet())), b = ok(w.two('handover', sheet({ station: 'ASM-02' }))); ok(w.sup('review', { id: a.id, decision: 'approved' })); ok(w.sup('review', { id: b.id, decision: 'rejected', note: 'x' }));
    at('2026-12-29T16:00'); ok(w.op('handover', sheet())); ok(w.two('work', { status: 'Weekly off' }));
    ok(w.boss('settings', settings({ holidays: [{ date: '2026-12-31', name: 'Plant holiday' }] })));
    at('2027-01-04T16:59');
    const run = p => ok(w.sup('report', { start: '2026-12-28', end: '2027-01-31', ...p })), of = (r, id) => r.days.filter(d => d.memberId === id);
    let r = run(), st = of(r, w.id.op).map(d => d.status).join();
    assert.equal(st, 'approved,submitted,missed,holiday,missed,missed,non-working,pending');
    assert.equal(of(r, w.id.two).map(d => d.status).slice(0, 3).join(), 'rejected,off,missed');
    const s = w.g.FiveS.summarize(of(r, w.id.op)); assert.equal(s.due, 5); assert.equal(s.compliance, 40);
    assert.equal(w.g.FiveS.summarize([]).compliance, null);
    at('2027-01-04T17:00'); assert.equal(of(run(), w.id.op).at(-1).status, 'missed'); assert.equal(of(run({ workdays: 'all' }), w.id.op)[6].status, 'missed');
    no(w.sup('report', { start: '2026-01-01', end: '2026-12-31' }), 'INVALID');
  },
  'disable keeps history, restore returns access, last administrator is protected'() {
    const w = team(), h = ok(w.op('handover', sheet())); at('2026-12-30T10:00');
    ok(w.boss('member', { ...person('op@x.com'), id: w.id.op, active: false })); no(w.op('data'), 'NO_ACCESS'); no(w.op('photo', { key: h.posterKey }), 'NO_ACCESS'); no(w.google('op@x.com'), 'NO_ACCESS');
    const r = ok(w.sup('report', { start: '2026-12-28', end: '2026-12-30' })); assert.equal(r.days.filter(d => d.memberId === w.id.op).map(d => d.status).join(), 'submitted,missed,not-joined');
    ok(w.boss('member', { ...person('op@x.com'), id: w.id.op, active: true })); assert.equal(ok(w.op('data')).myHandovers.length, 1);
    no(w.boss('member', { ...person('boss'), id: w.id.Administrator }), 'CONFLICT'); no(w.boss('invite', person('op@x.com')), 'CONFLICT');
  },
  'revoked invitations stop working'() {
    const w = team(), r = ok(w.boss('invite', { ...person('new@x.com'), sendEmail: true, appUrl: 'https://app.example' })); assert(r.emailed); assert.equal(w.mails.length, 1);
    ok(w.boss('invite-revoke', { id: r.invite.id })); assert.equal(w.google('new@x.com').result.state, 'none'); ok(w.boss('invite', person('new@x.com'))); w.signIn('NEW@x.com');
  },
  'e-mail reminders go out once and only to people who still owe a checksheet'() {
    const w = team(); at('2026-12-28T16:56'); w.g.sendReminders(); assert.equal(w.mails.length, 0);
    ok(w.boss('settings', settings({ emailReminders: true, emailEscalation: true }))); ok(w.op('handover', sheet()));
    w.g.sendReminders(); w.g.sendReminders(); assert.equal(w.mails.length, 3); assert(!w.mails.some(m => m.to === 'op@x.com'));
    at('2026-12-28T17:10'); w.g.sendReminders(); w.g.sendReminders(); assert.equal(w.mails.length, 5); assert.match(w.mails[4].subject, /^3 5S/);
  },
  'access requests: ask, approve, decline'() {
    const w = team(), as = mail => { const t = w.google(mail).result.token; return (action, payload) => w.raw({ action, token: t, payload }); }, ask = { name: '=Lakshmi', department: 'Assembly', station: '', note: 'hello', role: 'admin' };
    const v = as('v@x.com'), n = w.mails.length; no(v('request-access', { name: '' }), 'INVALID'); no(w.raw({ action: 'request-access', payload: ask }), 'SIGNED_OUT');
    assert.equal(ok(v('request-access', ask)).state, 'pending'); assert.equal(w.mails.length, n + 1); assert.equal(w.mails.at(-1).to, 'boss@example.com'); no(v('request-access', ask), 'CONFLICT'); no(v('data'), 'NO_ACCESS'); assert.equal(ok(v('status')).state, 'pending');
    const r = ok(w.boss('data')).requests; assert.equal(r.length, 1); assert(!('sub' in r[0])); assert(!ok(w.sup('data')).requests);
    const yes = { ...person('v@x.com'), id: r[0].id, decision: 'approved', sendEmail: true, appUrl: 'https://app.example/' }; no(w.sup('request-decide', yes), 'FORBIDDEN'); no(w.boss('request-decide', { ...yes, shift: 'Z' }), 'INVALID');
    assert(ok(w.boss('request-decide', yes)).emailed); assert.equal(w.mails.at(-1).to, 'v@x.com'); no(w.boss('request-decide', yes), 'CONFLICT');
    assert.equal(ok(v('status')).state, 'member'); assert.equal(ok(v('data')).me.role, 'operator'); assert.equal(ok(w.boss('data')).requests.length, 0); no(v('request-access', ask), 'CONFLICT');
    const d = as('d@x.com'); ok(d('request-access', ask)); ok(w.boss('request-decide', { id: ok(w.boss('data')).requests[0].id, decision: 'declined' })); assert.equal(ok(d('status')).state, 'declined'); no(d('request-access', ask), 'FORBIDDEN'); no(d('data'), 'NO_ACCESS');
    ok(w.boss('invite', person('d@x.com'))); assert.equal(ok(d('status')).state, 'member'); ok(d('data'));
    const g = as('g@x.com'); ok(g('request-access', ask)); ok(w.boss('invite', person('g@x.com'))); assert.equal(ok(g('status')).state, 'member'); assert.equal(ok(w.boss('data')).requests.length, 0);
    ok(w.boss('member', { ...person('v@x.com'), id: ok(v('data')).me.id, active: false })); no(v('status'), 'NO_ACCESS'); no(v('request-access', ask), 'NO_ACCESS');
    ok(w.boss('settings', settings({ accessRequests: false }))); const c = as('c@x.com'); assert.equal(ok(c('status')).state, 'closed'); no(c('request-access', ask), 'FORBIDDEN');
    ok(w.boss('settings', settings())); for (let i = 0; i < 50; i++) ok(as('q' + i + '@x.com')('request-access', ask)); no(as('last@x.com')('request-access', ask), 'CONFLICT');
  },
  'sessions made before this version still work'() {
    const w = team(), body = Buffer.from(JSON.stringify({ sub: 'sub-op@x.com', exp: 9e15 })).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'), t = body + '.' + w.g.mac_(body);
    ok(w.raw({ action: 'data', token: t })); assert.equal(ok(w.raw({ action: 'status', token: t })).state, 'member');
  },
  'project list: paste, change, remove'() {
    const w = team(), rows = n => Array.from({ length: n }, (_, i) => ({ code: 'P-' + i, fg: 'FG' + i, name: 'Project ' + i, year: '2026', assembly: 'A', machine: '' }));
    no(w.op('projects', { rows: rows(1) }), 'FORBIDDEN'); no(w.sup('projects', { rows: [{ code: 'X' }, { code: '' }] }), 'INVALID', /Row 2/); no(w.sup('projects', {}), 'INVALID'); assert.equal(ok(w.op('data')).projects.length, 0);
    assert.deepEqual(ok(w.sup('projects', { rows: rows(300) })), { added: 300, updated: 0, removed: 0 }); assert.deepEqual(ok(w.sup('projects', { rows: [{ code: 'p-1', name: '=New' }, { code: 'Z' }] })), { added: 1, updated: 1, removed: 0 });
    let list = ok(w.op('data')).projects; assert.equal(list.length, 301); assert.equal(list[1].name, '=New'); const z = list.at(-1);
    no(w.sup('projects', { rows: [{ id: z.id, code: 'P-2' }] }), 'CONFLICT'); ok(w.sup('projects', { rows: [{ id: z.id, code: 'ZZ' }], remove: list.slice(0, 290).map(x => x.id) }));
    list = ok(w.op('data')).projects; assert.equal(list.length, 11); assert.equal(list.at(-1).code, 'ZZ'); assert.equal(w.sheets.Projects.rows.length, 12);
  },
  'issues: raise, see, own, resolve, close, reopen'() {
    const w = team(), iss = o => ({ kind: 'Issue', title: 'Bracket missing', detail: '', category: 'Material shortage', priority: 'High', project: 'ETO-1', team: 'Assembly', due: '2026-12-30', ...o });
    ok(w.boss('invite', person('mc@x.com', { department: 'Machining', station: 'CNC-1' }))); const mc = w.signIn('mc@x.com');
    for (const [o, re] of [[{ project: '' }, /Scan or enter/], [{ title: '' }, /about/], [{ kind: 'x' }], [{ team: '' }], [{ due: '2026-12-01' }, /past/], [{ due: 'x' }], [{ category: 'x' }]]) no(w.op('issue', iss(o)), 'INVALID', re);
    const a = ok(w.op('issue', iss({ ownerId: w.id.two, title: '=cmd', files: [{ name: 'a.jpg', data: JPG }, { name: 'b.pdf', data: 'JVBERi0x' }] }))); assert.equal(a.no, 1); assert.equal(a.ownerId, ''); assert.equal(ok(w.op('issue', iss())).no, 2);
    assert.equal(ok(w.two('data')).issues.length, 2); assert.equal(ok(mc('data')).issues.length, 0); no(mc('issue-log', { id: a.id }), 'INVALID'); no(mc('issue-update', { id: a.id, note: 'x' }), 'INVALID'); no(mc('issue-escalate', { id: a.id, note: 'x' }), 'INVALID');
    const files = ok(w.two('issue-log', { id: a.id }))[0].files; assert.equal(files.length, 2); ok(w.two('photo', { key: files[1].key })); no(mc('photo', { key: files[1].key }), 'FORBIDDEN'); assert.equal(w.files[files[1].key].b.type, 'application/pdf');
    no(w.two('issue-update', { id: a.id, status: 'started' }), 'FORBIDDEN'); ok(w.two('issue-update', { id: a.id, note: 'Seen in store' })); no(w.two('issue', { ...a, title: 'x' }), 'FORBIDDEN');
    ok(w.sup('issue', { ...a, ownerId: ok(mc("data")).me.id })); assert.equal(ok(mc('data')).issues.length, 1); no(mc('issue-update', { id: a.id, status: 'waiting' }), 'INVALID', /waiting for/); ok(mc('issue-update', { id: a.id, status: 'waiting', note: 'Supplier' }));
    no(mc('issue-update', { id: a.id, status: 'resolved' }), 'INVALID'); ok(mc('issue-update', { id: a.id, status: 'resolved', note: 'Came today' })); no(mc('issue-update', { id: a.id, status: 'closed' }), 'FORBIDDEN'); no(w.op('issue-escalate', { id: a.id, note: 'x' }), 'CONFLICT');
    ok(w.op('issue-update', { id: a.id, status: 'closed' })); no(w.op('issue-update', { id: a.id, note: 'x' }), 'CONFLICT'); no(w.op('issue-update', { id: a.id, status: 'open' }), 'INVALID', /open again/); const r = ok(w.op('issue-update', { id: a.id, status: 'open', note: 'Wrong part' })); assert.equal(r.closedAt, '');
    assert.deepEqual(ok(w.op('issue-log', { id: a.id })).map(l => l.action), ['raised', 'note', 'changed', 'status', 'status', 'status', 'status']);
    const s = ok(w.op('issue', iss({ source: 'h1' }))); no(w.two('issue', iss({ source: 'h1' })), 'CONFLICT'); assert.equal(s.no, 3);
    ok(w.op('issue-update', { id: s.id, status: 'closed' })); clock += 61 * 86400000; const w2 = w.signIn('op@x.com'); assert(!ok(w2('data')).issues.some(x => x.id === s.id));
  },
  'issue files: kinds, size, count, nothing left behind'() {
    const w = team(), iss = files => ({ kind: 'Issue', title: 'T', category: 'Other', priority: 'Normal', machine: 'M', team: 'Assembly', files }), before = () => Object.values(w.files).filter(f => !f.trashed).length, n = before();
    for (const f of [{ name: 'a.html', data: JPG }, { name: 'a.svg', data: JPG }, { name: 'a.pdf', data: JPG }, { name: 'constructor', data: JPG }, { name: 'a.constructor', data: JPG }, { name: 'a.jpg', data: '/9j/<' }, { name: 'a.jpg', data: '/9j/' + 'A'.repeat(7000000) }, {}]) no(w.op('issue', iss([f])), 'INVALID');
    no(w.op('issue', iss(Array(4).fill({ name: 'a.jpg', data: JPG }))), 'INVALID', /up to 3/); assert.equal(before(), n);
    ok(w.op('issue', { ...iss([]), source: 's' })); no(w.op('issue', { ...iss([{ name: 'a.jpg', data: JPG }]), source: 's' }), 'CONFLICT'); assert.equal(before(), n);
  },
  'escalation: who is told, and past the target date'() {
    const w = team(), iss = o => ({ kind: 'Pending work', title: 'Wiring', category: 'Manpower', priority: 'Normal', machine: 'M1', team: 'Assembly', due: '2026-12-28', ...o });
    const a = ok(w.op('issue', iss())), n = w.mails.length; no(w.op('issue-escalate', { id: a.id }), 'INVALID', /reason/); no(w.two('issue-escalate', { id: a.id, note: 'x' }), 'FORBIDDEN');
    assert.deepEqual(ok(w.op('issue-escalate', { id: a.id, note: 'No electrician' })), { level: 1, emailed: 1 }); assert.equal(w.mails.at(-1).to, 'sup@x.com'); assert.match(w.mails.at(-1).body, /No electrician/);
    assert.equal(ok(w.sup('issue-escalate', { id: a.id, note: 'Need help' })).level, 2); assert.equal(w.mails.at(-1).to, 'boss@example.com'); no(w.op('issue-escalate', { id: a.id, note: 'x' }), 'CONFLICT'); assert.equal(w.mails.length, n + 2);
    const b = ok(w.op('issue', iss())); at('2026-12-29T09:00'); w.g.sendReminders(); assert.equal(ok(w.op('data')).issues.find(x => x.id === b.id).level, 0);
    ok(w.boss('settings', settings({ issueEscalation: true }))); const m = w.mails.length; w.g.sendReminders(); w.g.sendReminders(); assert.equal(w.mails.length, m + 1); assert.match(w.mails.at(-1).subject, /1 issue is past/); assert.equal(ok(w.op('data')).issues.find(x => x.id === b.id).level, 1); assert.equal(ok(w.op('issue-log', { id: b.id })).at(-1).actor, '5S Connect');
  },
  'green machine check: answers, older phones, switch'() {
    const w = team(), g = { power: 'yes', air: 'no', leak: 'na', waste: 'yes' };
    no(w.op('handover', sheet({ green: { ...g, air: '' } })), 'INVALID', /air valve/); no(w.op('handover', sheet({ green: 'x' })), 'INVALID');
    assert.deepEqual(ok(w.op('handover', sheet({ green: { ...g, extra: '=1' } }))).green, g); assert.equal(ok(w.two('handover', sheet({ station: 'ASM-02' }))).green, null);
    assert.deepEqual(ok(w.sup('data')).pendingHandovers.find(h => h.station === 'ASM-01').green, g);
    ok(w.boss('settings', settings({ greenCheck: false }))); assert.equal(ok(w.sup('handover', sheet({ station: 'Office', green: g }))).green, null);
  },
  'a Sheet from before the green check keeps working'() {
    const w = team(), T = w.sheets.Handovers; ok(w.op('handover', sheet())); T.rows = T.rows.map(r => r.slice(0, -1)); assert(!T.rows[0].includes('green'));
    assert.equal(ok(w.op('data')).myHandovers.length, 1); ok(w.two('handover', sheet({ station: 'ASM-02', green: { power: 'yes', air: 'yes', leak: 'yes', waste: 'yes' } })));
    assert.equal(T.rows[0].at(-1), 'green'); assert.equal(ok(w.op('data')).myHandovers[0].machine, 'MC-1'); assert.equal(ok(w.two('data')).myHandovers[0].green.air, 'yes');
  },
  'month and garden: verified days only, names for supervisors only'() {
    const w = team(); const h = ok(w.op('handover', sheet())); ok(w.sup('review', { id: h.id, decision: 'approved' })); ok(w.two('handover', sheet({ station: 'ASM-02' })));
    const d = ok(w.op('data')); assert.deepEqual(d.myMonth.map(x => [x.date.slice(8), x.status]), [['28', 'approved'], ['29', 'future'], ['30', 'future'], ['31', 'future']]);
    assert.deepEqual(d.garden, [{ name: 'ASM-01', leaves: 1 }, { name: 'ASM-02', leaves: 0 }, { name: 'Office', leaves: 0 }]);
    assert.deepEqual(ok(w.sup('data')).garden.find(x => x.name === 'op'), { name: 'op', leaves: 1 });
    at('2027-01-03T10:00'); const jan = ok(w.op('data')).myMonth; assert(!jan.some(x => x.date === '2027-01-03')); assert.equal(jan.length, 26); assert.equal(jan[0].status, 'missed');
  },
  'company logo: checked, kept by older phones, not copied to the audit log'() {
    const w = team(), logo = 'data:image/png;base64,' + 'A'.repeat(400);
    for (const bad of ['data:image/svg+xml;base64,AAAA', 'https://x.com/a.png', 'data:image/png;base64,"><script>', 'data:image/png;base64,' + 'A'.repeat(30000)]) no(w.boss('settings', settings({ logo: bad })), 'INVALID');
    ok(w.boss('settings', settings({ logo }))); ok(w.boss('settings', settings())); assert.equal(ok(w.op('data')).settings.logo, logo); assert(!JSON.stringify(w.sheets.AuditLog).includes('AAAAAA'));
    ok(w.boss('settings', settings({ logo: '' }))); assert.equal(ok(w.op('data')).settings.logo, '');
  },
  'work plan: who may plan, update and see it'() {
    const w = team(), plan = o => ({ memberIds: [w.id.op, w.id.two], task: '=Align table', project: 'P1', machine: '', priority: 'High', start: '2026-12-28', end: '2026-12-30', ...o });
    assert.equal(ok(w.op('data')).myPlans.length, 0); no(w.op('plan', plan()), 'FORBIDDEN');
    for (const o of [{ memberIds: [] }, { task: ' ' }, { end: '2026-12-27' }, { start: 'x' }, { priority: 'x' }, { memberIds: [w.id.op, 'ghost'] }]) no(w.sup('plan', plan(o)), 'INVALID');
    assert.equal(ok(w.sup('data')).teamPlans.length, 0); assert.equal(ok(w.sup('plan', plan())).count, 2);
    const d = ok(w.op('data')), p = d.myPlans[0]; assert.equal(d.myPlans.length, 1); assert(!d.teamPlans); assert.equal(p.task, '=Align table');
    no(w.two('plan-status', { id: p.id, status: 'done' }), 'FORBIDDEN'); no(w.op('plan-status', { id: p.id, status: 'blocked' }), 'INVALID'); no(w.op('plan-remove', { id: p.id }), 'FORBIDDEN'); no(w.op('plan', plan({ id: p.id })), 'FORBIDDEN');
    assert.equal(ok(w.op('plan-status', { id: p.id, status: 'done', progress: 10 })).progress, 100);
    ok(w.sup('plan', plan({ id: p.id, task: 'Changed' }))); let q = ok(w.op('data')).myPlans[0]; assert.equal(q.task, 'Changed'); assert.equal(q.status, 'done');
    ok(w.sup('plan-remove', { id: p.id })); assert.equal(ok(w.op('data')).myPlans.length, 0); no(w.op('plan-status', { id: p.id, status: 'done' }), 'INVALID');
    const l = ok(w.op('leave', { type: 'Casual', start: '2026-12-30', end: '2026-12-30', duration: 'Full day', reason: 'x' })); ok(w.sup('leave-review', { id: l.id, decision: 'approved' }));
    assert.equal(ok(w.sup('plan', plan())).onLeave.join(), 'op');
  },
  'an existing Sheet without the Plans tab keeps working and gains it on first use'() {
    const w = team(); delete w.sheets.Plans; assert.equal(ok(w.op('data')).myPlans.length, 0); assert(!w.sheets.Plans);
    ok(w.sup('plan', { memberIds: [w.id.op], task: 'x', priority: 'Normal', start: '2026-12-28', end: '2026-12-28' })); assert.equal(w.sheets.Plans.rows[0][0], 'id'); assert.equal(ok(w.op('data')).myPlans.length, 1);
  },
  'week and month periods'() {
    const { periodOf } = world().g.FiveS, j = o => JSON.parse(JSON.stringify(o));
    assert.deepEqual(j(periodOf('week', '2027-01-03', '2027-01-02')), { start: '2026-12-28', end: '2027-01-02', fullEnd: '2027-01-03' }); assert.equal(periodOf('month', '2028-02-10', '2029-01-01').end, '2028-02-29');
  }
};
module.exports = { world, setClock: ms => { clock = ms; }, CID };
if (require.main !== module) return;
let bad = 0;
for (const [name, fn] of Object.entries(tests)) try { fn(); console.log('ok   ' + name); } catch (e) { bad++; console.log('FAIL ' + name + '\n     ' + e.stack.split('\n').slice(0, 6).join('\n     ')); }
console.log(bad ? bad + ' failed' : Object.keys(tests).length + ' passed'); process.exit(bad ? 1 : 0);
