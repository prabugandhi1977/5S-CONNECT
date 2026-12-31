// node tests/browser.js : the web app in a real browser, live mode, against google-backend/Code.gs with Google simulated.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { world, setClock, CID } = require('./run.js'), WEB = path.join(__dirname, '../web');
const HEAD = Object.fromEntries(fs.readFileSync(WEB + '/_headers', 'utf8').split('/sw.js')[0].split('\n').slice(1).filter(Boolean).map(l => l.trim().split(/: (.*)/)));
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webmanifest: 'application/json' };
const API = 'https://script.google.com/macros/s/TEST/exec';
(async () => {
  let now = Date.parse('2026-12-28T10:30:00Z'); setClock(now); // Monday 16:00 IST
  const w = world(); w.g.setup();
  const srv = http.createServer((q, r) => { const f = q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0]; let b; try { b = fs.readFileSync(WEB + f); } catch { r.writeHead(404); return r.end(); } if (f === '/config.js') b = `var APP_CONFIG={apiUrl:'${API}',googleClientId:'${CID}'};`; r.writeHead(200, { ...HEAD, 'Content-Type': TYPES[f.split('.').pop()] || 'text/plain' }); r.end(b); }).listen(0);
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), errors = [];
  let offline = false;
  async function person(email) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p = await c.newPage(); await p.clock.install({ time: now });
    p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(email + ' ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|fonts|navigator.vibrate/.test(m.text())) errors.push(email + ' ' + m.text()); });
    await c.route(/fonts\.g/, r => r.abort());
    await c.route(API, r => offline ? r.abort() : r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: w.g.doPost({ postData: { contents: r.request().postData() } }) }));
    await c.route('https://accounts.google.com/**', r => {
      const q = new URL(r.request().url()).searchParams; assert.equal(q.get('redirect_uri'), base); assert.equal(q.get('client_id'), CID);
      const claims = { sub: 'sub-' + email, email, email_verified: 'true', aud: CID, iss: 'https://accounts.google.com', exp: String(now / 1000 + 3600), nonce: q.get('nonce') };
      const t = 'x.' + Buffer.from(JSON.stringify(claims)).toString('base64url') + '.y'; w.tokens[t] = claims;
      r.fulfill({ status: 302, headers: { location: q.get('redirect_uri') + '#state=' + q.get('state') + '&id_token=' + t } });
    });
    await p.goto(base); await p.click('text=Sign in with Google');
    p.toastIs = t => p.waitForFunction(t => document.querySelector('#toast.show')?.textContent.includes(t), t);
    return p;
  }
  const step = n => console.log('ok   ' + n);
  const JPEG = fs.readFileSync(WEB + '/icons/icon-512.png');
  const boss = await person('boss@example.com'); await boss.waitForSelector('.hero'); assert(!boss.url().includes('id_token')); step('owner signs in with Google; token leaves the address bar');
  const stranger = await person('stranger@x.com'); await stranger.waitForSelector('text=Ask for access'); await stranger.fill('#f-name', 'Visitor <i>V</i>'); await stranger.fill('#f-department', 'Assembly'); await stranger.click('text=Send request'); await stranger.waitForSelector('text=Request sent'); await stranger.reload(); await stranger.waitForSelector('text=Request sent'); step('newcomer signs in and asks for access');
  await boss.click('text=More'); await boss.click('.more-list >> text=Team access');
  for (const [mail, name, role] of [['op@x.com', '<img src=x onerror=alert(1)>', 'operator'], ['sup@x.com', 'Sup', 'supervisor']]) {
    await boss.click('text=Grant access'); await boss.fill('#f-email', mail); await boss.fill('#f-name', name); await boss.selectOption('#f-role', role); await boss.fill('#f-department', 'Assembly'); await boss.fill('#f-station', 'ASM-01'); await boss.uncheck('#f-sendEmail'); await boss.click('dialog [type=submit]'); await boss.waitForSelector(`text=${mail}`); await boss.waitForSelector('dialog[open]', { state: 'detached' });
  }
  step('administrator grants access; markup in names stays text');
  await boss.reload(); await boss.click('text=Visitor <i>V</i>'); await boss.fill('#f-station', 'ASM-09'); await boss.click('text=Approve access'); await boss.toastIs('Access approved');
  await stranger.click('text=Check again'); await stranger.waitForSelector('.hero >> text=ASM-09'); step('administrator approves and the newcomer gets in');
  const op = await person('op@x.com'); await op.click('text=Start 5S handover');
  await op.click('text=Submit checksheet'); await op.toastIs('Still needed');
  await op.fill('#f-machine', 'ETO-1'); for (const k of ['sort', 'set', 'shine', 'standardize', 'sustain']) await op.check('#c-' + k);
  for (const k of ['power-yes', 'air-no', 'waste-na']) await op.click(`label:has(#g-${k})`); await op.click('text=Submit checksheet'); await op.toastIs('1 green check'); await op.click('label:has(#g-leak-no)'); assert.equal(await op.inputValue('#f-abnormality'), 'Oil or coolant leak'); await op.fill('#f-remarks', 'Drip at spindle');
  await op.setInputFiles('#file-poster', { name: 'a.png', mimeType: 'image/png', buffer: JPEG }); await op.waitForSelector('.taped.filled');
  await op.reload(); await op.waitForSelector('.taped.filled'); assert.equal(await op.inputValue('#f-machine'), 'ETO-1'); assert.equal(await op.textContent('#tally'), '5 of 5 done'); assert.equal(await op.textContent('#green-tally'), '4 of 4 answered'); assert(await op.isChecked('#g-air-no')); assert.equal(await op.locator('.machine .pin.no').count(), 2); step('unsent checksheet survives a reload, green answers included');
  await op.setInputFiles('#gal-workstation', { name: 'a.png', mimeType: 'image/png', buffer: JPEG }); await op.waitForFunction(() => document.querySelectorAll('.taped.filled').length === 2);
  await op.check('#f-confirm'); offline = true; await op.click('text=Submit checksheet'); await op.toastIs('No connection'); offline = false; assert(await op.isVisible('text=Submit checksheet'));
  await op.click('text=Submit checksheet'); await op.waitForSelector('text=ASM-01 is submitted'); await op.waitForSelector('.done img:not(.wait)'); step('checksheet with two photos sent, after one lost connection');
  await op.click('.tabs >> text=Work'); await op.fill('#f-project', 'ETO-1'); await op.fill('#f-planned', 'Align'); await op.click('text=Save work update'); await op.toastIs('saved');
  await op.click('.tabs >> text=More'); await op.click('.more-list >> text=Leave'); await op.fill('#f-start', '2026-12-30'); assert.equal(await op.inputValue('#f-end'), '2026-12-30'); await op.fill('#f-reason', 'Family'); await op.click('text=Send request'); await op.waitForSelector('text=Waiting for decision'); step('work update and leave request');
  const sup = await person('sup@x.com'); await sup.waitForSelector('.hero'); await sup.click('.tabs >> text=Review'); await sup.click('text=Decide'); await sup.click('text=Approve leave'); await sup.toastIs('approved');
  await sup.click('text=Send back'); await sup.click('text=Poster is not readable'); await sup.click('dialog [type=submit]'); await sup.toastIs('sent back'); step('supervisor decides leave and sends the checksheet back');
  await op.reload(); await op.click('.tabs >> text=Today'); await op.click('text=Correct it'); await op.waitForSelector('text=Poster is not readable'); assert.equal(await op.inputValue('#f-machine'), 'ETO-1');
  for (const k of ['sort', 'set', 'shine', 'standardize', 'sustain']) await op.check('#c-' + k); await op.click('text=No machine at this workstation'); for (const k of ['poster', 'workstation']) { await op.setInputFiles('#file-' + k, { name: 'a.png', mimeType: 'image/png', buffer: JPEG }); await op.waitForFunction(k => document.querySelector('#file-' + k).closest('.taped.filled'), k); }
  await op.check('#f-confirm'); await op.click('text=Submit checksheet'); await op.toastIs('submitted'); step('operator corrects and resends');
  await sup.reload(); await sup.click('.sheet >> text=Approve'); await sup.toastIs('Checksheet approved');
  await sup.click('.tabs >> text=Reports'); await sup.waitForSelector('.board'); await sup.click('text=Export');
  for (const [i, re] of [[0, /^\ufeffEmployee,.*Compliance %/], [1, /Approved,ASM-01,ETO-1,2026-12-28 16:00,Yes/]]) { const [d] = await Promise.all([sup.waitForEvent('download'), sup.locator('dialog >> text=Download').nth(i).click()]); assert.match(fs.readFileSync(await d.path(), 'utf8'), re); }
  await sup.keyboard.press('Escape'); await sup.click('.people >> text=onerror'); await sup.waitForSelector('dialog .sheet'); await sup.keyboard.press('Escape'); await op.reload(); await op.click('.tabs >> text=Today'); await op.waitForSelector('.hero >> text=1 leaf in December'); await op.waitForSelector('.garden >> text=ASM-01'); assert(!(await op.textContent('.garden')).includes('Sup'));
  await sup.click('.tabs >> text=More'); await sup.click('.more-list >> text=Footprint'); await sup.waitForSelector('.foot'); assert.match(await sup.textContent('.foot'), /1checksheet kept off paper.*1oil or coolant leak spotted.*ETO-1/); await sup.click('#fp-prev'); await sup.waitForSelector('text=Nothing recorded in this month'); step('verified day grows a leaf; footprint board counts paper and leaks'); step('approval, report and both CSV files');
  await boss.goto(base + '#setup'); await boss.setInputFiles('#logo-file', { name: 'big.png', mimeType: 'image/png', buffer: JPEG }); await boss.waitForSelector('#logo-now img'); await boss.click('text=Save setup'); await boss.toastIs('Setup saved'); await boss.goto(base + '#today'); await boss.waitForSelector('.hero .brand img');
  await boss.click('.who'); await boss.click('text=Sign out'); await boss.waitForSelector('.front .brand img'); await boss.click('text=Sign in with Google'); await boss.waitForSelector('.hero .brand img'); await boss.goto(base + '#team'); step('company logo shows on the front page and at sign-in');
  await boss.reload(); await boss.locator('.people >> text=op@x.com').click(); await boss.uncheck('#f-active'); await boss.click('dialog [type=submit]'); await boss.toastIs('saved'); await op.reload(); await op.waitForSelector('text=switched off'); step('disabled operator is locked out at once');
  await sup.reload(); await sup.click('.tabs >> text=More'); await sup.click('.more-list >> text=Work plan'); await sup.click('.page-head >> text=Add work'); await sup.fill('#f-task', 'Align <b>table</b>'); await sup.click('dialog [type=submit]'); await sup.toastIs('at least one person');
  await sup.click('text=Select everyone'); await sup.click('dialog [type=submit]'); await sup.toastIs('Work added for'); await sup.locator('.task >> text=Align <b>table</b>').first().click(); await sup.click('text=Update progress'); await sup.click('#ps-blocked'); await sup.fill('#f-note', 'No crane'); await sup.click('dialog [type=submit]'); await sup.toastIs('Progress saved'); await sup.waitForSelector('.task.bad'); step('supervisor plans work for the team and marks it blocked');
  await sup.clock.fastForward(56 * 60000); setClock(now + 56 * 60000); await sup.reload(); await sup.clock.runFor(16000); await sup.waitForSelector('#alarm'); await sup.click('text=Remind me in 5 minutes'); assert(!await sup.isVisible('#alarm')); step('reminder alarm at 16:55, with snooze');
  assert.deepEqual(errors, []); step('no script or security-policy errors'); await b.close(); srv.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
