/* 5S Connect: Google backend (Apps Script).
 *
 * 1. Paste this whole file into script.google.com as Code.gs.
 * 2. Put your Google sign-in client ID on the next line.
 * 3. Run "setup" once, then Deploy > New deployment > Web app
 *    (Execute as: Me. Who has access: Anyone).
 * "Anyone" only opens the door to the sign-in check below. Every request must carry a
 * signed session, and every session must belong to an active team member.
 */
var GOOGLE_CLIENT_ID = '1077450173434-rivmr9ict1kqsgp1n1lmt49224r0u0tk.apps.googleusercontent.com';
var ADMIN_EMAIL = '';   // leave empty to make the owner of this script the first administrator
var SESSION_DAYS = 30;

function setup() {
  var props = PropertiesService.getScriptProperties(), folder, book;
  if (!props.getProperty('FOLDER_ID')) {
    folder = DriveApp.createFolder('5S Connect');
    props.setProperty('FOLDER_ID', folder.getId());
  }
  if (!props.getProperty('SHEET_ID')) {
    folder = DriveApp.getFolderById(props.getProperty('FOLDER_ID'));
    book = SpreadsheetApp.create('5S Connect data');
    DriveApp.getFileById(book.getId()).moveTo(folder);
    props.setProperty('SHEET_ID', book.getId());
  }
  if (!props.getProperty('SESSION_SECRET')) props.setProperty('SESSION_SECRET', Utilities.getUuid() + Utilities.getUuid());
  book = SpreadsheetApp.openById(props.getProperty('SHEET_ID'));
  Object.keys(FiveS.SCHEMA).forEach(function (name) { tab_(book, name); });
  book.getSheets().forEach(function (s) { if (!FiveS.SCHEMA[s.getName()] && s.getLastRow() === 0) book.deleteSheet(s); });

  var admin = ADMIN_EMAIL || Session.getEffectiveUser().getEmail();
  googleApp_().bootstrapAdmin(admin);
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'sendReminders') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sendReminders').timeBased().everyMinutes(15).create();
  MailApp.getRemainingDailyQuota(); // asks for the e-mail permission now rather than during a request
  Logger.log('Ready. First administrator: ' + admin);
  Logger.log('Your data: https://drive.google.com/drive/folders/' + props.getProperty('FOLDER_ID'));
  if (GOOGLE_CLIENT_ID.indexOf('PASTE') === 0) Logger.log('Still to do: put your client ID in GOOGLE_CLIENT_ID.');
}

// Finds a tab, or adds it. Used when saving. Tabs introduced by a later version appear on their first save.
function tab_(book, name) {
  var sheet = book.getSheetByName(name), cols = Object.keys(FiveS.SCHEMA[name]);
  if (sheet) {
    // Columns introduced by a later version get their heading on the next save.
    if (sheet.getLastColumn() < cols.length) sheet.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    return sheet;
  }
  sheet = book.insertSheet(name);
  sheet.getRange(1, 1, sheet.getMaxRows(), cols.length).setNumberFormat('@');
  sheet.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  return sheet;
}

function sendReminders() { googleApp_().runReminders(); }

function doGet() {
  return json_({ ok: true, app: '5S Connect', ready: !!PropertiesService.getScriptProperties().getProperty('SHEET_ID') && GOOGLE_CLIENT_ID.indexOf('PASTE') !== 0 });
}

function doPost(e) {
  try {
    var req = JSON.parse(e.postData.contents), app = googleApp_();
    if (req.action === 'login') {
      var who = verifyGoogle_(String(req.idToken || ''));
      // People outside the team get a short session too: it only lets them ask for access.
      var st = app.status(who), days = st.state === 'member' ? SESSION_DAYS : 7;
      st.token = sign_({ sub: who.sub, email: who.email, exp: Date.now() + days * 86400000 });
      st.name = who.name;
      return json_({ ok: true, result: st });
    }
    if (req.action === 'status') return json_({ ok: true, result: app.status(readSession_(String(req.token || ''))) });
    if (req.action === 'request-access') return json_({ ok: true, result: app.requestAccess(readSession_(String(req.token || '')), req.payload) });
    return json_({ ok: true, result: app.handle(readSession_(String(req.token || '')), String(req.action || ''), req.payload) });
  } catch (err) {
    if (err && err.isAppError) return json_({ ok: false, code: err.code, message: err.message });
    console.error(err && err.stack || err);
    return json_({ ok: false, code: 'SERVER', message: 'Google could not finish this. Wait a moment and try again.' });
  }
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function signedOut_(message) { return { isAppError: true, code: 'SIGNED_OUT', message: message }; }

// Google itself checks the token's signature; then we check it was issued for this app.
function verifyGoogle_(idToken) {
  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw signedOut_('Google sign-in has expired. Sign in again.');
  var t = JSON.parse(res.getContentText());
  if (t.aud !== GOOGLE_CLIENT_ID || ['accounts.google.com', 'https://accounts.google.com'].indexOf(t.iss) < 0 || Number(t.exp) * 1000 < Date.now() || String(t.email_verified) !== 'true' || !t.sub) throw signedOut_('This sign-in was not made for 5S Connect. Sign in again.');
  return { sub: t.sub, email: t.email, name: t.name || '', picture: t.picture || '' };
}
function mac_(body) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(body, PropertiesService.getScriptProperties().getProperty('SESSION_SECRET')));
}
function sign_(data) { var body = Utilities.base64EncodeWebSafe(JSON.stringify(data)); return body + '.' + mac_(body); }
function readSession_(token) {
  var parts = token.split('.'), expected = parts.length === 2 ? mac_(parts[0]) : '', diff = expected.length ^ (parts[1] || '').length;
  for (var i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ (parts[1] || '').charCodeAt(i);
  if (!expected || diff) throw signedOut_('Sign in to continue.');
  var s = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());
  if (!(s.exp > Date.now())) throw signedOut_('Your session has ended. Sign in again.');
  return { sub: s.sub, email: s.email || '' };
}

function googleApp_() {
  var props = PropertiesService.getScriptProperties(), book = SpreadsheetApp.openById(props.getProperty('SHEET_ID'));
  function put(name, rowNumber, row) {
    var sheet = tab_(book, name);
    if (rowNumber > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 200);
    sheet.getRange(rowNumber, 1, 1, row.length).setNumberFormat('@').setValues([row]);
  }
  function monthFolder(date) {
    var id = props.getProperty('MONTH_' + date.slice(0, 7));
    if (id) return DriveApp.getFolderById(id);
    var lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      id = PropertiesService.getScriptProperties().getProperty('MONTH_' + date.slice(0, 7));
      if (!id) {
        id = DriveApp.getFolderById(props.getProperty('FOLDER_ID')).createFolder('Photos ' + date.slice(0, 7)).getId();
        props.setProperty('MONTH_' + date.slice(0, 7), id);
      }
    } finally { lock.releaseLock(); }
    return DriveApp.getFolderById(id);
  }
  return FiveS.createApp({
    now: function () { return Date.now(); },
    uuid: function () { return Utilities.getUuid(); },
    rows: function (name) {
      var sheet = book.getSheetByName(name), last = sheet ? sheet.getLastRow() : 0;
      return last < 2 ? [] : sheet.getRange(2, 1, last - 1, Object.keys(FiveS.SCHEMA[name]).length).getValues();
    },
    append: function (name, row) { put(name, tab_(book, name).getLastRow() + 1, row); },
    write: function (name, i, row) { put(name, i + 2, row); },
    // Writes a whole tab in one go: a long pasted list would be too slow row by row.
    replace: function (name, rows) {
      var sheet = tab_(book, name), had = sheet.getLastRow() - 1, cols = Object.keys(FiveS.SCHEMA[name]).length;
      if (rows.length + 1 > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), rows.length + 1 - sheet.getMaxRows());
      if (rows.length) sheet.getRange(2, 1, rows.length, cols).setNumberFormat('@').setValues(rows);
      if (had > rows.length) sheet.getRange(rows.length + 2, 1, had - rows.length, cols).clearContent();
    },
    lock: function (fn) {
      var lock = LockService.getScriptLock();
      if (!lock.tryLock(30000)) throw { isAppError: true, code: 'BUSY', message: 'Many people are saving right now. Try again in a few seconds.' };
      try { return fn(); } finally { SpreadsheetApp.flush(); lock.releaseLock(); }
    },
    mail: function (to, subject, body) { MailApp.sendEmail({ to: to, subject: subject, body: body, name: '5S Connect' }); },
    files: {
      save: function (name, b64, date, type) {
        return monthFolder(date).createFile(Utilities.newBlob(Utilities.base64Decode(b64), type || 'image/jpeg', name.replace(/[\/\\:*?"<>|]/g, '-'))).getId();
      },
      get: function (key) { return Utilities.base64Encode(DriveApp.getFileById(key).getBlob().getBytes()); },
      remove: function (key) { DriveApp.getFileById(key).setTrashed(true); }
    }
  });
}

/* 5S Connect core: every rule about access, handovers, leave and compliance.
 * The same code runs in the Google backend, in the browser demo and in the tests.
 * It never talks to Google directly: storage, files, mail and clock are passed in. */
var FiveS = (function () {
  'use strict';

  // Column types: s text, n number, b yes/no, j JSON. Stored as text in the Sheet.
  var SCHEMA = {
    Members: { id: 's', sub: 's', email: 's', name: 's', picture: 's', role: 's', department: 's', station: 's', shift: 's', reminder: 's', deadline: 's', active: 'b', createdAt: 's', disabledAt: 's' },
    Invites: { id: 's', email: 's', name: 's', role: 's', department: 's', station: 's', shift: 's', reminder: 's', deadline: 's', status: 's', invitedBy: 's', createdAt: 's', claimedBy: 's', claimedAt: 's' },
    Requests: { id: 's', sub: 's', email: 's', name: 's', department: 's', station: 's', note: 's', status: 's', requestedAt: 's', decidedBy: 's', decidedAt: 's' },
    Handovers: { id: 's', memberId: 's', memberName: 's', department: 's', date: 's', shift: 's', station: 's', machine: 's', checklist: 'j', posterKey: 's', stationKey: 's', abnormality: 's', remarks: 's', status: 's', submittedAt: 's', onTime: 'b', attempts: 'n', reviewerId: 's', reviewerName: 's', reviewNote: 's', reviewedAt: 's', green: 'j' }, // new columns go last, so older rows stay readable
    WorkUpdates: { id: 's', memberId: 's', memberName: 's', date: 's', status: 's', project: 's', machine: 's', planned: 's', completed: 's', progress: 'n', blockers: 's', next: 's', updatedAt: 's' },
    Leaves: { id: 's', memberId: 's', memberName: 's', type: 's', start: 's', end: 's', duration: 's', reason: 's', status: 's', backupId: 's', backupName: 's', requestedAt: 's', reviewerId: 's', reviewerName: 's', reviewNote: 's', reviewedAt: 's' },
    Plans: { id: 's', memberId: 's', memberName: 's', start: 's', end: 's', project: 's', machine: 's', task: 's', priority: 's', status: 's', progress: 'n', note: 's', createdById: 's', createdBy: 's', createdAt: 's', updatedAt: 's' },
    Projects: { id: 's', code: 's', fg: 's', name: 's', year: 's', assembly: 's', machine: 's', updatedAt: 's' },
    Issues: { id: 's', no: 'n', kind: 's', title: 's', detail: 's', category: 's', priority: 's', status: 's', level: 'n', project: 's', fg: 's', projectName: 's', year: 's', assembly: 's', machine: 's', team: 's', grouping: 's', taskGroup: 's', ownerId: 's', ownerName: 's', raisedById: 's', raisedBy: 's', raisedAt: 's', due: 's', resolvedAt: 's', closedAt: 's', updatedAt: 's', source: 's', lastNote: 's' },
    IssueLog: { id: 's', issueId: 's', at: 's', actorId: 's', actor: 's', action: 's', status: 's', note: 's', files: 'j' },
    Settings: { id: 's', value: 'j' },
    Notices: { id: 's', at: 's' },
    AuditLog: { id: 's', at: 's', actorId: 's', actorName: 's', action: 's', target: 's', detail: 'j' }
  };

  var CHECKS = [
    { key: 'sort', name: 'Sort', jp: 'Seiri', text: 'Unwanted materials removed' },
    { key: 'set', name: 'Set in order', jp: 'Seiton', text: 'Tools and materials back in their marked places' },
    { key: 'shine', name: 'Shine', jp: 'Seiso', text: 'Machine and surrounding area cleaned' },
    { key: 'standardize', name: 'Standardize', jp: 'Seiketsu', text: 'Laminated poster updated, abnormalities reported' },
    { key: 'sustain', name: 'Sustain', jp: 'Shitsuke', text: 'Condition is safe and ready to hand over' }
  ];
  // Each is answered yes, no, or na where the workstation has no such thing.
  var GREEN = [
    { key: 'power', short: 'Power off', text: 'Power off or on standby' },
    { key: 'air', short: 'Air valve closed', text: 'Compressed air valve closed' },
    { key: 'leak', short: 'Free of leaks', text: 'Free of oil and coolant leaks' },
    { key: 'waste', short: 'Waste sorted', text: 'Waste in the right bin' }
  ];
  var ROLES = ['operator', 'supervisor', 'admin'];
  var SHIFTS = ['General', 'A', 'B', 'C'];
  var WORK_STATUS = ['On duty', 'Customer site', 'Training', 'Official duty', 'Absent', 'Weekly off'];
  var LEAVE_TYPES = ['Casual', 'Sick', 'Earned', 'Compensatory off', 'Other'];
  var DURATIONS = ['Full day', 'First half', 'Second half'];
  var ABNORMALITIES = ['Safety hazard', 'Oil or coolant leak', 'Missing tool', 'Machine fault', 'Housekeeping', 'Other'];
  var PRIORITIES = ['Normal', 'High'];
  var PLAN_STATUS = ['planned', 'started', 'blocked', 'done'];
  var ISSUE_KINDS = ['Issue', 'Pending work'];
  var ISSUE_TYPES = ['Material shortage', 'Drawing or design', 'Machine fault', 'Quality', 'Tooling', 'Safety', 'Manpower', 'Supplier', 'Customer', 'Other'];
  var ISSUE_STATUS = ['open', 'started', 'waiting', 'resolved', 'closed'];
  // Proof that may be attached, with the first characters such a file has in base64.
  var FILE_TYPES = { jpg: ['image/jpeg', /^\/9j\//], pdf: ['application/pdf', /^JVBER/] };
  [['docx', 'wordprocessingml.document'], ['xlsx', 'spreadsheetml.sheet'], ['pptx', 'presentationml.presentation']].forEach(function (t) { FILE_TYPES[t[0]] = ['application/vnd.openxmlformats-officedocument.' + t[1], /^UEsD/]; });
  [['doc', 'msword'], ['xls', 'vnd.ms-excel'], ['ppt', 'vnd.ms-powerpoint']].forEach(function (t) { FILE_TYPES[t[0]] = ['application/' + t[1], /^0M8R4KGx/]; });
  var MAX_FILE = 7000000, MAX_FILES = 3, MAX_PROJECTS = 2000; // a file of 7,000,000 base64 characters is about 5 MB
  var WORKDAYS = { 'mon-sat': [1, 2, 3, 4, 5, 6], 'mon-fri': [1, 2, 3, 4, 5], all: [0, 1, 2, 3, 4, 5, 6] };
  var DEFAULTS = {
    company: 'Machine Building Division', departments: ['Assembly', 'Machining', 'Electrical', 'Quality'], stations: [],
    workdays: 'mon-sat', holidays: [], independentReview: true, accessRequests: true, greenCheck: true, logo: '', emailReminders: false, emailEscalation: false, issueEscalation: false, appUrl: ''
  };
  var IST = 330 * 60000;
  var MAX_REQUESTS = 50; // open requests, so strangers cannot flood the list or the mailbox
  var RESUBMIT_DAYS = 7;
  var MAX_LOGO = 30000; // characters; one Sheet cell holds 50,000
  var MAX_PHOTO = 4000000; // base64 characters, about 3 MB

  function AppError(code, message) { this.code = code; this.message = message; this.isAppError = true; }
  AppError.prototype = Object.create(Error.prototype);
  function fail(code, message) { throw new AppError(code, message); }

  /* ---------- dates (all in IST, as YYYY-MM-DD and HH:MM text) ---------- */
  function istDate(ms) { return new Date(ms + IST).toISOString().slice(0, 10); }
  function istTime(ms) { return new Date(ms + IST).toISOString().slice(11, 16); }
  function addDays(d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10); }
  function weekday(d) { return new Date(d + 'T00:00:00Z').getUTCDay(); }
  function isDate(d) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return false;
    var t = Date.parse(d + 'T00:00:00Z');
    return !isNaN(t) && new Date(t).toISOString().slice(0, 10) === d;
  }
  function isTime(t) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(t || ''); }
  function dateRange(a, b) { var out = []; for (var d = a; d <= b; d = addDays(d, 1)) out.push(d); return out; }
  function periodOf(kind, anchor, today) {
    var start, end;
    if (kind === 'month') {
      start = anchor.slice(0, 8) + '01';
      end = addDays(addDays(start, 32).slice(0, 8) + '01', -1);
    } else {
      start = addDays(anchor, -((weekday(anchor) + 6) % 7));
      end = addDays(start, 6);
    }
    return { start: start, end: end > today ? today : end, fullEnd: end };
  }

  /* ---------- compliance ---------- */
  // One status per employee and day. Only approved, submitted, rejected and missed are "due".
  function dayStatus(ctx, m, date) {
    var hs = ctx.handovers[m.id + date] || [];
    var joined = istDate(Date.parse(m.createdAt));
    var out = null;
    if (date > ctx.today) out = 'future';
    else if (date < joined) out = 'not-joined';
    else if (!m.active && m.disabledAt && date >= istDate(Date.parse(m.disabledAt))) out = 'not-joined';
    else if (!m.active && !m.disabledAt) out = 'not-joined';
    else if ((ctx.leaves[m.id] || []).some(function (l) { return l.start <= date && date <= l.end; })) out = 'leave';
    else if (ctx.off[m.id + date]) out = 'off';
    else if (ctx.holidays[date]) out = 'holiday';
    else if (ctx.workdays.indexOf(weekday(date)) < 0) out = 'non-working';
    if (out) return { status: out, due: false, extra: hs.length };
    if (hs.length) {
      var st = hs.some(function (h) { return h.status === 'rejected'; }) ? 'rejected'
        : hs.some(function (h) { return h.status === 'submitted'; }) ? 'submitted' : 'approved';
      return { status: st, due: true, extra: hs.length - 1 };
    }
    if (date === joined && istTime(Date.parse(m.createdAt)) >= m.deadline) return { status: 'not-joined', due: false, extra: 0 };
    if (date === ctx.today && ctx.time < m.deadline) return { status: 'pending', due: false, extra: 0 };
    return { status: 'missed', due: true, extra: 0 };
  }
  function statusContext(t, settings, now, workdays) {
    var ctx = { today: istDate(now), time: istTime(now), handovers: {}, leaves: {}, off: {}, holidays: {}, workdays: WORKDAYS[workdays || settings.workdays] || WORKDAYS['mon-sat'] };
    t.handovers.forEach(function (h) { var k = h.memberId + h.date; (ctx.handovers[k] = ctx.handovers[k] || []).push(h); });
    t.leaves.forEach(function (l) { if (l.status === 'approved' && l.duration === 'Full day') (ctx.leaves[l.memberId] = ctx.leaves[l.memberId] || []).push(l); });
    t.work.forEach(function (w) { if (w.status === 'Weekly off') ctx.off[w.memberId + w.date] = true; });
    settings.holidays.forEach(function (h) { ctx.holidays[h.date] = h.name; });
    return ctx;
  }
  function summarize(days) {
    var s = { due: 0, approved: 0, submitted: 0, rejected: 0, missed: 0, leave: 0, off: 0, extra: 0, onTime: 0, sheets: 0 };
    days.forEach(function (d) {
      if (d.due) s.due++;
      if (d.status in s) s[d.status]++;
      s.extra += d.extra; s.sheets += d.sheets || 0;
      if (d.due && d.onTime) s.onTime++;
    });
    s.compliance = s.due ? Math.round((s.approved + s.submitted) / s.due * 1000) / 10 : null;
    return s;
  }

  /* ---------- the application ---------- */
  // env: { rows(table), append(table,row), write(table,i,row), replace(table,rows), lock(fn), now(), uuid(),
  //        files: {save(name,b64,date,type), get(key), remove(key)}, mail(to,subject,body) }
  function createApp(env) {
    var cache = {};

    function table(name) {
      if (!cache[name]) {
        var cols = Object.keys(SCHEMA[name]);
        cache[name] = env.rows(name).map(function (r) {
          var o = {};
          cols.forEach(function (c, i) {
            var v = r[i] == null ? '' : String(r[i]), type = SCHEMA[name][c];
            if (/^ [=+\-@']/.test(v)) v = v.slice(1);
            if (type === 'n') v = Number(v) || 0;
            else if (type === 'b') v = v === 'yes';
            else if (type === 'j') { try { v = v ? JSON.parse(v) : null; } catch (e) { v = null; } }
            o[c] = v;
          });
          return o;
        });
      }
      return cache[name];
    }
    function encode(name, o) {
      return Object.keys(SCHEMA[name]).map(function (c) {
        var v = o[c], type = SCHEMA[name][c];
        if (type === 'b') return v ? 'yes' : 'no';
        if (type === 'j') return v == null ? '' : JSON.stringify(v);
        v = v == null ? '' : String(v);
        return /^[=+\-@']/.test(v) ? ' ' + v : v; // typed text can never become a Sheet formula
      });
    }
    function insert(name, o) { var t = table(name); if (!o.id) o.id = env.uuid(); env.append(name, encode(name, o)); t.push(o); return o; }
    function save(name, o) { var i = table(name).indexOf(o); if (i < 0) throw new Error('Row not found'); env.write(name, i, encode(name, o)); return o; }
    function find(name, fn) { return table(name).filter(fn)[0]; }
    function byId(name, id) { return find(name, function (r) { return r.id === id; }); }
    // Writes run one at a time, on rows read again after the lock is held.
    function locked(fn) { return env.lock(function () { cache = {}; return fn(); }); }
    function stamp() { return new Date(env.now()).toISOString(); }
    function audit(actor, action, target, detail) { insert('AuditLog', { at: stamp(), actorId: actor.id, actorName: actor.name, action: action, target: target, detail: detail || null }); }

    function settings() {
      var s = {};
      Object.keys(DEFAULTS).forEach(function (k) { s[k] = DEFAULTS[k]; });
      table('Settings').forEach(function (r) { if (r.id in DEFAULTS && r.value != null) s[r.id] = r.value; });
      return s;
    }
    function putSetting(k, v) {
      var r = byId('Settings', k);
      if (r) { r.value = v; save('Settings', r); } else insert('Settings', { id: k, value: v });
    }

    /* input helpers */
    function text(v, label, max, required) {
      v = String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim();
      if (required && !v) fail('INVALID', label + ' is needed.');
      if (v.length > max) fail('INVALID', label + ' is too long (limit ' + max + ' characters).');
      return v;
    }
    function pick(v, list, label) { if (list.indexOf(v) < 0) fail('INVALID', 'Choose a valid ' + label + '.'); return v; }
    function email(v) {
      v = String(v || '').trim().toLowerCase();
      if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(v) || v.length > 200) fail('INVALID', 'Enter a valid email address.');
      return v;
    }
    function assignment(p) {
      var a = {
        name: text(p.name, 'Name', 80, true), role: pick(p.role, ROLES, 'role'), department: text(p.department, 'Department', 60, true),
        station: text(p.station, 'Workstation', 60, true), shift: pick(p.shift, SHIFTS, 'shift'), reminder: p.reminder, deadline: p.deadline
      };
      if (!isTime(a.reminder) || !isTime(a.deadline)) fail('INVALID', 'Enter the reminder and deadline as times.');
      if (a.reminder >= a.deadline) fail('INVALID', 'The reminder must be earlier than the deadline.');
      return a;
    }
    function safeUrl(u) { u = String(u || ''); return /^https:\/\/[^\s"'<>]{3,300}$/.test(u) ? u : ''; }

    /* access */
    function publicMember(m) {
      return { id: m.id, email: m.email, name: m.name, picture: m.picture, role: m.role, department: m.department, station: m.station, shift: m.shift, reminder: m.reminder, deadline: m.deadline, active: m.active, createdAt: m.createdAt };
    }
    function requireMember(identity) {
      var m = find('Members', function (r) { return r.sub === identity.sub; });
      if (!m) fail('NO_ACCESS', 'This account has not been given access.');
      if (!m.active) fail('NO_ACCESS', 'Your access is switched off. Ask your administrator to restore it.');
      return m;
    }
    function isLead(m) { return m.role === 'supervisor' || m.role === 'admin'; }
    function requireLead(m) { if (!isLead(m)) fail('FORBIDDEN', 'Only supervisors and administrators can do this.'); }
    function requireAdmin(m) { if (m.role !== 'admin') fail('FORBIDDEN', 'Only administrators can do this.'); }
    function requireReviewer(me, ownerId) {
      requireLead(me);
      if (ownerId === me.id && (me.role !== 'admin' || settings().independentReview)) fail('FORBIDDEN', 'You cannot review your own record. Another supervisor or administrator must do it.');
    }

    function login(identity) {
      var mail = email(identity.email);
      return locked(function () {
        var m = find('Members', function (r) { return r.sub === identity.sub; });
        if (!m) {
          var inv = find('Invites', function (r) { return r.email === mail && r.status === 'invited'; });
          if (!inv) fail('NO_ACCESS', mail + ' has not been given access. Ask your administrator to add exactly this address.');
          if (find('Members', function (r) { return r.email === mail; })) fail('NO_ACCESS', 'Another profile already uses this address. Ask your administrator to check it.');
          m = insert('Members', {
            sub: identity.sub, email: mail, name: inv.name, picture: safeUrl(identity.picture), role: inv.role, department: inv.department, station: inv.station,
            shift: inv.shift, reminder: inv.reminder, deadline: inv.deadline, active: true, createdAt: stamp(), disabledAt: ''
          });
          inv.status = 'joined'; inv.claimedBy = m.id; inv.claimedAt = stamp(); save('Invites', inv);
          closeRequest(identity.sub, inv.invitedBy);
          audit(m, 'member.joined', m.id, { email: mail });
        }
        return publicMember(requireMember(identity));
      });
    }
    function openRequest(sub) { return find('Requests', function (r) { return r.sub === sub && r.status === 'pending'; }); }
    function closeRequest(sub, by) { var r = openRequest(sub); if (r) { r.status = 'approved'; r.decidedBy = by; r.decidedAt = stamp(); save('Requests', r); } }
    // Where a signed-in Google account stands. Says nothing about the team to people outside it.
    function status(identity) {
      cache = {};
      if (find('Members', function (r) { return r.sub === identity.sub; })) { requireMember(identity); return { state: 'member' }; }
      if (!identity.email) fail('SIGNED_OUT', 'Sign in again to continue.');
      var mail = email(identity.email);
      if (find('Invites', function (r) { return r.email === mail && r.status === 'invited'; })) { login(identity); return { state: 'member' }; }
      if (find('Members', function (r) { return r.email === mail; })) fail('NO_ACCESS', 'Another profile already uses this address. Ask your administrator to check it.');
      var mine = table('Requests').filter(function (r) { return r.sub === identity.sub; }), last = mine[mine.length - 1];
      var state = last && last.status !== 'approved' ? last.status : settings().accessRequests ? 'none' : 'closed';
      return { state: state, email: mail, requestedAt: last ? last.requestedAt : '' };
    }
    function requestAccess(identity, p) {
      p = p && typeof p === 'object' ? p : {};
      var admins = [], s, r = locked(function () {
        var now = status(identity).state;
        if (now === 'member') fail('CONFLICT', 'You already have access. Reload the app.');
        if (now === 'pending') fail('CONFLICT', 'Your request has already been sent.');
        if (now === 'declined') fail('FORBIDDEN', 'Your request was declined. Speak to your administrator.');
        if (now !== 'none') fail('FORBIDDEN', 'Access requests are switched off. Ask your administrator to add you.');
        if (table('Requests').filter(function (x) { return x.status === 'pending'; }).length >= MAX_REQUESTS) fail('CONFLICT', 'Too many requests are waiting. Speak to your administrator.');
        s = settings(); admins = table('Members').filter(function (m) { return m.role === 'admin' && m.active; }).map(function (m) { return m.email; });
        return insert('Requests', { sub: identity.sub, email: email(identity.email), name: text(p.name, 'Your name', 80, true), department: text(p.department, 'Department', 60, true), station: text(p.station, 'Workstation', 60), note: text(p.note, 'The note', 300), status: 'pending', requestedAt: stamp(), decidedBy: '', decidedAt: '' });
      });
      admins.forEach(function (to) {
        try { env.mail(to, 'Someone has asked for access to 5S Connect', 'Name: ' + r.name + '\nGoogle account: ' + r.email + '\nDepartment: ' + r.department + (r.station ? '\nWorkstation: ' + r.station : '') + (r.note ? '\nNote: ' + r.note : '') + '\n\nApprove or decline it in Team access.' + (s.appUrl ? '\n' + s.appUrl : '')); } catch (e) { /* the request still shows in the app */ }
      });
      return { state: 'pending', email: r.email, requestedAt: r.requestedAt };
    }
    function bootstrapAdmin(mail, name) {
      mail = email(mail);
      return locked(function () {
        if (find('Members', function (r) { return r.role === 'admin' && r.active; })) return false;
        if (find('Invites', function (r) { return r.email === mail && r.status === 'invited'; })) return false;
        insert('Invites', { email: mail, name: name || 'Administrator', role: 'admin', department: 'Management', station: 'Office', shift: 'General', reminder: '16:55', deadline: '17:00', status: 'invited', invitedBy: 'setup', createdAt: stamp(), claimedBy: '', claimedAt: '' });
        return true;
      });
    }

    /* reads */
    function allTables() { return { handovers: table('Handovers'), leaves: table('Leaves'), work: table('WorkUpdates') }; }
    function describeDay(ctx, m, date) {
      var d = dayStatus(ctx, m, date), hs = ctx.handovers[m.id + date] || [];
      return { memberId: m.id, date: date, status: d.status, due: d.due, extra: d.extra, sheets: hs.length, onTime: hs.length > 0 && hs.every(function (h) { return h.onTime; }) };
    }
    // The working days of this month that count for one person. Later days are 'future'.
    function monthDays(ctx, m, today) {
      var p = periodOf('month', today, '9999-12-31');
      return dateRange(p.start, p.end).filter(function (d) { return d <= today || (ctx.workdays.indexOf(weekday(d)) >= 0 && !ctx.holidays[d]); })
        .map(function (d) { return describeDay(ctx, m, d); }).filter(function (d) { return ['non-working', 'holiday', 'off', 'not-joined'].indexOf(d.status) < 0; });
    }
    // Verified days this month: by person for supervisors, by workstation only for everyone else.
    function garden(ctx, today, named) {
      var out = [], at = {};
      table('Members').filter(function (m) { return m.active; }).sort(function (a, b) { return named ? a.name.localeCompare(b.name) : a.station.localeCompare(b.station); }).forEach(function (m) {
        var n = monthDays(ctx, m, today).filter(function (d) { return d.status === 'approved'; }).length;
        if (named) out.push({ name: m.name, leaves: n });
        else if (at[m.station]) at[m.station].leaves += n;
        else out.push(at[m.station] = { name: m.station, leaves: n });
      });
      return out;
    }
    function coverFor(me, today) {
      return table('Leaves').filter(function (l) { return l.status === 'approved' && l.backupId === me.id && l.start <= today && today <= l.end; })
        .map(function (l) { var a = byId('Members', l.memberId); return a ? { station: a.station, name: a.name } : null; })
        .filter(function (c) { return c && c.station !== me.station; });
    }
    function getData(me) {
      var now = env.now(), today = istDate(now), s = settings(), t = allTables(), ctx = statusContext(t, s, now);
      var own = function (r) { return r.memberId === me.id; };
      var newest = function (k) { return function (a, b) { return a[k] < b[k] ? 1 : a[k] > b[k] ? -1 : 0; }; };
      var out = {
        me: publicMember(me), settings: s, today: today, now: now,
        myStatus: describeDay(ctx, me, today),
        myDays: dateRange(addDays(today, -13), today).map(function (d) { return describeDay(ctx, me, d); }),
        myMonth: monthDays(ctx, me, today), garden: garden(ctx, today, isLead(me)),
        myHandovers: t.handovers.filter(own).sort(newest('submittedAt')).slice(0, 90),
        myWork: t.work.filter(own).sort(newest('date')).slice(0, 60),
        myLeaves: t.leaves.filter(own).sort(newest('requestedAt')).slice(0, 60),
        cover: coverFor(me, today)
      };
      var plans = table('Plans').filter(function (p) { return p.status !== 'removed' && (p.status !== 'done' || p.end >= addDays(today, -60)); }).sort(newest('start')).reverse();
      out.myPlans = plans.filter(own);
      out.issues = table('Issues').filter(function (i) { return canSee(me, i) && (i.status !== 'closed' || istDate(Date.parse(i.closedAt)) >= addDays(today, -60)); }).sort(newest('raisedAt'));
      out.projects = table('Projects').map(function (r) { return { id: r.id, code: r.code, fg: r.fg, name: r.name, year: r.year, assembly: r.assembly, machine: r.machine }; });
      if (isLead(me)) {
        var active = table('Members').filter(function (m) { return m.active; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
        out.team = active.map(function (m) {
          var d = describeDay(ctx, m, today);
          return { member: publicMember(m), status: d.status, handovers: ctx.handovers[m.id + today] || [], work: t.work.filter(function (w) { return w.memberId === m.id && w.date === today; })[0] || null };
        });
        out.teamPlans = plans;
        out.pendingHandovers = t.handovers.filter(function (h) { return h.status === 'submitted'; }).sort(newest('submittedAt')).reverse();
        out.pendingLeaves = t.leaves.filter(function (l) { return l.status === 'pending'; }).sort(newest('requestedAt')).reverse();
        out.upcomingLeaves = t.leaves.filter(function (l) { return l.status === 'approved' && l.end >= today; }).sort(newest('start')).reverse();
        out.trend = dateRange(addDays(today, -13), today).map(function (d) {
          var x = summarize(active.map(function (m) { return describeDay(ctx, m, d); }));
          return { date: d, due: x.due, done: x.approved + x.submitted, compliance: x.compliance };
        });
      }
      if (me.role === 'admin') {
        out.members = table('Members').map(publicMember).sort(function (a, b) { return a.name.localeCompare(b.name); });
        out.requests = table('Requests').filter(function (r) { return r.status === 'pending'; }).map(function (r) { return { id: r.id, email: r.email, name: r.name, department: r.department, station: r.station, note: r.note, requestedAt: r.requestedAt }; });
        out.invites = table('Invites').filter(function (i) { return i.status !== 'joined'; }).sort(newest('createdAt'));
      }
      return out;
    }
    function report(me, p) {
      requireLead(me);
      var now = env.now(), today = istDate(now), s = settings();
      if (!isDate(p.start) || !isDate(p.end) || p.start > p.end) fail('INVALID', 'Choose a valid period.');
      if (addDays(p.start, 92) < p.end) fail('INVALID', 'Choose a period of three months or less.');
      if (p.workdays && !WORKDAYS[p.workdays]) fail('INVALID', 'Choose a valid working week.');
      var end = p.end > today ? today : p.end, t = allTables(), ctx = statusContext(t, s, now, p.workdays);
      var inside = function (r) { return r.date >= p.start && r.date <= end; };
      var members = table('Members').filter(function (m) { return m.active || (m.disabledAt && istDate(Date.parse(m.disabledAt)) > p.start); });
      var days = [];
      if (p.start <= end) members.forEach(function (m) { dateRange(p.start, end).forEach(function (d) { days.push(describeDay(ctx, m, d)); }); });
      return {
        start: p.start, end: end, holidays: s.holidays.filter(function (h) { return h.date >= p.start && h.date <= end; }),
        members: members.map(publicMember).sort(function (a, b) { return a.name.localeCompare(b.name); }),
        days: days, handovers: t.handovers.filter(inside), work: t.work.filter(inside)
      };
    }
    function photo(me, p) {
      var key = String(p.key || '');
      var h = key && find('Handovers', function (r) { return r.posterKey === key || r.stationKey === key; });
      if (!h && key) {
        var l = find('IssueLog', function (r) { return (r.files || []).some(function (f) { return f.key === key; }); }), i = l && byId('Issues', l.issueId);
        if (i && canSee(me, i)) return { data: env.files.get(key) };
      }
      if (!h || (h.memberId !== me.id && !isLead(me))) fail('FORBIDDEN', 'You cannot open this photo.');
      return { data: env.files.get(key) };
    }

    /* handover */
    function checkPhoto(v, label) {
      v = String(v || '').replace(/^data:image\/jpeg;base64,/, '');
      if (!v) fail('INVALID', 'Add the ' + label + ' photo.');
      if (v.length > MAX_PHOTO) fail('INVALID', 'The ' + label + ' photo is too large.');
      if (v.slice(0, 4) !== '/9j/' || !/^[A-Za-z0-9+/]+={0,2}$/.test(v)) fail('INVALID', 'The ' + label + ' photo must be a JPEG image.');
      return v;
    }
    function greenAnswers(g) {
      if (g == null || !settings().greenCheck) return null; // also covers phones still on an older version
      var out = {}; GREEN.forEach(function (c) { out[c.key] = pick(g[c.key], ['yes', 'no', 'na'], 'answer for "' + c.text + '"'); }); return out;
    }
    function submitHandover(me, p) {
      var now = env.now(), today = istDate(now);
      var checks = p.checks || {}, list = {};
      CHECKS.forEach(function (c) { if (checks[c.key] !== true) fail('INVALID', 'Complete all five checks. "' + c.name + '" is still open.'); list[c.key] = true; });
      if (p.confirm !== true) fail('INVALID', 'Confirm that the checks and photos show the current shift.');
      var machine = text(p.machine, 'Machine or job number', 60, true);
      var abnormality = p.abnormality ? pick(p.abnormality, ABNORMALITIES, 'abnormality') : '';
      var remarks = text(p.remarks, 'Remarks', 1000, !!abnormality);
      var green = greenAnswers(p.green), poster = checkPhoto(p.poster, 'laminated poster'), area = checkPhoto(p.workstation, 'workstation');
      // Decides which record this is. Run before the upload and again inside the lock.
      function target() {
        if (p.id) {
          var old = byId('Handovers', p.id);
          if (!old || old.memberId !== me.id) fail('FORBIDDEN', 'You cannot change this checksheet.');
          if (old.status !== 'rejected') fail('CONFLICT', 'This checksheet has already been submitted.');
          if (old.date < addDays(today, -RESUBMIT_DAYS)) fail('CONFLICT', 'This checksheet is more than ' + RESUBMIT_DAYS + ' days old and can no longer be corrected.');
          return old;
        }
        var station = text(p.station, 'Workstation', 60, true);
        if (station !== me.station && !coverFor(me, today).some(function (c) { return c.station === station; })) fail('FORBIDDEN', 'You are not assigned to ' + station + '.');
        var same = find('Handovers', function (h) { return h.memberId === me.id && h.date === today && h.shift === me.shift && h.station === station; });
        if (same && same.status !== 'rejected') fail('CONFLICT', 'The checksheet for ' + station + ' is already submitted for this shift.');
        return same || { station: station };
      }
      var first = target(), date = first.date || today, keys = [];
      try {
        var base = date + '_' + first.station + '_' + me.name + '_';
        keys.push(env.files.save(base + 'poster.jpg', poster, date));
        keys.push(env.files.save(base + 'workstation.jpg', area, date));
        return locked(function () {
          me = byId('Members', me.id);
          if (!me || !me.active) fail('NO_ACCESS', 'Your access is switched off.');
          var h = target(), isNew = !h.id;
          if (isNew) h = { memberId: me.id, memberName: me.name, department: me.department, date: today, shift: me.shift, station: h.station, attempts: 0, onTime: istTime(now) <= me.deadline };
          else audit(me, 'handover.resubmitted', h.id, { previousPoster: h.posterKey, previousWorkstation: h.stationKey, rejectedBy: h.reviewerName, note: h.reviewNote });
          h.machine = machine; h.checklist = list; h.green = green; h.posterKey = keys[0]; h.stationKey = keys[1]; h.abnormality = abnormality; h.remarks = remarks;
          h.status = 'submitted'; h.submittedAt = stamp(); h.attempts++; h.reviewerId = h.reviewerName = h.reviewNote = h.reviewedAt = '';
          return isNew ? insert('Handovers', h) : save('Handovers', h);
        });
      } catch (e) {
        keys.forEach(function (k) { try { env.files.remove(k); } catch (x) { /* the orphan is harmless */ } });
        throw e;
      }
    }
    function decision(p) {
      var d = pick(p.decision, ['approved', 'rejected'], 'decision');
      return { status: d, note: text(p.note, d === 'rejected' ? 'A reason' : 'The note', 500, d === 'rejected') };
    }
    function applyReview(me, r, d) { r.status = d.status; r.reviewerId = me.id; r.reviewerName = me.name; r.reviewNote = d.note; r.reviewedAt = stamp(); }
    function reviewHandover(me, p) {
      var d = decision(p), h = byId('Handovers', p.id);
      if (!h) fail('INVALID', 'This checksheet no longer exists.');
      requireReviewer(me, h.memberId);
      if (h.status !== 'submitted') fail('CONFLICT', 'This checksheet has already been reviewed.');
      applyReview(me, h, d); save('Handovers', h);
      audit(me, 'handover.' + d.status, h.id, { note: d.note });
      return h;
    }

    /* work */
    function saveWork(me, p) {
      var today = istDate(env.now()), status = pick(p.status, WORK_STATUS, 'availability'), away = status === 'Absent' || status === 'Weekly off';
      var progress = Number(p.progress || 0);
      if (!(progress >= 0 && progress <= 100)) fail('INVALID', 'Progress must be between 0 and 100.');
      var w = find('WorkUpdates', function (r) { return r.memberId === me.id && r.date === today; }), isNew = !w;
      if (isNew) w = { memberId: me.id, date: today };
      w.memberName = me.name; w.status = status; w.project = text(p.project, 'Project number', 60, !away); w.machine = text(p.machine, 'Machine number', 60);
      w.planned = text(p.planned, 'Planned work', 1500, !away); w.completed = text(p.completed, 'Completed work', 1500); w.progress = Math.round(progress);
      w.blockers = text(p.blockers, 'Blockers', 1000); w.next = text(p.next, 'Next activity', 1000); w.updatedAt = stamp();
      return isNew ? insert('WorkUpdates', w) : save('WorkUpdates', w);
    }

    /* work plan */
    function savePlan(me, p) {
      requireLead(me);
      var old = p.id ? byId('Plans', p.id) : null, today = istDate(env.now());
      if (p.id && (!old || old.status === 'removed')) fail('INVALID', 'This task no longer exists.');
      var v = { task: text(p.task, 'The work to do', 500, true), project: text(p.project, 'Project number', 60), machine: text(p.machine, 'Machine number', 60), priority: pick(p.priority, PRIORITIES, 'priority'), start: p.start, end: p.end };
      if (!isDate(v.start) || !isDate(v.end)) fail('INVALID', 'Enter the first and last day.');
      if (v.end < v.start) fail('INVALID', 'The last day is before the first day.');
      if (v.end > addDays(v.start, 90)) fail('INVALID', 'One task can cover up to three months.');
      if (!old && v.start < addDays(today, -30)) fail('INVALID', 'Work can be planned up to 30 days back.');
      var ids = old ? [old.memberId] : (Array.isArray(p.memberIds) ? p.memberIds : []).filter(function (x, i, a) { return a.indexOf(x) === i; });
      if (!ids.length) fail('INVALID', 'Choose at least one person.');
      // Everyone is checked before the first row is written, so a refusal never saves half a plan.
      var people = ids.map(function (id) { var m = byId('Members', id); if (!m || (!m.active && !old)) fail('INVALID', (m ? m.name : 'Someone you chose') + ' no longer has access. Reload the app and choose again.'); return m; });
      people.forEach(function (m) {
        var r = old || { memberId: m.id, memberName: m.name, status: 'planned', progress: 0, note: '', createdById: me.id, createdBy: me.name, createdAt: stamp() };
        Object.keys(v).forEach(function (k) { r[k] = v[k]; }); r.updatedAt = stamp();
        if (old) save('Plans', r); else insert('Plans', r);
      });
      audit(me, old ? 'plan.changed' : 'plan.added', old ? old.id : v.task.slice(0, 80), { people: people.map(function (m) { return m.name; }), start: v.start, end: v.end });
      return { count: people.length, onLeave: people.filter(function (m) { return find('Leaves', function (l) { return l.memberId === m.id && l.status === 'approved' && l.start <= v.end && v.start <= l.end; }); }).map(function (m) { return m.name; }) };
    }
    function removePlan(me, p) {
      requireLead(me);
      var r = byId('Plans', p.id);
      if (!r || r.status === 'removed') fail('INVALID', 'This task no longer exists.');
      r.status = 'removed'; r.updatedAt = stamp(); audit(me, 'plan.removed', r.id, { task: r.task, person: r.memberName }); return save('Plans', r);
    }
    function updatePlan(me, p) {
      var r = byId('Plans', p.id), status = pick(p.status, PLAN_STATUS, 'status'), progress = Number(p.progress || 0);
      if (!r || r.status === 'removed') fail('INVALID', 'This task no longer exists.');
      if (r.memberId !== me.id && !isLead(me)) fail('FORBIDDEN', 'You can only update your own tasks.');
      if (!(progress >= 0 && progress <= 100)) fail('INVALID', 'Progress must be between 0 and 100.');
      r.note = text(p.note, status === 'blocked' ? 'What is blocking the work' : 'The note', 500, status === 'blocked');
      r.status = status; r.progress = status === 'done' ? 100 : status === 'planned' ? 0 : Math.round(progress); r.updatedAt = stamp();
      return save('Plans', r);
    }

    /* issues, pending work and escalation */
    // Supervisors see everything. Others see what they raised, what they own and what is with their team.
    function canSee(me, i) { return isLead(me) || i.raisedById === me.id || i.ownerId === me.id || (!!i.team && i.team.toLowerCase() === me.department.toLowerCase()); }
    function isPart(me, i) { return isLead(me) || i.raisedById === me.id || i.ownerId === me.id; }
    function issueFor(me, id) { var i = byId('Issues', id); if (!i || !canSee(me, i)) fail('INVALID', 'This issue no longer exists.'); return i; }
    function checkFiles(list) {
      list = Array.isArray(list) ? list : [];
      if (list.length > MAX_FILES) fail('INVALID', 'Attach up to ' + MAX_FILES + ' files at a time.');
      return list.map(function (f) {
        var name = text(f && f.name, 'The file name', 120, true), ext = (/\.([a-z]+)$/i.exec(name) || ['', ''])[1].toLowerCase().replace('jpeg', 'jpg'), t = Object.prototype.hasOwnProperty.call(FILE_TYPES, ext) && FILE_TYPES[ext], data = String(f.data || '');
        if (!t) fail('INVALID', name + ' cannot be attached. Use a photo, PDF, Word, Excel or PowerPoint file.');
        if (data.length > MAX_FILE) fail('INVALID', name + ' is too large. The limit is 5 MB.');
        if (!t[1].test(data) || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) fail('INVALID', name + ' is not a valid ' + ext.toUpperCase() + ' file.');
        return { name: name, type: t[0], data: data };
      });
    }
    // Uploads outside the lock, then saves inside it. Files are removed again if the save is refused.
    function withFiles(files, label, fn) {
      var saved = [], date = istDate(env.now());
      try {
        files.forEach(function (f) { saved.push({ key: env.files.save(date + '_' + label + '_' + f.name, f.data, date, f.type), name: f.name, type: f.type }); });
        return locked(function () { return fn(saved); });
      } catch (e) {
        saved.forEach(function (f) { try { env.files.remove(f.key); } catch (x) { /* the orphan is harmless */ } });
        throw e;
      }
    }
    function log(i, me, action, note, files) { return insert('IssueLog', { issueId: i.id, at: stamp(), actorId: me.id, actor: me.name, action: action, status: i.status, note: note || '', files: files && files.length ? files : null }); }
    function saveIssue(identity, p) {
      var me = requireMember(identity), files = checkFiles(p.id ? [] : p.files);
      function read(me) {
        var old = p.id ? issueFor(me, p.id) : null;
        if (old && !isPart(me, old)) fail('FORBIDDEN', 'Only the person who raised it, its owner or a supervisor can change this.');
        var v = {
          kind: pick(p.kind, ISSUE_KINDS, 'kind'), title: text(p.title, 'What it is about', 140, true), detail: text(p.detail, 'The details', 2000), category: pick(p.category, ISSUE_TYPES, 'type'), priority: pick(p.priority, PRIORITIES, 'priority'),
          project: text(p.project, 'Project number', 60), fg: text(p.fg, 'FG code', 60), projectName: text(p.projectName, 'Project name', 120), year: text(p.year, 'Project year', 20), assembly: text(p.assembly, 'Assembly', 120), machine: text(p.machine, 'Machine', 60),
          team: text(p.team, 'Team', 60, true), grouping: text(p.grouping, 'Task grouping', 80), taskGroup: text(p.taskGroup, 'Task group', 80), due: p.due || ''
        };
        if (!v.project && !v.machine) fail('INVALID', 'Scan or enter the project or the machine.');
        if (v.due && !isDate(v.due)) fail('INVALID', 'Enter a valid target date.');
        if (v.due && (!old || old.due !== v.due) && v.due < istDate(env.now())) fail('INVALID', 'The target date is in the past.');
        v.ownerId = old ? old.ownerId : ''; v.ownerName = old ? old.ownerName : '';
        if (isLead(me) && p.ownerId !== undefined && p.ownerId !== v.ownerId) {
          var o = p.ownerId ? byId('Members', p.ownerId) : null;
          if (p.ownerId && (!o || !o.active)) fail('INVALID', 'The person you chose no longer has access.');
          v.ownerId = o ? o.id : ''; v.ownerName = o ? o.name : '';
        }
        return { old: old, v: v };
      }
      read(me);
      return withFiles(files, 'issue', function (saved) {
        me = requireMember(identity); var r = read(me), i = r.old, v = r.v, changes = [];
        if (!i) {
          i = { no: table('Issues').reduce(function (a, x) { return Math.max(a, x.no); }, 0) + 1, status: 'open', level: 0, raisedById: me.id, raisedBy: me.name, raisedAt: stamp(), resolvedAt: '', closedAt: '', source: text(p.source, 'The source', 80), lastNote: '' };
          if (i.source && find('Issues', function (x) { return x.source === i.source; })) fail('CONFLICT', 'An issue has already been raised for this.');
          Object.keys(v).forEach(function (k) { i[k] = v[k]; }); i.updatedAt = stamp();
          insert('Issues', i); log(i, me, 'raised', v.ownerName ? 'Assigned to ' + v.ownerName : '', saved); return i;
        }
        if (i.status === 'closed') fail('CONFLICT', 'This is closed. Reopen it first.');
        if (v.ownerId !== i.ownerId) changes.push(v.ownerName ? 'Assigned to ' + v.ownerName : 'No longer assigned');
        if (v.due !== i.due) changes.push(v.due ? 'Target date ' + v.due : 'Target date removed');
        if (v.priority !== i.priority) changes.push('Priority ' + v.priority.toLowerCase());
        if (Object.keys(v).some(function (k) { return ['ownerId', 'ownerName', 'due', 'priority'].indexOf(k) < 0 && v[k] !== i[k]; })) changes.push('Details changed');
        if (!changes.length) return i;
        Object.keys(v).forEach(function (k) { i[k] = v[k]; }); i.updatedAt = stamp(); save('Issues', i); log(i, me, 'changed', changes.join('. ')); return i;
      });
    }
    function updateIssue(identity, p) {
      var me = requireMember(identity), files = checkFiles(p.files);
      function read(me) {
        var i = issueFor(me, p.id), to = p.status ? pick(p.status, ISSUE_STATUS, 'status') : i.status, moved = to !== i.status;
        if (moved && !isPart(me, i)) fail('FORBIDDEN', 'Only the person who raised it, its owner or a supervisor can change the status. You can add a note.');
        if (moved && to === 'closed' && !isLead(me) && i.raisedById !== me.id) fail('FORBIDDEN', 'The person who raised it or a supervisor closes it. Mark it resolved instead.');
        if (!moved && i.status === 'closed') fail('CONFLICT', 'This is closed. Reopen it first.');
        var reopening = moved && (i.status === 'closed' || i.status === 'resolved') && to !== 'closed' && to !== 'resolved';
        var need = !moved && !files.length ? 'A note or a file' : to === 'waiting' && moved ? 'What it is waiting for' : to === 'resolved' && moved ? 'How it was resolved' : reopening ? 'Why it is open again' : '';
        return { i: i, to: to, moved: moved, reopening: reopening, note: text(p.note, need || 'The note', 1000, !!need) };
      }
      read(me);
      return withFiles(files, 'issue', function (saved) {
        me = requireMember(identity); var r = read(me), i = r.i;
        if (r.moved) {
          i.status = r.to;
          if (r.to === 'resolved') i.resolvedAt = stamp();
          if (r.to === 'closed') { i.closedAt = stamp(); i.resolvedAt = i.resolvedAt || i.closedAt; }
          if (r.reopening) { i.resolvedAt = i.closedAt = ''; i.level = 0; }
        }
        if (r.note) i.lastNote = r.note.slice(0, 200);
        i.updatedAt = stamp(); save('Issues', i); log(i, me, r.moved ? 'status' : 'note', r.note, saved); return i;
      });
    }
    function describeIssue(i) { return '#' + i.no + ' ' + i.title + '\n' + [i.project, i.projectName, i.machine].filter(Boolean).join(', ') + (i.due ? '\nTarget date: ' + i.due : '') + '\nWith: ' + (i.ownerName || i.team); }
    function contacts(level) {
      var on = table('Members').filter(function (m) { return m.active; }), sup = on.filter(function (m) { return m.role === 'supervisor'; });
      return level === 1 && sup.length ? sup : on.filter(function (m) { return m.role === 'admin'; });
    }
    // Operators escalate to supervisors first. A supervisor, or a second step, goes to the administrators.
    function escalateIssue(identity, p) {
      var s, to, me, i = locked(function () {
        me = requireMember(identity); var i = issueFor(me, p.id);
        if (!isPart(me, i)) fail('FORBIDDEN', 'Only the person who raised it, its owner or a supervisor can escalate this.');
        if (i.status === 'resolved' || i.status === 'closed') fail('CONFLICT', 'This is already ' + i.status + '.');
        if (i.level >= 2) fail('CONFLICT', 'This is already with the administrators.');
        var note = text(p.note, 'The reason', 1000, true);
        i.level = isLead(me) ? 2 : i.level + 1; i.updatedAt = stamp(); i.lastNote = note.slice(0, 200); save('Issues', i);
        log(i, me, i.level === 2 ? 'escalated-2' : 'escalated-1', note); s = settings(); to = contacts(i.level).filter(function (m) { return m.id !== me.id; }).map(function (m) { return m.email; });
        return i;
      }), sent = 0;
      to.forEach(function (a) { try { env.mail(a, 'Escalated: #' + i.no + ' ' + i.title.replace(/\s+/g, ' '), me.name + ' escalated this to you.\n\n' + describeIssue(i) + '\n\nReason: ' + i.lastNote + (s.appUrl ? '\n\nOpen 5S Connect: ' + s.appUrl + '#issues' : '')); sent++; } catch (e) { /* the app still shows it */ } });
      return { level: i.level, emailed: sent };
    }
    function issueLog(me, p) { var i = issueFor(me, p.id); return table('IssueLog').filter(function (l) { return l.issueId === i.id; }).map(function (l) { return { at: l.at, actor: l.actor, action: l.action, status: l.status, note: l.note, files: l.files || [] }; }); }

    /* the project list: what a scanned code stands for */
    function saveProjects(me, p) {
      requireLead(me);
      var list = table('Projects').slice(), rows = Array.isArray(p.rows) ? p.rows : [], gone = Array.isArray(p.remove) ? p.remove : [], n = { added: 0, updated: 0, removed: 0 };
      if (!rows.length && !gone.length) fail('INVALID', 'There is nothing to save.');
      if (rows.length > MAX_PROJECTS) fail('INVALID', 'Add up to ' + MAX_PROJECTS + ' rows at a time.');
      var at = {}; list.forEach(function (r) { at[r.code.toLowerCase()] = r; });
      rows.forEach(function (x, k) {
        x = x || {}; var label = rows.length > 1 ? 'Row ' + (k + 1) + ': ' : '', v = { code: text(x.code, label + 'ID or code', 60, true), fg: text(x.fg, label + 'FG code', 60), name: text(x.name, label + 'Project name', 120), year: text(x.year, label + 'Project year', 20), assembly: text(x.assembly, label + 'Assembly', 120), machine: text(x.machine, label + 'Machine', 60) };
        var key = v.code.toLowerCase(), byKey = at[key], old = x.id ? list.filter(function (r) { return r.id === x.id; })[0] : byKey;
        if (x.id && !old) fail('INVALID', 'This row no longer exists.');
        if (x.id && byKey && byKey !== old) fail('CONFLICT', v.code + ' is already in the list.');
        if (old) { delete at[old.code.toLowerCase()]; n.updated++; } else { old = { id: env.uuid() }; list.push(old); n.added++; }
        Object.keys(v).forEach(function (c) { old[c] = v[c]; }); old.updatedAt = stamp(); at[key] = old;
      });
      list = list.filter(function (r) { if (gone.indexOf(r.id) < 0) return true; n.removed++; return false; });
      if (list.length > MAX_PROJECTS) fail('INVALID', 'The list can hold ' + MAX_PROJECTS + ' rows. Remove finished projects first.');
      env.replace('Projects', list.map(function (r) { return encode('Projects', r); })); cache.Projects = list;
      audit(me, 'projects.saved', 'projects', n); return n;
    }

    /* leave */
    function submitLeave(me, p) {
      var today = istDate(env.now());
      var l = { memberId: me.id, memberName: me.name, type: pick(p.type, LEAVE_TYPES, 'leave type'), start: p.start, end: p.end, duration: pick(p.duration, DURATIONS, 'duration'), reason: text(p.reason, 'Reason', 500, true) };
      if (!isDate(l.start) || !isDate(l.end)) fail('INVALID', 'Enter the first and last day of leave.');
      if (l.end < l.start) fail('INVALID', 'The last day is before the first day.');
      if (l.start < addDays(today, -30)) fail('INVALID', 'Leave can be entered up to 30 days back.');
      if (l.end > addDays(l.start, 180)) fail('INVALID', 'One request can cover up to six months.');
      if (l.duration !== 'Full day' && l.start !== l.end) fail('INVALID', 'A half day must start and end on the same date.');
      if (find('Leaves', function (o) { return o.memberId === me.id && (o.status === 'pending' || o.status === 'approved') && o.start <= l.end && l.start <= o.end && (o.duration === 'Full day' || l.duration === 'Full day' || o.duration === l.duration); })) fail('CONFLICT', 'You already have leave on some of these dates.');
      l.status = 'pending'; l.requestedAt = stamp();
      return insert('Leaves', l);
    }
    function cancelLeave(me, p) {
      var l = byId('Leaves', p.id);
      if (!l || l.memberId !== me.id) fail('FORBIDDEN', 'You cannot change this request.');
      if (l.status !== 'pending') fail('CONFLICT', 'This request has already been decided.');
      l.status = 'cancelled'; return save('Leaves', l);
    }
    function reviewLeave(me, p) {
      var d = decision(p), l = byId('Leaves', p.id);
      if (!l) fail('INVALID', 'This request no longer exists.');
      requireReviewer(me, l.memberId);
      if (l.status !== 'pending') fail('CONFLICT', 'This request has already been decided.');
      l.backupId = l.backupName = '';
      if (d.status === 'approved' && p.backupId) {
        var b = byId('Members', p.backupId);
        if (!b || !b.active || b.id === l.memberId) fail('INVALID', 'Choose an active team member as the replacement.');
        if (find('Leaves', function (o) { return o.memberId === b.id && o.status === 'approved' && o.start <= l.end && l.start <= o.end; })) fail('CONFLICT', b.name + ' is also on leave on these dates.');
        l.backupId = b.id; l.backupName = b.name;
      }
      applyReview(me, l, d); save('Leaves', l);
      audit(me, 'leave.' + d.status, l.id, { note: d.note, replacement: l.backupName });
      return l;
    }

    /* administration */
    function invite(me, p) {
      requireAdmin(me);
      var a = assignment(p), mail = email(p.email);
      if (find('Members', function (m) { return m.email === mail; })) fail('CONFLICT', 'This person is already on the team. Edit or restore their profile instead.');
      var inv = find('Invites', function (i) { return i.email === mail && i.status !== 'joined'; }), isNew = !inv;
      if (isNew) inv = { email: mail };
      Object.keys(a).forEach(function (k) { inv[k] = a[k]; });
      inv.status = 'invited'; inv.invitedBy = me.name; inv.createdAt = stamp(); inv.claimedBy = inv.claimedAt = '';
      if (isNew) insert('Invites', inv); else save('Invites', inv);
      audit(me, 'invite.granted', mail, { role: a.role, station: a.station });
      return inv;
    }
    function mailInvite(p, inv) {
      var url = safeUrl(p.appUrl);
      if (!p.sendEmail || !url) return false;
      try {
        env.mail(inv.email, 'You now have access to 5S Connect', 'Hello ' + inv.name + ',\n\nYou have been given access to 5S Connect.\n\nOpen ' + url + ' and choose "Sign in with Google" with this address (' + inv.email + ').\n\nWorkstation: ' + inv.station + '\nShift: ' + inv.shift + '\nChecksheet deadline: ' + inv.deadline + ' IST\n');
        return true;
      } catch (e) { return false; }
    }
    function decideRequest(me, p) {
      requireAdmin(me);
      var d = pick(p.decision, ['approved', 'declined'], 'decision'), r = byId('Requests', p.id);
      if (!r || r.status !== 'pending') fail('CONFLICT', 'This request has already been decided.');
      if (d === 'approved') {
        var a = assignment(p);
        if (find('Members', function (m) { return m.sub === r.sub || m.email === r.email; })) fail('CONFLICT', 'This person is already on the team.');
        var m = { sub: r.sub, email: r.email, picture: '', active: true, createdAt: stamp(), disabledAt: '' };
        Object.keys(a).forEach(function (k) { m[k] = a[k]; }); insert('Members', m);
        var inv = find('Invites', function (i) { return i.email === r.email && i.status !== 'joined'; });
        if (inv) { inv.status = 'joined'; inv.claimedBy = m.id; inv.claimedAt = stamp(); save('Invites', inv); }
      }
      r.status = d; r.decidedBy = me.name; r.decidedAt = stamp(); save('Requests', r);
      audit(me, 'request.' + d, r.email, d === 'approved' ? { role: p.role, station: p.station } : null);
      return { email: r.email, name: a ? a.name : r.name, station: a && a.station, shift: a && a.shift, deadline: a && a.deadline, approved: d === 'approved' };
    }
    function revokeInvite(me, p) {
      requireAdmin(me);
      var inv = byId('Invites', p.id);
      if (!inv || inv.status !== 'invited') fail('CONFLICT', 'This invitation is no longer open.');
      inv.status = 'revoked'; save('Invites', inv); audit(me, 'invite.revoked', inv.email); return inv;
    }
    function updateMember(me, p) {
      requireAdmin(me);
      var m = byId('Members', p.id);
      if (!m) fail('INVALID', 'This person no longer exists.');
      var a = assignment(p), active = p.active !== false;
      if (m.role === 'admin' && m.active && (a.role !== 'admin' || !active) &&
        !find('Members', function (o) { return o.id !== m.id && o.role === 'admin' && o.active; })) fail('CONFLICT', 'The team needs at least one active administrator.');
      var before = { role: m.role, department: m.department, station: m.station, shift: m.shift, deadline: m.deadline, active: m.active };
      Object.keys(a).forEach(function (k) { m[k] = a[k]; });
      if (m.active && !active) m.disabledAt = stamp();
      if (!m.active && active) m.disabledAt = '';
      m.active = active; save('Members', m); audit(me, 'member.updated', m.id, { before: before, after: a, active: active });
      return publicMember(m);
    }
    function checkLogo(v) {
      v = String(v || '');
      if (v && !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)) fail('INVALID', 'The logo must be a PNG or JPEG picture.');
      if (v.length > MAX_LOGO) fail('INVALID', 'The logo is too large. Choose a simpler picture.');
      return v;
    }
    function saveSettings(me, p) {
      requireAdmin(me);
      var names = function (v, label) {
        var seen = {};
        return (Array.isArray(v) ? v : []).map(function (x) { return text(x, label, 60); }).filter(function (x) { if (!x || seen[x]) return false; return (seen[x] = true); }).slice(0, 200);
      };
      var s = {
        company: text(p.company, 'Company or plant name', 80, true), departments: names(p.departments, 'Department'), stations: names(p.stations, 'Workstation'),
        workdays: pick(p.workdays, Object.keys(WORKDAYS), 'working week'), independentReview: p.independentReview === true, accessRequests: p.accessRequests !== false,
        greenCheck: p.greenCheck !== false, logo: p.logo === undefined ? settings().logo : checkLogo(p.logo),
        emailReminders: p.emailReminders === true, emailEscalation: p.emailEscalation === true, issueEscalation: p.issueEscalation === true, appUrl: safeUrl(p.appUrl),
        holidays: (Array.isArray(p.holidays) ? p.holidays : []).slice(0, 200).map(function (h) {
          if (!h || !isDate(h.date)) fail('INVALID', 'Every holiday needs a valid date (YYYY-MM-DD).');
          return { date: h.date, name: text(h.name, 'Holiday name', 60) || 'Holiday' };
        })
      };
      Object.keys(s).forEach(function (k) { putSetting(k, s[k]); });
      var note = {}; Object.keys(s).forEach(function (k) { note[k] = k === 'logo' ? (s.logo ? 'set' : 'none') : s[k]; });
      audit(me, 'settings.saved', 'settings', note);
      return s;
    }

    /* e-mail reminders, called on a timer */
    function runReminders() {
      var s = settings();
      if (!s.emailReminders && !s.emailEscalation && !s.issueEscalation) return { reminders: 0, late: 0 };
      var batch = locked(function () {
        var now = env.now(), today = istDate(now), time = istTime(now), ctx = statusContext(allTables(), s, now), out = { remind: [], late: [], leads: [], issues: [], sups: [] };
        function once(key) { if (byId('Notices', key)) return false; insert('Notices', { id: key, at: stamp() }); return true; }
        table('Members').filter(function (m) { return m.active; }).forEach(function (m) {
          if (isLead(m)) out.leads.push(m.email);
          var st = dayStatus(ctx, m, today).status;
          if (s.emailReminders && st === 'pending' && time >= m.reminder && once(today + '|remind|' + m.id)) out.remind.push(m);
          if (s.emailEscalation && st === 'missed' && once(today + '|late|' + m.id)) out.late.push(m);
        });
        if (s.issueEscalation && time >= '08:00') table('Issues').forEach(function (i) {
          if (!i.due || i.due >= today || i.level || i.status === 'resolved' || i.status === 'closed') return;
          i.level = 1; i.updatedAt = stamp(); save('Issues', i); log(i, { id: 'timer', name: '5S Connect' }, 'escalated-1', 'The target date has passed.'); out.issues.push(i);
        });
        out.sups = contacts(1).map(function (m) { return m.email; });
        return out;
      });
      var link = s.appUrl ? '\n\nOpen 5S Connect: ' + s.appUrl : '';
      function send(to, subject, body) { try { env.mail(to, subject, body); } catch (e) { /* daily e-mail limit reached; the app still shows the status */ } }
      batch.remind.forEach(function (m) { send(m.email, '5S checksheet due by ' + m.deadline, 'Hello ' + m.name + ',\n\nThe 5S checksheet for ' + m.station + ' is due by ' + m.deadline + ' IST today.' + link); });
      if (batch.late.length) batch.leads.forEach(function (to) {
        send(to, batch.late.length + ' 5S checksheet' + (batch.late.length > 1 ? 's' : '') + ' overdue', 'Not submitted by today\'s deadline:\n\n' + batch.late.map(function (m) { return m.name + ', ' + m.station + ' (shift ' + m.shift + ', due ' + m.deadline + ')'; }).join('\n') + link);
      });
      if (batch.issues.length) batch.sups.forEach(function (to) { send(to, batch.issues.length + (batch.issues.length > 1 ? ' issues are' : ' issue is') + ' past the target date', batch.issues.map(describeIssue).join('\n\n') + link); });
      return { issues: batch.issues.length, reminders: batch.remind.length, late: batch.late.length };
    }

    var READS = { data: getData, report: report, photo: photo, 'issue-log': issueLog };
    var WRITES = { work: saveWork, leave: submitLeave, 'leave-cancel': cancelLeave, review: reviewHandover, 'leave-review': reviewLeave, 'invite-revoke': revokeInvite, member: updateMember, settings: saveSettings, plan: savePlan, 'plan-remove': removePlan, 'plan-status': updatePlan, projects: saveProjects };
    // The only way in for signed-in requests. The role is read from storage every time.
    function handle(identity, action, payload) {
      payload = payload && typeof payload === 'object' ? payload : {};
      cache = {};
      if (Object.prototype.hasOwnProperty.call(READS, action)) return READS[action](requireMember(identity), payload);
      if (action === 'handover') return submitHandover(requireMember(identity), payload); // locks itself, after the slow upload
      if (action === 'issue') return saveIssue(identity, payload);
      if (action === 'issue-update') return updateIssue(identity, payload);
      if (action === 'issue-escalate') return escalateIssue(identity, payload);
      if (action === 'invite') {
        var inv = locked(function () { return invite(requireMember(identity), payload); });
        return { invite: inv, emailed: mailInvite(payload, inv) };
      }
      if (action === 'request-decide') {
        var who = locked(function () { return decideRequest(requireMember(identity), payload); });
        return { emailed: who.approved && mailInvite(payload, who) };
      }
      if (!Object.prototype.hasOwnProperty.call(WRITES, action)) fail('INVALID', 'Unknown request.');
      return locked(function () { return WRITES[action](requireMember(identity), payload); });
    }
    return { login: login, status: status, requestAccess: requestAccess, handle: handle, bootstrapAdmin: bootstrapAdmin, runReminders: runReminders };
  }

  return {
    SCHEMA: SCHEMA, CHECKS: CHECKS, GREEN: GREEN, MAX_LOGO: MAX_LOGO, ROLES: ROLES, SHIFTS: SHIFTS, WORK_STATUS: WORK_STATUS, LEAVE_TYPES: LEAVE_TYPES, DURATIONS: DURATIONS,
    ABNORMALITIES: ABNORMALITIES, PRIORITIES: PRIORITIES, PLAN_STATUS: PLAN_STATUS, ISSUE_KINDS: ISSUE_KINDS, ISSUE_TYPES: ISSUE_TYPES, ISSUE_STATUS: ISSUE_STATUS, FILE_TYPES: Object.keys(FILE_TYPES), MAX_FILE: MAX_FILE, MAX_FILES: MAX_FILES, WORKDAYS: WORKDAYS, RESUBMIT_DAYS: RESUBMIT_DAYS, istDate: istDate, istTime: istTime, addDays: addDays, weekday: weekday, dateRange: dateRange,
    periodOf: periodOf, summarize: summarize, createApp: createApp
  };
})();
