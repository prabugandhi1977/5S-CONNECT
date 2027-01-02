/* Drawings: the logo, the plant that grows a leaf a day, and the machine for the green check. */
var Art = (function () {
  'use strict';
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var LEAF = 'M0 0C10 -20 34 -26 58 -14C46 8 20 14 0 0Z', VEIN = 'M4 -1Q28 -12 50 -13';
  // Floor-marking corners around a tick whose long stroke is a leaf.
  var MARK = '<svg viewBox="0 0 40 40" aria-hidden="true"><path class="tape" d="M3 12V3h9M28 3h9v9M37 28v9h-9M12 37H3v-9"/><path class="tick" d="M9.500 21.500l7 7.500"/><path class="sprig" d="M16.500 29C13 18 19 10 32 9.500C33.500 21 27.500 29 16.500 29Z"/><path class="rib" d="M17.500 28Q22 19 28 14.500"/></svg>';
  function at(x, y, side, k) { return 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') scale(' + (side * k).toFixed(3) + ' ' + k.toFixed(3) + ') rotate(-12)'; }

  /* days: [{status, tip}] in order. label: what the pot says. */
  function plant(days, label, aria) {
    var n = days.length, dy = Math.min(26, 330 / Math.max(n, 1)), base = Math.max(170, 34 + n * dy), H = base + 58, x = function (y) { return 184 + Math.sin((base - y) / 62) * 13; };
    var grown = 0; days.forEach(function (d, i) { if (d.status !== 'future') grown = i + 1; });
    var stem = function (a, b) { var s = 'M' + x(a).toFixed(1) + ' ' + a.toFixed(1); for (var y = a - 4; y > b; y -= 4) s += 'L' + x(y).toFixed(1) + ' ' + y.toFixed(1); return s; };
    var top = base - Math.max(grown, 1) * dy, out = '<path class="stem ghost" d="' + stem(top, base - n * dy) + '"/><path class="stem" d="' + stem(base + 4, top) + '"/>';
    days.forEach(function (d, i) {
      var y = base - 8 - i * dy, k = 1.36 - i * .5 / Math.max(n, 12), t = at(x(y), y, i % 2 ? 1 : -1, d.status === 'future' ? k * .42 : k), s = d.status;
      out += '<g class="lf ' + s + '" transform="' + t + '" data-tip="' + esc(d.tip) + '">' + (s === 'missed' ? '<path d="M0 0L30 -8"/><circle cx="35" cy="-9" r="5.500"/>' : '<path d="' + LEAF + '"/>' + (s === 'approved' ? '<path class="vein" d="' + VEIN + '"/>' : '')) + '</g>';
    });
    var name = label.length > 12 ? label.slice(0, 11) + '…' : label;
    out += '<path class="pot" d="M116 ' + (base + 4) + 'h136l-11 52H127z"/><path class="rim" d="M110 ' + (base - 2) + 'h148v14H110z"/>' + [0, 1, 2, 3, 4, 5].map(function (i) { return '<path class="stripe" d="M' + (114 + i * 25) + ' ' + (base + 12) + 'l11 -14h11l-11 14z"/>'; }).join('') + '<text x="184" y="' + (base + 40) + '" text-anchor="middle">' + esc(name) + '</text>';
    return '<svg class="plant" viewBox="60 0 248 ' + H.toFixed(0) + '" role="img" aria-label="' + esc(aria) + '">' + out + '</svg>';
  }
  function sprout(n) {
    var out = '<path class="stem" d="M30 108V' + (100 - n * 3.500) + '"/>';
    for (var i = 0; i < n; i++) out += '<path class="lf approved" transform="' + at(30, 102 - i * 3.500, i % 2 ? 1 : -1, .42 - i * .004) + '" d="' + LEAF + '"/>';
    return '<svg class="sprout" viewBox="0 0 60 112" aria-hidden="true">' + out + '<path class="soil" d="M14 109h32"/></svg>';
  }
  function key(s) { return '<svg class="key" viewBox="-2 -24 64 40" aria-hidden="true"><g class="lf ' + s + '">' + (s === 'missed' ? '<path d="M0 0L30 -8"/><circle cx="38" cy="-9" r="9"/>' : '<path d="' + LEAF + '"/>') + '</g></svg>'; }

  /* Five leaves, one for each S: the sign-in picture. */
  function five(names) {
    var out = '<path class="stem" d="M210 404C226 330 190 270 208 190C214 150 208 120 212 92"/>';
    [[207, 350, -1, 2.5], [208, 292, 1, 2.45], [203, 236, -1, 2.3], [208, 178, 1, 2.1], [211, 112, -1, 1.8]].forEach(function (l, i) {
      out += '<g class="lf approved" transform="' + at(l[0], l[1], l[2], l[3]) + '"><path d="' + LEAF + '"/><path class="vein" d="' + VEIN + '"/></g>' +
        '<text x="' + (l[0] + l[2] * (62 * l[3] - 2)) + '" y="' + (l[1] - 26 * l[3] - 2) + '" text-anchor="' + (l[2] < 0 ? 'end' : 'start') + '">' + esc(names[i]) + '</text>';
    });
    return '<svg class="plant five" viewBox="-40 10 500 452" aria-hidden="true">' + out + '<path class="pot" d="M142 410h136l-11 48H153z"/><path class="rim" d="M136 402h148v14H136z"/>' + [0, 1, 2, 3, 4, 5].map(function (i) { return '<path class="stripe" d="M' + (140 + i * 25) + ' 416l11 -14h11l-11 14z"/>'; }).join('') + '<text class="on-pot" x="210" y="450" text-anchor="middle">5S</text></svg>';
  }

  var PINS = { power: [236, 76], air: [306, 50], leak: [150, 214], waste: [319, 160] };
  function pin(x, y, a, n) {
    return '<g class="pin ' + (a || 'open') + '"><circle cx="' + x + '" cy="' + y + '" r="17"/>' + (a === 'yes' ? '<path d="M' + (x - 7) + ' ' + y + 'l5 6 9 -11"/>' : a === 'no' ? '<path d="M' + x + ' ' + (y - 8) + 'v9M' + x + ' ' + (y + 7) + 'v.1"/>' : a === 'na' ? '<path d="M' + (x - 6) + ' ' + y + 'h12"/>' : '<text x="' + x + '" y="' + (y + 6) + '" text-anchor="middle">' + n + '</text>') + '</g>';
  }
  function machine(list, ans) {
    return '<svg class="machine" viewBox="0 22 368 222" aria-hidden="true"><path class="floor" d="M0 236h368"/><g class="body"><path d="M96 66V42h60v24"/><path d="M54 64h196v164H54z"/><path class="glass" d="M76 84h112v82H76z"/><path class="white" d="M118 84v28h28V84M124 112l8 16 8-16z"/><path class="white" d="M94 166v-14h76v14"/><path class="dark" d="M204 84h32v46h-32z"/><path class="line" d="M54 186h196M96 228v-26h110v26M250 98h32V50h60"/><path class="white" d="M290 176h24v52h-24zM325 176h24v52h-24z"/></g>' +
      '<path class="lid1" d="M290 176h24v11h-24z"/><path class="lid2" d="M325 176h24v11h-24z"/><g class="lamps"><circle cx="213" cy="118" r="4"/><circle cx="226" cy="118" r="4"/></g>' + list.map(function (c, i) { return pin(PINS[c.key][0], PINS[c.key][1], ans[c.key], i + 1); }).join('') + '</svg>';
  }
  function dot(a, n) { return '<svg class="dot" viewBox="0 0 38 38" aria-hidden="true">' + pin(19, 19, a, n) + '</svg>'; }

  var SHEET = '<svg class="sheet-ic" viewBox="0 0 25 31" aria-hidden="true"><path d="M2 1.500h14l7 7v21H2z"/><path d="M16 1.500v7h7M7 14h11M7 19h11M7 24h7"/></svg>';
  var DROP = '<svg class="drop-ic" viewBox="0 0 29 38" aria-hidden="true"><path d="M14.500 2C20 12 27 18 27 25a12.500 11.500 0 0 1-25 0C2 18 9 12 14.500 2Z"/><path class="glint" d="M8 25a6.500 6 0 0 0 5 6"/></svg>';
  return { MARK: MARK, SHEET: SHEET, DROP: DROP, plant: plant, sprout: sprout, key: key, five: five, machine: machine, dot: dot };
})();
