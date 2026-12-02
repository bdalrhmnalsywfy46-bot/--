/* ==========================================================
   doll.js — محرك العروسة
   بيرسم العروسة SVG، وبيحرّكها، وبيحفظ إعداداتها في المتصفح،
   وبيخلّي صفحة العروسة ولوحة التحكم يتكلموا مع بعض لحظيًا.
   ========================================================== */
(function (global) {
  'use strict';

  var KEY = 'doll-state-v2';
  var ACT = 'doll-action-v2';

  var DEFAULTS = {
    name: 'لولو',
    skin: '#F7D0BF',
    hair: '#74442A',
    hairVolume: 1,
    eyeColor: '#5F86AD',
    outfit: '#F8E6E3',
    pattern: true,
    blush: 0.8,
    eyeSize: 1,
    lookX: 0,
    lookY: 0,
    follow: true,
    autoBlink: true,
    tilt: 0,
    nod: 0,
    armL: 6,
    armR: 6,
    brow: 0,
    mouth: 'wow',
    sleeping: false
  };

  /* w = نص عرض الفم، c = انحناءة (موجب = ابتسامة)، o = فتحة الفم */
  var MOUTHS = {
    wow:    { w: 15, c: 3,   o: 8 },
    smile:  { w: 24, c: 16,  o: 0 },
    laugh:  { w: 28, c: 12,  o: 24 },
    sad:    { w: 18, c: -14, o: 0 },
    flat:   { w: 16, c: 0,   o: 0 },
    kiss:   { w: 7,  c: 0,   o: 7 },
    sleepy: { w: 9,  c: 1,   o: 4 }
  };

  var DUR = { wave: 2600, giggle: 2400, cry: 3400, kiss: 1800, wow: 1700 };

  var PALETTES = {
    skin: [
      { n: 'فاتح', v: '#FBDCCB' }, { n: 'وردي', v: '#F7D0BF' },
      { n: 'قمحي', v: '#E4B08C' }, { n: 'برونزي', v: '#C48A62' },
      { n: 'داكن', v: '#8E5A3C' }
    ],
    hair: [
      { n: 'كستنائي', v: '#74442A' }, { n: 'أسود', v: '#2A1B17' },
      { n: 'أشقر', v: '#D9AE62' }, { n: 'نحاسي', v: '#B4532A' },
      { n: 'وردي', v: '#E58CB0' }, { n: 'أزرق', v: '#5B8FD6' }
    ],
    eyeColor: [
      { n: 'رمادي مزرق', v: '#5F86AD' }, { n: 'أزرق', v: '#3F86C9' }, { n: 'أخضر', v: '#4E9A6A' },
      { n: 'عسلي', v: '#9A6A34' }, { n: 'بني', v: '#5A3822' },
      { n: 'بنفسجي', v: '#8A5FC2' }
    ],
    outfit: [
      { n: 'وردي باهت', v: '#F8E6E3' }, { n: 'وردي', v: '#F6D3D6' }, { n: 'أزرق سماوي', v: '#C9DEF0' },
      { n: 'نعناع', v: '#CDE8D8' }, { n: 'أصفر', v: '#F8E6A8' },
      { n: 'لافندر', v: '#DCD2F0' }, { n: 'أبيض', v: '#FAF3EA' }
    ]
  };

  /* ---------- أدوات صغيرة ---------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function hex2rgb(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgb2hex(r, g, b) {
    return '#' + [r, g, b].map(function (v) {
      return Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
    }).join('');
  }
  /* p من -100 (أغمق) إلى 100 (أفتح) */
  function shade(h, p) {
    var c = hex2rgb(h), t = p < 0 ? 0 : 255, k = Math.abs(p) / 100;
    return rgb2hex(c[0] + (t - c[0]) * k, c[1] + (t - c[1]) * k, c[2] + (t - c[2]) * k);
  }
  function mix(a, b, k) {
    var x = hex2rgb(a), y = hex2rgb(b);
    return rgb2hex(x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k);
  }
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function load() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || '{}');
      return Object.assign({}, DEFAULTS, raw);
    } catch (e) { return Object.assign({}, DEFAULTS); }
  }
  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
  }

  /* ---------- الشعر الناعم المبعثر ---------- */
  function hairMarkup(hair, vol) {
    var r = rng(23);
    var cols = [shade(hair, -24), hair, mix(hair, '#C98A52', 0.38), mix(hair, '#E0AD74', 0.45)];
    var pick = function () { var k = r(); return k < .22 ? cols[0] : k < .55 ? cols[1] : k < .85 ? cols[2] : cols[3]; };
    var f = function (n) { return n.toFixed(1); };
    var circ = function (x, y, rad, c) {
      return '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(rad) + '" fill="' + c + '"/>';
    };
    var curl = function (x, y, rad) {
      var a = r() * Math.PI * 2, rr = rad * .55;
      var x1 = x + Math.cos(a) * rr, y1 = y + Math.sin(a) * rr;
      var x2 = x + Math.cos(a + 2.4) * rr, y2 = y + Math.sin(a + 2.4) * rr;
      return '<path d="M' + f(x1) + ' ' + f(y1) + 'A' + f(rr) + ' ' + f(rr) + ' 0 1 1 ' + f(x2) + ' ' + f(y2) +
        '" fill="none" stroke="' + shade(hair, -34) + '" stroke-width="2.4" stroke-linecap="round" opacity=".4"/>';
    };
    var strand = function (x0, y0, x1, y1, amp, w, c, op) {
      var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      var s = (r() < .5 ? -1 : 1) * amp;
      return '<path d="M' + f(x0) + ' ' + f(y0) + 'C' + f(x0 + dx * .3 + nx * s) + ' ' + f(y0 + dy * .3 + ny * s) + ' ' +
        f(x0 + dx * .7 - nx * s) + ' ' + f(y0 + dy * .7 - ny * s) + ' ' + f(x1) + ' ' + f(y1) +
        '" fill="none" stroke="' + c + '" stroke-width="' + f(w) + '" stroke-linecap="round" opacity="' + (op || 1) + '"/>';
    };
    var rs = 0.85 + 0.15 * vol;
    var back = '', front = '', i, a;

    /* كتلة الشعر الخلفية */
    [{ k: 1.2 + (vol - 1) * 0.2, rad: 30, step: 8 }, { k: 1.03 + (vol - 1) * 0.1, rad: 29, step: 8 }].forEach(function (ring) {
      for (a = 128; a <= 412; a += ring.step) {
        var ang = a * Math.PI / 180;
        var boost = Math.cos(ang) > 0 ? 1.1 : 1;
        var x = 200 + Math.cos(ang) * 125 * ring.k * boost;
        var y = 215 + Math.sin(ang) * 115 * ring.k;
        var rad = (ring.rad - 6 + r() * 8) * rs;
        back += circ(x, y, rad, pick());
      }
    });
    [-1, 1].forEach(function (side) {
      for (i = 0; i < 4; i++) {
        var x2 = 200 + side * (118 + (vol - 1) * 16 + r() * 10 - i * 2);
        var y2 = 258 + i * 26;
        back += circ(x2, y2, (24 - i * 3 + r() * 4) * rs, pick());
      }
    });
    /* خصل مموجة نازلة على الجنبين */
    [-1, 1].forEach(function (side) {
      var ext = side > 0 ? 1.15 : 1;
      for (i = 0; i < 10; i++) {
        back += strand(200 + (r() * 60 - 30), 100 + r() * 14,
          200 + side * (118 + (vol - 1) * 30 + r() * 45) * ext, 190 + r() * 140,
          16 + r() * 22, 6 + r() * 7, pick(), .95);
      }
      /* شعيرات طايرة */
      for (i = 0; i < 8; i++) {
        back += strand(200 + side * (100 + r() * 24), 140 + r() * 90,
          200 + side * (150 + r() * 55) * ext * (0.9 + 0.1 * vol), 110 + r() * 170,
          12 + r() * 14, 2.6, cols[3], .85);
      }
    });

    /* الغُرّة */
    for (a = 205; a <= 335; a += 9) {
      var g = a * Math.PI / 180;
      var fx = 200 + Math.cos(g) * 118, fy = 215 + Math.sin(g) * 108, fr = 17 + r() * 6;
      front += circ(fx, fy, fr, pick()) + curl(fx, fy, fr);
    }
    for (a = 235; a <= 305; a += 11) {
      var h = a * Math.PI / 180;
      var gx = 200 + Math.cos(h) * 100, gy = 215 + Math.sin(h) * 92, gr = 19 + r() * 6;
      front += circ(gx, gy, gr, pick());
    }
    for (i = 0; i < 18; i++) {
      var sd = i % 2 ? 1 : -1;
      var x1 = 215 + sd * (38 + r() * 98);
      var y1 = 146 + r() * 34 + (Math.abs(x1 - 215) > 90 ? 34 * r() : 0);
      front += strand(215 + (r() * 16 - 8), 100 + r() * 12, x1, y1, 10 + r() * 14, 5 + r() * 5, pick(), .95);
    }
    for (i = 0; i < 6; i++) {
      var sd2 = i % 2 ? 1 : -1;
      front += strand(215, 104, 215 + sd2 * (50 + r() * 70), 150 + r() * 25, 9, 2.4, cols[3], .75);
    }
    return { back: back, front: front };
  }

  /* ---------- رسم العروسة ---------- */
  function armMarkup(id, x, hit) {
    return '' +
      '<g id="dl-' + id + '" data-hit="' + hit + '" transform="translate(' + x + ' 382)">' +
        '<path d="M-21,-8 Q-26,50 -19,80 L21,80 Q27,50 21,-8 Z" style="fill:var(--outfit)"/>' +
        '<path class="pat" d="M-21,-8 Q-26,50 -19,80 L21,80 Q27,50 21,-8 Z" fill="url(#dl-pat)"/>' +
        '<path d="M-19,76 L19,76" style="stroke:var(--outfitD)" stroke-width="5" stroke-linecap="round"/>' +
        '<circle cx="0" cy="94" r="18" style="fill:var(--skin)"/>' +
        '<circle cx="' + (id === 'armL' ? 13 : -13) + '" cy="86" r="7" style="fill:var(--skin)"/>' +
        '<circle cx="0" cy="0" r="22" style="fill:var(--outfit)"/>' +
      '</g>';
  }

  function svgMarkup() {
    return '' +
'<svg class="doll-svg" viewBox="0 0 400 540" role="img" aria-label="العروسة" xmlns="http://www.w3.org/2000/svg">' +
'<defs>' +
  '<radialGradient id="dl-iris" cx="50%" cy="50%" r="50%">' +
    '<stop offset="0" style="stop-color:var(--eyeL)"/><stop offset=".45" style="stop-color:var(--eye)"/><stop offset=".85" style="stop-color:var(--eyeM)"/><stop offset="1" style="stop-color:var(--eyeD)"/>' +
  '</radialGradient>' +
  '<radialGradient id="dl-blush" cx="50%" cy="50%" r="50%">' +
    '<stop offset="0" stop-color="#F28B98" stop-opacity=".95"/><stop offset="1" stop-color="#F28B98" stop-opacity="0"/>' +
  '</radialGradient>' +
  '<pattern id="dl-pat" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">' +
    '<g style="fill:var(--patC)" opacity=".75">' +
      '<circle cx="11" cy="13" r="4.6"/><circle cx="6.5" cy="8.5" r="2.2"/><circle cx="15.5" cy="8.5" r="2.2"/>' +
      '<circle cx="33" cy="35" r="4.6"/><circle cx="28.5" cy="30.5" r="2.2"/><circle cx="37.5" cy="30.5" r="2.2"/>' +
    '</g>' +
  '</pattern>' +
  '<clipPath id="dl-clip"><ellipse cx="0" cy="0" rx="30" ry="28"/></clipPath>' +
'</defs>' +
'<g id="dl-rig">' +
  /* الجسم */
  '<g id="dl-body">' +
    '<g data-hit="body">' +
      '<path d="M104,392 Q106,352 160,342 L240,342 Q294,352 296,392 L312,512 L88,512 Z" style="fill:var(--outfit)"/>' +
      '<path class="pat" d="M104,392 Q106,352 160,342 L240,342 Q294,352 296,392 L312,512 L88,512 Z" fill="url(#dl-pat)"/>' +
      '<path d="M168,343 Q200,390 232,343 Z" style="fill:var(--skinD)"/>' +
      '<path d="M165,342 Q200,394 235,342" fill="none" style="stroke:var(--outfitD)" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M200,390 L200,512" style="stroke:var(--outfitD)" stroke-width="2.5" opacity=".5"/>' +
      '<circle cx="200" cy="418" r="6" fill="#C3CCD7" style="stroke:var(--outfitD)" stroke-width="1.5"/>' +
      '<circle cx="200" cy="452" r="6" fill="#C3CCD7" style="stroke:var(--outfitD)" stroke-width="1.5"/>' +
    '</g>' +
    armMarkup('armL', 124, 'arm') +
    armMarkup('armR', 276, 'arm') +
  '</g>' +
  /* الراس */
  '<g id="dl-head" data-hit="head">' +
    '<g id="dl-hairBack"></g>' +
    '<path d="M176,316 h48 v38 q-24,18 -48,0z" style="fill:var(--skinD)"/>' +
    '<ellipse cx="78" cy="238" rx="17" ry="24" style="fill:var(--skin)"/>' +
    '<ellipse cx="322" cy="238" rx="17" ry="24" style="fill:var(--skin)"/>' +
    '<ellipse cx="78" cy="240" rx="8" ry="13" style="fill:var(--skinD)" opacity=".35"/>' +
    '<ellipse cx="322" cy="240" rx="8" ry="13" style="fill:var(--skinD)" opacity=".35"/>' +
    '<circle cx="78" cy="264" r="2.6" fill="#E9C46A"/><circle cx="322" cy="264" r="2.6" fill="#E9C46A"/>' +
    '<ellipse cx="200" cy="215" rx="125" ry="115" style="fill:var(--skin)"/>' +
    '<ellipse cx="200" cy="262" rx="118" ry="70" style="fill:var(--skin)"/>' +
    '<ellipse cx="190" cy="150" rx="62" ry="28" fill="#fff" opacity=".16"/>' +
    '<ellipse cx="200" cy="330" rx="66" ry="10" style="fill:var(--skinD)" opacity=".14"/>' +
    '<ellipse id="dl-blushL" cx="112" cy="270" rx="36" ry="25" fill="url(#dl-blush)"/>' +
    '<ellipse id="dl-blushR" cx="288" cy="270" rx="36" ry="25" fill="url(#dl-blush)"/>' +
    eyeMarkup('L', 152) + eyeMarkup('R', 248) +
    '<path id="dl-browL" fill="none" stroke-linecap="round" stroke-width="4.5" style="stroke:var(--browC)" opacity=".38"/>' +
    '<path id="dl-browR" fill="none" stroke-linecap="round" stroke-width="4.5" style="stroke:var(--browC)" opacity=".38"/>' +
    '<ellipse cx="200" cy="268" rx="13" ry="9" fill="#F0959A" opacity=".38"/>' +
    '<ellipse cx="193" cy="271" rx="2.6" ry="1.8" style="fill:var(--skinD)" opacity=".6"/><ellipse cx="207" cy="271" rx="2.6" ry="1.8" style="fill:var(--skinD)" opacity=".6"/>' +
    '<ellipse cx="200" cy="261" rx="5" ry="3" fill="#fff" opacity=".5"/>' +
    '<ellipse cx="200" cy="328" rx="10" ry="4" style="fill:var(--skinD)" opacity=".18"/>' +
    '<path id="dl-mouth" stroke="#D4707C" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<g id="dl-tears" opacity="0">' +
      '<path id="dl-tearL" d="M0,-9 Q7,2 0,8 Q-7,2 0,-9Z" fill="#9AD5F5"/>' +
      '<path id="dl-tearR" d="M0,-9 Q7,2 0,8 Q-7,2 0,-9Z" fill="#9AD5F5"/>' +
    '</g>' +
    '<g id="dl-hairFront"></g>' +
  '</g>' +
  /* الغطا */
  '<path d="M30,540 Q22,492 110,482 Q200,468 290,482 Q378,492 370,540Z" fill="#FFF8F1"/>' +
  '<path d="M104,504 Q150,486 200,500 T296,498" fill="none" stroke="#EADFD3" stroke-width="3" stroke-linecap="round"/>' +
  '<g id="dl-fx" pointer-events="none"></g>' +
'</g>' +
'</svg>';
  }

  function eyeMarkup(side, x) {
    return '' +
    '<g id="dl-eye' + side + '" transform="translate(' + x + ' 226)">' +
      '<g clip-path="url(#dl-clip)">' +
        '<ellipse rx="30" ry="28" fill="#F7F9FF"/>' +
        '<g class="iris">' +
          '<circle r="22" fill="url(#dl-iris)"/>' +
          '<circle r="20.5" fill="none" style="stroke:var(--eyeD)" stroke-width="3" opacity=".85"/>' +
          '<circle r="9.5" fill="#14141F"/>' +
          '<circle cx="-7" cy="-8" r="6.4" fill="#fff"/>' +
          '<circle cx="7" cy="7" r="3" fill="#fff" opacity=".85"/>' +
        '</g>' +
        '<ellipse cy="-27" rx="30" ry="11" fill="#5A3A2A" opacity=".16"/>' +
        '<path class="lid" style="fill:var(--skin)"/>' +
      '</g>' +
      '<path d="M-27,-34 Q0,-44 27,-34" fill="none" style="stroke:var(--skinD)" stroke-width="2.2" stroke-linecap="round" opacity=".4"/>' +
      '<path class="lashTop" d="M-31,2 A31,29 0 0 1 31,2" fill="none" stroke="#4A2C22" stroke-width="3.2" stroke-linecap="round"/>' +
      '<path class="lashClosed" fill="none" stroke="#4A2C22" stroke-width="3.2" stroke-linecap="round"/>' +
    '</g>';
  }

  /* ---------- الكلاس الرئيسي ---------- */
  function Doll(el, opts) {
    this.el = el;
    this.opts = Object.assign({ interactive: false, pointer: false }, opts || {});
    el.innerHTML = svgMarkup();
    this.svg = el.querySelector('svg');
    this.state = load();
    this.fx = {};
    this.pointer = null;
    this.blinkUntil = 0;
    this.nextBlink = performance.now() + 1800;
    this.onState = null;
    this._hairKey = '';
    this._zTimer = null;

    var q = this.q = function (id) { return el.querySelector('#dl-' + id); };
    this.parts = {
      head: q('head'), armL: q('armL'), armR: q('armR'),
      eyeL: q('eyeL'), eyeR: q('eyeR'),
      browL: q('browL'), browR: q('browR'),
      mouth: q('mouth'), blushL: q('blushL'), blushR: q('blushR'),
      tears: q('tears'), tearL: q('tearL'), tearR: q('tearR'),
      fx: q('fx'), hairBack: q('hairBack'), hairFront: q('hairFront')
    };

    this.applyStatic();
    this.cur = this.targets(performance.now());
    this.render(performance.now());
    this.bind();
    this.syncSleepTimer();
    var self = this, last = performance.now();
    (function frame(now) {
      var dt = Math.min(now - last, 60); last = now;
      self.tick(now, dt);
      requestAnimationFrame(frame);
    })(last);
  }

  Doll.prototype.applyStatic = function () {
    var s = this.state, st = this.svg.style;
    st.setProperty('--skin', s.skin);
    st.setProperty('--skinD', shade(s.skin, -14));
    st.setProperty('--eye', s.eyeColor);
    st.setProperty('--eyeD', shade(s.eyeColor, -58));
    st.setProperty('--eyeM', shade(s.eyeColor, -22));
    st.setProperty('--eyeL', shade(s.eyeColor, 28));
    st.setProperty('--outfit', s.outfit);
    st.setProperty('--outfitD', shade(s.outfit, -18));
    st.setProperty('--patC', mix(s.outfit, '#B89A78', 0.6));
    st.setProperty('--browC', shade(s.hair, 8));
    var pats = this.svg.querySelectorAll('.pat');
    for (var i = 0; i < pats.length; i++) pats[i].style.display = s.pattern ? '' : 'none';
    var key = s.hair + '|' + s.hairVolume;
    if (key !== this._hairKey) {
      this._hairKey = key;
      var h = hairMarkup(s.hair, s.hairVolume);
      this.parts.hairBack.innerHTML = h.back;
      this.parts.hairFront.innerHTML = h.front;
    }
  };

  Doll.prototype.set = function (partial) {
    Object.assign(this.state, partial);
    save(this.state);
    this.applyStatic();
    if ('sleeping' in partial) this.syncSleepTimer();
    if (this.onState) this.onState(this.state, false);
  };

  Doll.prototype.reset = function () {
    this.state = Object.assign({}, DEFAULTS);
    save(this.state);
    this.applyStatic();
    this.syncSleepTimer();
    if (this.onState) this.onState(this.state, false);
  };

  Doll.prototype.play = function (name, broadcast) {
    if (broadcast === undefined) broadcast = true;
    if (name === 'sleep') { this.set({ sleeping: !this.state.sleeping }); return; }
    if (name === 'blink') { this.blinkUntil = performance.now() + 140; }
    else { this.fx[name] = performance.now(); }
    if (name === 'kiss') this.hearts();
    if (broadcast) {
      try { localStorage.setItem(ACT, JSON.stringify({ name: name, t: Date.now(), r: Math.random() })); } catch (e) { /* ignore */ }
    }
  };

  Doll.prototype.bind = function () {
    var self = this;
    window.addEventListener('storage', function (e) {
      if (e.key === KEY) {
        self.state = load();
        self.applyStatic();
        self.syncSleepTimer();
        if (self.onState) self.onState(self.state, true);
      } else if (e.key === ACT && e.newValue) {
        try { self.play(JSON.parse(e.newValue).name, false); } catch (err) { /* ignore */ }
      }
    });
    if (this.opts.pointer) {
      window.addEventListener('pointermove', function (e) {
        var r = self.svg.getBoundingClientRect();
        var cx = r.left + r.width / 2, cy = r.top + r.height * 0.42;
        self.pointer = {
          x: clamp((e.clientX - cx) / (r.width * 0.6), -1, 1),
          y: clamp((e.clientY - cy) / (r.height * 0.5), -1, 1)
        };
      });
      document.addEventListener('pointerleave', function () { self.pointer = null; });
    }
    if (this.opts.interactive) {
      this.svg.addEventListener('click', function (e) {
        var hit = e.target.closest('[data-hit]');
        if (!hit) return;
        var t = hit.getAttribute('data-hit');
        self.play(t === 'arm' ? 'wave' : 'giggle');
      });
    }
  };

  Doll.prototype.syncSleepTimer = function () {
    var self = this;
    if (this.state.sleeping && !this._zTimer) {
      this._zTimer = setInterval(function () { self.zzz(); }, 1400);
      this.zzz();
    } else if (!this.state.sleeping && this._zTimer) {
      clearInterval(this._zTimer); this._zTimer = null;
    }
  };

  /* قيم الهدف في كل لحظة */
  Doll.prototype.targets = function (now) {
    var s = this.state, F = this.fx;
    var act = function (n) { return F[n] != null && now - F[n] < DUR[n] ? now - F[n] : -1; };
    var m = MOUTHS[s.mouth] || MOUTHS.wow;
    var t = {
      lookX: s.lookX, lookY: s.lookY, tilt: s.tilt, nod: s.nod,
      armL: s.armL, armR: s.armR, lid: 0, brow: s.brow, ang: 0,
      blush: s.blush, eyeSize: s.eyeSize, cry: 0,
      w: m.w, c: m.c, o: m.o
    };
    if (s.mouth === 'sad') t.ang = 5;
    if (s.follow && this.pointer) {
      t.lookX = this.pointer.x; t.lookY = this.pointer.y;
      t.tilt += this.pointer.x * 3; t.nod += this.pointer.y * 3;
    }
    if (s.sleeping) {
      t.lid = 1; t.w = MOUTHS.sleepy.w; t.c = MOUTHS.sleepy.c; t.o = MOUTHS.sleepy.o;
      t.tilt = s.tilt + 7; t.nod = s.nod + 6; t.lookX = 0; t.lookY = 0.3;
    }
    if (this.blinkUntil > now) t.lid = 1;

    var e, w;
    if ((e = act('wave')) >= 0) {
      t.armR = 138 + Math.sin(e / 95) * 17;
      t.w = MOUTHS.smile.w; t.c = MOUTHS.smile.c; t.o = MOUTHS.smile.o;
      t.tilt += 5;
    }
    if ((e = act('giggle')) >= 0) {
      w = Math.sin(e / 105);
      t.w = MOUTHS.laugh.w; t.c = MOUTHS.laugh.c; t.o = MOUTHS.laugh.o;
      t.lid = Math.max(t.lid, 0.5); t.tilt += w * 5; t.nod += Math.abs(w) * 5;
      t.blush = 1; t.brow = Math.max(t.brow, 0.4);
    }
    if ((e = act('cry')) >= 0) {
      t.w = 20; t.c = -10; t.o = 14; t.ang = 6; t.cry = 1;
      t.lid = Math.max(t.lid, 0.3); t.tilt -= 4; t.brow = Math.min(t.brow, -0.2);
    }
    if ((e = act('kiss')) >= 0) {
      t.w = MOUTHS.kiss.w; t.c = MOUTHS.kiss.c; t.o = MOUTHS.kiss.o;
      t.lid = Math.max(t.lid, 0.35); t.brow = Math.max(t.brow, 0.3); t.blush = 1; t.tilt += 4;
    }
    if ((e = act('wow')) >= 0) {
      t.w = 14; t.c = 0; t.o = 17; t.brow = 1; t.eyeSize = s.eyeSize * 1.12;
    }
    return t;
  };

  Doll.prototype.tick = function (now, dt) {
    var s = this.state;
    if (s.autoBlink && !s.sleeping && now > this.nextBlink) {
      this.blinkUntil = now + 130;
      this.nextBlink = now + (Math.random() < 0.2 ? 350 : 2200 + Math.random() * 3500);
    }
    var t = this.targets(now), c = this.cur;
    var k = 1 - Math.pow(1 - 0.16, dt / 16.7);
    var kl = 1 - Math.pow(1 - 0.5, dt / 16.7);
    for (var key in t) {
      if (Object.prototype.hasOwnProperty.call(t, key)) {
        c[key] += (t[key] - c[key]) * (key === 'lid' ? kl : k);
      }
    }
    this.render(now);
  };

  Doll.prototype.render = function (now) {
    var c = this.cur, p = this.parts, s = this.state;

    /* الراس */
    p.head.setAttribute('transform', 'translate(0 ' + c.nod.toFixed(2) + ') rotate(' + c.tilt.toFixed(2) + ' 200 335)');
    /* الإيدين */
    p.armL.setAttribute('transform', 'translate(124 382) rotate(' + c.armL.toFixed(2) + ')');
    p.armR.setAttribute('transform', 'translate(276 382) rotate(' + (-c.armR).toFixed(2) + ')');

    /* العيون */
    var len = Math.hypot(c.lookX, c.lookY), lx = c.lookX, ly = c.lookY;
    if (len > 1) { lx /= len; ly /= len; }
    var ix = lx * 9, iy = ly * 7;
    var edge = -28 + 56 * c.lid - 3 * (1 - c.lid);
    var lidD = 'M-50,-60 H50 V' + edge.toFixed(2) + ' H30 Q0,' + (edge + 16 * c.lid).toFixed(2) + ' -30,' + edge.toFixed(2) + ' H-50 Z';
    var lashD = 'M-30,' + edge.toFixed(2) + ' Q0,' + (edge + 16 * c.lid).toFixed(2) + ' 30,' + edge.toFixed(2);
    ['L', 'R'].forEach(function (sd) {
      var g = p['eye' + sd], x = sd === 'L' ? 152 : 248;
      g.setAttribute('transform', 'translate(' + x + ' 226) scale(' + c.eyeSize.toFixed(3) + ')');
      g.querySelector('.iris').setAttribute('transform', 'translate(' + ix.toFixed(2) + ' ' + iy.toFixed(2) + ')');
      g.querySelector('.lid').setAttribute('d', lidD);
      var lc = g.querySelector('.lashClosed');
      lc.setAttribute('d', lashD);
      lc.setAttribute('opacity', clamp(c.lid * 1.6 - 0.2, 0, 1).toFixed(2));
      g.querySelector('.lashTop').setAttribute('opacity', clamp(1 - c.lid * 1.6, 0, 1).toFixed(2));
    });

    /* الحواجب */
    var by = 182 - c.brow * 8 - (c.eyeSize - 1) * 20;
    var a = c.ang;
    p.browL.setAttribute('d', 'M' + (152 - 22) + ',' + (by + 4 + a).toFixed(1) + ' Q152,' + (by - 5).toFixed(1) + ' ' + (152 + 22) + ',' + (by + 4 - a).toFixed(1));
    p.browR.setAttribute('d', 'M' + (248 - 22) + ',' + (by + 4 - a).toFixed(1) + ' Q248,' + (by - 5).toFixed(1) + ' ' + (248 + 22) + ',' + (by + 4 + a).toFixed(1));

    /* الفم */
    var cy = 304, w = Math.max(c.w, 2), cv = c.c, o = Math.max(c.o, 0);
    p.mouth.setAttribute('d',
      'M' + (200 - w).toFixed(1) + ',' + cy +
      ' Q200,' + (cy + cv).toFixed(1) + ' ' + (200 + w).toFixed(1) + ',' + cy +
      ' Q200,' + (cy + cv + 2 * o).toFixed(1) + ' ' + (200 - w).toFixed(1) + ',' + cy + ' Z');
    p.mouth.style.fill = mix('#E58E96', '#8E3B45', clamp(o / 7, 0, 1));

    /* الخدود */
    p.blushL.setAttribute('opacity', clamp(c.blush, 0, 1).toFixed(2));
    p.blushR.setAttribute('opacity', clamp(c.blush, 0, 1).toFixed(2));

    /* الدموع */
    var ph = (now % 1000) / 1000, ph2 = ((now + 500) % 1000) / 1000;
    p.tears.setAttribute('opacity', clamp(c.cry, 0, 1).toFixed(2));
    p.tearL.setAttribute('transform', 'translate(' + (140 + ix * 0.2) + ' ' + (258 + ph * 38).toFixed(1) + ')');
    p.tearR.setAttribute('transform', 'translate(' + (260) + ' ' + (258 + ph2 * 38).toFixed(1) + ')');
    p.tearL.setAttribute('opacity', (1 - ph * 0.9).toFixed(2));
    p.tearR.setAttribute('opacity', (1 - ph2 * 0.9).toFixed(2));
  };

  /* ---------- مؤثرات: قلوب و Zzz ---------- */
  Doll.prototype.floatText = function (txt, x, y, dx, dy, size, fill, dur) {
    if (!this.parts.fx || !this.parts.fx.animate) return;
    var ns = 'http://www.w3.org/2000/svg';
    var t = document.createElementNS(ns, 'text');
    t.textContent = txt;
    t.setAttribute('x', x); t.setAttribute('y', y);
    t.setAttribute('font-size', size);
    t.setAttribute('font-weight', '800');
    t.setAttribute('text-anchor', 'middle');
    t.setAttribute('fill', fill);
    t.setAttribute('font-family', "'Baloo Bhaijaan 2', sans-serif");
    this.parts.fx.appendChild(t);
    var an = t.animate([
      { transform: 'translate(0px,0px) scale(.6)', opacity: 0 },
      { opacity: 1, offset: 0.2 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1.2)', opacity: 0 }
    ], { duration: dur, easing: 'ease-out' });
    an.onfinish = function () { t.remove(); };
  };

  Doll.prototype.hearts = function () {
    var self = this;
    for (var i = 0; i < 3; i++) {
      (function (i) {
        setTimeout(function () {
          self.floatText('♥', 200 + (Math.random() * 50 - 25), 292,
            (Math.random() * 90 - 45), -130, 26 + Math.random() * 10, '#F0687B', 1600);
        }, i * 260);
      })(i);
    }
  };

  Doll.prototype.zzz = function () {
    this.floatText('z', 318, 170, 28, -70, 28, '#5E7FA6', 2600);
    var self = this;
    setTimeout(function () { self.floatText('Z', 330, 150, 34, -80, 36, '#5E7FA6', 2800); }, 600);
  };

  Doll.DEFAULTS = DEFAULTS;
  Doll.MOUTHS = MOUTHS;
  Doll.PALETTES = PALETTES;
  Doll.load = load;
  global.Doll = Doll;
})(window);
