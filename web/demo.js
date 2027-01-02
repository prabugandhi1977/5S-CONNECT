/* Demo mode: the real rules from core.js on sample people, held in this tab's memory only. */
var Demo = (function () {
  'use strict';
  var PEOPLE = [
    ['Arun Kumar', 'operator', 'Assembly', 'ASM-01', 'General'], ['Meena Raj', 'supervisor', 'Assembly', 'ASM-02', 'General'], ['Suresh Babu', 'admin', 'Quality', 'QC-01', 'General'],
    ['Divya Nair', 'operator', 'Machining', 'CNC-01', 'A'], ['Farhan Ali', 'operator', 'Machining', 'CNC-02', 'B'], ['Kavitha S', 'operator', 'Electrical', 'ELE-01', 'General'],
    ['Mohan Das', 'operator', 'Assembly', 'ASM-03', 'General'], ['Priya Menon', 'operator', 'Quality', 'QC-02', 'General'], ['Rahul Verma', 'operator', 'Machining', 'CNC-03', 'A'], ['Sathish R', 'operator', 'Electrical', 'ELE-02', 'B']
  ];
  var JOBS = [['ETO-2451', 'Rotary index table'], ['ETO-2467', 'Gantry loader'], ['ETO-2470', 'Leak test rig'], ['ETO-2482', 'Press-fit station']];
  var NOTES = [['Oil or coolant leak', 'Coolant drip at the spindle side. Tray placed, maintenance informed.'], ['Missing tool', '13 mm spanner missing from the shadow board.'], ['Housekeeping', 'Chip bin full at shift end.'], ['Safety hazard', 'Air hose lying across the walkway. Rerouted.'], ['Machine fault', 'Clamp sensor flickering, reset twice.'], ['Oil or coolant leak', 'Hydraulic fitting sweating under the table.']];

  function picture(kind, seed) {
    var c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 640; c.height = 480;
    var r = function (col, x, y, w, h) { g.fillStyle = col; g.fillRect(x, y, w, h); };
    r('#b9c3c3', 0, 0, 640, 480); r('#8b9795', 0, 350, 640, 130); r('#f7c600', 0, 352, 640, 9);
    if (kind === 'poster') {
      g.save(); g.translate(320, 225); g.rotate(((seed % 5) - 2) * .012); r('#6c7775', -146, -196, 300, 400); r('#fbfbf8', -150, -200, 300, 400); r('#0b4650', -150, -200, 300, 58);
      g.fillStyle = '#fff'; g.font = '700 26px sans-serif'; g.fillText('Daily 5S checksheet', -128, -163);
      ['Sort', 'Set in order', 'Shine', 'Standardize', 'Sustain'].forEach(function (t, i) {
        var y = -112 + i * 44; g.fillStyle = '#21363a'; g.font = '20px sans-serif'; g.fillText(t, -128, y + 6); g.strokeStyle = '#93a09f'; g.lineWidth = 2; g.strokeRect(84, y - 14, 26, 26);
        g.strokeStyle = '#1b5fa8'; g.lineWidth = 5; g.beginPath(); g.moveTo(89, y - 2); g.lineTo(96, y + 7); g.lineTo(114, y - 18); g.stroke();
      });
      g.font = 'italic 24px cursive'; g.fillStyle = '#1b5fa8'; g.fillText('Shift ok', -122, 160); r('#ffffff55', 40, -200, 40, 400); g.restore();
    } else {
      r('#dfe5e4', 60, 40, 250, 120); for (var i = 0; i < 6; i++) { r('#0b4650', 82 + i * 37, 62, 9, 60 + (i * 7 + seed) % 24); r('#5b6967', 77 + i * 37, 58, 19, 12); }
      r('#1f6570', 350, 90, 230, 265); r('#cfe3e4', 376, 118, 118, 96); r('#12383f', 516, 118, 44, 70); r('#2f9e63', 526, 200, 10, 10); r('#d64533', 542, 200, 10, 10);
      r('#6b4f36', 50, 235, 265, 16); r('#4a5654', 66, 251, 14, 120); r('#4a5654', 285, 251, 14, 120);
      ['#c8402f', '#f7c600', '#2d6fb3'].forEach(function (col, j) { r(col, 78 + j * 66 + seed % 12, 205, 50, 30); });
      g.strokeStyle = '#f7c600'; g.lineWidth = 8; g.strokeRect(34, 380, 300, 74);
    }
    return c.toDataURL('image/jpeg', .7).split(',')[1];
  }

  function start() {
    var tables = {}, clock = 0, n = 0;
    var app = FiveS.createApp({
      now: function () { return clock || Date.now(); }, uuid: function () { return 'd' + (++n); }, lock: function (f) { return f(); }, mail: function () {},
      rows: function (t) { return tables[t] || (tables[t] = []); },
      append: function (t, r) { (tables[t] = tables[t] || []).push(r); }, write: function (t, i, r) { tables[t][i] = r; }, replace: function (t, r) { tables[t] = r; },
      files: {
        store: {}, save: function (name, b64) { var k = 'p' + (++n); this.store[k] = b64; return k; }, remove: function () {},
        get: function (k) { var v = this.store[k]; return v.slice(0, 9) === '/9j/demo/' ? picture(v.split('/')[3], Number(v.split('/')[4])) : v; }
      }
    });
    var real = Date.now(), today = FiveS.istDate(real), who = function (i) { return { sub: 's' + i, email: PEOPLE[i][0].toLowerCase().replace(/ /g, '.') + '@example.com' }; };
    var at = function (d, t) { clock = Date.parse(d + 'T' + t + ':00+05:30'); };
    var rnd = function (a) { var x = Math.sin(a * 127.1) * 43758.5; return x - Math.floor(x); };
    var checks = {}; FiveS.CHECKS.forEach(function (c) { checks[c.key] = true; });
    at(FiveS.addDays(today, -45), '08:00');
    app.bootstrapAdmin(who(2).email); app.login(who(2));
    var admin = function (a, p) { return app.handle(who(2), a, p); };
    var times = { General: ['16:55', '17:00'], A: ['13:55', '14:00'], B: ['21:55', '22:00'] };
    var fields = function (p) { return { name: p[0], role: p[1], department: p[2], station: p[3], shift: p[4], reminder: times[p[4]][0], deadline: times[p[4]][1] }; };
    var ids = [];
    PEOPLE.forEach(function (p, i) {
      if (i !== 2) { admin('invite', Object.assign({ email: who(i).email }, fields(p))); ids[i] = app.login(who(i)).id; }
      else { ids[2] = app.handle(who(2), 'data').me.id; }
    });
    admin('member', Object.assign({ id: ids[1], active: true }, fields(PEOPLE[1])));
    admin('invite', { email: 'new.joiner@example.com', name: 'Vignesh P', role: 'operator', department: 'Assembly', station: 'ASM-04', shift: 'General', reminder: '16:55', deadline: '17:00' });
    admin('member', Object.assign({ id: ids[2], active: true }, fields(PEOPLE[2])));
    admin('settings', { company: 'Machine Building Division', departments: ['Assembly', 'Machining', 'Electrical', 'Quality'], stations: PEOPLE.map(function (p) { return p[3]; }).concat('ASM-04').sort(), workdays: 'mon-sat', independentReview: true, holidays: [{ date: FiveS.addDays(today, -19), name: 'Plant maintenance day' }, { date: FiveS.addDays(today, 16), name: 'Pongal' }] });

    var leave = function (i, from, to, type, reason, ok, cover) {
      at(FiveS.addDays(today, Math.min(from - 2, -1)), '10:00');
      var l = app.handle(who(i), 'leave', { type: type, start: FiveS.addDays(today, from), end: FiveS.addDays(today, to), duration: 'Full day', reason: reason });
      if (ok) app.handle(who(1), 'leave-review', { id: l.id, decision: 'approved', backupId: cover == null ? '' : ids[cover] });
    };
    leave(3, -12, -10, 'Sick', 'Fever', true); leave(6, 0, 1, 'Casual', 'Family function', true, 0); leave(5, 5, 6, 'Earned', 'Travelling home'); leave(9, 3, 3, 'Casual', 'Bank work');

    for (var back = 34; back >= 0; back--) PEOPLE.forEach(function (p, i) {
      var d = FiveS.addDays(today, -back), s = back * 31 + i * 7 + 3, x = rnd(s);
      if (FiveS.weekday(d) === 0 || (i === 6 && back === 0)) return;
      if (back === 0 && (i === 0 || i === 4 || i === 7)) return;           // still to do today
      if (x < [.03, .03, .04, .12, .22, .05, .1, .04, .16, .14][i]) return; // missed
      var t = times[p[4]][1], late = rnd(s + .3) > .93; at(d, t); clock += (late ? 1 : -1) * (4 + Math.floor(rnd(s + .5) * 35)) * 60000;
      if (clock > real) { clock = real - (i + 2) * 180000; if (FiveS.istDate(clock) !== d) return; }
      var bad = rnd(s + .7) > .86 ? NOTES[Math.floor(rnd(s + .9) * NOTES.length)] : null, job = JOBS[(i + back) % 4];
      var h = app.handle(who(i), 'handover', { station: p[3], machine: job[0], checks: checks, confirm: true, green: { power: rnd(s + .11) > .05 ? 'yes' : 'no', air: p[2] === 'Quality' ? 'na' : rnd(s + .12) > .13 ? 'yes' : 'no', leak: bad && bad[0] === 'Oil or coolant leak' ? 'no' : 'yes', waste: rnd(s + .13) > .2 ? 'yes' : 'no' }, abnormality: bad ? bad[0] : '', remarks: bad ? bad[1] : '', poster: '/9j/demo/poster/' + s, workstation: '/9j/demo/area/' + s });
      app.handle(who(i), 'work', { status: i === 8 && back % 9 === 0 ? 'Customer site' : 'On duty', project: job[0], machine: job[1], planned: ['Align fixture and check run-out', 'Wire and label the panel', 'Fit guards and pneumatics', 'Inspect mating parts'][(i + back) % 4], completed: 'Completed to plan, torque marked', progress: 40 + Math.floor(rnd(s + .2) * 13) * 5, blockers: rnd(s + .4) > .8 ? 'Waiting for bracket from machining' : '', next: 'Continue with trial run' });
      if (back > 0 && i !== 1) { clock += 1800000; var rej = (back === 1 && i === 0) || rnd(s + .6) > .97; app.handle(who(1), 'review', { id: h.id, decision: rej ? 'rejected' : 'approved', note: rej ? 'Poster date is not readable. Take the photo again.' : '' }); }
      else if (back > 0) { clock += 1800000; admin('review', { id: h.id, decision: 'approved' }); }
    });
    clock = Math.max(Date.parse(today + 'T00:10:00+05:30'), real - 7200000);
    var mon = FiveS.periodOf('week', today, '9999-12-31').start;
    [[[0], 0, 2, 'Align rotary index table and check run-out', 0, 'High', 'started', 60], [[0], 3, 5, 'Fit guards and pneumatics', 0, 'Normal'], [[3, 8], 0, 4, 'Machine fixture plates, first lot', 1, 'Normal', 'started', 35], [[4], 1, 3, 'Turn guide bushes', 1, 'Normal', 'done', 100], [[5], 0, 3, 'Wire and label main panel', 2, 'High', 'blocked', 40, 'Waiting for 24 V supply'], [[7], 2, 4, 'Inspect mating parts and record sizes', 3, 'Normal'], [[1], 0, 5, 'Trial run support', 3, 'Normal', 'started', 20], [[2], 4, 4, 'Final inspection with customer', 2, 'High']].forEach(function (x) {
      app.handle(who(1), 'plan', { memberIds: x[0].map(function (i) { return ids[i]; }), start: FiveS.addDays(mon, x[1]), end: FiveS.addDays(mon, x[2]), task: x[3], project: JOBS[x[4]][0], machine: JOBS[x[4]][1], priority: x[5] });
      if (x[6]) app.handle(who(1), 'data').teamPlans.filter(function (p) { return p.task === x[3]; }).forEach(function (p) { app.handle(who(1), 'plan-status', { id: p.id, status: x[6], progress: x[7], note: x[8] || '' }); });
    });
    var later = function (n) { return FiveS.addDays(today, n); }, jobs = JOBS.map(function (j, i) { return { code: j[0], fg: 'FG-10' + (i + 1), name: ['Bearing line 3', 'Press shop transfer', 'Valve test cell', 'Hub assembly'][i], year: today.slice(0, 4), assembly: j[1], machine: '' }; }).concat(['CNC-01', 'CNC-02', 'CNC-03'].map(function (m) { return { code: m, machine: m, assembly: 'Turning centre' }; }));
    admin('projects', { rows: jobs });
    var raise = function (i, ago, o) { clock = Math.min(real - 600000, Date.parse(later(-ago) + 'T11:20:00+05:30')); var r = app.handle(who(i), 'issue', Object.assign({ kind: 'Issue', priority: 'Normal', detail: '', team: PEOPLE[i][2] }, o)); clock += 300000; return r.id; }, job = function (n) { var j = jobs[n]; return { project: j.code, fg: j.fg, projectName: j.name, year: j.year, assembly: j.assembly }; };
    var a = raise(0, 6, Object.assign({ title: 'Base frame bracket missing', detail: 'Two brackets short in the kit. Guard fitting cannot start.', category: 'Material shortage', priority: 'High', due: later(-2), grouping: 'Mechanical', taskGroup: 'Guarding', files: [{ name: 'kit-tray.jpg', data: '/9j/demo/area/7' }] }, job(0)));
    app.handle(who(1), 'issue', Object.assign({}, app.handle(who(1), 'data').issues.filter(function (x) { return x.id === a; })[0], { ownerId: ids[3] })); app.handle(who(0), 'issue-escalate', { id: a, note: 'Supplier has not confirmed a date. Trial run is at risk.' });
    var b = raise(5, 3, Object.assign({ kind: 'Pending work', title: 'Panel wiring waits for 24 V supply', category: 'Supplier', due: later(2), grouping: 'Electrical', taskGroup: 'Panel' }, job(2))); app.handle(who(5), 'issue-update', { id: b, status: 'waiting', note: 'Supplier promised delivery this week.' });
    raise(3, 1, { title: 'Coolant drip at spindle', category: 'Machine fault', machine: 'CNC-01', due: later(1) }); var c = raise(7, 8, Object.assign({ title: 'Bore 0.04 mm oversize on hub plate', category: 'Quality', priority: 'High', due: later(-1) }, job(3))); app.handle(who(1), 'issue-escalate', { id: c, note: 'Needs a decision: rework or replace.' });
    var e = raise(0, 9, Object.assign({ title: 'Drawing revision does not match part', category: 'Drawing or design' }, job(1))); app.handle(who(1), 'issue-update', { id: e, status: 'resolved', note: 'Revision C released and printed.' });
    clock = real - 5400000;
    app.requestAccess({ sub: 'visitor', email: 'lakshmi.v@example.com' }, { name: 'Lakshmi V', department: 'Assembly', station: 'ASM-02', note: 'Joined the assembly team this week.' });
    clock = 0;
    return function (role) {
      var id = who(role === 'admin' ? 2 : role === 'supervisor' ? 1 : 0);
      return function (action, payload) {
        return new Promise(function (ok, no) { setTimeout(function () { try { ok(JSON.parse(JSON.stringify(app.handle(id, action, payload)))); } catch (e) { no(e); } }, 120); });
      };
    };
  }
  return { start: start };
})();
