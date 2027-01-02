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
