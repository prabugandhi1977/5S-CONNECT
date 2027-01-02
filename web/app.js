/* 5S Connect: screens. All rules are enforced again by the backend (core.js). */
(function () {
  'use strict';
  var F = FiveS, $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var cfg = window.APP_CONFIG || {}, demo = !(cfg.apiUrl && cfg.googleClientId), framed = window.self !== window.top;
  var S = { data: null, route: 'today', busy: false, demoRole: 'operator', historyTab: 'handovers', rep: null, repOpt: { kind: 'week', anchor: null, workdays: '', dept: '', who: '', status: '', shown: 40 }, fp: { anchor: null, data: null, key: '' }, iss: { tab: 'Issue', q: '', mode: '', files: [], log: null }, jobQ: '', planWeek: null, planDept: '' };
  var api, demoFor, photos = {}, clockSkew = 0;

  /* ---------- small helpers ---------- */
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var mem = {};
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem('5s:' + k)); } catch (e) { return mem[k] || null; } },
    set: function (k, v) { mem[k] = v; try { localStorage.setItem('5s:' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del: function (k) { delete mem[k]; try { localStorage.removeItem('5s:' + k); } catch (e) { /* storage is off */ } }
  };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function day(d, long) { var p = d.split('-'); return (long ? DAY[F.weekday(d)] + ' ' : '') + Number(p[2]) + ' ' + MON[p[1] - 1] + (long === 'year' ? ' ' + p[0] : ''); }
  function clock(t) { var h = Number(t.slice(0, 2)); return (h % 12 || 12) + ':' + t.slice(3) + (h < 12 ? ' am' : ' pm'); }
  function when(iso) { if (!iso) return ''; var ms = Date.parse(iso); return day(F.istDate(ms)) + ', ' + clock(F.istTime(ms)); }
  function now() { return Date.now() + clockSkew; }
  function span(a, b) { return a === b ? day(a, true) : day(a) + ' to ' + day(b); }
  function mins(t) { return Number(t.slice(0, 2)) * 60 + Number(t.slice(3)); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function lead() { return S.data.me.role !== 'operator'; }
  function isAdmin() { return S.data.me.role === 'admin'; }

  var BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  function show(img, k) { img.src = photos[k]; img.classList.remove('wait'); }
  var P = {
    today: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', handover: 'M9 4h6v3H9zM7 5H5v15h14V5h-2M8.5 13l2.5 2.5 4.5-5', work: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', leave: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', history: 'M12 7v5l3 2M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5',
    review: 'M12 3l8 3v6c0 5-3.5 7.800-8 9-4.500-1.200-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5', plan: 'M4 5h16v15H4zM4 9h16M7 13h7M10 16.5h7', reports: 'M4 20h16M6 20v-7h3v7M11 20V5h3v15M16 20v-11h3v11', team: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.500c2.200.8 3.500 2.600 3.500 5.500',
    scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8v8M11 8v8M13.5 8v8M16 8v8', issues: 'M5 21V4h13l-3 4.500 3 4.500H5', projects: 'M4 5h16v5H4zM4 14h16v5H4zM7.500 7.500h.01M7.500 16.500h.01', file: 'M6 3h8l4 4v14H6zM14 3v4h4', escalate: 'M12 20V5M5.500 11.500L12 5l6.500 6.500', footprint: 'M6 18C4 9 10 4 20 4c1 10-5 16-14 14M4 21c2-6 5-9 10-11', labels: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2', setup: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', more: 'M5 12h.01M12 12h.01M19 12h.01', camera: 'M4 8h4l1.500-3h5L16 8h4v11H4zM12 16.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400z', bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4', check: 'M5 12.500l4.500 4.500L19 7', cross: 'M6 6l12 12M18 6L6 18', wait: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', warn: 'M12 4l9 16H3zM12 10v4M12 17h.01', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', out: 'M14 4h5v16h-5M4 12h10M10 8l4 4-4 4', dash: 'M6 12h12'
  };
  function icon(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + P[n] + '"/></svg>'; }
  var ST = {
    approved: ['Approved', 'good', 'check'], submitted: ['Waiting for review', 'info', 'wait'], rejected: ['Needs correction', 'bad', 'cross'], missed: ['Missed', 'warn', 'warn'], pending: ['Not submitted yet', 'mute', 'wait'],
    planned: ['Planned', 'mute', 'wait'], started: ['In progress', 'info', 'work'], blocked: ['Blocked', 'bad', 'warn'], done: ['Done', 'good', 'check'], open: ['Open', 'warn', 'warn'], waiting: ['Waiting', 'info', 'wait'], resolved: ['Resolved', 'good', 'check'], closed: ['Closed', 'mute', 'check'],
    leave: ['On leave', 'mute', 'leave'], off: ['Weekly off', 'mute', 'dash'], holiday: ['Holiday', 'mute', 'dash'], 'non-working': ['Non-working day', 'mute', 'dash'], 'not-joined': ['Not on the team', 'mute', 'dash'], cancelled: ['Cancelled', 'mute', 'cross'], invited: ['Invited', 'info', 'wait'], revoked: ['Revoked', 'mute', 'cross']
  };
  function chip(st, label) { var s = ST[st] || [st, 'mute', 'dash']; return '<span class="chip ' + s[1] + '">' + icon(s[2]) + esc(label || s[0]) + '</span>'; }
  function cell(d) { var s = ST[d.status]; return '<span class="cell ' + s[1] + (d.due || d.status === 'pending' ? '' : ' quiet') + '" title="' + esc(day(d.date, true) + ': ' + s[0]) + '" role="img" aria-label="' + esc(day(d.date, true) + ': ' + s[0]) + '">' + icon(s[2]) + '</span>'; }
  function opts(list, sel, first) { return (first != null ? '<option value="">' + esc(first) + '</option>' : '') + list.map(function (o) { var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join(''); }
  function field(label, control, hint, cls) { return '<label class="field ' + (cls || '') + '"><span>' + label + '</span>' + control + (hint ? '<small>' + hint + '</small>' : '') + '</label>'; }
  function input(name, v, attrs) { return '<input id="f-' + name + '" name="' + name + '" value="' + esc(v) + '" ' + (attrs || '') + '>'; }
  function scanField(label, what, inputHtml, name) {
    return '<div class="field"><label class="lab" for="f-' + name + '">' + label + '</label><div class="with-scan">' + inputHtml + '<button type="button" class="btn ghost" data-act="scan" data-id="' + name + '" data-label="' + what + '" aria-label="Scan ' + what + '">' + icon('scan') + 'Scan</button></div></div>';
  }
  function area(name, v, attrs) { return '<textarea id="f-' + name + '" name="' + name + '" rows="3" ' + (attrs || '') + '>' + esc(v) + '</textarea>'; }
  function select(name, list, v, first) { return '<select id="f-' + name + '" name="' + name + '">' + opts(list, v, first) + '</select>'; }
  function radios(name, list, v) { return '<div class="segs" role="radiogroup">' + list.map(function (o, i) { return '<label><input type="radio" id="f-' + name + i + '" name="' + name + '" value="' + esc(o) + '"' + (o === v ? ' checked' : '') + '><span>' + esc(o) + '</span></label>'; }).join('') + '</div>'; }
  function empty(title, text, btn) { return '<div class="empty"><strong>' + title + '</strong><p>' + text + '</p>' + (btn || '') + '</div>'; }
  function head(title, text, side) { return '<header class="page-head"><div><h1>' + title + '</h1>' + (text ? '<p>' + text + '</p>' : '') + '</div>' + (side || '') + '</header>'; }
  function photo(key, label) { return '<button class="shot" type="button" data-act="zoom" data-key="' + esc(key) + '" data-label="' + esc(label) + '"><img class="wait" src="' + BLANK + '" data-photo="' + esc(key) + '" alt="' + esc(label) + '"><span>' + esc(label) + '</span></button>'; }

  var toastTimer;
  function toast(msg, bad) { var t = $('#toast'); t.className = 'show' + (bad ? ' bad' : ''); t.innerHTML = icon(bad ? 'warn' : 'check') + '<span>' + esc(msg) + '</span>'; clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.className = ''; }, bad ? 7000 : 3500); }
  function dialog(title, body, cls) {
    var d = $('#dialog'); d.className = cls || '';
    d.innerHTML = '<div class="dlg-head"><h2 id="dialog-title">' + title + '</h2><button type="button" class="icon-btn" data-act="close" aria-label="Close">' + icon('cross') + '</button></div>' + body;
    if (!d.open) d.showModal(); loadPhotos(d);
  }
  function closeDialog() { var d = $('#dialog'); if (d.open) d.close(); }

  /* ---------- talking to Google ---------- */
  function call(body) {
    return fetch(cfg.apiUrl, { method: 'POST', body: JSON.stringify(body), redirect: 'follow' }).catch(function () { throw { code: 'OFFLINE', message: 'No connection to Google. Check the network and try again.' }; })
      .then(function (r) { return r.json().catch(function () { throw { code: 'SERVER', message: 'Google did not answer properly. Wait a moment and try again.' }; }); })
      .then(function (r) { if (!r.ok) throw { code: r.code, message: r.message }; return r.result; });
  }
  function liveApi(action, payload) { return call({ action: action, token: store.get('session'), payload: payload }); }
  function signInWithGoogle() {
    var nonce = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    store.set('nonce', nonce);
    location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: cfg.googleClientId, redirect_uri: appUrl(), response_type: 'id_token', scope: 'openid email profile', nonce: nonce, state: nonce, prompt: 'select_account' });
  }
  function appUrl() { return location.origin + location.pathname.replace(/index\.html$/, ''); }
  function returnFromGoogle() {
    var q = new URLSearchParams(location.hash.slice(1));
    if (!q.has('id_token') && !q.has('error')) return null;
    history.replaceState(null, '', location.pathname);
    var nonce = store.get('nonce'); store.del('nonce');
    if (q.has('error')) return Promise.reject({ message: 'Google sign-in was not completed. Try again.' });
    var claims = {}; try { claims = JSON.parse(atob(q.get('id_token').split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) { /* refused below */ }
    if (!nonce || q.get('state') !== nonce || claims.nonce !== nonce) return Promise.reject({ message: 'That sign-in link is no longer valid. Sign in again.' });
    return call({ action: 'login', idToken: q.get('id_token') }).then(function (r) { store.set('session', r.token); return r; });
  }
  function signOut(message) {
    store.del('session'); S.waiting = false; Scan.stop(); store.del('labels'); S.data = null; S.rep = null; S.fp = { anchor: null, data: null, key: '' }; photos = {}; H = null; S.iss = { tab: 'Issue', q: '', mode: '', files: [], log: null }; closeDialog(); stopAlarm(); boardMode(false); signInScreen(message);
  }
  /* people who are signed in with Google but not on the team */
  function askStatus(e) {
    S.data = null; S.rep = null; H = null; photos = {}; closeDialog(); stopAlarm();
    return call({ action: 'status', token: store.get('session') }).then(function (r) { return r.state === 'member' ? begin() : requestScreen(r); }).catch(function (x) { signOut(x.code === 'NO_ACCESS' ? x.message : e.message); });
  }
  function requestScreen(r, name) {
    S.waiting = r.state === 'pending'; document.title = '5S Connect';
    var body = r.state === 'none' ? '<h1>Ask for access</h1><p>' + esc(r.email) + ' is not on the team yet. Your administrator will see this request.</p><form class="panel ask" data-form="request-access">' + field('Your name', input('name', name || '', 'required maxlength="80" autocomplete="name"')) + field('Department', input('department', '', 'required maxlength="60"')) + field('Workstation, if you know it', input('station', '', 'maxlength="60"')) + field('Note to the administrator', area('note', '', 'maxlength="300"')) + '<button class="btn" type="submit">Send request</button></form>'
      : r.state === 'pending' ? '<h1>Request sent</h1><p>Your administrator needs to approve ' + esc(r.email) + '. Sent ' + when(r.requestedAt) + '.</p><button class="btn tape-btn" type="button" data-act="check-access">Check again</button>'
      : '<h1>' + (r.state === 'declined' ? 'Request declined' : 'No access yet') + '</h1><p>' + (r.state === 'declined' ? 'The request from ' + esc(r.email) + ' was not approved. Speak to your administrator if this is a mistake.' : 'Ask your administrator to add ' + esc(r.email) + '.') + '</p>';
    $('#app').innerHTML = '<div class="gate"><div class="gate-in">' + logo() + body + '<p><button class="link-btn" type="button" data-act="sign-out">Use a different Google account</button></p></div></div>';
  }
  function problem(e) {
    if (e && e.code === 'NO_ACCESS' && !demo) return askStatus(e);
    if (e && (e.code === 'SIGNED_OUT' || e.code === 'NO_ACCESS') && !demo) return signOut(e.message);
    if (!e || !e.message || e instanceof TypeError) { console.error(e); e = { message: 'Something went wrong on this screen. Reload and try again.' }; }
    toast(e.message, true);
  }
  function refresh(quiet) {
    return api('data').then(function (d) {
      S.data = d; if (!demo && 'logo' in d.settings) store.set('brand', { company: d.settings.company, logo: d.settings.logo }); clockSkew = d.now - Date.now(); if (demo) clockSkew = 0;
      if (!quiet || !$('#dialog').open) render(); tick();
    });
  }
  // Runs one save with the pressed button locked, then shows fresh data.
  function send(btn, action, payload, done, working) {
    if (S.busy) return Promise.resolve();
    S.busy = true; var label = btn && btn.innerHTML;
    if (btn) { btn.setAttribute('aria-busy', 'true'); btn.innerHTML = '<i class="spin"></i>' + (working || 'Saving…'); }
    return api(action, payload).then(function (r) { S.rep = null; S.fp.data = null; if (done) done(r); return refresh(); }).catch(problem).then(function () {
      S.busy = false; if (btn && btn.isConnected) { btn.removeAttribute('aria-busy'); btn.innerHTML = label; }
    });
  }
  var queue = [], loading = 0;
  function loadPhotos(root) {
    $$('img.wait', root).forEach(function (img) {
      var k = img.dataset.photo; if (photos[k]) return show(img, k);
      if (!('IntersectionObserver' in window)) return pull(img);
      var o = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { o.disconnect(); pull(img); } }, { rootMargin: '200px' }); o.observe(img);
    });
  }
  function pull(img) { queue.push(img); pump(); }
  function pump() {
    if (loading >= 3 || !queue.length) return;
    var img = queue.shift(), k = img.dataset.photo; if (!img.isConnected) return pump();
    if (photos[k]) { show(img, k); return pump(); }
    loading++; api('photo', { key: k }).then(function (r) { photos[k] = 'data:image/jpeg;base64,' + r.data; show(img, k); }).catch(function () { var s = img.closest('.shot'); if (s) s.classList.add('failed'); }).then(function () { loading--; pump(); });
  }

  /* ---------- frame ---------- */
  function nav() {
    var n = lead() ? [['today', 'Today'], ['handover', '5S handover'], ['review', 'Review'], ['reports', 'Reports'], ['work', 'Work update'], ['leave', 'Leave'], ['history', 'History']] : [['today', 'Today'], ['handover', '5S handover'], ['work', 'Work update'], ['leave', 'Leave'], ['history', 'History']];
    if (lead()) n.splice(4, 0, ['footprint', 'Footprint']);
    if (S.data.myPlans) n.splice(lead() ? 5 : 2, 0, ['plan', 'Work plan']);
    if (S.data.issues) n.splice(2, 0, ['issues', 'Issues']);
    if (lead() && S.data.projects) n.push(['projects', 'Project list']);
    if (lead()) n.push(['labels', 'QR labels']);
    if (isAdmin()) n.push(['team', 'Team access'], ['setup', 'Plant setup']);
    return n;
  }
  function tabCount() { return S.data.issues ? 5 : 4; }
  function queueCount() { return lead() ? S.data.pendingHandovers.length + S.data.pendingLeaves.length : 0; }
  function asks() { return S.data.requests || []; }
  function initials(n) { return n.split(/\s+/).map(function (x) { return x[0]; }).slice(0, 2).join('').toUpperCase(); }
  function logo() { return '<span class="logo">' + Art.MARK + '5S Connect</span>'; }
  function brandLine(b) { return b && b.logo ? '<div class="brand"><img src="' + esc(b.logo) + '" alt="' + esc(b.company) + '"></div>' : ''; }
  function frame(view) {
    var items = nav(), q = queueCount(), link = function (n, short) {
      return '<a href="#' + n[0] + '"' + (S.route === n[0] ? ' aria-current="page"' : '') + '>' + icon(n[0]) + '<span>' + (short && n[0] === 'handover' ? 'Handover' : short && n[0] === 'work' ? 'Work' : short && n[0] === 'plan' ? 'Plan' : n[1]) + '</span>' + (n[0] === 'review' && q ? '<b class="count">' + q + '</b>' : n[0] === 'issues' && issueQueue().length ? '<b class="count">' + issueQueue().length + '</b>' : n[0] === 'team' && asks().length ? '<b class="count">' + asks().length + '</b>' : '') + '</a>';
    };
    var cut = tabCount(), more = items.slice(cut), tabs = items.length > cut + 1 ? items.slice(0, cut).map(function (n) { return link(n, true); }).join('') + '<button type="button" data-act="more"' + (more.some(function (n) { return n[0] === S.route; }) ? ' aria-current="page"' : '') + '>' + icon('more') + '<span>More</span></button>' : items.map(function (n) { return link(n, true); }).join('');
    return (demo ? '<div class="demo-bar"><span>Demo with sample people. Nothing is saved.</span><label>View as <select id="demo-role" data-change="demo-role">' + opts([['operator', 'Operator'], ['supervisor', 'Supervisor'], ['admin', 'Administrator']], S.demoRole) + '</select></label></div>' : '') +
      '<div class="shell"><aside class="side">' + logo() + '<nav aria-label="Main">' + items.map(function (n) { return link(n); }).join('') + '</nav></aside><div class="main"><div class="top"><a class="top-logo" href="#today" aria-label="Today">' + logo() + '</a><span class="company">' + esc(S.data.settings.company) + '</span><button class="who" type="button" data-act="account"><span class="avatar">' + esc(initials(S.data.me.name)) + '</span><span class="who-name">' + esc(S.data.me.name) + '</span></button></div><main id="view" tabindex="-1">' + view + '</main></div>' + jobList() + '<nav class="tabs" aria-label="Main">' + tabs + '</nav></div>';
  }
  var VIEWS = { today: todayView, handover: handoverView, issues: issuesView, projects: projectsView, plan: planView, work: workView, leave: leaveView, history: historyView, review: reviewView, reports: reportsView, footprint: footprintView, labels: labelsView, team: teamView, setup: setupView };
  function render() {
    if (!S.data) return;
    var allowed = nav().map(function (n) { return n[0]; }); if (allowed.indexOf(S.route) < 0) S.route = 'today';
    var f = document.activeElement && document.activeElement.id, y = scrollY;
    $('#app').innerHTML = frame(VIEWS[S.route]()); document.title = (nav().filter(function (n) { return n[0] === S.route; })[0] || ['', ''])[1] + ' | 5S Connect';
    if (f && document.getElementById(f)) document.getElementById(f).focus({ preventScroll: true });
    scrollTo(0, y); loadPhotos($('#app')); if (S.route === 'reports' && !S.rep) loadReport(); if (S.route === 'footprint' && !S.fp.data) loadFootprint();
  }
  function go() { var r = location.hash.slice(1); S.route = VIEWS[r] ? r : 'today'; if (S.route !== 'issues') { S.iss.mode = ''; S.iss.files = []; } if (S.route !== 'handover') fixId = null; closeDialog(); render(); scrollTo(0, 0); }
  function signInScreen(message) {
    $('#app').innerHTML = '<div class="gate front"><div class="gate-in"><div class="gate-logos">' + logo() + brandLine(store.get('brand')) + '</div><h1>Finish the shift with everything in its place</h1><p>Record your 5S checks, handover photos, work progress and leave in one place.</p>' + (message ? '<p class="gate-msg" role="alert">' + icon('warn') + '<span>' + esc(message) + '</span></p>' : '') +
      '<button type="button" class="google" data-act="google"><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.500 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M47 24.600c0-1.600-.2-3.100-.4-4.600H24v9h12.900c-.6 3-2.200 5.500-4.800 7.200l7.700 6C44.400 38 47 32 47 24.600z"/><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>Sign in with Google</button><small>New here? Sign in first, then ask your administrator for access. 5S Connect sees only your name, email address and profile picture.</small></div><div class="gate-art">' + Art.five(F.CHECKS.map(function (c) { return c.name; })) + '</div></div>';
  }

  /* ---------- today ---------- */
  function rejected() { return S.data.myHandovers.filter(function (h) { return h.status === 'rejected' && h.date >= F.addDays(S.data.today, -F.RESUBMIT_DAYS); }); }
  function headline() {
    var d = S.data, st = d.myStatus.status, left = mins(d.me.deadline) - mins(F.istTime(now())), done = d.myHandovers.some(function (h) { return h.date === d.today; });
    var start = '<a class="btn tape-btn" href="#handover">Start 5S handover</a>';
    if (st === 'pending') return [left > 60 ? 'Checksheet due at ' + clock(d.me.deadline) : 'Checksheet due in ' + plural(Math.max(left, 0), 'minute'), 'Five checks and two photos. It takes about two minutes.', start];
    if (st === 'missed') return ['Checksheet is overdue', 'It was due at ' + clock(d.me.deadline) + '. You can still submit it today and it will be marked late.', start];
    if (st === 'submitted') return ['Checksheet submitted', 'Your supervisor will review the photos.', '<a class="btn ghost" href="#history">See what you sent</a>'];
    if (st === 'approved') return ['Checksheet approved', 'Nothing more to do for 5S today.', ''];
    if (st === 'rejected') return ['Checksheet needs correction', 'Read the note below, fix it and send it again.', ''];
    if (st === 'leave') return ['You are on leave today', 'No checksheet is expected.', ''];
    if (st === 'not-joined') return ['Welcome to the team', 'Your first checksheet is expected on the next working day.', done ? '' : start];
    return [ST[st][0], 'No checksheet is expected today.', done ? '' : '<a class="btn ghost" href="#handover">Submit one anyway</a>'];
  }
  function todayView() {
    var d = S.data, h = headline(), w = d.myWork[0] && d.myWork[0].date === d.today ? d.myWork[0] : null, hr = Number(F.istTime(now()).slice(0, 2));
    var out = '<section class="hero"><div class="hero-text">' + brandLine(d.settings) + '<p>Good ' + (hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening') + ', ' + esc(d.me.name.split(' ')[0]) + '. ' + day(d.today, true) + '</p><h1>' + h[0] + '</h1><p>' + h[1] + '</p>' + h[2] +
      '<dl class="plate"><div><dt>Workstation</dt><dd>' + esc(d.me.station) + '</dd></div><div><dt>Shift</dt><dd>' + esc(d.me.shift) + '</dd></div><div><dt>Reminder</dt><dd>' + clock(d.me.reminder) + '</dd></div><div><dt>Deadline</dt><dd>' + clock(d.me.deadline) + '</dd></div></dl></div>' + growing() + '</section>';
    out += rejected().map(function (r) { return '<section class="note bad-note">' + icon('warn') + '<div><strong>' + esc(r.station) + ', ' + day(r.date, true) + ' was sent back</strong><p>' + esc(r.reviewerName) + ': ' + esc(r.reviewNote) + '</p></div><button class="btn small" type="button" data-act="fix" data-id="' + esc(r.id) + '">Correct it</button></section>'; }).join('');
    out += d.cover.map(function (c) { var ok = d.myHandovers.some(function (x) { return x.date === d.today && x.station === c.station; }); return ok ? '' : '<section class="note">' + icon('team') + '<div><strong>You are covering ' + esc(c.station) + ' for ' + esc(c.name) + '</strong><p>Send a checksheet for this workstation as well.</p></div><button class="btn small" type="button" data-act="cover" data-id="' + esc(c.station) + '">Open checksheet</button></section>'; }).join('');
    var mine = '<section class="panel"><div class="panel-head"><h2>Your last 14 days</h2><a href="#history">History</a></div><div class="strip">' + d.myDays.map(function (x) { return '<div><small>' + DAY[F.weekday(x.date)][0] + '</small>' + cell(x) + '<small>' + Number(x.date.slice(8)) + '</small></div>'; }).join('') + '</div></section>' +
      '<section class="panel"><div class="panel-head"><h2>Work today</h2><a href="#work">' + (w ? 'Revise' : 'Add update') + '</a></div>' + (w ? '<p class="lead-line"><strong>' + esc(w.project || w.status) + '</strong> ' + esc(w.machine) + '</p>' + meter(w.progress) + '<p>' + esc(w.completed || w.planned) + '</p>' + (w.blockers ? '<p class="blocker">' + icon('warn') + esc(w.blockers) + '</p>' + raiseButton('work:' + w.id) : '') : '<p class="quiet-text">No work update yet. Add what you planned, what is done and what is blocking you.</p>') + '</section>';
    out += issueNote() + requestNote() + planToday();
    return out + (lead() ? teamToday() : '') + gardenPanel() + '<div class="cols">' + mine + '</div>';
  }
  /* the month as a plant: one leaf for every verified day */
  var LEAF_WORD = { approved: 'verified', submitted: 'waiting for review', rejected: 'needs correction', missed: 'missed', pending: 'due today', leave: 'on leave', future: 'still to come' };
  function growing() {
    var d = S.data, month = !!d.myMonth, days = (d.myMonth || d.myDays.filter(function (x) { return LEAF_WORD[x.status]; })).map(function (x) { return { status: x.status, tip: day(x.date, true) + ': ' + LEAF_WORD[x.status] }; });
    var n = days.filter(function (x) { return x.status === 'approved'; }).length, has = {}; days.forEach(function (x) { has[x.status] = 1; });
    var title = (n ? plural(n, 'leaf').replace('leafs', 'leaves') : 'No leaves yet') + (month ? ' in ' + MONTH[d.today.slice(5, 7) - 1] : ' in 14 days');
    var said = title + '. ' + ['missed', 'submitted', 'rejected', 'leave'].filter(function (k) { return has[k]; }).map(function (k) { return days.filter(function (x) { return x.status === k; }).length + ' ' + LEAF_WORD[k]; }).join(', ');
    return '<figure class="grow-fig taped">' + Art.plant(days, d.me.station, said) + '<figcaption><strong>' + title + '</strong><span>One leaf for each verified checksheet</span><ul>' + [['approved', 'Verified'], ['submitted', 'Waiting'], ['rejected', 'To correct'], ['missed', 'Missed'], ['leave', 'Leave']].filter(function (k) { return has[k[0]]; }).map(function (k) { return '<li>' + Art.key(k[0]) + k[1] + '</li>'; }).join('') + '</ul></figcaption></figure>';
  }
  function gardenPanel() {
    var g = S.data.garden; if (!g || g.length < 2) return '';
    var all = g.reduce(function (a, x) { return a + x.leaves; }, 0);
    return '<section class="panel"><div class="panel-head"><h2>Team garden, ' + MONTH[S.data.today.slice(5, 7) - 1] + '</h2><strong>' + plural(all, 'leaf').replace('leafs', 'leaves') + '</strong></div><ul class="garden">' + g.map(function (x) { return '<li>' + Art.sprout(Math.min(x.leaves, 27)) + '<strong>' + x.leaves + '</strong><span>' + esc(x.name) + '</span></li>'; }).join('') + '</ul></section>';
  }
  function meter(n) { return '<div class="meter"><i style="width:' + Number(n) + '%"></i><b>' + Number(n) + '%</b></div>'; }
  function teamToday() {
    var t = S.data.team, c = function (f) { return t.filter(f).length; }, is = function (s) { return function (x) { return x.status === s; }; };
    var expected = c(function (x) { return ['approved', 'submitted', 'rejected', 'missed', 'pending'].indexOf(x.status) >= 0; }), got = c(function (x) { return x.status === 'approved' || x.status === 'submitted'; });
    var order = ['missed', 'rejected', 'pending', 'submitted', 'approved'], rows = t.slice().sort(function (a, b) { var i = order.indexOf(a.status), j = order.indexOf(b.status); return (i < 0 ? 9 : i) - (j < 0 ? 9 : j); });
    var figs = [['Submitted', got + ' of ' + expected], ['Verified', c(is('approved'))], ['Missed', c(is('missed'))], ['No work update', c(function (x) { return !x.work && x.status !== 'leave' && x.status !== 'non-working' && x.status !== 'holiday'; })], ['On leave', c(is('leave'))]];
    var q = queueCount();
    return '<section class="figs">' + figs.map(function (f) { return '<div><strong>' + f[1] + '</strong><span>' + f[0] + '</span></div>'; }).join('') + '</section>' +
      (q ? '<section class="note">' + icon('review') + '<div><strong>' + [S.data.pendingHandovers.length && plural(S.data.pendingHandovers.length, 'checksheet'), S.data.pendingLeaves.length && plural(S.data.pendingLeaves.length, 'leave request')].filter(Boolean).join(' and ') + ' to review</strong></div><a class="btn small" href="#review">Open review</a></section>' : '') +
      '<div class="cols wide-left"><section class="panel"><div class="panel-head"><h2>Team today</h2></div><ul class="people">' + rows.map(function (r) {
        return '<li><button type="button" data-act="person" data-id="' + esc(r.member.id) + '"><span class="avatar">' + esc(initials(r.member.name)) + '</span><span class="grow"><strong>' + esc(r.member.name) + '</strong><small>' + esc(r.member.station) + ', shift ' + esc(r.member.shift) + (r.work && r.work.blockers ? '. Blocked: ' + esc(r.work.blockers) : '') + '</small></span>' + chip(r.status) + '</button></li>'; }).join('') + '</ul></section>' +
      '<section class="panel"><div class="panel-head"><h2>Team compliance, 14 days</h2><a href="#reports">Reports</a></div>' + columns(S.data.trend) + '</section></div>';
  }
  function columns(list) {
    return '<div class="chart" role="img" aria-label="Compliance by day. ' + esc(list.filter(function (x) { return x.due; }).map(function (x) { return day(x.date) + ' ' + x.compliance + '%'; }).join(', ')) + '"><div class="axis"><span>100%</span><span>50%</span><span>0%</span></div><div class="bars">' + list.map(function (x, i) {
      var tip = day(x.date, true) + ': ' + (x.due ? x.compliance + '%, ' + x.done + ' of ' + x.due + ' submitted' : 'nothing due');
      return '<div class="bar" tabindex="0" data-tip="' + esc(tip) + '"><i style="height:' + (x.due ? Math.max(x.compliance, 1) : 0) + '%"></i><small>' + (list.length < 16 || i % 5 === 0 ? Number(x.date.slice(8)) : '') + '</small></div>'; }).join('') + '</div></div>';
  }

  /* ---------- 5S handover ---------- */
  var H = null, fixId = null, wantStation = null;
  function draftKey() { return 'draft:' + S.data.me.id; }
  function saveDraft() { store.set(draftKey(), H); }
  function openDraft() {
    var d = S.data, old = fixId && d.myHandovers.filter(function (h) { return h.id === fixId; })[0];
    var saved = H || store.get(draftKey()), scope = old ? old.id : d.today;
    if (!saved || saved.scope !== scope || (wantStation && saved.station !== wantStation)) saved = { scope: scope, id: old ? old.id : '', station: old ? old.station : wantStation || nextStation(), machine: old ? old.machine : '', checks: {}, abnormality: old ? old.abnormality : '', remarks: old ? old.remarks : '', confirm: false, poster: '', workstation: '' };
    wantStation = null; H = saved;
  }
  function sentToday(st) { return S.data.myHandovers.filter(function (h) { return h.date === S.data.today && h.station === st && h.shift === S.data.me.shift; })[0]; }
  function stations() { return [S.data.me.station].concat(S.data.cover.map(function (c) { return c.station; })); }
  function nextStation() { return stations().filter(function (s) { var h = sentToday(s); return !h || h.status === 'rejected'; })[0] || S.data.me.station; }
  function greenOn() { return !!S.data.settings.greenCheck && !!F.GREEN; }
  function greenLeft() { return greenOn() ? F.GREEN.filter(function (c) { return !(H.green || {})[c.key]; }).length : 0; }
  function greenPanel() {
    if (!greenOn()) return ''; var g = H.green = H.green || {};
    return '<section class="panel" id="green"><div class="panel-head"><h2>Green machine check</h2><span id="green-tally">' + (4 - greenLeft()) + ' of 4 answered</span></div><div id="machine-art">' + Art.machine(F.GREEN, g) + '</div><div class="greens">' + F.GREEN.map(function (c, i) {
      return '<fieldset><legend>' + '<span id="gd-' + c.key + '">' + Art.dot(g[c.key], i + 1) + '</span>' + c.text + '</legend><div class="segs">' + [['yes', 'Yes'], ['no', 'No'], ['na', 'Not here']].map(function (o) { return '<label><input type="radio" id="g-' + c.key + '-' + o[0] + '" name="g-' + c.key + '" value="' + o[0] + '" data-green="' + c.key + '"' + (g[c.key] === o[0] ? ' checked' : '') + '><span>' + o[1] + '</span></label>'; }).join('') + '</div></fieldset>'; }).join('') +
      '</div><button type="button" class="link-btn" data-act="green-na">No machine at this workstation</button></section>';
  }
  function setGreen(k, v) {
    H.green[k] = v; var note = '';
    if (k === 'leak' && v === 'no' && !H.abnormality) { H.abnormality = $('#f-abnormality').value = 'Oil or coolant leak'; note = 'Leak added as an abnormality. Describe it under Remarks.'; }
    F.GREEN.forEach(function (c, i) { $('#gd-' + c.key).innerHTML = Art.dot(H.green[c.key], i + 1); var r = $('#g-' + c.key + '-' + H.green[c.key]); if (r) r.checked = true; });
    $('#machine-art').innerHTML = Art.machine(F.GREEN, H.green); $('#green-tally').textContent = (4 - greenLeft()) + ' of 4 answered'; saveDraft(); $('#needs').textContent = submitLine(); if (note) toast(note);
  }
  function greenLine(h) {
    if (!h.green) return ''; var bad = F.GREEN.filter(function (c) { return h.green[c.key] === 'no'; }), used = F.GREEN.filter(function (c) { return h.green[c.key] !== 'na'; }).length;
    return !used ? '' : bad.length ? '<p class="blocker">' + icon('footprint') + '<span><strong>Green check, not met:</strong> ' + bad.map(function (c) { return c.text.toLowerCase(); }).join('; ') + '</span></p>' : '<p class="green-ok">' + icon('footprint') + 'Green check met</p>';
  }
  function missing() {
    var m = [], left = F.CHECKS.filter(function (c) { return !H.checks[c.key]; }).length;
    if (!H.machine.trim()) m.push('machine or job number'); if (left) m.push(plural(left, 'check')); if (greenLeft()) m.push(plural(greenLeft(), 'green check')); if (!H.poster) m.push('poster photo'); if (!H.workstation) m.push('workstation photo');
    if (H.abnormality && !H.remarks.trim()) m.push('details of the abnormality'); if (!H.confirm) m.push('your confirmation'); return m;
  }
  function submitLine() { var m = missing(); return m.length ? 'Still needed: ' + m.join(', ') : 'Ready to submit'; }
  function slot(kind, title, hint) {
    return '<div class="slot"><label class="taped' + (H[kind] ? ' filled' : '') + '" tabindex="-1">' + (H[kind] ? '<img src="data:image/jpeg;base64,' + H[kind] + '" alt="' + title + '">' : icon('camera') + '<strong>' + title + '</strong><small>' + hint + '</small>') + '<input id="file-' + kind + '" type="file" accept="image/*" capture="environment" data-photo-for="' + kind + '" aria-label="' + title + ', take photo"></label><label class="link-btn">' + (H[kind] ? 'Replace from gallery' : 'Choose from gallery') + '<input type="file" accept="image/*" id="gal-' + kind + '" data-photo-for="' + kind + '" aria-label="' + title + ', choose from gallery"></label></div>';
  }
  function handoverView() {
    openDraft(); var d = S.data, sent = !H.id && sentToday(H.station), st = stations(), old = H.id && d.myHandovers.filter(function (h) { return h.id === H.id; })[0];
    if (sent && sent.status === 'rejected') { fixId = sent.id; H = null; return handoverView(); }
    if (old && old.status !== 'rejected') { fixId = null; H = null; store.del(draftKey()); return handoverView(); }
    var top = head('5S handover', old ? 'Correcting ' + esc(old.station) + ' for ' + day(old.date, true) : day(d.today, true) + ', shift ' + esc(d.me.shift));
    var pickStation = !old && st.length > 1 ? '<div class="field"><span>Workstation</span>' + radios('station', st, H.station) + '</div>' : '';
    if (sent) return top + (pickStation ? '<div class="panel" data-handover>' + pickStation + '</div>' : '') + '<section class="panel done"><span class="stamp">' + icon('check') + '</span><h2>' + esc(H.station) + ' is submitted</h2><p>Sent ' + when(sent.submittedAt) + (sent.onTime ? ', on time' : ', after the deadline') + '.</p>' + chip(sent.status) + '<div class="shots">' + photo(sent.posterKey, 'Laminated poster') + photo(sent.stationKey, 'Workstation') + '</div></section>';
    var n = F.CHECKS.filter(function (c) { return H.checks[c.key]; }).length;
    return top + (old ? '<section class="note bad-note">' + icon('warn') + '<div><strong>Sent back by ' + esc(old.reviewerName) + '</strong><p>' + esc(old.reviewNote) + '</p></div></section>' : '') +
      '<form id="handover" data-handover data-form="handover" novalidate><section class="panel">' + (pickStation || '<div class="field"><span>Workstation</span><strong class="fixed">' + esc(H.station) + '</strong></div>') +
      scanField('Machine or job number', 'the machine or job', input('machine', H.machine, 'maxlength="60" autocomplete="off" list="jobs" placeholder="For example ETO-2451"'), 'machine') + '<datalist id="jobs">' + d.myHandovers.map(function (h) { return h.machine; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 8).map(function (m) { return '<option value="' + esc(m) + '">'; }).join('') + '</datalist></section>' +
      '<section class="panel"><div class="panel-head"><h2>Five checks</h2><span id="tally">' + n + ' of 5 done</span></div><div class="gauge" aria-hidden="true">' + F.CHECKS.map(function (c) { return '<i class="' + (H.checks[c.key] ? 'on' : '') + '"></i>'; }).join('') + '</div><div class="checks">' + F.CHECKS.map(function (c) { return '<label class="check"><input type="checkbox" id="c-' + c.key + '" data-check="' + c.key + '"' + (H.checks[c.key] ? ' checked' : '') + '><span class="box">' + icon('check') + '</span><span><strong>' + c.name + ' <em>' + c.jp + '</em></strong><small>' + c.text + '</small></span></label>'; }).join('') + '</div></section>' +
      greenPanel() + '<section class="panel"><div class="panel-head"><h2>Two photos</h2></div><p class="quiet-text">Date, time and workstation are printed on each photo.</p><div class="slots">' + slot('poster', 'Laminated poster', 'Date and ticks readable') + slot('workstation', 'Workstation', 'Whole area in view') + '</div></section>' +
      '<section class="panel">' + field('Abnormality', select('abnormality', F.ABNORMALITIES, H.abnormality, 'None found')) + field('Remarks', area('remarks', H.remarks, 'maxlength="1000"'), 'Needed when you report an abnormality.') +
      '<label class="agree"><input type="checkbox" id="f-confirm" name="confirm"' + (H.confirm ? ' checked' : '') + '><span>These checks and photos show ' + (old ? 'the corrected condition' : 'my current shift') + '.</span></label></section>' +
      '<div class="submit-bar"><span id="needs">' + esc(submitLine()) + '</span><button class="btn" id="send-handover" type="submit">Submit checksheet</button></div></form>';
  }
  // Makes a smaller JPEG without changing the picture itself.
  function shrink(file) {
    var url = URL.createObjectURL(file), img = new Image();
    return new Promise(function (ok, no) { img.onload = ok; img.onerror = function () { no({ message: 'This file cannot be opened as a photo. Choose a JPEG or PNG.' }); }; img.src = url; }).then(function () {
      var k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .8).split(',')[1];
    }).finally(function () { URL.revokeObjectURL(url); });
  }
  function preparePhoto(file, kind) {
    var url = URL.createObjectURL(file), img = new Image();
    return new Promise(function (ok, no) { img.onload = ok; img.onerror = function () { no({ message: 'This file cannot be opened as a photo. Choose a JPEG or PNG.' }); }; img.src = url; }).then(function () {
      var k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'), g = c.getContext('2d'), w = c.width = Math.round(img.naturalWidth * k), h = c.height = Math.round(img.naturalHeight * k);
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
      var fs = Math.max(14, Math.round(w / 38)), ms = now(), line = H.station + '  |  ' + day(F.istDate(ms), 'year') + ', ' + clock(F.istTime(ms)) + ' IST  |  ' + S.data.me.name;
      g.fillStyle = 'rgba(11,70,80,.86)'; g.fillRect(0, h - fs * 2, w, fs * 2); g.fillStyle = '#f7c600'; g.fillRect(0, h - fs * 2, w, Math.max(2, fs / 6)); g.fillStyle = '#fff'; g.font = '600 ' + fs + 'px Barlow, sans-serif'; g.textBaseline = 'middle'; g.fillText(line, fs * .7, h - fs * .9, w - fs * 1.4);
      H[kind] = c.toDataURL('image/jpeg', .78).split(',')[1]; saveDraft(); render();
    }).catch(problem).then(function () { URL.revokeObjectURL(url); });
  }
  function submitHandover(btn) {
    var m = missing();
    if (m.length) {
      toast('Still needed: ' + m.join(', '), true);
      var open = F.CHECKS.filter(function (c) { return !H.checks[c.key]; })[0];
      var t = !H.machine.trim() ? $('#f-machine') : open ? $('#c-' + open.key) : greenLeft() ? $('#g-' + F.GREEN.filter(function (c) { return !H.green[c.key]; })[0].key + '-yes') : !H.poster ? $('#file-poster') : !H.workstation ? $('#file-workstation') : H.abnormality && !H.remarks.trim() ? $('#f-remarks') : $('#f-confirm');
      if (t) { t.focus({ preventScroll: true }); (t.closest('label') || t).scrollIntoView({ block: 'center', behavior: 'smooth' }); } return;
    }
    send(btn, 'handover', H, function () { store.del(draftKey()); H = null; fixId = null; stopAlarm(); toast('Checksheet submitted'); }, 'Uploading photos…').then(function () { if (!H || !H.poster) scrollTo(0, 0); });
  }

  /* ---------- project list lookup ---------- */
  function jobList() { var p = S.data.projects; return p && p.length ? '<datalist id="dl-projects">' + p.slice(0, 500).map(function (r) { return '<option value="' + esc(r.code) + '">' + esc([r.name, r.assembly, r.machine].filter(Boolean).join(', ')) + '</option>'; }).join('') + '</datalist>' : ''; }
  function lookup(v) {
    v = String(v || '').trim().toLowerCase(); var p = S.data.projects || []; if (!v) return null;
    return p.filter(function (r) { return r.code.toLowerCase() === v; })[0] || one(p.filter(function (r) { return r.fg.toLowerCase() === v; })) || one(p.filter(function (r) { return r.machine.toLowerCase() === v; })) || null;
  }
  function one(a) { return a.length === 1 ? a[0] : null; }
  function setField(name, v) { var el = $('#f-' + name); if (el && v) { el.value = el.maxLength > 0 ? v.slice(0, el.maxLength) : v; el.dispatchEvent(new Event('input', { bubbles: true })); } return !!el; }
  // Fills the project and machine boxes of the work, plan and handover forms.
  function fillJob(r, machine) {
    if (!$('#f-project')) { var v = [r.name || r.fg || !r.machine ? r.code : '', machine || r.machine || r.assembly].filter(Boolean).join(' ').slice(0, 60); setField('machine', v); return v; }
    if (r.name || r.fg || !r.machine) setField('project', r.code);
    setField('machine', machine || r.machine || r.assembly);
    return [r.code, r.name, r.assembly, r.machine].filter(Boolean).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(', ');
  }

  /* ---------- issues, pending work, escalation ---------- */
  var DONE = { resolved: 1, closed: 1 };
  function isOver(i) { return !!i.due && i.due < S.data.today && !DONE[i.status]; }
  function myPart(i) { var m = S.data.me; return lead() || i.raisedById === m.id || i.ownerId === m.id; }
  // What needs this person: escalated to them, assigned to them, or resolved and waiting for their check.
  function issueQueue() {
    var m = S.data.me; return (S.data.issues || []).filter(function (i) { return i.status === 'resolved' ? i.raisedById === m.id : !DONE[i.status] && (i.ownerId === m.id || (m.role === 'supervisor' && i.level === 1) || (m.role === 'admin' && i.level === 2)); });
  }
  function issueNote() {
    var q = issueQueue(); if (!q.length) return ''; var esc2 = q.filter(function (i) { return i.level && lead(); }).length, over = q.filter(isOver).length;
    return '<section class="note' + (esc2 || over ? ' bad-note' : '') + '">' + icon('issues') + '<div><strong>' + plural(q.length, 'issue') + (q.length === 1 ? ' needs' : ' need') + ' you</strong><p>' + [esc2 && esc2 + ' escalated', over && over + ' past the target date'].filter(Boolean).concat(q.slice(0, 2).map(function (i) { return esc(i.title); })).join(', ') + '</p></div><button class="btn small" type="button" data-act="issue-mine">Open issues</button></section>';
  }
  var TABS = [['Issue', 'Issues', function (i) { return !DONE[i.status] && i.kind === 'Issue'; }], ['Pending work', 'Pending work', function (i) { return !DONE[i.status] && (i.kind === 'Pending work' || i.status === 'waiting'); }], ['escalated', 'Escalated', function (i) { return !DONE[i.status] && i.level > 0; }], ['over', 'Overdue', isOver], ['mine', 'Needs you', function (i) { return issueQueue().indexOf(i) >= 0; }], ['done', 'Resolved and closed', function (i) { return !!DONE[i.status]; }]];
  function matches(i, q) { q = q.toLowerCase().split(/\s+/).filter(Boolean); var t = ['#' + i.no, i.title, i.detail, i.category, i.project, i.fg, i.projectName, i.assembly, i.machine, i.team, i.ownerName, i.raisedBy].join(' ').toLowerCase(); return q.every(function (w) { return t.indexOf(w) >= 0; }); }
  function where(i) { return [i.project, i.projectName, i.machine].filter(Boolean).filter(function (x, n, a) { return a.indexOf(x) === n; }).map(esc).join(', '); }
  function issueRow(i) {
    return '<li><button type="button" data-act="issue-open" data-id="' + esc(i.id) + '"><span class="issue-no">#' + i.no + '</span><span class="grow"><strong>' + esc(i.title) + '</strong><small>' + where(i) + '</small><small>' + [i.ownerName ? 'With ' + esc(i.ownerName) : esc(i.team) + ', not assigned', i.due ? (isOver(i) ? '<b class="late">Due ' + day(i.due) + '</b>' : 'Due ' + day(i.due)) : '', i.priority === 'High' && !DONE[i.status] ? '<b class="late">High priority</b>' : ''].filter(Boolean).join('. ') + '</small>' + (i.lastNote && !DONE[i.status] ? '<small class="said">' + esc(i.lastNote) + '</small>' : '') + '</span><span class="issue-state">' + chip(i.status) + (i.level && !DONE[i.status] ? '<span class="chip bad">' + icon('escalate') + (i.level === 2 ? 'Administrators' : 'Supervisors') + '</span>' : '') + '</span></button></li>';
  }
  function issueList() {
    var o = S.iss, q = o.q.trim(), all = S.data.issues.filter(function (i) { return !q || matches(i, q); }), t = TABS.filter(function (x) { return x[0] === o.tab; })[0], rows = all.filter(t[2]);
    rows.sort(function (a, b) { return b.level - a.level || isOver(b) - isOver(a) || (b.priority === 'High') - (a.priority === 'High') || (a.due || '9') .localeCompare(b.due || '9') || b.no - a.no; });
    var job = q && lookup(q), plans = q ? (S.data.teamPlans || S.data.myPlans || []).filter(function (p) { return p.status !== 'done' && (p.project + ' ' + p.machine).toLowerCase().indexOf(q.toLowerCase()) >= 0; }) : [];
    return (job ? '<section class="panel job"><strong>' + esc(job.code) + (job.name ? ', ' + esc(job.name) : '') + '</strong><dl class="facts">' + [['FG code', job.fg], ['Assembly', job.assembly], ['Year', job.year], ['Machine', job.machine]].filter(function (x) { return x[1]; }).map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl></section>' : '') +
      '<div class="issue-tabs" role="tablist">' + TABS.map(function (x) { var n = all.filter(x[2]).length; return '<button type="button" role="tab" id="it-' + x[0].replace(/\W/g, '') + '" aria-selected="' + (x === t) + '" data-act="issue-tab" data-id="' + x[0] + '"><b class="' + (n && (x[0] === 'escalated' || x[0] === 'over') ? 'hot' : '') + '">' + n + '</b>' + x[1] + '</button>'; }).join('') + '</div>' +
      '<section class="panel">' + (rows.length ? '<ul class="people issues">' + rows.map(issueRow).join('') + '</ul>' : empty(q ? 'Nothing here for "' + esc(q) + '"' : t[0] === 'done' ? 'Nothing resolved yet' : 'Nothing here', q ? 'Look in the other tabs, or raise a new one.' : t[0] === 'done' ? 'Closed issues stay here for 60 days and in your Google Sheet for good.' : 'Raise an issue when something stops or delays the work.')) + '</section>' +
      (plans.length ? '<section class="panel"><h2>Planned work here</h2><ul class="people">' + plans.slice(0, 10).map(function (p) { return '<li class="plain"><span class="grow"><strong>' + esc(p.task) + '</strong><small>' + esc(p.memberName) + ', ' + span(p.start, p.end) + '</small></span>' + chip(p.status) + '</li>'; }).join('') + '</ul></section>' : '');
  }
  function issuesView() {
    var o = S.iss, cur = o.mode && o.mode !== 'new' && o.mode !== 'edit' && findIn(S.data.issues, o.mode);
    if (o.mode === 'new' || o.mode === 'edit') return issueForm(o.seed || {});
    if (cur) return issuePage(cur); o.mode = '';
    return head('Issues', lead() ? 'Everything that stops or delays the work.' : 'Yours, and those with the ' + esc(S.data.me.department) + ' team.', '<div class="btn-row">' + (lead() ? '<button class="btn small ghost" type="button" data-act="issue-csv">Download</button>' : '') + '<button class="btn small" type="button" data-act="issue-new">Raise an issue</button></div>') +
      '<div class="issue-find with-scan"><input id="iss-q" type="search" data-issue-q value="' + esc(o.q) + '" placeholder="Project, machine, person or words" aria-label="Find issues"><button type="button" class="btn ghost" data-act="issue-scan">' + icon('scan') + 'Scan</button></div><div id="iss-list">' + issueList() + '</div>';
  }
  function known(k) { return (S.data.issues || []).map(function (i) { return i[k]; }).filter(function (x, n, a) { return x && a.indexOf(x) === n; }).slice(0, 50); }
  function dl(id, a) { return '<datalist id="' + id + '">' + a.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>'; }
  function proof(hint) { return '<div class="field"><span>Proof</span><div id="proof">' + proofList() + '</div><small>' + (hint || 'Up to 3 photos, PDF, Word, Excel or PowerPoint files of 5 MB each.') + '</small></div>'; }
  function proofList() {
    var f = S.iss.files; return (f.length ? '<ul class="files">' + f.map(function (x, n) { return '<li>' + (x.type === 'jpg' ? '<img src="data:image/jpeg;base64,' + x.data + '" alt="">' : icon('file')) + '<span class="grow">' + esc(x.name) + '</span><button type="button" class="icon-btn" data-act="proof-off" data-id="' + n + '" aria-label="Remove ' + esc(x.name) + '">' + icon('cross') + '</button></li>'; }).join('') + '</ul>' : '') +
      (f.length < F.MAX_FILES ? '<div class="btn-row"><label class="btn small ghost scan-file">' + icon('camera') + 'Take photo<input type="file" id="proof-cam" data-proof accept="image/*" capture="environment" aria-label="Take a photo as proof"></label><label class="btn small ghost scan-file">' + icon('file') + 'Choose file<input type="file" id="proof-file" data-proof multiple accept="image/*,' + F.FILE_TYPES.map(function (t) { return '.' + t; }).join(',') + '" aria-label="Choose files as proof"></label></div>' : '');
  }
  function addProof(files) {
    Array.prototype.slice.call(files, 0, F.MAX_FILES - S.iss.files.length).reduce(function (p, f) {
      return p.then(function () {
        var ext = (/\.([a-z]+)$/i.exec(f.name) || ['', ''])[1].toLowerCase(), photo = /^image\//.test(f.type);
        if (!photo && F.FILE_TYPES.indexOf(ext) < 0) throw { message: f.name + ' cannot be attached. Use a photo, PDF, Word, Excel or PowerPoint file.' };
        if (!photo && f.size > F.MAX_FILE * .74) throw { message: f.name + ' is too large. The limit is 5 MB.' };
        return (photo ? shrink(f) : new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result.split(',')[1]); }; r.onerror = function () { no({ message: f.name + ' could not be read.' }); }; r.readAsDataURL(f); })).then(function (data) {
          var base = f.name.replace(/\.[^.]*$/, '').slice(0, 80) || 'photo'; S.iss.files.push({ name: photo ? base + '.jpg' : base + '.' + ext, type: photo ? 'jpg' : ext, data: data });
        });
      });
    }, Promise.resolve()).catch(problem).then(function () { if ($('#proof')) $('#proof').innerHTML = proofList(); });
  }
  function sendFiles() { return S.iss.files.map(function (f) { return { name: f.name, data: f.data }; }); }
  // The project list first, then what this person used lately.
  function recentJobs() {
    var d = S.data, seen = {}; return '<datalist id="dl-job">' + (d.projects || []).slice(0, 500).map(function (r) { seen[r.code] = 1; return '<option value="' + esc(r.code) + '">' + esc([r.name, r.assembly, r.machine].filter(Boolean).join(', ')) + '</option>'; }).join('') +
      d.myHandovers.map(function (h) { return h.machine; }).filter(function (x) { return x && !seen[x] && (seen[x] = 1); }).slice(0, 8).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>';
  }
  // One box on the issue form: a code from the project list fills in the details below, any other number stays as typed.
  function issueJob(code, machine, row) {
    var more = $('#job-more'), set = function (k, v) { $('#f-' + k).value = v || ''; }; row = row || lookup(code) || lookup(machine);
    if (row || more.dataset.filled) ['fg', 'year', 'assembly'].forEach(function (k) { set(k, row && row[k]); });
    if (row || more.dataset.filled) { set('projectName', row && row.name); set('machine', row && row.machine); }
    if (machine && code && !(row && machine === row.assembly)) set('machine', machine);
    set('project', (row ? row.code : code || machine).slice(0, 60)); more.dataset.filled = row ? '1' : '';
    if (row || (code && machine)) more.open = true;
    return [$('#f-project').value, row ? row.name || row.assembly : machine].filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(', ');
  }
  function issueForm(i) {
    var d = S.data, edit = S.iss.mode === 'edit', v = Object.assign({ kind: 'Issue', priority: 'Normal', team: d.me.department, category: 'Other' }, i), teams = (d.settings.departments || []).concat(known('team')).filter(function (x, n, a) { return a.indexOf(x) === n; });
    var extra = (v.project && v.machine) || v.fg || v.projectName || v.year || v.assembly;
    return head(edit ? 'Change #' + v.no : 'Raise an issue', edit ? '' : 'Scan the machine or job first. It fills in the rest.') + '<form data-form="issue" class="issue-form"><section class="panel">' +
      scanField('Machine or job number', 'the machine or job', input('project', v.project || v.machine, 'maxlength="60" autocomplete="off" list="dl-job" placeholder="For example ETO-2451"'), 'project') + recentJobs() +
      '<details id="job-more"' + (extra ? ' open' : '') + '><summary>Machine, FG code, project name, year and assembly</summary><div class="two">' + field('Machine', input('machine', v.machine, 'maxlength="60" autocomplete="off"')) + field('FG code', input('fg', v.fg, 'maxlength="60"')) + field('Project name', input('projectName', v.projectName, 'maxlength="120"')) + field('Project year', input('year', v.year, 'maxlength="20"')) + field('Assembly', input('assembly', v.assembly, 'maxlength="120"')) + '</div></details></section>' +
      '<section class="panel"><div class="field"><span>What is it?</span>' + radios('kind', F.ISSUE_KINDS, v.kind) + '</div>' + field('What is the problem or pending work?', input('title', v.title, 'required maxlength="140" autocomplete="off" placeholder="For example: Base frame bracket missing"')) + field('Details', area('detail', v.detail, 'maxlength="2000"')) +
      '<div class="two">' + field('Type', select('category', F.ISSUE_TYPES, v.category)) + field('Target date', input('due', v.due, 'type="date"' + (edit ? '' : ' min="' + d.today + '"'))) + field('Team', input('team', v.team, 'required maxlength="60" list="dl-teams"')) +
      (lead() ? field('Responsible person', '<select id="f-ownerId" name="ownerId">' + opts(d.team.map(function (t) { return [t.member.id, t.member.name]; }), v.ownerId, 'Not assigned yet') + '</select>') : '') + field('Task grouping', input('grouping', v.grouping, 'maxlength="80" list="dl-gr"')) + field('Task group', input('taskGroup', v.taskGroup, 'maxlength="80" list="dl-tg"')) + '</div><div class="field"><span>Priority</span>' + radios('priority', F.PRIORITIES, v.priority) + '</div>' + (edit ? '' : proof()) +
      dl('dl-teams', teams) + dl('dl-gr', known('grouping')) + dl('dl-tg', known('taskGroup')) + '<div class="btn-row"><button class="btn" type="submit">' + (edit ? 'Save changes' : 'Raise it') + '</button><button class="btn ghost" type="button" data-act="issue-back">Cancel</button></div></section></form>';
  }
  var DID = { raised: 'raised this', note: 'added a note', changed: 'changed it', 'escalated-1': 'escalated to supervisors', 'escalated-2': 'escalated to administrators' };
  function issuePage(i) {
    var l = S.iss.log, closed = i.status === 'closed', part = myPart(i), next = (closed ? ['open'] : i.status === 'resolved' ? ['closed', 'open'] : ['open', 'started', 'waiting', 'resolved', 'closed']).filter(function (s) { return s !== 'closed' || lead() || i.raisedById === S.data.me.id; });
    var facts = [['Project', i.project], ['Project name', i.projectName], ['FG code', i.fg], ['Assembly', i.assembly], ['Year', i.year], ['Machine', i.machine], ['Type', i.category], ['Team', i.team], ['Responsible', i.ownerName || 'Not assigned yet'], ['Task grouping', i.grouping], ['Task group', i.taskGroup], ['Target date', i.due && day(i.due, 'year')], ['Resolved', i.resolvedAt && when(i.resolvedAt)], ['Closed', i.closedAt && when(i.closedAt)]];
    return '<button class="link-btn" type="button" data-act="issue-back">' + icon('back') + 'All issues</button>' + head(esc(i.title), '#' + i.no + ', ' + i.kind.toLowerCase() + ' raised by ' + esc(i.raisedBy) + ', ' + when(i.raisedAt), part && !closed ? '<button class="btn small ghost" type="button" data-act="issue-edit">Change details</button>' : '') +
      '<div class="cols wide-left"><div><section class="panel"><p class="states">' + chip(i.status) + (i.level ? '<span class="chip bad">' + icon('escalate') + 'Escalated to ' + (i.level === 2 ? 'administrators' : 'supervisors') + '</span>' : '') + (isOver(i) ? '<span class="chip warn">' + icon('warn') + 'Past the target date</span>' : '') + (i.priority === 'High' ? '<span class="chip warn">' + icon('warn') + 'High priority</span>' : '') + '</p>' + (i.detail ? '<p class="pre">' + esc(i.detail) + '</p>' : '') + '<dl class="facts">' + facts.filter(function (x) { return x[1]; }).map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl></section>' +
      '<form class="panel" data-form="issue-update"><h2>' + (closed ? 'Open it again' : 'Update') + '</h2>' + (part ? '<div class="field"><span>Status</span><div class="segs" role="radiogroup">' + (closed ? '' : '<label><input type="radio" name="status" id="is-same" value="" checked><span>No change</span></label>') + next.filter(function (s) { return s !== i.status; }).map(function (s) { return '<label><input type="radio" name="status" id="is-' + s + '" value="' + s + '"' + (closed ? ' checked' : '') + '><span>' + (s === 'open' && DONE[i.status] ? 'Open again' : ST[s][0]) + '</span></label>'; }).join('') + '</div></div>' : '') + field('Note', area('note', '', 'maxlength="1000"'), 'Needed when it is waiting, resolved or opened again.') + proof() +
      '<div class="btn-row"><button class="btn" type="submit">Save update</button>' + (part && !DONE[i.status] && i.level < 2 ? '<button class="btn danger" type="button" data-act="issue-escalate">' + icon('escalate') + 'Escalate to ' + (lead() || i.level ? 'administrators' : 'supervisors') + '</button>' : '') + '</div></form></div>' +
      '<section class="panel"><h2>History</h2>' + (l && l.id === i.id ? '<ol class="trail">' + l.rows.slice().reverse().map(function (x) { return '<li><strong>' + esc(x.actor) + '</strong> ' + (x.action === 'status' ? 'set it to ' + ST[x.status][0].toLowerCase() : DID[x.action] || '') + '<small>' + when(x.at) + '</small>' + (x.note ? '<p class="pre">' + esc(x.note) + '</p>' : '') + (x.files.length ? '<div class="proofs">' + x.files.map(function (f) { return f.type === 'image/jpeg' ? photo(f.key, f.name) : '<button type="button" class="btn small ghost" data-act="proof-get" data-id="' + esc(f.key) + '" data-name="' + esc(f.name) + '">' + icon('file') + esc(f.name) + '</button>'; }).join('') + '</div>' : '') + '</li>'; }).join('') + '</ol>' : '<p class="quiet-text">Loading…</p>') + '</section></div>';
  }
  function openIssue(id) {
    S.iss.mode = id; S.iss.files = []; if (!S.iss.log || S.iss.log.id !== id) S.iss.log = null; if (S.route !== 'issues') location.hash = 'issues'; render(); scrollTo(0, 0); return loadLog();
  }
  function loadLog() { var id = S.iss.mode; return api('issue-log', { id: id }).then(function (rows) { if (S.iss.mode !== id) return; S.iss.log = { id: id, rows: rows }; var n = $('#f-note'), v = n && n.value; render(); if (v) $('#f-note').value = v; }).catch(problem); }
  // A note on a checksheet or work update can become an issue once.
  function raiseButton(source) {
    if (!S.data.issues || !findSource(source)) return ''; var i = S.data.issues.filter(function (x) { return x.source === source; })[0];
    return i ? '<button class="link-btn" type="button" data-act="issue-open" data-id="' + esc(i.id) + '">Open issue #' + i.no + '</button>' : '<button class="link-btn" type="button" data-act="issue-from" data-id="' + esc(source) + '">Raise as an issue</button>';
  }
  function findSource(source) {
    var d = S.data, by = function (list) { return (list || []).filter(function (x) { return x && x.id === source.replace(/^work:/, ''); })[0]; };
    return /^work:/.test(source) ? by(d.myWork) : by(d.myHandovers) || by(d.pendingHandovers) || by([].concat.apply([], (d.team || []).map(function (t) { return t.handovers; }))) || by(S.rep && S.rep.data && S.rep.data.handovers) || by(S.rep && S.rep.handovers);
  }
  function seedFrom(source) {
    var h = findSource(source), s, job;
    if (/^work:/.test(source)) s = { kind: 'Pending work', title: h.blockers.split('\n')[0].slice(0, 140), detail: h.blockers, project: h.project, machine: h.machine };
    else s = { title: (h.abnormality + ' at ' + h.station).slice(0, 140), detail: h.remarks, machine: h.machine, team: h.department, category: { 'Safety hazard': 'Safety', 'Oil or coolant leak': 'Machine fault', 'Missing tool': 'Tooling', 'Machine fault': 'Machine fault' }[h.abnormality] || 'Other' };
    s.source = source; job = lookup(s.project || s.machine);
    if (job) { if (job.name || job.fg) { if (s.machine === s.project || s.machine.toLowerCase() === job.code.toLowerCase()) s.machine = job.machine; s.project = job.code; } s.fg = job.fg; s.projectName = job.name; s.year = job.year; s.assembly = job.assembly; }
    return s;
  }

  /* ---------- project list ---------- */
  var COLS = [['code', 'ID or code', /^(id|qr|code|projectid|projectno|projectnumber|idqr)/], ['fg', 'FG code', /^fg/], ['name', 'Project name', /^(projectname|name|project$|description)/], ['year', 'Year', /year/], ['assembly', 'Assembly', /^assembly/], ['machine', 'Machine', /^machine/]];
  function parseProjects(t) {
    var rows = t.replace(/\r/g, '').split('\n').filter(function (l) { return l.trim(); }).map(function (l) { return l.split(l.indexOf('\t') >= 0 ? '\t' : ',').map(function (c) { return c.trim().replace(/^"(.*)"$/, '$1'); }); }); if (!rows.length) return [];
    var heads = rows[0].map(function (c) { c = c.toLowerCase().replace(/[^a-z]/g, ''); var m = COLS.filter(function (x) { return x[2].test(c); })[0]; return m ? m[0] : ''; }), titled = heads.filter(Boolean).length >= 2 && !rows[0].some(function (c) { return /\d/.test(c); });
    var order = titled ? heads : COLS.map(function (c) { return c[0]; }), hasCode = order.indexOf('code') >= 0;
    var out = rows.slice(titled ? 1 : 0).map(function (r) { var o = {}; order.forEach(function (k, i) { if (k && !o[k]) o[k] = r[i] || ''; }); return o; });
    // Without an ID column the FG code is the code. Several assemblies of one FG code each get their own.
    if (!hasCode || out.every(function (o) { return !o.code; })) { var n = {}; out.forEach(function (o) { n[o.fg] = (n[o.fg] || 0) + 1; }); out.forEach(function (o) { o.code = ((o.fg || o.machine || '') + (o.fg && n[o.fg] > 1 && o.assembly ? '/' + o.assembly : '')).slice(0, 60); }); }
    return out;
  }
  function jobsShown() { var q = S.jobQ.toLowerCase(); return S.data.projects.filter(function (r) { return !q || COLS.some(function (c) { return r[c[0]].toLowerCase().indexOf(q) >= 0; }); }); }
  function jobRows() {
    var r = jobsShown(); return r.length ? '<div class="scroll"><table class="jobs"><thead><tr>' + COLS.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' + r.slice(0, 200).map(function (x) { return '<tr>' + COLS.map(function (c, n) { return '<td>' + (n ? esc(x[c[0]]) : '<button type="button" class="link-btn" data-act="job-edit" data-id="' + esc(x.id) + '">' + esc(x.code) + '</button>') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' + (r.length > 200 ? '<p class="quiet-text">Showing 200 of ' + r.length + '. Search to see others.</p>' : '') : empty(S.jobQ ? 'No match' : 'The list is empty', S.jobQ ? 'Try another word.' : 'Paste it from Excel above, or add one row.');
  }
  function projectsView() {
    return head('Project list', 'What a scanned code stands for. One scan then fills in every field.', '<div class="btn-row"><button class="btn small ghost" type="button" data-act="job-labels">Print QR labels</button><button class="btn small" type="button" data-act="job-edit">Add one</button></div>') + '<form class="panel" data-form="projects"><h2>Paste from Excel</h2>' + field('Rows', area('paste', '', 'data-paste placeholder="ID(QR)&#9;FG_CODE&#9;PROJECT_NAME&#9;PROJECT_YEAR&#9;ASSEMBLY&#9;MACHINE"'), 'Copy the cells with their headings. Columns are matched by heading, in any order. A code already in the list is updated.') + '<div class="btn-row"><button class="btn" type="submit">Add to the list</button><span id="paste-count" class="quiet-text"></span></div></form>' +
      '<section class="panel"><div class="panel-head"><h2>' + plural(S.data.projects.length, 'row') + '</h2><input id="job-q" type="search" data-job-q value="' + esc(S.jobQ) + '" placeholder="Find" aria-label="Find in the project list"></div><div id="job-rows">' + jobRows() + '</div></section>';
  }
  function jobForm(r) {
    dialog(r.id ? esc(r.code) : 'Add to the project list', '<form class="dlg-body" data-form="job" data-id="' + esc(r.id || '') + '"><div class="two">' + COLS.map(function (c) { return field(c[1], '<input id="j-' + c[0] + '" name="' + c[0] + '" value="' + esc(r[c[0]]) + '" maxlength="' + ({ name: 120, assembly: 120, year: 20 }[c[0]] || 60) + '"' + (c[0] === 'code' ? ' required' : '') + '>'); }).join('') + '</div><div class="btn-row"><button class="btn" type="submit">Save</button>' + (r.id ? '<button class="btn danger" type="button" data-act="job-remove" data-id="' + esc(r.id) + '">Remove</button>' : '') + '</div></form>');
  }

  /* ---------- work plan ---------- */
  function active(p, d) { return p.start <= d && (p.end >= d || p.status !== 'done') && (p.status !== 'done' || F.istDate(Date.parse(p.updatedAt)) === d || p.end >= d); }
  function late(p) { return p.status !== 'done' && p.end < S.data.today; }
  function planCard(p, act) {
    return '<li><button type="button" data-act="' + act + '" data-id="' + esc(p.id) + '"><span class="grow"><strong>' + esc(p.task) + '</strong><small>' + [p.project, p.machine].filter(Boolean).map(esc).join(', ') + (p.project || p.machine ? '. ' : '') + span(p.start, p.end) + (p.priority === 'High' ? '. <b class="late">High priority</b>' : '') + (late(p) ? '. <b class="late">Overdue</b>' : '') + '</small>' + (p.note ? '<small>' + esc(p.note) + '</small>' : '') + '</span>' + chip(p.status, p.status === 'started' ? 'In progress, ' + p.progress + '%' : '') + '</button></li>';
  }
  function requestNote() { return asks().length ? '<section class="note">' + icon('team') + '<div><strong>' + plural(asks().length, 'person').replace('persons', 'people') + ' asked for access</strong><p>' + esc(asks().map(function (r) { return r.name; }).slice(0, 4).join(', ')) + '</p></div><a class="btn small" href="#team">Open team access</a></section>' : ''; }
  function planToday() {
    var d = S.data, mine = (d.myPlans || []).filter(function (p) { return active(p, d.today); });
    return mine.length ? '<section class="panel"><div class="panel-head"><h2>Your planned work</h2><a href="#plan">Work plan</a></div><ul class="people">' + mine.map(function (p) { return planCard(p, 'plan-update'); }).join('') + '</ul></section>' : '';
  }
  function planView() {
    var d = S.data, team = lead(), week = F.periodOf('week', S.planWeek || d.today, '9999-12-31'), days = F.dateRange(week.start, week.end);
    var mine = d.myPlans.filter(function (p) { return p.status !== 'done' || p.end >= F.addDays(d.today, -14); }), order = ['blocked', 'started', 'planned', 'done'];
    mine.sort(function (a, b) { return order.indexOf(a.status) - order.indexOf(b.status) || (a.end < b.end ? -1 : 1); });
    var own = '<section class="panel"><h2>' + (team ? 'Assigned to you' : 'Your tasks') + '</h2>' + (mine.length ? '<ul class="people">' + mine.map(function (p) { return planCard(p, 'plan-update'); }).join('') + '</ul>' : empty('No work is planned for you', team ? 'Tasks assigned to you will appear here.' : 'Your supervisor will add tasks here.')) + '</section>';
    if (!team) return head('Work plan', 'Tap a task to update it.') + own;
    var members = d.team.map(function (t) { return t.member; }), depts = members.map(function (m) { return m.department; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).sort();
    var shown = members.filter(function (m) { return !S.planDept || m.department === S.planDept; }), inWeek = d.teamPlans.filter(function (p) { return p.start <= week.end && p.end >= week.start; });
    var overdue = d.teamPlans.filter(late).length, none = shown.filter(function (m) { return !inWeek.some(function (p) { return p.memberId === m.id; }); }).length;
    var rows = shown.map(function (m) {
      var ps = inWeek.filter(function (p) { return p.memberId === m.id; }), off = d.upcomingLeaves.filter(function (l) { return l.memberId === m.id && l.start <= week.end && l.end >= week.start; });
      var place = function (r) { var a = Math.max(0, days.indexOf(r.start)), b = days.indexOf(r.end); return 'grid-column:' + (a + 1) + '/' + ((b < 0 ? 6 : b) + 2); };
      return '<div class="plan-row"><div class="plan-who"><strong>' + esc(m.name) + '</strong><small>' + esc(m.station) + '</small><button class="link-btn" type="button" data-act="plan-add" data-id="' + esc(m.id) + '" aria-label="Add work for ' + esc(m.name) + '">Add work</button></div><div class="plan-days">' +
        off.map(function (l) { return '<div class="task away" style="' + place(l) + '">On leave<small>' + span(l.start, l.end) + '</small></div>'; }).join('') +
        ps.map(function (p) { return '<button type="button" class="task ' + (late(p) ? 'warn' : ST[p.status][1]) + '" style="' + place(p) + '" data-act="plan-edit" data-id="' + esc(p.id) + '"><strong>' + esc(p.task) + '</strong><small>' + span(p.start, p.end) + '</small>' + chip(late(p) ? 'missed' : p.status, late(p) ? 'Overdue' : p.status === 'started' ? p.progress + '%' : '') + (p.priority === 'High' ? '<small class="late">High priority</small>' : '') + '</button>'; }).join('') + (ps.length || off.length ? '' : '<span class="quiet-text nothing">No work planned</span>') + '</div></div>';
    }).join('');
    return head('Work plan', none ? plural(none, 'person').replace('persons', 'people') + ' without work this week' + (overdue ? ', ' + plural(overdue, 'task') + ' overdue' : '') : overdue ? plural(overdue, 'task') + ' overdue' : 'Everyone has work this week', '<button class="btn small" type="button" data-act="plan-add">Add work</button>') +
      '<div class="filters"><div class="stepper"><button type="button" class="icon-btn" id="plan-prev" data-act="plan-move" data-id="-7" aria-label="Earlier week">' + icon('back') + '</button><strong>' + day(week.start) + ' to ' + day(week.end) + '</strong><button type="button" class="icon-btn" id="plan-next" data-act="plan-move" data-id="7" aria-label="Later week">' + icon('next') + '</button></div><select id="plan-dept" aria-label="Department" data-change="plan-dept">' + opts(depts, S.planDept, 'All departments') + '</select></div>' +
      '<section class="panel plan"><div class="plan-row plan-head" aria-hidden="true"><div></div><div class="plan-days">' + days.map(function (x) { return '<span' + (x === d.today ? ' class="now"' : '') + '>' + DAY[F.weekday(x)] + ' ' + Number(x.slice(8)) + '</span>'; }).join('') + '</div></div>' + rows + '</section>' + own;
  }
  function planForm(p, who) {
    var d = S.data, start = S.planWeek && S.planWeek > d.today ? F.periodOf('week', S.planWeek, '9999-12-31').start : d.today, isNew = !p; p = p || { task: '', project: '', machine: '', priority: 'Normal', start: start, end: start };
    dialog(isNew ? 'Add work' : 'Work for ' + esc(p.memberName), '<form class="dlg-body" data-form="plan" data-id="' + esc(p.id || '') + '">' + (isNew ? '<fieldset class="field"><legend>Who is it for?</legend><button class="link-btn" type="button" data-act="plan-all">Select everyone</button><div class="pick">' + d.team.map(function (t) { return '<label class="agree"><input type="checkbox" data-who="' + esc(t.member.id) + '"' + (t.member.id === who ? ' checked' : '') + '><span>' + esc(t.member.name) + '<small>' + esc(t.member.station) + '</small></span></label>'; }).join('') + '</div></fieldset>' : '<p>' + chip(p.status, p.status === 'started' ? 'In progress, ' + p.progress + '%' : '') + (p.note ? ' ' + esc(p.note) : '') + '</p>') +
      field('Work to do', area('task', p.task, 'required maxlength="500"')) + '<div class="two">' + scanField('Project number', 'the project', input('project', p.project, 'maxlength="60" list="dl-projects" placeholder="ETO-2451"'), 'project') + scanField('Machine or subassembly', 'the machine', input('machine', p.machine, 'maxlength="60"'), 'machine') + field('First day', input('start', p.start, 'type="date" required')) + field('Last day', input('end', p.end, 'type="date" required')) + '</div><div class="field"><span>Priority</span>' + radios('priority', F.PRIORITIES, p.priority) + '</div><div class="btn-row"><button class="btn" type="submit">' + (isNew ? 'Add work' : 'Save changes') + '</button>' + (isNew ? '' : '<button class="btn ghost" type="button" data-act="plan-update" data-id="' + esc(p.id) + '">Update progress</button><button class="btn danger" type="button" data-act="plan-remove" data-id="' + esc(p.id) + '">Remove</button>') + '</div></form>');
  }
  function planProgress(p) {
    dialog(esc(p.task), '<form class="dlg-body" data-form="plan-status" data-id="' + esc(p.id) + '"><p class="quiet-text">' + [p.project, p.machine, span(p.start, p.end)].filter(Boolean).map(esc).join(', ') + '. Planned by ' + esc(p.createdBy) + '.</p><div class="field gap-top"><span>Status</span><div class="segs" role="radiogroup">' + F.PLAN_STATUS.map(function (s) { return '<label><input type="radio" name="status" id="ps-' + s + '" value="' + s + '"' + (s === p.status ? ' checked' : '') + '><span>' + ST[s][0] + '</span></label>'; }).join('') + '</div></div><label class="field"><span>Progress <output id="prog-out">' + p.progress + '%</output></span><input type="range" id="f-progress" name="progress" min="0" max="100" step="5" value="' + p.progress + '"></label>' + field('Note', area('note', p.note, 'maxlength="500"'), 'Needed if the work is blocked.') + '<button class="btn" type="submit">Save progress</button></form>');
  }

  /* ---------- work and leave ---------- */
  function workView() {
    var d = S.data, today = d.myWork[0] && d.myWork[0].date === d.today ? d.myWork[0] : null, last = d.myWork[0] || {}, jobs = (d.myPlans || []).filter(function (p) { return active(p, d.today); }), w = today || (jobs.length ? { status: 'On duty', project: jobs[0].project, machine: jobs[0].machine, planned: jobs.map(function (p) { return p.task; }).join('\n'), progress: jobs[0].progress } : { status: 'On duty', project: last.project, machine: last.machine, planned: last.next, progress: 0 });
    return head('Work update', day(d.today, true) + (today ? '. Last saved ' + when(today.updatedAt) : '')) + '<form data-form="work"><section class="panel"><div class="field"><span>Where are you today?</span>' + radios('status', F.WORK_STATUS, w.status) + '</div><div class="two">' + scanField('Project number', 'the project', input('project', w.project, 'maxlength="60" list="dl-projects" placeholder="ETO-2451"'), 'project') + scanField('Machine or subassembly', 'the machine', input('machine', w.machine, 'maxlength="60"'), 'machine') + '</div>' +
      field('Planned today', area('planned', w.planned, 'maxlength="1500"'), !today && jobs.length ? 'Filled in from your work plan.' : !today && last.next ? 'Filled in from your last "next activity".' : '') + field('Completed', area('completed', w.completed, 'maxlength="1500"')) +
      '<label class="field"><span>Progress <output id="prog-out">' + Number(w.progress) + '%</output></span><input type="range" id="f-progress" name="progress" min="0" max="100" step="5" value="' + Number(w.progress) + '"></label></section><section class="panel">' +
      field('Blockers or support needed', area('blockers', w.blockers, 'maxlength="1000" placeholder="Material, engineering, quality, maintenance"')) + field('Next activity', area('next', w.next, 'maxlength="1000"')) + '<button class="btn" type="submit">' + (today ? 'Save changes' : 'Save work update') + '</button></section></form>';
  }
  function leaveCard(l, side) { return '<article class="row-card"><div class="grow"><strong>' + esc(l.type) + ', ' + span(l.start, l.end) + '</strong><p>' + (l.duration === 'Full day' ? '' : esc(l.duration) + '. ') + esc(l.reason) + '</p>' + (l.backupName ? '<p>Covered by ' + esc(l.backupName) + '</p>' : '') + (l.reviewNote ? '<p>' + esc(l.reviewerName) + ': ' + esc(l.reviewNote) + '</p>' : '') + '</div>' + chip(l.status, l.status === 'pending' ? 'Waiting for decision' : l.status === 'rejected' ? 'Rejected' : '') + (side || '') + '</article>'; }
  function leaveView() {
    var d = S.data, t = d.today;
    return head('Leave', 'Your supervisor decides each request.') + '<div class="cols"><form class="panel" data-form="leave"><h2>Request leave</h2>' + field('Type', select('type', F.LEAVE_TYPES, 'Casual')) + '<div class="field"><span>Duration</span>' + radios('duration', F.DURATIONS, 'Full day') + '</div><div class="two">' + field('First day', input('start', t, 'type="date" min="' + F.addDays(t, -30) + '" required')) + field('Last day', input('end', t, 'type="date" min="' + F.addDays(t, -30) + '" required')) + '</div>' + field('Reason', area('reason', '', 'maxlength="500" required')) + '<button class="btn" type="submit">Send request</button></form><section class="panel"><h2>Your requests</h2>' + (d.myLeaves.map(function (l) { return leaveCard(l, l.status === 'pending' ? '<button class="link-btn" type="button" data-act="cancel-leave" data-id="' + esc(l.id) + '">Cancel request</button>' : ''); }).join('') || empty('No leave requests yet', 'Requests you send will appear here with the decision.')) + '</section></div>';
  }

  /* ---------- history ---------- */
  function sheetCard(h, actions, showName) {
    return '<article class="sheet"><div class="sheet-head"><div><strong>' + (showName ? esc(h.memberName) : esc(h.station)) + '</strong><small>' + (showName ? esc(h.station) + ', ' : '') + day(h.date, true) + ', shift ' + esc(h.shift) + '</small></div>' + chip(h.status) + '</div><div class="shots">' + photo(h.posterKey, 'Laminated poster') + photo(h.stationKey, 'Workstation') + '</div><dl class="facts"><div><dt>Machine or job</dt><dd>' + esc(h.machine) + '</dd></div><div><dt>Submitted</dt><dd>' + when(h.submittedAt) + (h.onTime ? '' : ' <b class="late">Late</b>') + '</dd></div>' + (h.attempts > 1 ? '<div><dt>Attempt</dt><dd>' + h.attempts + '</dd></div>' : '') + '</dl>' + greenLine(h) + (h.abnormality ? '<p class="blocker">' + icon('warn') + '<span><strong>' + esc(h.abnormality) + '.</strong> ' + esc(h.remarks) + '</span></p>' + raiseButton(h.id) : h.remarks ? '<p>' + esc(h.remarks) + '</p>' : '') + (h.reviewedAt ? '<p class="quiet-text">' + esc(h.reviewerName) + ', ' + when(h.reviewedAt) + (h.reviewNote ? ': ' + esc(h.reviewNote) : '') + '</p>' : '') + (actions || '') + '</article>';
  }
  function workCard(w) { return '<article class="row-card"><div class="grow"><strong>' + day(w.date, true) + (w.project ? ', ' + esc(w.project) : '') + '</strong><p>' + esc(w.status) + (w.machine ? ', ' + esc(w.machine) : '') + '</p>' + meter(w.progress) + (w.planned ? '<p>Planned: ' + esc(w.planned) + '</p>' : '') + (w.completed ? '<p>Completed: ' + esc(w.completed) + '</p>' : '') + (w.blockers ? '<p class="blocker">' + icon('warn') + esc(w.blockers) + '</p>' : '') + '</div></article>'; }
  function historyView() {
    var d = S.data, tab = S.historyTab, tabs = [['handovers', 'Checksheets', d.myHandovers.length], ['work', 'Work updates', d.myWork.length], ['leave', 'Leave', d.myLeaves.length]];
    var body = tab === 'handovers' ? d.myHandovers.map(function (h) { return sheetCard(h, h.status === 'rejected' && h.date >= F.addDays(d.today, -F.RESUBMIT_DAYS) ? '<button class="btn small" type="button" data-act="fix" data-id="' + esc(h.id) + '">Correct it</button>' : ''); }).join('') : tab === 'work' ? d.myWork.map(workCard).join('') : d.myLeaves.map(function (l) { return leaveCard(l); }).join('');
    return head('History', 'Your own records, newest first.') + '<div class="pills">' + tabs.map(function (t) { return '<button type="button" id="h-' + t[0] + '" data-act="history" data-id="' + t[0] + '" aria-pressed="' + (t[0] === tab) + '">' + t[1] + ' <small>' + t[2] + '</small></button>'; }).join('') + '</div><div class="' + (tab === 'handovers' ? 'sheets' : 'stack') + '">' + (body || empty('Nothing here yet', 'Your records will appear after you save the first one.')) + '</div>';
  }

  /* ---------- review ---------- */
  function mayReview(id) { return id !== S.data.me.id || (isAdmin() && !S.data.settings.independentReview); }
  function reviewView() {
    var d = S.data, own = '<p class="quiet-text">This is your own record. Someone else must review it.</p>';
    var sheets = d.pendingHandovers.map(function (h) { return sheetCard(h, mayReview(h.memberId) ? '<div class="btn-row"><button class="btn" type="button" data-act="approve" data-id="' + esc(h.id) + '">Approve</button><button class="btn danger" type="button" data-act="reject" data-id="' + esc(h.id) + '">Send back</button></div>' : own, true); }).join('');
    var leaves = d.pendingLeaves.map(function (l) { return leaveCard(Object.assign({}, l, { type: l.memberName + ', ' + l.type }), mayReview(l.memberId) ? '<div class="btn-row"><button class="btn small" type="button" data-act="leave-decide" data-id="' + esc(l.id) + '">Decide</button></div>' : own); }).join('');
    return head('Review', 'Oldest first.') + (leaves ? '<section class="panel"><h2>Leave requests</h2>' + leaves + '</section>' : '') + '<h2 class="gap">Checksheets</h2><div class="sheets">' + (sheets || empty('No checksheets are waiting', 'New submissions appear here as soon as they are sent.')) + '</div>' + (d.upcomingLeaves.length ? '<section class="panel"><h2>Approved leave</h2>' + d.upcomingLeaves.map(function (l) { return leaveCard(Object.assign({}, l, { type: l.memberName })); }).join('') + '</section>' : '');
  }

  /* ---------- reports ---------- */
  function loadReport() {
    var o = S.repOpt, d = S.data; o.anchor = o.anchor || d.today; o.workdays = o.workdays || d.settings.workdays; var p = F.periodOf(o.kind, o.anchor, d.today), key = [p.start, p.end, o.workdays].join();
    S.repKey = key;
    api('report', { start: p.start, end: p.end, workdays: o.workdays }).then(function (r) { if (S.repKey !== key) return; S.rep = r; if (S.route === 'reports') render(); }).catch(function (e) { problem(e); if (S.repKey === key && $('#rep')) $('#rep').innerHTML = empty('The report did not load', 'Check the connection.', '<button class="btn small" type="button" data-act="reload-report">Load again</button>'); });
  }
  function filtered() {
    var o = S.repOpt, r = S.rep, ms = r.members.filter(function (m) { return (!o.dept || m.department === o.dept) && (!o.who || m.id === o.who); }), ids = {}; ms.forEach(function (m) { ids[m.id] = m; });
    return { members: ms, ids: ids, days: r.days.filter(function (d) { return ids[d.memberId]; }), handovers: r.handovers.filter(function (h) { return ids[h.memberId]; }), work: r.work.filter(function (w) { return ids[w.memberId]; }) };
  }
  function pct(v) { return v == null ? 'n/a' : v + '%'; }
  function reportsView() {
    var o = S.repOpt, d = S.data, p = F.periodOf(o.kind, o.anchor || d.today, d.today), r = S.rep, depts = r ? r.members.map(function (m) { return m.department; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).sort() : [];
    var bar = '<div class="filters"><div class="segs" role="radiogroup" aria-label="Period">' + [['week', 'Weekly'], ['month', 'Monthly']].map(function (k) { return '<label><input type="radio" name="kind" id="k-' + k[0] + '" value="' + k[0] + '" data-change="rep-kind"' + (o.kind === k[0] ? ' checked' : '') + '><span>' + k[1] + '</span></label>'; }).join('') + '</div><div class="stepper"><button type="button" class="icon-btn" id="rep-prev" data-act="rep-move" data-id="-1" aria-label="Earlier period">' + icon('back') + '</button><strong>' + (o.kind === 'month' ? MON[Number(p.start.slice(5, 7)) - 1] + ' ' + p.start.slice(0, 4) : day(p.start) + ' to ' + day(p.fullEnd)) + '</strong><button type="button" class="icon-btn" id="rep-next" data-act="rep-move" data-id="1" aria-label="Later period"' + (p.fullEnd >= d.today ? ' disabled' : '') + '>' + icon('next') + '</button></div>' +
      '<select id="rep-days" aria-label="Working week" data-change="rep-days">' + opts([['mon-sat', 'Monday to Saturday'], ['mon-fri', 'Monday to Friday'], ['all', 'All days']], o.workdays || d.settings.workdays) + '</select><select id="rep-dept" aria-label="Department" data-change="rep-dept">' + opts(depts, o.dept, 'All departments') + '</select><select id="rep-who" aria-label="Employee" data-change="rep-who">' + opts(r ? r.members.filter(function (m) { return !o.dept || m.department === o.dept; }).map(function (m) { return [m.id, m.name]; }) : [], o.who, 'All employees') + '</select></div>';
    return head('Reports', 'Compliance by employee and day.', r ? '<button class="btn small" type="button" data-act="export">Export</button>' : '') + bar + '<div id="rep">' + (r ? reportBody() : '<div class="panel skeleton"></div><div class="panel skeleton"></div>') + '</div>';
  }
  function reportBody() {
    var o = S.repOpt, f = filtered(), t = F.summarize(f.days), dates = F.dateRange(S.rep.start, S.rep.end), by = {}; f.days.forEach(function (d) { by[d.memberId + d.date] = d; });
    if (!f.members.length) return empty('No one matches these filters', 'Choose another department or employee.');
    var parts = [['approved', t.approved], ['submitted', t.submitted], ['rejected', t.rejected], ['missed', t.missed]];
    var trend = dates.map(function (dt) { var s = F.summarize(f.days.filter(function (d) { return d.date === dt; })); return { date: dt, due: s.due, done: s.approved + s.submitted, compliance: s.compliance }; });
    var ab = {}; f.handovers.forEach(function (h) { if (h.abnormality) ab[h.abnormality] = (ab[h.abnormality] || 0) + 1; }); var abl = Object.keys(ab).sort(function (a, b) { return ab[b] - ab[a]; }), max = abl.length ? ab[abl[0]] : 1;
    var out = '<section class="panel score"><div class="score-big"><strong>' + pct(t.compliance) + '</strong><span>compliance, ' + (t.approved + t.submitted) + ' of ' + t.due + ' due employee-days</span></div><div class="grow">' + (t.due ? '<div class="split">' + parts.map(function (x) { return x[1] ? '<i class="' + ST[x[0]][1] + '" style="flex:' + x[1] + '" data-tip="' + ST[x[0]][0] + ': ' + x[1] + '" tabindex="0"></i>' : ''; }).join('') + '</div>' : '') + '<ul class="legend">' + parts.map(function (x) { return '<li><i class="' + ST[x[0]][1] + '"></i>' + ST[x[0]][0] + ' <b>' + x[1] + '</b></li>'; }).join('') + '</ul><p class="quiet-text">' + t.onTime + ' submitted on time. ' + plural(t.leave, 'leave day') + ', ' + plural(t.off, 'weekly-off day') + '. ' + plural(t.sheets, 'checksheet') + ' in total, ' + t.extra + ' extra.</p></div></section>';
    out += '<div class="cols wide-left"><section class="panel"><h2>Compliance by day</h2>' + columns(trend) + '</section><section class="panel"><h2>Abnormalities reported</h2>' + (abl.length ? '<div class="hbars">' + abl.map(function (k) { return '<div><span>' + esc(k) + '</span><i style="width:' + ab[k] / max * 100 + '%"></i><b>' + ab[k] + '</b></div>'; }).join('') + '</div>' : '<p class="quiet-text">None in this period.</p>') + '</section></div>';
    out += '<section class="panel"><h2>5S board</h2><div class="scroll"><table class="board"><thead><tr><th class="name">Employee</th>' + dates.map(function (x) { return '<th>' + DAY[F.weekday(x)][0] + '<br>' + Number(x.slice(8)) + '</th>'; }).join('') + '<th>Due</th><th>Missed</th><th>Compliance</th></tr></thead><tbody>' + f.members.map(function (m) {
      var ds = dates.map(function (x) { return by[m.id + x]; }), s = F.summarize(ds);
      return '<tr><th class="name" scope="row"><button type="button" data-act="rep-person" data-id="' + esc(m.id) + '">' + esc(m.name) + '</button><small>' + esc(m.department) + ', ' + esc(m.station) + (m.active ? '' : ', disabled') + '</small></th>' + ds.map(function (d) { return '<td>' + cell(d) + '</td>'; }).join('') + '<td>' + s.due + '</td><td>' + s.missed + '</td><td><strong>' + pct(s.compliance) + '</strong></td></tr>'; }).join('') + '</tbody></table></div></section>';
    var det = detail(f, o.status);
    out += '<section class="panel"><div class="panel-head"><h2>Daily detail</h2><select id="rep-status" aria-label="Status" data-change="rep-status">' + opts(['approved', 'submitted', 'rejected', 'missed', 'pending', 'leave', 'off'].map(function (k) { return [k, ST[k][0]]; }), o.status, 'Every status') + '</select></div>' + (det.length ? '<ul class="people">' + det.slice(0, o.shown).map(function (x) { return '<li><button type="button" data-act="day" data-id="' + esc(x.day.memberId + '|' + x.day.date) + '"><span class="date-block"><b>' + Number(x.day.date.slice(8)) + '</b>' + MON[x.day.date.slice(5, 7) - 1] + '</span><span class="grow"><strong>' + esc(x.member.name) + '</strong><small>' + (x.sheets.length ? x.sheets.map(function (h) { return esc(h.station) + ', ' + clock(F.istTime(Date.parse(h.submittedAt))) + (h.onTime ? '' : ', late'); }).join('; ') : esc(x.member.station)) + '</small></span>' + chip(x.day.status) + '</button></li>'; }).join('') + '</ul>' + (det.length > o.shown ? '<button class="link-btn" type="button" data-act="rep-more">Show more (' + (det.length - o.shown) + ' left)</button>' : '') : empty('No days match', 'Choose another status.')) + '</section>';
    return out;
  }
  function detail(f, status) {
    return f.days.filter(function (d) { return status ? d.status === status : d.due || d.status === 'pending' || d.status === 'leave' || d.status === 'off' || d.sheets; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : f.ids[a.memberId].name.localeCompare(f.ids[b.memberId].name); })
      .map(function (d) { var same = function (r) { return r.memberId === d.memberId && r.date === d.date; }; return { day: d, member: f.ids[d.memberId], sheets: f.handovers.filter(same), work: f.work.filter(same)[0] }; });
  }
  function issueCsv() {
    return sheetText([['ID', 'DATE', 'KIND', 'STATUS', 'ESCALATED', 'PRIORITY', 'TARGET DATE', 'RESOLVED', 'DAYS OPEN', 'TEAM', 'RESOURCE', 'FG_CODE', 'PROJECT', 'PROJECT_NAME', 'TASK_GROUPING', 'TASK_GROUP', 'DETAIL_TASK', 'DETAILS', 'TYPE', 'PROJECT_YEAR', 'ASSEMBLY', 'MACHINE', 'RAISED BY', 'LAST NOTE']].concat(S.data.issues.map(function (i) {
      var from = Date.parse(i.raisedAt), to = i.resolvedAt ? Date.parse(i.resolvedAt) : now(); return [i.no, F.istDate(from), i.kind, ST[i.status][0], i.level ? (i.level === 2 ? 'Administrators' : 'Supervisors') : '', i.priority, i.due, i.resolvedAt ? F.istDate(to) : '', Math.floor((to - from) / 86400000), i.team, i.ownerName, i.fg, i.project, i.projectName, i.grouping, i.taskGroup, i.title, i.detail, i.category, i.year, i.assembly, i.machine, i.raisedBy, i.lastNote]; })));
  }
  function csv(kind) {
    var f = filtered(), rows;
    if (kind === 'summary') rows = [['Employee', 'Department', 'Workstation', 'Shift', 'Due days', 'Approved', 'Waiting for review', 'Rejected', 'Missed', 'On time', 'Leave days', 'Weekly off', 'Extra checksheets', 'Total checksheets', 'Compliance %']].concat(f.members.map(function (m) { var s = F.summarize(f.days.filter(function (d) { return d.memberId === m.id; })); return [m.name, m.department, m.station, m.shift, s.due, s.approved, s.submitted, s.rejected, s.missed, s.onTime, s.leave, s.off, s.extra, s.sheets, s.compliance == null ? 'n/a' : s.compliance]; }));
    else rows = [['Date', 'Employee', 'Department', 'Status', 'Workstation', 'Machine or job', 'Submitted (IST)', 'On time', 'Abnormality', 'Remarks', 'Reviewer', 'Review note', 'Availability', 'Project', 'Planned', 'Completed', 'Progress %', 'Blockers'].concat(F.GREEN.map(function (c) { return c.short; }))].concat([].concat.apply([], detail(f, S.repOpt.status).map(function (x) { var w = x.work || {}; return (x.sheets.length ? x.sheets : [{}]).map(function (h) { return [x.day.date, x.member.name, x.member.department, ST[x.day.status][0], h.station || x.member.station, h.machine, h.submittedAt ? F.istDate(Date.parse(h.submittedAt)) + ' ' + F.istTime(Date.parse(h.submittedAt)) : '', h.id ? (h.onTime ? 'Yes' : 'No') : '', h.abnormality, h.remarks, h.reviewerName, h.reviewNote, w.status, w.project, w.planned, w.completed, x.work ? w.progress : '', w.blockers].concat(F.GREEN.map(function (c) { return h.green ? { yes: 'Yes', no: 'No', na: 'Not applicable' }[h.green[c.key]] : ''; })); }); })));
    return sheetText(rows);
  }
  function sheetText(rows) {
    return '\ufeff' + rows.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n');
  }
  function download(name, text, type) { var a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type: type })); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); }
  function dayDialog(m, date, st, sheets, work) { dialog(esc(m.name) + ', ' + day(date, true), '<div class="dlg-body">' + chip(st) + (sheets.map(function (h) { return sheetCard(h); }).join('') || '<p class="quiet-text">No checksheet for this day.</p>') + (work ? '<h3>Work update</h3>' + workCard(work) : '<p class="quiet-text">No work update for this day.</p>') + '</div>'); }

  /* ---------- footprint ---------- */
  function loadFootprint() {
    var o = S.fp, d = S.data, p = F.periodOf('month', o.anchor || d.today, d.today), key = p.start; o.key = key;
    api('report', { start: p.start, end: p.end, workdays: d.settings.workdays }).then(function (r) { if (S.fp.key !== key) return; S.fp.data = r; if (S.route === 'footprint') render(); }).catch(function (e) { problem(e); if (S.fp.key === key && $('#fp')) $('#fp').innerHTML = empty('The board did not load', 'Check the connection.', '<button class="btn small" type="button" data-act="reload-footprint">Load again</button>'); });
  }
  function units(n, art) { var u = n <= 40 ? 1 : n <= 400 ? 10 : 100; return { size: u, html: '<div class="units" aria-hidden="true">' + new Array(Math.ceil(n / u) + 1).join(art) + '</div>' }; }
  function bars(rows, max, tail) { return '<div class="rows">' + rows.map(function (r) { return '<div data-tip="' + esc(r[0] + ': ' + (r[2] || r[1])) + '"><span>' + esc(r[0]) + '</span><i><b style="width:' + (max ? r[1] / max * 100 : 0) + '%"></b></i><strong>' + r[1] + (tail || '') + '</strong></div>'; }).join('') + '</div>'; }
  function tallyBy(list, f) { var c = {}; list.forEach(function (x) { var k = f(x); c[k] = (c[k] || 0) + 1; }); return Object.keys(c).map(function (k) { return [k, c[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); }
  function footprintView() {
    var o = S.fp, d = S.data, start = F.periodOf('month', o.anchor || d.today, d.today).start, name = MONTH[start.slice(5, 7) - 1] + ' ' + start.slice(0, 4), next = start.slice(0, 7) >= d.today.slice(0, 7);
    return head('Our footprint', esc(d.settings.company) + ', ' + name, '<div class="stepper no-board"><button type="button" class="icon-btn" id="fp-prev" data-act="fp-move" data-id="-1" aria-label="Earlier month">' + icon('back') + '</button><strong>' + name + '</strong><button type="button" class="icon-btn" id="fp-next" data-act="fp-move" data-id="1" aria-label="Later month"' + (next ? ' disabled' : '') + '>' + icon('next') + '</button></div>' + (document.fullscreenEnabled ? '<button type="button" class="btn small ghost no-board" data-act="board">Show on big screen</button>' : '')) + '<div id="fp">' + (o.data ? footprintBody(o.data.handovers) : '<div class="panel skeleton"></div>') + '</div>';
  }
  function footprintBody(hs) {
    if (!hs.length) return empty('Nothing recorded in this month', 'The board fills in as checksheets are sent.');
    var u = units(hs.length, Art.SHEET), leaks = hs.filter(function (h) { return h.abnormality === 'Oil or coolant leak'; }), lu = units(leaks.length, Art.DROP), other = tallyBy(hs.filter(function (h) { return h.abnormality && h.abnormality !== 'Oil or coolant leak'; }), function (h) { return h.abnormality; }), where = tallyBy(leaks, function (h) { return h.machine; }).slice(0, 5);
    var checks = hs.filter(function (h) { return h.green && F.GREEN.some(function (c) { return h.green[c.key] !== 'na'; }); }), green = F.GREEN.map(function (c) { var y = checks.filter(function (h) { return h.green[c.key] === 'yes'; }).length, n = checks.filter(function (h) { return h.green[c.key] === 'no'; }).length; return y + n ? [c.short, Math.round(y / (y + n) * 100), y + ' of ' + (y + n) + ' shift ends'] : null; }).filter(Boolean);
    return '<div class="foot"><section class="panel"><div class="big"><strong>' + hs.length + '</strong><span>' + (hs.length === 1 ? 'checksheet' : 'checksheets') + ' kept off paper</span></div>' + u.html + '<p class="quiet-text">' + (u.size > 1 ? 'Each symbol is up to ' + u.size + ' sheets. ' : '') + 'Counts one printed page for each checksheet. Its ' + plural(hs.length * 2, 'photo') + ' did not need printing either.</p></section>' +
      '<section class="panel"><div class="big warn"><strong>' + leaks.length + '</strong><span>oil or coolant ' + (leaks.length === 1 ? 'leak' : 'leaks') + ' spotted and reported</span></div>' + (leaks.length ? lu.html + '<h3>By machine or job</h3>' + bars(where, where[0][1]) : '<p class="quiet-text">No leaks were reported in this month.</p>') + '</section>' +
      '<section class="panel"><h2>Shift ends that were green</h2>' + (green.length ? bars(green, 100, '%') + '<p class="quiet-text">From ' + plural(checks.length, 'machine check') + '. "Not here" answers are left out.</p>' : '<p class="quiet-text">Answers from the green machine check will appear here.</p>') + '</section>' +
      '<section class="panel"><h2>Also reported</h2>' + (other.length ? bars(other, other[0][1]) : '<p class="quiet-text">No other abnormalities in this month.</p>') + '</section></div>';
  }
  function boardMode(on) { document.body.classList.toggle('board-mode', on); }

  /* ---------- QR labels ---------- */
  function labelLines() {
    var saved = store.get('labels'); if (saved != null) return saved;
    var d = S.data, seen = {}, out = [];
    (d.teamPlans || []).concat(d.team.map(function (t) { return t.work; }).filter(Boolean), d.myWork).forEach(function (r) { var l = [r.project, r.machine].filter(Boolean).join(', '); if (l && !seen[l]) { seen[l] = 1; out.push(l); } });
    return out.slice(0, 24).join('\n');
  }
  function labelsView() {
    setTimeout(drawLabels);
    return '<div class="no-print">' + head('QR labels', 'Print one for each machine or job and stick it on. Scanning it fills in the project and machine.', '<button class="btn small" type="button" data-act="print-labels">Print labels</button>') + '<section class="panel">' + field('Labels', area('labels', labelLines(), 'data-labels placeholder="ETO-2451, Rotary index table"'), 'One per line: project number, then a comma, then the machine. Leave out either one if you do not need it: "ETO-2451" or ", CNC-01".') + '</section></div><section class="label-sheet" id="labels" aria-live="polite"></section>';
  }
  var labelRun = 0, labelTimer;
  function drawLabels() {
    var t = $('[data-labels]'), run = ++labelRun; if (!t) return;
    var rows = lines(t.value).slice(0, 120).map(function (l) { var i = l.indexOf(','), p = (i < 0 ? l : l.slice(0, i)).trim().slice(0, 60), m = (i < 0 ? '' : l.slice(i + 1)).trim().slice(0, 60); return { p: p, m: m }; }).filter(function (r) { return r.p || r.m; });
    Promise.all(rows.map(function (r) { return Scan.qr(Scan.label(r.p, r.m)); })).then(function (svg) {
      if (run !== labelRun || !$('#labels')) return;
      $('#labels').innerHTML = rows.map(function (r, i) { return '<article class="qr-label">' + svg[i] + '<div><strong>' + esc(r.p || r.m) + '</strong>' + (r.p && r.m ? '<span>' + esc(r.m) + '</span>' : '') + '<small>Scan in 5S Connect</small></div></article>'; }).join('') || empty('No labels yet', 'Type a project or machine above.');
    }).catch(problem);
  }
  function fillScan(name, text) {
    var target = $('#f-' + name); if (!target) return;
    var c = Scan.parse(text), job = lookup(c.plain || c.project) || lookup(c.machine), project = $('#f-project'), put = function (el, v) { el.value = v.slice(0, 60); el.dispatchEvent(new Event('input', { bubbles: true })); };
    if ($('#job-more')) {
      if (c.plain != null && (!c.plain || c.plain.length > 60)) return toast('This code holds a link or long text, not a machine or job number.', true);
      toast('Scanned ' + issueJob(c.plain || c.project || '', c.machine || '', job));
    } else if (job && (project || name === 'machine')) {
      toast('Scanned ' + fillJob(job, c.machine));
    } else if (c.plain != null) {
      if (!c.plain || c.plain.length > 60) return toast('This code holds a link or long text, not a machine or job number.', true);
      put(target, c.plain); toast('Scanned ' + c.plain);
    } else if (project) { if (c.project) put(project, c.project); if (c.machine) put($('#f-machine'), c.machine); toast('Scanned ' + [c.project, c.machine].filter(Boolean).join(', ')); }
    else { put(target, [c.project, c.machine].filter(Boolean).join(' ')); toast('Scanned ' + target.value); }
    target.focus({ preventScroll: true });
  }

  /* ---------- team and plant setup ---------- */
  var ROLE = { operator: 'Operator', supervisor: 'Supervisor', admin: 'Administrator' };
  function teamView() {
    var d = S.data, card = function (m, st, act) { return '<li><button type="button" data-act="' + act + '" data-id="' + esc(m.id) + '"><span class="avatar">' + esc(initials(m.name)) + '</span><span class="grow"><strong>' + esc(m.name) + '</strong><small>' + esc(m.email) + '</small><small>' + ROLE[m.role] + ', ' + esc(m.department) + ', ' + esc(m.station) + ', shift ' + esc(m.shift) + '</small></span>' + st + '</button></li>'; };
    return head('Team access', 'Only people listed here can open the app.', '<button class="btn small" type="button" data-act="grant">Grant access</button>') + (asks().length ? '<section class="panel"><h2>Access requests</h2><ul class="people">' + asks().map(function (r) { return '<li><button type="button" data-act="edit-request" data-id="' + esc(r.id) + '"><span class="avatar">' + esc(initials(r.name)) + '</span><span class="grow"><strong>' + esc(r.name) + '</strong><small>' + esc(r.email) + '</small><small>' + esc(r.department) + (r.station ? ', ' + esc(r.station) : '') + '. Sent ' + when(r.requestedAt) + '</small></span>' + chip('pending', 'Decide') + '</button></li>'; }).join('') + '</ul></section>' : '') + '<section class="panel"><h2>On the team</h2><ul class="people">' + d.members.map(function (m) { return card(m, m.active ? '<span class="chip good">' + icon('check') + 'Active</span>' : '<span class="chip mute">' + icon('cross') + 'Disabled</span>', 'edit-member'); }).join('') + '</ul></section><section class="panel"><h2>Invitations</h2>' + (d.invites.length ? '<ul class="people">' + d.invites.map(function (i) { return card(i, chip(i.status), 'edit-invite'); }).join('') + '</ul>' : empty('No open invitations', 'Grant access to add someone by email address.')) + '</section>';
  }
  function personForm(m, kind) {
    var s = S.data.settings, isNew = !m; m = m || { role: 'operator', department: '', station: '', shift: 'General', reminder: '16:55', deadline: '17:00' };
    var list = function (id, a) { return '<datalist id="' + id + '">' + a.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>'; };
    var ask = kind === 'request-decide'; if (ask) m = Object.assign({ role: 'operator', shift: 'General', reminder: '16:55', deadline: '17:00' }, m);
    dialog(isNew ? 'Grant access' : ask ? 'Request from ' + esc(m.name) : esc(m.name), '<form class="dlg-body" data-form="' + kind + '" data-id="' + esc(m.id || '') + '">' + (kind === 'invite' ? field('Google account email', input('email', m.email, 'type="email" required autocomplete="off"' + (isNew ? '' : ' readonly')), 'They must sign in with exactly this address.') : '<p class="quiet-text ask-line">' + (ask ? 'Google account: ' : '') + esc(m.email) + '</p>' + (ask && m.note ? '<p class="ask-line">' + esc(m.note) + '</p>' : '')) + field('Name', input('name', m.name, 'required maxlength="80" autocomplete="off"')) + '<div class="two">' + field('Role', select('role', F.ROLES.map(function (r) { return [r, ROLE[r]]; }), m.role)) + field('Shift', select('shift', F.SHIFTS, m.shift)) + field('Department', input('department', m.department, 'required maxlength="60" list="dl-dept"')) + field('Workstation', input('station', m.station, 'required maxlength="60" list="dl-st"')) + field('Reminder (IST)', input('reminder', m.reminder, 'type="time" required')) + field('Deadline (IST)', input('deadline', m.deadline, 'type="time" required')) + '</div>' + list('dl-dept', s.departments) + list('dl-st', s.stations) +
      (kind === 'invite' || ask ? '<label class="agree"><input type="checkbox" name="sendEmail" id="f-sendEmail" checked><span>' + (ask ? 'Email them when approved' : 'Email them the link to the app') + '</span></label>' : '<label class="agree"><input type="checkbox" name="active" id="f-active"' + (m.active ? ' checked' : '') + '><span>Access is on. Switching it off keeps all their records.</span></label>') + '<div class="btn-row"><button class="btn" type="submit">' + (kind === 'invite' ? 'Grant access' : ask ? 'Approve access' : 'Save changes') + '</button>' + (ask ? '<button class="btn danger" type="button" data-act="decline-request" data-id="' + esc(m.id) + '">Decline</button>' : '') + (kind === 'invite' && m.status === 'invited' ? '<button class="btn danger" type="button" data-act="revoke" data-id="' + esc(m.id) + '">Revoke invitation</button>' : '') + '</div></form>');
  }
  function toggle(name, on, title, text) { return '<label class="switch"><span><strong>' + title + '</strong><small>' + text + '</small></span><input type="checkbox" role="switch" id="f-' + name + '" name="' + name + '"' + (on ? ' checked' : '') + '></label>'; }
  function logoNow(v) { return v ? '<div class="brand"><img src="' + esc(v) + '" alt="Company logo"></div><button type="button" class="link-btn" data-act="logo-off">Remove</button>' : '<span class="quiet-text">No logo yet</span>'; }
  function prepareLogo(file) {
    var url = URL.createObjectURL(file), img = new Image();
    new Promise(function (ok, no) { img.onload = ok; img.onerror = function () { no({ message: 'This file cannot be opened as a picture. Choose a PNG or JPEG.' }); }; img.src = url; }).then(function () {
      var w = img.naturalWidth || 400, h = img.naturalHeight || 160, out = '';
      for (var k = Math.min(1, 440 / w, 160 / h); k > .02; k *= .8) {
        var c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
        out = c.toDataURL('image/png'); if (out.length > F.MAX_LOGO) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', .85); }
        if (out.length <= F.MAX_LOGO) break;
      }
      S.newLogo = out; if ($('#logo-now')) $('#logo-now').innerHTML = logoNow(out);
    }).catch(problem).then(function () { URL.revokeObjectURL(url); });
  }
  function setupView() {
    var s = S.data.settings; S.newLogo = null;
    return head('Plant setup') + '<form data-form="settings"><div class="cols"><section class="panel"><h2>Plant</h2>' + field('Company or plant name', input('company', s.company, 'required maxlength="80"')) + ('logo' in s ? '<div class="field"><span class="lab">Company logo</span><div class="logo-row"><div id="logo-now">' + logoNow(s.logo) + '</div><label class="btn small ghost scan-file">Choose picture<input type="file" id="logo-file" accept="image/png,image/jpeg,image/webp,image/svg+xml" aria-label="Choose a company logo"></label></div><small>Shown on the front page and the sign-in page.</small></div>' : '') + field('Working week', select('workdays', [['mon-sat', 'Monday to Saturday'], ['mon-fri', 'Monday to Friday'], ['all', 'All days']], s.workdays)) + field('Departments', area('departments', s.departments.join('\n')), 'One per line.') + field('Workstations', area('stations', s.stations.join('\n')), 'One per line. Offered when you assign people.') + field('Holidays', area('holidays', s.holidays.map(function (h) { return h.date + ' ' + h.name; }).join('\n'), 'placeholder="2027-01-26 Republic Day"'), 'One per line: date, then name. No checksheet is expected on these days.') + '</section><section class="panel"><h2>Rules and reminders</h2>' + toggle('independentReview', s.independentReview, 'Independent review', 'Administrators cannot approve their own records.') + ('accessRequests' in s ? toggle('accessRequests', s.accessRequests, 'Access requests', 'People who are not on the team can sign in and ask. Administrators get an email and decide.') : '') + ('greenCheck' in s ? toggle('greenCheck', s.greenCheck, 'Green machine check', 'Ask about power, air, leaks and waste in every 5S handover.') : '') + toggle('emailReminders', s.emailReminders, 'Email reminders', 'Email people at their reminder time if their checksheet is missing.') + toggle('emailEscalation', s.emailEscalation, 'Tell supervisors about missed checksheets', 'Email supervisors and administrators after a deadline passes.') + ('issueEscalation' in s ? toggle('issueEscalation', s.issueEscalation, 'Escalate overdue issues', 'Each morning, pass issues that are past their target date to supervisors by email.') : '') + '<p class="quiet-text">Emails go out within about 15 minutes. A free Gmail account can send to 100 recipients a day.</p><button class="btn" type="submit">Save setup</button></section></div></form>';
  }

  /* ---------- reminders ---------- */
  var alarmOn = false, alarmTimer, snoozeTo = 0, audio;
  function sound() {
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); [0, .22, .44].forEach(function (t, i) { var o = audio.createOscillator(), g = audio.createGain(); o.type = 'square'; o.frequency.value = i === 1 ? 660 : 880; g.gain.setValueAtTime(.0001, audio.currentTime + t); g.gain.exponentialRampToValueAtTime(.18, audio.currentTime + t + .02); g.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + t + .18); o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + .2); }); } catch (e) { /* no sound on this device */ }
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  }
  function notify(text) { try { if (Notification.permission === 'granted') navigator.serviceWorker.ready.then(function (r) { r.showNotification('5S checksheet due', { body: text, icon: 'icons/icon-192.png', tag: 'handover' }); }); } catch (e) { /* notifications are not available here */ } }
  function startAlarm(test) {
    if (alarmOn) return; alarmOn = true; var d = S.data, text = d.me.station + ' is due by ' + clock(d.me.deadline); sound(); if (!test) { notify(text); alarmTimer = setInterval(sound, 20000); }
    var b = document.createElement('div'); b.id = 'alarm'; b.setAttribute('role', 'alert'); b.innerHTML = icon('bell') + '<div class="grow"><strong>' + (test ? 'Test alarm' : '5S checksheet due') + '</strong><p>' + (test ? 'Reminders will look and sound like this.' : esc(text)) + '</p></div>' + (test ? '' : '<button class="btn small" type="button" data-act="alarm-go">Open</button>') + '<button class="btn small ghost" type="button" data-act="alarm-stop">' + (test ? 'Close' : 'Remind me in 5 minutes') + '</button>'; document.body.appendChild(b);
  }
  function stopAlarm() { alarmOn = false; clearInterval(alarmTimer); var b = $('#alarm'); if (b) b.remove(); }
  function tick() {
    if (!S.data) return; var d = S.data, t = F.istTime(now());
    if (F.istDate(now()) !== d.today) { if (!S.busy) refresh(true).catch(function () {}); return; }
    var due = d.myStatus.status === 'pending' && t >= d.me.reminder && t < d.me.deadline;
    if (!due) { if (alarmOn && alarmTimer) stopAlarm(); return; }
    if (store.get('alarm') !== false && Date.now() > snoozeTo && S.route !== 'handover') startAlarm();
  }
  function ics() {
    var d = S.data, date = d.today.replace(/-/g, ''), t = d.me.reminder.replace(':', '') + '00', e = d.me.deadline.replace(':', '') + '00', codes = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    var days = F.WORKDAYS[d.settings.workdays], first = d.today; while (days.indexOf(F.weekday(first)) < 0) first = F.addDays(first, 1); date = first.replace(/-/g, '');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//5S Connect//EN', 'BEGIN:VTIMEZONE', 'TZID:Asia/Kolkata', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0530', 'TZOFFSETTO:+0530', 'TZNAME:IST', 'END:STANDARD', 'END:VTIMEZONE', 'BEGIN:VEVENT', 'UID:handover-' + d.me.id + '@5s-connect', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART;TZID=Asia/Kolkata:' + date + 'T' + t, 'DTEND;TZID=Asia/Kolkata:' + date + 'T' + e, 'RRULE:FREQ=WEEKLY;BYDAY=' + days.map(function (x) { return codes[x]; }).join(','), 'SUMMARY:5S checksheet', 'DESCRIPTION:Submit the 5S checksheet before the deadline.', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:5S checksheet', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
  }
  function accountDialog() {
    var m = S.data.me;
    dialog(esc(m.name), '<div class="dlg-body"><p class="quiet-text">' + esc(m.email) + '<br>' + ROLE[m.role] + ', ' + esc(m.department) + ', ' + esc(m.station) + ', shift ' + esc(m.shift) + '</p><label class="switch"><span><strong>Reminder alarm</strong><small>Sounds at ' + clock(m.reminder) + ' while the app is open.</small></span><input type="checkbox" role="switch" id="alarm-on" data-change="alarm"' + (store.get('alarm') !== false ? ' checked' : '') + '></label><div class="btn-row"><button class="btn small" type="button" data-act="alarm-test">Test alarm</button>' + (framed ? '' : '<button class="btn small" type="button" data-act="ics">Add to phone calendar</button>') + '</div>' + (framed ? '' : '<p class="quiet-text">The calendar reminder also works when the app is closed. Download it again if your shift changes.</p>') + (demo ? '' : '<button class="link-btn" type="button" data-act="sign-out">Sign out</button>') + '</div>');
  }

  /* ---------- actions ---------- */
  function findIn(list, id) { return (list || []).filter(function (x) { return x.id === id; })[0]; }
  var ACT = {
    google: signInWithGoogle, close: closeDialog, account: accountDialog, 'sign-out': function () { signOut(); },
    more: function () { dialog('More', '<nav class="more-list">' + nav().slice(tabCount()).map(function (n) { return '<a href="#' + n[0] + '" data-act="close">' + icon(n[0]) + n[1] + '</a>'; }).join('') + '</nav>'); },
    fix: function (id) { fixId = id; H = null; if (location.hash === '#handover') go(); else location.hash = 'handover'; },
    cover: function (id) { wantStation = id; H = null; location.hash = 'handover'; },
    zoom: function (id, b) { dialog(esc(b.dataset.label), '<img class="full wait" src="' + BLANK + '" data-photo="' + esc(b.dataset.key) + '" alt="' + esc(b.dataset.label) + '">', 'wide'); },
    history: function (id) { S.historyTab = id; render(); },
    'cancel-leave': function (id, b) { send(b, 'leave-cancel', { id: id }, function () { toast('Request cancelled'); }); },
    approve: function (id, b) { send(b, 'review', { id: id, decision: 'approved' }, function () { toast('Checksheet approved'); }); },
    reject: function (id) { var h = findIn(S.data.pendingHandovers, id); dialog('Send back ' + esc(h.memberName) + "'s checksheet", '<form class="dlg-body" data-form="reject" data-id="' + esc(id) + '">' + field('What needs correcting?', area('note', '', 'required maxlength="500"')) + '<div class="quick">' + ['Poster is not readable', 'Workstation is not fully visible', 'Area is not clean'].map(function (q) { return '<button type="button" data-act="quick">' + q + '</button>'; }).join('') + '</div><button class="btn danger" type="submit">Send back</button></form>'); $('#f-note').focus(); },
    quick: function (id, b) { $('#f-note').value = b.textContent; },
    'leave-decide': function (id) { var l = findIn(S.data.pendingLeaves, id); dialog(esc(l.memberName) + ', ' + span(l.start, l.end), '<form class="dlg-body" data-form="leave-review" data-id="' + esc(id) + '"><p>' + esc(l.type) + ', ' + esc(l.duration.toLowerCase()) + '. ' + esc(l.reason) + '</p>' + field('Replacement operator', select('backupId', S.data.team.filter(function (t) { return t.member.id !== l.memberId; }).map(function (t) { return [t.member.id, t.member.name + ', ' + t.member.station]; }), '', 'No replacement')) + field('Note', area('note', '', 'maxlength="500"'), 'Needed if you reject.') + '<div class="btn-row"><button class="btn" type="submit" value="approved">Approve leave</button><button class="btn danger" type="submit" value="rejected">Reject leave</button></div></form>'); },
    person: function (id) { var r = S.data.team.filter(function (t) { return t.member.id === id; })[0]; dayDialog(r.member, S.data.today, r.status, r.handovers, r.work); },
    day: function (id) { var p = id.split('|'), f = filtered(), x = detail(f, '').concat(detail(f, S.repOpt.status)).filter(function (y) { return y.day.memberId === p[0] && y.day.date === p[1]; })[0]; dayDialog(x.member, p[1], x.day.status, x.sheets, x.work); },
    'rep-person': function (id) { S.repOpt.who = S.repOpt.who === id ? '' : id; render(); },
    'rep-more': function () { S.repOpt.shown += 60; render(); }, 'reload-report': function () { S.rep = null; render(); },
    'rep-move': function (id) { var o = S.repOpt, p = F.periodOf(o.kind, o.anchor || S.data.today, S.data.today); o.anchor = Number(id) < 0 ? F.addDays(p.start, -1) : F.addDays(p.fullEnd, 1); S.rep = null; o.shown = 40; render(); },
    export: function () { var line = function (k, t, s) { return '<div class="switch"><span><strong>' + t + '</strong><small>' + s + '</small></span><div class="btn-row">' + (framed ? '' : '<button class="btn small" type="button" data-act="csv-save" data-id="' + k + '">Download</button>') + '<button class="btn small ghost" type="button" data-act="csv-copy" data-id="' + k + '">Copy</button></div></div>'; }; dialog('Export for Excel', '<div class="dlg-body">' + line('summary', 'Period summary', 'One row for each employee.') + line('detail', 'Daily detail', 'One row for each day and checksheet.') + '<p class="quiet-text">Your current filters apply.</p></div>'); },
    'csv-save': function (k) { download('5S-' + k + '-' + S.rep.start + '-to-' + S.rep.end + '.csv', csv(k), 'text/csv;charset=utf-8'); toast('Report downloaded'); },
    'csv-copy': function (k) { navigator.clipboard.writeText(csv(k).slice(1)).then(function () { toast('Copied. Paste it into a sheet.'); }, function () { toast('This browser does not allow copying here.', true); }); },
    'plan-move': function (id) { S.planWeek = F.addDays(F.periodOf('week', S.planWeek || S.data.today, '9999-12-31').start, Number(id)); render(); },
    'plan-add': function (id) { planForm(null, id); }, 'plan-edit': function (id) { planForm(findIn(S.data.teamPlans, id)); },
    'plan-update': function (id) { planProgress(findIn(S.data.myPlans, id) || findIn(S.data.teamPlans, id)); },
    'plan-all': function (id, b) { var c = $$('[data-who]'), on = c.some(function (x) { return !x.checked; }); c.forEach(function (x) { x.checked = on; }); b.textContent = on ? 'Clear everyone' : 'Select everyone'; },
    'plan-remove': function (id, b) { if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Remove this task?'; return; } send(b, 'plan-remove', { id: id }, function () { closeDialog(); toast('Task removed'); }); },
    'green-na': function () { F.GREEN.forEach(function (c) { setGreen(c.key, 'na'); }); },
    'fp-move': function (n) { var a = F.periodOf('month', S.fp.anchor || S.data.today, S.data.today).start; S.fp.anchor = n < 0 ? F.addDays(a, -1) : F.addDays(a, 32); S.fp.data = null; render(); },
    'reload-footprint': function () { S.fp.data = null; render(); },
    board: function () { document.documentElement.requestFullscreen().then(function () { boardMode(true); toast('Press Esc to leave the big screen'); }).catch(function () { toast('This browser does not allow full screen here.', true); }); },
    'logo-off': function () { S.newLogo = ''; $('#logo-now').innerHTML = logoNow(''); },
    'issue-new': function () { S.iss.mode = 'new'; S.iss.files = []; var q = S.iss.q.trim(), j = q && lookup(q); S.iss.seed = j ? { project: j.name || j.fg || !j.machine ? j.code : '', fg: j.fg, projectName: j.name, year: j.year, assembly: j.assembly, machine: j.machine } : S.iss.scanned === q && q ? { machine: q } : {}; render(); scrollTo(0, 0); },
    'issue-from': function (id) { S.iss.seed = seedFrom(id); S.iss.mode = 'new'; S.iss.files = []; closeDialog(); if (S.route === 'issues') render(); else location.hash = 'issues'; },
    'issue-back': function () { var o = S.iss; if (o.mode === 'edit') return openIssue(o.seed.id); o.mode = ''; o.files = []; render(); scrollTo(0, 0); },
    'issue-open': function (id) { closeDialog(); openIssue(id); }, 'issue-mine': function () { S.iss.tab = 'mine'; S.iss.q = ''; S.iss.mode = ''; location.hash = 'issues'; },
    'issue-tab': function (id) { S.iss.tab = id; render(); },
    'issue-edit': function () { S.iss.seed = Object.assign({}, findIn(S.data.issues, S.iss.mode)); S.iss.mode = 'edit'; render(); scrollTo(0, 0); },
    'issue-scan': function () { Scan.open('a project or machine', function (text) { var c = Scan.parse(text), j = lookup(c.plain || c.project) || lookup(c.machine), q = j ? j.code : c.plain || c.project || c.machine; if (!q || q.length > 60) return toast('This code holds a link or long text, not a machine or job number.', true); S.iss.q = S.iss.scanned = q; var has = function (x) { return S.data.issues.some(function (i) { return matches(i, q) && x[2](i); }); }; if (!has(TABS.filter(function (x) { return x[0] === S.iss.tab; })[0])) S.iss.tab = (TABS.filter(has)[0] || TABS[0])[0]; render(); toast('Scanned ' + q); }); },
    'issue-escalate': function () { var i = findIn(S.data.issues, S.iss.mode); dialog('Escalate #' + i.no, '<form class="dlg-body" data-form="issue-escalate">' + field('Why does it need help now?', '<textarea id="x-note" name="note" rows="3" required maxlength="1000"></textarea>', 'The ' + (lead() || i.level ? 'administrators' : 'supervisors') + ' get an email with this reason.') + '<button class="btn" type="submit">Escalate</button></form>'); },
    'issue-csv': function () { download('5S-issues-' + S.data.today + '.csv', issueCsv(), 'text/csv;charset=utf-8'); toast('Issues downloaded'); },
    'proof-off': function (n) { S.iss.files.splice(Number(n), 1); $('#proof').innerHTML = proofList(); },
    'proof-get': function (key, b) { if (b.getAttribute('aria-busy')) return; b.setAttribute('aria-busy', 'true'); api('photo', { key: key }).then(function (r) { var s = atob(r.data), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); download(b.dataset.name, a, 'application/octet-stream'); }).catch(problem).then(function () { b.removeAttribute('aria-busy'); }); },
    'job-edit': function (id) { jobForm(id ? findIn(S.data.projects, id) : {}); },
    'job-remove': function (id, b) { if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Remove from the list?'; return; } send(b, 'projects', { remove: [id] }, function () { closeDialog(); toast('Removed from the list'); }); },
    'job-labels': function () { var r = jobsShown(); if (!r.length) return toast('Add a project or machine first.', true); store.set('labels', r.slice(0, 120).map(function (x) { return x.name || x.fg || !x.machine ? [x.code.replace(/,/g, ' '), x.assembly || x.machine || x.name].filter(Boolean).join(', ') : ', ' + x.code; }).join('\n')); location.hash = 'labels'; if (r.length > 120) toast('The first 120 are ready. Search the list to print others.'); },
    scan: function (id, b) { Scan.open(b.dataset.label, function (text) { fillScan(id, text); }); },
    'print-labels': function () { if (!$('.qr-label')) return toast('Type at least one label first.', true); print(); },
    grant: function () { personForm(null, 'invite'); }, 'edit-member': function (id) { personForm(findIn(S.data.members, id), 'member'); }, 'edit-invite': function (id) { personForm(findIn(S.data.invites, id), 'invite'); },
    'edit-request': function (id) { personForm(findIn(S.data.requests, id), 'request-decide'); },
    'decline-request': function (id, b) { if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Decline this request?'; return; } send(b, 'request-decide', { id: id, decision: 'declined' }, function () { closeDialog(); toast('Request declined'); }); },
    'check-access': function (id, b) { checkAccess(b); },
    revoke: function (id, b) { send(b, 'invite-revoke', { id: id }, function () { closeDialog(); toast('Invitation revoked'); }); },
    'alarm-test': function () { closeDialog(); stopAlarm(); startAlarm(true); }, 'alarm-stop': function () { snoozeTo = Date.now() + 300000; stopAlarm(); }, 'alarm-go': function () { snoozeTo = Date.now() + 300000; stopAlarm(); location.hash = 'handover'; },
    ics: function () { download('5S-reminder.ics', ics(), 'text/calendar'); toast('Open the file to add it to your calendar'); }
  };
  var CHANGE = {
    'demo-role': function (v) { S.demoRole = v; api = demoFor(v); H = null; fixId = null; S.rep = null; S.iss.mode = ''; photos = {}; S.repOpt.who = S.repOpt.dept = ''; stopAlarm(); refresh().catch(problem); },
    'rep-kind': function (v) { S.repOpt.kind = v; S.repOpt.anchor = null; S.repOpt.shown = 40; S.rep = null; render(); }, 'rep-days': function (v) { S.repOpt.workdays = v; S.rep = null; render(); },
    'rep-dept': function (v) { S.repOpt.dept = v; S.repOpt.who = ''; render(); }, 'rep-who': function (v) { S.repOpt.who = v; render(); }, 'rep-status': function (v) { S.repOpt.status = v; S.repOpt.shown = 40; render(); },
    'plan-dept': function (v) { S.planDept = v; render(); },
    alarm: function (v, el) { store.set('alarm', el.checked); if (!el.checked) stopAlarm(); else try { if (!framed && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* sound still works */ } }
  };
  function values(form) { var o = {}; new FormData(form).forEach(function (v, k) { o[k] = v; }); $$('input[type=checkbox][name]', form).forEach(function (c) { o[c.name] = c.checked; }); return o; }
  var lines = function (t) { return t.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); };
  var FORM = {
    handover: function (v, b) { submitHandover(b); },
    work: function (v, b) { send(b, 'work', v, function () { toast('Work update saved'); }); },
    issue: function (v, b) {
      var o = S.iss, edit = o.mode === 'edit'; if (!v.project.trim()) { toast('Scan or enter the machine or job number.', true); $('#f-project').focus(); return; }
      var row = lookup(v.project); if (v.project.trim() === v.machine.trim() || (row && row.machine && !row.name && !row.fg)) { v.machine = v.machine.trim() || v.project; v.project = ''; }
      if (edit) v.id = o.seed.id; else { v.files = sendFiles(); v.source = o.seed && o.seed.source || ''; }
      send(b, 'issue', v, function (r) { o.files = []; o.seed = null; o.q = ''; o.mode = r.id; o.log = null; toast(edit ? 'Changes saved' : 'Raised as #' + r.no); }, v.files && v.files.length ? 'Uploading proof…' : '').then(function () { if (!o.seed && findIn(S.data.issues, o.mode)) { scrollTo(0, 0); loadLog(); } });
    },
    'issue-update': function (v, b) { v.id = S.iss.mode; v.files = sendFiles(); send(b, 'issue-update', v, function () { S.iss.files = []; S.iss.log = null; toast('Update saved'); }, v.files.length ? 'Uploading proof…' : '').then(function () { if (!S.iss.log && S.iss.mode) loadLog(); }); },
    'issue-escalate': function (v, b) { v.id = S.iss.mode; send(b, 'issue-escalate', v, function (r) { S.iss.log = null; closeDialog(); toast(r.emailed ? 'Escalated. ' + plural(r.emailed, 'email') + ' sent.' : 'Escalated. It now shows on their front page.'); }).then(function () { if (!S.iss.log && S.iss.mode) loadLog(); }); },
    projects: function (v, b) { var rows = parseProjects(v.paste); if (!rows.length) return toast('Paste at least one row first.', true); send(b, 'projects', { rows: rows }, function (r) { toast(r.added + ' added, ' + r.updated + ' updated'); }); },
    job: function (v, b, form) { v.id = form.dataset.id; send(b, 'projects', { rows: [v] }, function () { closeDialog(); toast('Saved'); }); },
    plan: function (v, b, form) { v.id = form.dataset.id; v.memberIds = $$('[data-who]:checked', form).map(function (c) { return c.dataset.who; }); send(b, 'plan', v, function (r) { closeDialog(); toast(r.onLeave.length ? 'Saved. On leave during this work: ' + r.onLeave.join(', ') : v.id ? 'Changes saved' : 'Work added for ' + plural(r.count, 'person').replace('persons', 'people'), r.onLeave.length > 0); }); },
    'plan-status': function (v, b, form) { v.id = form.dataset.id; send(b, 'plan-status', v, function () { closeDialog(); toast('Progress saved'); }); },
    leave: function (v, b, form) { send(b, 'leave', v, function () { form.reset(); toast('Leave request sent'); }, 'Sending…'); },
    reject: function (v, b, form) { send(b, 'review', { id: form.dataset.id, decision: 'rejected', note: v.note }, function () { closeDialog(); toast('Checksheet sent back'); }); },
    'leave-review': function (v, b, form) { v.id = form.dataset.id; v.decision = b.value; send(b, 'leave-review', v, function () { closeDialog(); toast(v.decision === 'approved' ? 'Leave approved' : 'Leave rejected'); }); },
    invite: function (v, b) { v.appUrl = appUrl(); send(b, 'invite', v, function (r) { closeDialog(); toast(r.emailed ? 'Access granted and email sent' : 'Access granted. Share the app link with them.'); }); },
    'request-access': function (v, b) {
      if (S.busy) return; S.busy = true; b.setAttribute('aria-busy', 'true');
      api('request-access', v).then(requestScreen).catch(function (e) { b.removeAttribute('aria-busy'); if (e.code === 'SIGNED_OUT') signOut(e.message); else toast(e.message, true); }).then(function () { S.busy = false; });
    },
    'request-decide': function (v, b, form) { v.id = form.dataset.id; v.decision = 'approved'; v.appUrl = appUrl(); send(b, 'request-decide', v, function (r) { closeDialog(); toast(r.emailed ? 'Access approved and email sent' : 'Access approved. Let them know they can open the app.'); }); },
    member: function (v, b, form) { v.id = form.dataset.id; send(b, 'member', v, function () { closeDialog(); toast('Changes saved'); }); },
    settings: function (v, b) { v.appUrl = appUrl(); if (S.newLogo != null) v.logo = S.newLogo; v.departments = lines(v.departments); v.stations = lines(v.stations); v.holidays = lines(v.holidays).map(function (x) { return { date: x.slice(0, 10), name: x.slice(10).replace(/^[\s,:-]+/, '') }; }); send(b, 'settings', v, function () { toast('Setup saved'); }); }
  };
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-act]'); if (b) { try { ACT[b.dataset.act](b.dataset.id, b); } catch (x) { problem(x); } } else if (e.target === $('#dialog')) closeDialog(); });
  document.addEventListener('submit', function (e) { e.preventDefault(); var f = e.target, b = e.submitter || $('[type=submit]', f); FORM[f.dataset.form](values(f), b, f); });
  document.addEventListener('change', function (e) {
    var t = e.target; if (t.dataset.change) return CHANGE[t.dataset.change](t.value, t);
    if (t.dataset.proof != null) { addProof(t.files); return; }
    if (t.id === 'f-project' && t.closest('[data-form=issue]')) { issueJob(t.value.trim(), ''); return; }
    if (t.dataset.green) return setGreen(t.dataset.green, t.value);
    if (t.id === 'logo-file') { if (t.files[0]) prepareLogo(t.files[0]); t.value = ''; return; }
    if (t.dataset.photoFor) { if (t.files[0]) preparePhoto(t.files[0], t.dataset.photoFor); return; }
    if (t.name === 'station' && t.closest('[data-handover]')) { wantStation = t.value; H = null; fixId = null; return render(); }
    if (t.name === 'start' && $('#f-end') && $('#f-end').value < t.value) $('#f-end').value = t.value;
  });
  document.addEventListener('input', function (e) {
    var t = e.target; if (t.dataset.labels != null) { store.set('labels', t.value); clearTimeout(labelTimer); labelTimer = setTimeout(drawLabels, 300); return; }
    if (t.dataset.issueQ != null) { S.iss.q = t.value; $('#iss-list').innerHTML = issueList(); return; }
    if (t.dataset.jobQ != null) { S.jobQ = t.value; $('#job-rows').innerHTML = jobRows(); return; }
    if (t.dataset.paste != null) { var n = parseProjects(t.value).length; $('#paste-count').textContent = n ? plural(n, 'row') + ' found' : ''; return; }
    if (t.id === 'f-progress') $('#prog-out').textContent = t.value + '%';
    if (!H || !t.closest('form[data-handover]') || t.type === 'file' || t.type === 'radio') return;
    if (t.dataset.check) { H.checks[t.dataset.check] = t.checked; F.CHECKS.forEach(function (c, i) { $$('.gauge i')[i].className = H.checks[c.key] ? 'on' : ''; }); $('#tally').textContent = F.CHECKS.filter(function (c) { return H.checks[c.key]; }).length + ' of 5 done'; } else H[t.name] = t.type === 'checkbox' ? t.checked : t.value;
    saveDraft(); $('#needs').textContent = submitLine();
  });
  var tip = document.createElement('div'); tip.id = 'tip'; document.body.appendChild(tip);
  function showTip(e) { var b = e.target.closest && e.target.closest('[data-tip]'); if (!b) { tip.className = ''; return; } tip.textContent = b.dataset.tip; tip.className = 'show'; var r = b.getBoundingClientRect(), w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; tip.style.top = Math.max(8, r.top - tip.offsetHeight - 6) + 'px'; }
  document.addEventListener('pointerover', showTip); document.addEventListener('focusin', showTip); addEventListener('scroll', function () { tip.className = ''; }, { passive: true });
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement) boardMode(false); });
  addEventListener('hashchange', go);

  /* ---------- start ---------- */
  setInterval(tick, 15000);
  function checkAccess(b) {
    if (S.busy || !S.waiting) return; S.busy = true; if (b) b.setAttribute('aria-busy', 'true');
    api('status').then(function (r) { if (r.state === 'member') { S.waiting = false; return begin(); } requestScreen(r); if (b && r.state === 'pending') toast('Still waiting for approval'); }).catch(function (e) { if (b) b.removeAttribute('aria-busy'); if (e.code === 'SIGNED_OUT' || e.code === 'NO_ACCESS') signOut(e.message); else if (b) toast(e.message, true); }).then(function () { S.busy = false; });
  }
  setInterval(function () { if (!document.hidden) checkAccess(); }, 60000);
  setInterval(function () { if (document.body.classList.contains('board-mode') && S.route === 'footprint' && !document.hidden) loadFootprint(); }, 300000);
  function autoRefresh() { if (S.data && !demo && !document.hidden && !S.busy && !$('#dialog').open && (S.route === 'today' || S.route === 'review' || S.route === 'plan' || S.route === 'team' || (S.route === 'issues' && !S.iss.mode && document.activeElement.id !== 'iss-q'))) refresh(true).catch(function (e) { if (e.code !== 'OFFLINE') problem(e); }); }
  setInterval(autoRefresh, 180000); document.addEventListener('visibilitychange', autoRefresh);
  if (!framed && 'serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function () { /* the app works without it */ });
  function begin() { var r = location.hash.slice(1); S.route = VIEWS[r] ? r : 'today'; return refresh(); }
  if (demo) { demoFor = Demo.start(); api = demoFor(S.demoRole); begin().catch(problem); }
  else {
    api = liveApi;
    (returnFromGoogle() || Promise.resolve()).then(function (r) {
      if (r && r.state && r.state !== 'member') return requestScreen(r, r.name);
      if (!store.get('session')) return signInScreen();
      return begin();
    }).catch(function (e) { if (e.code === 'OFFLINE' || e.code === 'SERVER' || e.code === 'BUSY') $('#app').innerHTML = '<div class="gate"><div class="gate-in">' + logo() + '<h1>Cannot reach Google</h1><p>' + esc(e.message) + '</p><button class="btn tape-btn" type="button" id="retry">Try again</button></div></div>', $('#retry').onclick = function () { location.reload(); }; else if (e.code === 'NO_ACCESS' && store.get('session')) askStatus(e); else signOut(e.message); });
  }
})();
