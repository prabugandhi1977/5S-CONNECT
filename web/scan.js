/* Reads QR codes and barcodes with the camera or from a photo, and draws QR labels.
 * Pictures are read on the phone and never uploaded. */
var Scan = (function () {
  'use strict';
  var NATIVE = ['qr_code', 'data_matrix', 'code_128', 'code_39', 'code_93', 'ean_13', 'ean_8', 'upc_a'];
  var library, reader, box, stream, timer, session = 0;

  function lib() {
    return library = library || new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = 'vendor/zxing.min.js';
      s.onload = function () { ok(window.ZXing); }; s.onerror = function () { library = null; no({ message: 'The scanner could not be loaded. Check the connection and try again.' }); };
      document.head.appendChild(s);
    });
  }
  // Returns a function that takes a canvas and answers { text, square } or null.
  function makeReader() {
    if (reader) return reader;
    var native = 'BarcodeDetector' in window ? BarcodeDetector.getSupportedFormats().then(function (f) {
      f = NATIVE.filter(function (x) { return f.indexOf(x) >= 0; });
      if (f.indexOf('qr_code') < 0 || f.indexOf('code_128') < 0) throw 0;
      var d = new BarcodeDetector({ formats: f });
      return function (c) { return d.detect(c).then(function (r) { return r[0] ? { text: r[0].rawValue, square: /qr|matrix/.test(r[0].format) } : null; }); };
    }) : Promise.reject();
    reader = native.catch(function () {
      return lib().then(function (Z) {
        var B = Z.BarcodeFormat, r = new Z.MultiFormatReader(), hints = new Map();
        hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [B.QR_CODE, B.DATA_MATRIX, B.CODE_128, B.CODE_39, B.CODE_93, B.EAN_13, B.EAN_8, B.UPC_A]); hints.set(Z.DecodeHintType.TRY_HARDER, true); r.setHints(hints);
        return function (c) {
          try { var x = r.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(c)))); return Promise.resolve({ text: x.getText(), square: x.getBarcodeFormat() === B.QR_CODE || x.getBarcodeFormat() === B.DATA_MATRIX }); } catch (e) { return Promise.resolve(null); } finally { r.reset(); }
        };
      });
    });
    reader.catch(function () { reader = null; });
    return reader;
  }
  function draw(source, w, h, max) {
    var k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    var g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(source, 0, 0, c.width, c.height); return c;
  }
  function fromFile(file) {
    var url = URL.createObjectURL(file), img = new Image();
    return new Promise(function (ok, no) { img.onload = ok; img.onerror = function () { no({ message: 'This file cannot be opened as a photo.' }); }; img.src = url; }).then(makeReader).then(function (read) {
      return [1600, 900, 500].reduce(function (p, size) { return p.then(function (r) { return r || read(draw(img, img.naturalWidth, img.naturalHeight, size)); }); }, Promise.resolve(null));
    }).then(function (r) { URL.revokeObjectURL(url); if (!r) throw { message: 'No code found in this photo. Move closer, keep it flat and try again.' }; return clean(r.text); }, function (e) { URL.revokeObjectURL(url); throw e; });
  }
  function clean(t) { return String(t).replace(/[\u0000-\u001f\u007f]/g, ' ').trim(); }

  function stop() {
    session++; clearTimeout(timer);
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null;
    if (box && box.open) box.close();
  }
  function say(t) { box.querySelector('.scan-say').textContent = t; }
  function open(what, done) {
    if (!box) {
      box = document.createElement('dialog'); box.id = 'scanner'; box.setAttribute('aria-labelledby', 'scan-title'); document.body.appendChild(box);
      box.addEventListener('close', stop);
    }
    stop(); var mine = session;
    box.innerHTML = '<div class="dlg-head"><h2 id="scan-title"></h2></div><div class="scan-view taped"><video playsinline muted></video></div><p class="scan-say" role="status">Starting the camera…</p><div class="btn-row"><button type="button" class="btn ghost" data-light hidden>Light</button><label class="btn ghost scan-file">Use a photo<input type="file" accept="image/*" aria-label="Read the code from a photo"></label><button type="button" class="btn" data-stop>Cancel</button></div>';
    box.querySelector('h2').textContent = 'Scan ' + what; box.showModal();
    function finish(text) { if (mine !== session) return; if (navigator.vibrate) navigator.vibrate(80); stop(); done(text); }
    box.querySelector('[data-stop]').onclick = stop;
    box.querySelector('input').onchange = function () { var f = this.files[0]; this.value = ''; if (!f) return; say('Reading the photo…'); fromFile(f).then(finish, function (e) { if (mine === session) say(e.message); }); };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { say('This browser cannot use the camera here. Use a photo of the code.'); return; }
    var video = box.querySelector('video');
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }).then(function (s) {
      if (mine !== session) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      stream = s; video.srcObject = s;
      var track = s.getVideoTracks()[0], caps = track.getCapabilities ? track.getCapabilities() : {}, light = box.querySelector('[data-light]');
      if (caps.torch) { light.hidden = false; light.onclick = function () { light.on = !light.on; track.applyConstraints({ advanced: [{ torch: light.on }] }).catch(function () { light.hidden = true; }); }; }
      return Promise.all([makeReader(), video.play()]).then(function (r) {
        if (mine !== session) return;
        say('Hold the code inside the corners.'); var last = '';
        (function look() {
          if (mine !== session) return;
          if (!video.videoWidth) { timer = setTimeout(look, 150); return; }
          r[0](draw(video, video.videoWidth, video.videoHeight, 1000)).catch(function () { return null; }).then(function (x) {
            if (mine !== session) return;
            // Bars can be misread at an angle, so a barcode must read the same twice.
            if (x && x.text && (x.square || x.text === last)) return finish(clean(x.text));
            if (x) last = x.text; timer = setTimeout(look, 150);
          });
        })();
      });
    }).catch(function (e) {
      if (mine !== session) return;
      say(e && e.name === 'NotAllowedError' ? 'Camera access is blocked. Allow it in the browser settings, or use a photo.' : e && e.name === 'NotFoundError' ? 'No camera found. Use a photo of the code.' : e && e.message && !e.name ? e.message : 'The camera did not start. Use a photo of the code.');
    });
  }

  function qr(text) {
    return lib().then(function (Z) {
      var hints = new Map([[Z.EncodeHintType.CHARACTER_SET, 'UTF-8']]), m = Z.QRCodeEncoder.encode(text, Z.QRCodeDecoderErrorCorrectionLevel.M, hints).getMatrix(), n = m.getWidth(), d = '';
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (m.get(x, y) === 1) d += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z';
      return '<svg viewBox="0 0 ' + (n + 8) + ' ' + (n + 8) + '" shape-rendering="crispEdges" role="img" aria-label="QR code"><path fill="#fff" d="M0 0h' + (n + 8) + 'v' + (n + 8) + 'H0z"/><path fill="#000" d="' + d + '"/></svg>';
    });
  }
  /* Labels made here carry project and machine together. Any other code is taken as it is. */
  function label(project, machine) { var q = []; if (project) q.push('P=' + encodeURIComponent(project)); if (machine) q.push('M=' + encodeURIComponent(machine)); return '5S:' + q.join('&'); }
  function parse(text) {
    if (!/^5S:[PM]=/.test(text)) return { plain: text };
    var q = new URLSearchParams(text.slice(3)); return { project: clean(q.get('P') || ''), machine: clean(q.get('M') || '') };
  }
  return { open: open, stop: stop, fromFile: fromFile, qr: qr, label: label, parse: parse };
})();
