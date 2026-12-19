/* ==========================================================
   doll.js — الشخصية المرسومة (SVG) + الحركة
   بتتكلم (الفم بيتحرك مع الصوت)، وبتفكّر، وبتسمعك،
   وبتعمل تعبيرات: سعيدة / ضحك / حب / مفاجأة / زعل / نعاس / خجل.
   ========================================================== */
(function (global) {
  'use strict';

  var KEY = 'doll-ai-v4';
  var ACT = 'doll-ai-act-v4';

  var DEFAULTS = {
    name: 'دودو',
    skin: '#F6CDB9',
    hair: '#6B3F26',
    hairVolume: 1,
    eyeColor: '#5F86AD',
    outfit: '#F8E6E3',
    pattern: true,
    blush: 0.75,
    bg: 0,
    follow: true,
    autoBlink: true,
    sleeping: false
  };

  /* w = نص عرض الفم، c = انحناءة (موجب = ابتسامة)، o = فتحة الفم */
  var MOUTHS = {
    rest:   { w: 14, c: 3,   o: 5 },
    wow:    { w: 15, c: 3,   o: 9 },
    smile:  { w: 24, c: 16,  o: 0 },
    laugh:  { w: 28, c: 12,  o: 24 },
    sad:    { w: 18, c: -14, o: 0 },
    flat:   { w: 15, c: 1,   o: 0 },
    kiss:   { w: 7,  c: 0,   o: 7 },
    sleepy: { w: 9,  c: 1,   o: 4 }
  };

  /* التعبيرات اللي chat.js بيطلبها */
  var EMOTES = {
    happy:   { mouth: 'smile',  brow: 0.3 },
    laugh:   { mouth: 'laugh',  brow: 0.4, act: 'giggle' },
    love:    { mouth: 'kiss',   blush: 0.4, act: 'kiss' },
    wow:     { mouth: 'wow',    brow: 1,   act: 'wow' },
    sad:     { mouth: 'sad',    brow: -0.3, ang: 5 },
    sleepy:  { mouth: 'sleepy', lid: 0.55 },
    shy:     { mouth: 'smile',  blush: 0.5, lookX: -0.6, lookY: 0.6, tilt: 6 },
    neutral: { mouth: 'rest' }
  };

  var DUR = { wave: 2600, giggle: 2400, cry: 3400, kiss: 1800, wow: 1700, nod: 1500, shake: 1500 };

  var BGS = [
    { n: 'سماوي',  wall: '#DCE8F2', arch: '#F5CDD1' },
    { n: 'وردي',   wall: '#F8E1E4', arch: '#DCE8F2' },
    { n: 'نعناع',  wall: '#DDEFE4', arch: '#F9E7B8' },
    { n: 'أصفر',   wall: '#FBEFC8', arch: '#F5CDD1' },
    { n: 'لافندر', wall: '#E6E0F3', arch: '#F8D9E0' }
  ];

  var PALETTES = {
    skin: [
      { n: 'فاتح', v: '#FBDCCB' }, { n: 'وردي', v: '#F6CDB9' },
      { n: 'قمحي', v: '#E4B08C' }, { n: 'برونزي', v: '#C48A62' }, { n: 'داكن', v: '#8E5A3C' }
    ],
    hair: [
      { n: 'كستنائي', v: '#6B3F26' }, { n: 'أسود', v: '#2A1B17' }, { n: 'أشقر', v: '#D9AE62' },
      { n: 'نحاسي', v: '#B4532A' }, { n: 'وردي', v: '#E58CB0' }, { n: 'أزرق', v: '#5B8FD6' }
    ],
    eyeColor: [
      { n: 'رمادي مزرق', v: '#5F86AD' }, { n: 'أزرق', v: '#3F86C9' }, { n: 'أخضر', v: '#4E9A6A' },
      { n: 'عسلي', v: '#9A6A34' }, { n: 'بني', v: '#5A3822' }, { n: 'بنفسجي', v: '#8A5FC2' }
    ],
    outfit: [
      { n: 'وردي باهت', v: '#F8E6E3' }, { n: 'وردي', v: '#F6D3D6' }, { n: 'أزرق سماوي', v: '#C9DEF0' },
      { n: 'نعناع', v: '#CDE8D8' }, { n: 'أصفر', v: '#F8E6A8' }, { n: 'لافندر', v: '#DCD2F0' }
    ]
  };

  /* ---------- أدوات ---------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hex2rgb(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgb2hex(r, g, b) {
    return '#' + [r, g, b].map(function (v) { return Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0'); }).join('');
  }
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
    try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY) || '{}')); }
    catch (e) { return Object.assign({}, DEFAULTS); }
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ignore */ } }

  /* ---------- الشعر المجعد (ثلاثي الأبعاد بالتظليل) ---------- */
  function hairMarkup(hair, vol) {
    var r = rng(23);
    var dark = shade(hair, -30), lite = mix(hair, '#B98255', 0.3), hi = mix(hair, '#E3B98A', 0.55);
    var cols = [dark, hair, hair, lite, lite];
    var pick = function () { return cols[Math.floor(r() * cols.length)]; };
    var f = function (n) { return n.toFixed(1); };
    var ball = function (x, y, rad, c) {
      return '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(rad) + '" fill="' + c + '"/>' +
        '<circle cx="' + f(x - rad * 0.28) + '" cy="' + f(y - rad * 0.32) + '" r="' + f(rad * 0.5) + '" fill="' + hi + '" opacity=".22"/>';
    };
    var curl = function (x, y, rad) {
      var a = r() * Math.PI * 2, rr = rad * 0.55;
      var x1 = x + Math.cos(a) * rr, y1 = y + Math.sin(a) * rr;
      var x2 = x + Math.cos(a + 2.4) * rr, y2 = y + Math.sin(a + 2.4) * rr;
      return '<path d="M' + f(x1) + ' ' + f(y1) + 'A' + f(rr) + ' ' + f(rr) + ' 0 1 1 ' + f(x2) + ' ' + f(y2) +
        '" fill="none" stroke="' + dark + '" stroke-width="2.4" stroke-linecap="round" opacity=".38"/>';
    };
    var strand = function (x0, y0, x1, y1, amp, w, c, op) {
      var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      var s = (r() < 0.5 ? -1 : 1) * amp;
      return '<path d="M' + f(x0) + ' ' + f(y0) + 'C' + f(x0 + dx * 0.3 + nx * s) + ' ' + f(y0 + dy * 0.3 + ny * s) + ' ' +
        f(x0 + dx * 0.7 - nx * s) + ' ' + f(y0 + dy * 0.7 - ny * s) + ' ' + f(x1) + ' ' + f(y1) +
        '" fill="none" stroke="' + c + '" stroke-width="' + f(w) + '" stroke-linecap="round" opacity="' + (op || 1) + '"/>';
    };
    var rs = 0.85 + 0.15 * vol, back = '', front = '', i, a;

    [{ k: 1.2 + (vol - 1) * 0.2, rad: 31, step: 8 }, { k: 1.03 + (vol - 1) * 0.1, rad: 30, step: 8 }].forEach(function (ring) {
      for (a = 128; a <= 412; a += ring.step) {
        var ang = a * Math.PI / 180;
        var x = 200 + Math.cos(ang) * 125 * ring.k, y = 215 + Math.sin(ang) * 115 * ring.k;
        var rad = (ring.rad - 6 + r() * 8) * rs;
        back += ball(x, y, rad, pick()) + curl(x, y, rad);
      }
    });
    [-1, 1].forEach(function (side) {
      for (i = 0; i < 4; i++) {
        var x2 = 200 + side * (118 + (vol - 1) * 16 + r() * 10 - i * 2), y2 = 258 + i * 26;
        var rad2 = (25 - i * 3 + r() * 4) * rs;
        back += ball(x2, y2, rad2, pick()) + curl(x2, y2, rad2);
      }
      for (i = 0; i < 9; i++) {
        back += strand(200 + (r() * 60 - 30), 100 + r() * 14,
          200 + side * (118 + (vol - 1) * 30 + r() * 42), 190 + r() * 130,
          16 + r() * 20, 6 + r() * 6, pick(), 0.95);
      }
      for (i = 0; i < 6; i++) {
        back += strand(200 + side * (100 + r() * 24), 140 + r() * 90,
          200 + side * (148 + r() * 40), 120 + r() * 160, 12 + r() * 12, 2.4, hi, 0.7);
      }
    });

    for (a = 205; a <= 335; a += 9) {
      var g = a * Math.PI / 180;
      var fx = 200 + Math.cos(g) * 118, fy = 215 + Math.sin(g) * 108, fr = 17 + r() * 6;
      front += ball(fx, fy, fr, pick()) + curl(fx, fy, fr);
    }
    for (a = 235; a <= 305; a += 11) {
      var h = a * Math.PI / 180;
      front += ball(200 + Math.cos(h) * 100, 215 + Math.sin(h) * 92, 19 + r() * 6, pick());
    }
    for (i = 0; i < 16; i++) {
      var sd = i % 2 ? 1 : -1;
      var x1 = 212 + sd * (36 + r() * 92);
      var y1 = 146 + r() * 32 + (Math.abs(x1 - 212) > 88 ? 32 * r() : 0);
      front += strand(212 + (r() * 16 - 8), 100 + r() * 12, x1, y1, 10 + r() * 12, 5 + r() * 4, pick(), 0.95);
    }
    for (i = 0; i < 6; i++) {
      var sd2 = i % 2 ? 1 : -1;
      front += strand(212, 104, 212 + sd2 * (50 + r() * 66), 150 + r() * 22, 9, 2.4, hi, 0.7);
    }
    return { back: back, front: front };
  }

  /* ---------- رسم الشخصية ---------- */
  function armMarkup(id, x) {
    var d = 'M-21,-8 Q-26,50 -19,80 L21,80 Q27,50 21,-8 Z';
    return '<g id="dl-' + id + '" data-hit="arm" transform="translate(' + x + ' 382)">' +
      '<path d="' + d + '" fill="url(#dl-cloth)"/>' +
      '<path class="pat" d="' + d + '" fill="url(#dl-pat)"/>' +
      '<path d="M-19,76 L19,76" style="stroke:var(--outfitD)" stroke-width="5" stroke-linecap="round"/>' +
      '<circle cx="0" cy="94" r="18" fill="url(#dl-face)"/>' +
      '<circle cx="' + (id === 'armL' ? 13 : -13) + '" cy="86" r="7" style="fill:var(--skin)"/>' +
      '<circle cx="0" cy="0" r="22" fill="url(#dl-cloth)"/>' +
      '</g>';
  }

  function eyeMarkup(side, x) {
    return '<g id="dl-eye' + side + '" transform="translate(' + x + ' 226)">' +
      '<g clip-path="url(#dl-clip)">' +
        '<ellipse rx="30" ry="28" fill="url(#dl-sclera)"/>' +
        '<g class="iris">' +
          '<circle r="22" fill="url(#dl-iris)"/>' +
          '<circle r="20.5" fill="none" style="stroke:var(--eyeD)" stroke-width="3" opacity=".8"/>' +
          '<circle r="9.5" fill="#12121C"/>' +
          '<path d="M-14,10 A17,17 0 0 0 14,10" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".28"/>' +
          '<circle cx="-7.5" cy="-9" r="7" fill="#fff"/>' +
          '<circle cx="8" cy="7.5" r="3.4" fill="#fff" opacity=".9"/>' +
        '</g>' +
        '<ellipse cy="-26" rx="30" ry="11" fill="#5A3A2A" opacity=".15"/>' +
        '<path class="lid" style="fill:var(--skin)"/>' +
      '</g>' +
      '<path class="lashTop" d="M-32,3 A32,30 0 0 1 32,3" fill="none" stroke="#3E2420" stroke-width="3.8" stroke-linecap="round"/>' +
      '<path class="flick" d="' + (side === 'L' ? 'M-31,2 q-6,-1 -9,-7' : 'M31,2 q6,-1 9,-7') + '" fill="none" stroke="#3E2420" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M-27,-35 Q0,-45 27,-35" fill="none" style="stroke:var(--skinD)" stroke-width="2.2" stroke-linecap="round" opacity=".35"/>' +
      '<path class="lashClosed" fill="none" stroke="#3E2420" stroke-width="3.4" stroke-linecap="round" opacity="0"/>' +
      '</g>';
  }

  function svgMarkup() {
    var head = 'M72,212 C72,138 128,96 200,96 C272,96 328,138 328,212 C328,288 272,338 200,338 C128,338 72,288 72,212Z';
    var torso = 'M104,392 Q106,352 160,342 L240,342 Q294,352 296,392 L312,512 L88,512 Z';
    return '' +
'<svg class="doll-svg" viewBox="0 0 400 540" role="img" aria-label="الشخصية" xmlns="http://www.w3.org/2000/svg">' +
'<defs>' +
  '<radialGradient id="dl-face" cx="42%" cy="34%" r="78%">' +
    '<stop offset="0" style="stop-color:var(--skinL)"/><stop offset=".55" style="stop-color:var(--skin)"/><stop offset="1" style="stop-color:var(--skinD)"/>' +
  '</radialGradient>' +
  '<radialGradient id="dl-iris" cx="50%" cy="50%" r="50%">' +
    '<stop offset="0" style="stop-color:var(--eyeL)"/><stop offset=".45" style="stop-color:var(--eye)"/><stop offset=".85" style="stop-color:var(--eyeM)"/><stop offset="1" style="stop-color:var(--eyeD)"/>' +
  '</radialGradient>' +
  '<linearGradient id="dl-sclera" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EEF2FA"/><stop offset=".4" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E4EAF4"/></linearGradient>' +
  '<radialGradient id="dl-blush" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#F26D86" stop-opacity=".9"/><stop offset="1" stop-color="#F26D86" stop-opacity="0"/></radialGradient>' +
  '<linearGradient id="dl-lip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F59AA6"/><stop offset="1" stop-color="#DC6A7C"/></linearGradient>' +
  '<linearGradient id="dl-cloth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--outfitL)"/><stop offset="1" style="stop-color:var(--outfit)"/></linearGradient>' +
  '<pattern id="dl-pat" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">' +
    '<g style="fill:var(--patC)" opacity=".75">' +
      '<circle cx="11" cy="13" r="4.6"/><circle cx="6.5" cy="8.5" r="2.2"/><circle cx="15.5" cy="8.5" r="2.2"/>' +
      '<circle cx="33" cy="35" r="4.6"/><circle cx="28.5" cy="30.5" r="2.2"/><circle cx="37.5" cy="30.5" r="2.2"/>' +
    '</g>' +
  '</pattern>' +
  '<clipPath id="dl-clip"><ellipse cx="0" cy="0" rx="30" ry="28"/></clipPath>' +
'</defs>' +
'<g id="dl-rig">' +
  '<g id="dl-body">' +
    '<g data-hit="body">' +
      '<path d="' + torso + '" fill="url(#dl-cloth)"/>' +
      '<path class="pat" d="' + torso + '" fill="url(#dl-pat)"/>' +
      '<path d="M168,343 Q200,390 232,343 Z" style="fill:var(--skinD)"/>' +
      '<path d="M165,342 Q200,394 235,342" fill="none" style="stroke:var(--outfitD)" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M200,390 L200,512" style="stroke:var(--outfitD)" stroke-width="2.5" opacity=".5"/>' +
      '<circle cx="200" cy="418" r="6" fill="#C3CCD7" style="stroke:var(--outfitD)" stroke-width="1.5"/>' +
      '<circle cx="200" cy="452" r="6" fill="#C3CCD7" style="stroke:var(--outfitD)" stroke-width="1.5"/>' +
    '</g>' +
    armMarkup('armL', 124) + armMarkup('armR', 276) +
  '</g>' +
  '<g id="dl-head" data-hit="head">' +
    '<g id="dl-hairBack"></g>' +
    '<path d="M176,316 h48 v38 q-24,18 -48,0z" style="fill:var(--skinD)"/>' +
    '<ellipse cx="74" cy="238" rx="17" ry="24" style="fill:var(--skin)"/><ellipse cx="326" cy="238" rx="17" ry="24" style="fill:var(--skin)"/>' +
    '<ellipse cx="74" cy="240" rx="8" ry="13" style="fill:var(--skinD)" opacity=".35"/><ellipse cx="326" cy="240" rx="8" ry="13" style="fill:var(--skinD)" opacity=".35"/>' +
    '<circle cx="74" cy="264" r="2.8" fill="#E9C46A"/><circle cx="326" cy="264" r="2.8" fill="#E9C46A"/>' +
    '<path d="' + head + '" fill="url(#dl-face)"/>' +
    '<ellipse cx="200" cy="146" rx="104" ry="34" style="fill:var(--skinD)" opacity=".2"/>' +
    '<ellipse cx="128" cy="254" rx="18" ry="8" fill="#fff" opacity=".2" transform="rotate(-18 128 254)"/>' +
    '<ellipse cx="272" cy="254" rx="18" ry="8" fill="#fff" opacity=".2" transform="rotate(18 272 254)"/>' +
    '<ellipse cx="200" cy="332" rx="64" ry="9" style="fill:var(--skinD)" opacity=".16"/>' +
    '<ellipse id="dl-blushL" cx="110" cy="272" rx="38" ry="26" fill="url(#dl-blush)"/>' +
    '<ellipse id="dl-blushR" cx="290" cy="272" rx="38" ry="26" fill="url(#dl-blush)"/>' +
    eyeMarkup('L', 152) + eyeMarkup('R', 248) +
    '<path id="dl-browL" fill="none" stroke-linecap="round" stroke-width="4.5" style="stroke:var(--browC)" opacity=".4"/>' +
    '<path id="dl-browR" fill="none" stroke-linecap="round" stroke-width="4.5" style="stroke:var(--browC)" opacity=".4"/>' +
    '<ellipse cx="200" cy="268" rx="13" ry="9" fill="#F0959A" opacity=".34"/>' +
    '<ellipse cx="200" cy="262" rx="5" ry="3" fill="#fff" opacity=".55"/>' +
    '<ellipse cx="193" cy="271" rx="2.6" ry="1.8" style="fill:var(--skinD)" opacity=".6"/><ellipse cx="207" cy="271" rx="2.6" ry="1.8" style="fill:var(--skinD)" opacity=".6"/>' +
    '<ellipse cx="200" cy="329" rx="10" ry="4" style="fill:var(--skinD)" opacity=".18"/>' +
    '<path id="dl-mouth" stroke="#C85B6E" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<ellipse id="dl-tongue" fill="#EE7F8E" opacity="0"/>' +
    '<ellipse id="dl-lipHi" cx="200" cy="300" rx="6" ry="1.8" fill="#fff" opacity=".45"/>' +
    '<g id="dl-tears" opacity="0">' +
      '<path id="dl-tearL" d="M0,-9 Q7,2 0,8 Q-7,2 0,-9Z" fill="#9AD5F5"/><path id="dl-tearR" d="M0,-9 Q7,2 0,8 Q-7,2 0,-9Z" fill="#9AD5F5"/>' +
    '</g>' +
    '<g id="dl-hairFront"></g>' +
  '</g>' +
  '<path d="M30,540 Q22,492 110,482 Q200,468 290,482 Q378,492 370,540Z" fill="#FFF8F1"/>' +
  '<path d="M104,504 Q150,486 200,500 T296,498" fill="none" stroke="#EADFD3" stroke-width="3" stroke-linecap="round"/>' +
  '<g id="dl-fx" pointer-events="none"></g>' +
'</g>' +
'</svg>';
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
    this.mood = null;
    this.thinking = false; this.speaking = false; this.listening = false;
    this._hairKey = '';
    this._zTimer = null;

    var q = this.q = function (id) { return el.querySelector('#dl-' + id); };
    this.parts = {
      head: q('head'), armL: q('armL'), armR: q('armR'), eyeL: q('eyeL'), eyeR: q('eyeR'),
      browL: q('browL'), browR: q('browR'), mouth: q('mouth'), tongue: q('tongue'), lipHi: q('lipHi'),
      blushL: q('blushL'), blushR: q('blushR'), tears: q('tears'), tearL: q('tearL'), tearR: q('tearR'),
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
    st.setProperty('--skinL', shade(s.skin, 38));
    st.setProperty('--skinD', shade(s.skin, -16));
    st.setProperty('--eye', s.eyeColor);
    st.setProperty('--eyeD', shade(s.eyeColor, -58));
    st.setProperty('--eyeM', shade(s.eyeColor, -22));
    st.setProperty('--eyeL', shade(s.eyeColor, 28));
    st.setProperty('--outfit', s.outfit);
    st.setProperty('--outfitL', shade(s.outfit, 45));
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
    var bg = BGS[s.bg] || BGS[0], root = document.documentElement.style;
    root.setProperty('--wall', bg.wall);
    root.setProperty('--arch', bg.arch);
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
    if (name === 'blink') this.blinkUntil = performance.now() + 140;
    else this.fx[name] = performance.now();
    if (name === 'kiss') this.hearts();
    if (broadcast) {
      try { localStorage.setItem(ACT, JSON.stringify({ name: name, t: Date.now(), r: Math.random() })); } catch (e) { /* ignore */ }
    }
  };

  /* ---------- واجهة chat.js ---------- */
  Doll.prototype.setThinking = function (on) { this.thinking = !!on; };
  Doll.prototype.setListening = function (on) { this.listening = !!on; };
  Doll.prototype.setSpeaking = function (on) {
    this.speaking = !!on;
    if (!on && this.mood) this.mood.until = Math.min(this.mood.until, performance.now() + 1800);
  };
  Doll.prototype.emote = function (name) {
    var e = EMOTES[name] || EMOTES.neutral, now = performance.now();
    this.mood = { key: name, e: e, until: now + 60000 };
    if (this.state.sleeping) this.set({ sleeping: false });
    if (e.act) this.play(e.act, false);
  };

  Doll.prototype.bind = function () {
    var self = this;
    window.addEventListener('storage', function (e) {
      if (e.key === KEY) {
        self.state = load(); self.applyStatic(); self.syncSleepTimer();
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
        self.play(hit.getAttribute('data-hit') === 'arm' ? 'wave' : 'giggle');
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

  Doll.prototype.targets = function (now) {
    var s = this.state, F = this.fx;
    var act = function (n) { return F[n] != null && now - F[n] < DUR[n] ? now - F[n] : -1; };
    var M = MOUTHS.rest, e = null;
    if (this.mood && now < this.mood.until) { e = this.mood.e; M = MOUTHS[e.mouth] || MOUTHS.rest; }

    var t = {
      lookX: 0, lookY: 0, tilt: 0, nod: 0, hx: 0, armL: 6, armR: 6, lid: 0,
      brow: 0, ang: 0, blush: s.blush, eyeSize: 1, cry: 0, w: M.w, c: M.c, o: M.o
    };
    if (e) {
      t.brow = e.brow || 0; t.ang = e.ang || 0; t.blush = clamp(s.blush + (e.blush || 0), 0, 1);
      t.lid = e.lid || 0; t.tilt += e.tilt || 0;
      if (e.lookX != null) { t.lookX = e.lookX; t.lookY = e.lookY; }
    }
    if (s.follow && this.pointer) {
      t.lookX = this.pointer.x; t.lookY = this.pointer.y;
      t.tilt += this.pointer.x * 3; t.nod += this.pointer.y * 3;
    }
    if (this.thinking) {
      t.lookX = 0.7; t.lookY = -0.6; t.tilt += 5; t.brow = 0.4;
      t.w = MOUTHS.flat.w; t.c = MOUTHS.flat.c; t.o = 0;
    }
    if (this.listening) { t.tilt -= 4; t.brow = Math.max(t.brow, 0.5); t.eyeSize = 1.06; t.lookX = 0; t.lookY = 0; }
    if (this.speaking && !s.sleeping) {
      var a = 0.5 + 0.5 * Math.sin(now / 80), b = 0.6 + 0.4 * Math.sin(now / 290 + 1);
      var lvl = 0.18 + 0.82 * a * b;
      t.o = 2 + 17 * lvl; t.w = Math.max(M.w * 0.75, 12) + 5 * lvl; t.c = Math.max(M.c, 4);
      t.nod += Math.sin(now / 240) * 1.2;
    }
    if (s.sleeping) {
      t.lid = 1; t.w = MOUTHS.sleepy.w; t.c = MOUTHS.sleepy.c; t.o = MOUTHS.sleepy.o;
      t.tilt = 7; t.nod = 6; t.lookX = 0; t.lookY = 0.3;
    }
    if (this.blinkUntil > now) t.lid = 1;

    var x, w;
    if ((x = act('wave')) >= 0) { t.armR = 138 + Math.sin(x / 95) * 17; t.w = MOUTHS.smile.w; t.c = MOUTHS.smile.c; t.o = MOUTHS.smile.o; t.tilt += 5; }
    if ((x = act('giggle')) >= 0) {
      w = Math.sin(x / 105);
      if (!this.speaking) { t.w = MOUTHS.laugh.w; t.c = MOUTHS.laugh.c; t.o = MOUTHS.laugh.o; }
      t.lid = Math.max(t.lid, 0.5); t.tilt += w * 5; t.nod += Math.abs(w) * 5; t.blush = 1; t.brow = Math.max(t.brow, 0.4);
    }
    if ((x = act('cry')) >= 0) { t.w = 20; t.c = -10; t.o = 14; t.ang = 6; t.cry = 1; t.lid = Math.max(t.lid, 0.3); t.tilt -= 4; t.brow = Math.min(t.brow, -0.2); }
    if ((x = act('kiss')) >= 0) {
      if (!this.speaking) { t.w = MOUTHS.kiss.w; t.c = MOUTHS.kiss.c; t.o = MOUTHS.kiss.o; }
      t.lid = Math.max(t.lid, 0.35); t.brow = Math.max(t.brow, 0.3); t.blush = 1; t.tilt += 4;
    }
    if ((x = act('wow')) >= 0) {
      if (!this.speaking) { t.w = 14; t.c = 0; t.o = 17; }
      t.brow = 1; t.eyeSize = 1.12;
    }
    if ((x = act('nod')) >= 0) { t.nod += Math.sin(x / 105) * 9 * (1 - x / DUR.nod); }
    if ((x = act('shake')) >= 0) { w = Math.sin(x / 90) * (1 - x / DUR.shake); t.hx += w * 9; t.tilt += w * 6; }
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
    var km = 1 - Math.pow(1 - (this.speaking ? 0.4 : 0.16), dt / 16.7);
    for (var key in t) {
      if (Object.prototype.hasOwnProperty.call(t, key)) {
        var kk = key === 'lid' ? kl : (key === 'o' || key === 'w' || key === 'c') ? km : k;
        c[key] += (t[key] - c[key]) * kk;
      }
    }
    this.render(now);
  };

  Doll.prototype.render = function (now) {
    var c = this.cur, p = this.parts;
    p.head.setAttribute('transform', 'translate(' + c.hx.toFixed(2) + ' ' + c.nod.toFixed(2) + ') rotate(' + c.tilt.toFixed(2) + ' 200 335)');
    p.armL.setAttribute('transform', 'translate(124 382) rotate(' + c.armL.toFixed(2) + ')');
    p.armR.setAttribute('transform', 'translate(276 382) rotate(' + (-c.armR).toFixed(2) + ')');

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
      var top = clamp(1 - c.lid * 1.6, 0, 1).toFixed(2);
      g.querySelector('.lashTop').setAttribute('opacity', top);
      g.querySelector('.flick').setAttribute('opacity', top);
    });

    var by = 182 - c.brow * 8 - (c.eyeSize - 1) * 20, a = c.ang;
    p.browL.setAttribute('d', 'M130,' + (by + 4 + a).toFixed(1) + ' Q152,' + (by - 5).toFixed(1) + ' 174,' + (by + 4 - a).toFixed(1));
    p.browR.setAttribute('d', 'M226,' + (by + 4 - a).toFixed(1) + ' Q248,' + (by - 5).toFixed(1) + ' 270,' + (by + 4 + a).toFixed(1));

    var cy = 304, w = Math.max(c.w, 2), cv = c.c, o = Math.max(c.o, 0);
    p.mouth.setAttribute('d',
      'M' + (200 - w).toFixed(1) + ',' + cy + ' Q200,' + (cy + cv).toFixed(1) + ' ' + (200 + w).toFixed(1) + ',' + cy +
      ' Q200,' + (cy + cv + 2 * o).toFixed(1) + ' ' + (200 - w).toFixed(1) + ',' + cy + ' Z');
    var open = clamp(o / 7, 0, 1);
    p.mouth.style.fill = open > 0.02 ? mix('#E58E96', '#8E3B45', open) : 'url(#dl-lip)';
    p.lipHi.setAttribute('opacity', (0.45 * (1 - open)).toFixed(2));
    var mid = cy + cv / 2 + o * 0.78;
    p.tongue.setAttribute('cx', '200'); p.tongue.setAttribute('cy', mid.toFixed(1));
    p.tongue.setAttribute('rx', (w * 0.55).toFixed(1)); p.tongue.setAttribute('ry', Math.max(o * 0.26, 0.1).toFixed(1));
    p.tongue.setAttribute('opacity', o > 7 ? clamp((o - 7) / 6, 0, 0.9).toFixed(2) : '0');

    var b = clamp(c.blush, 0, 1).toFixed(2);
    p.blushL.setAttribute('opacity', b); p.blushR.setAttribute('opacity', b);

    var ph = (now % 1000) / 1000, ph2 = ((now + 500) % 1000) / 1000;
    p.tears.setAttribute('opacity', clamp(c.cry, 0, 1).toFixed(2));
    p.tearL.setAttribute('transform', 'translate(140 ' + (258 + ph * 38).toFixed(1) + ')');
    p.tearR.setAttribute('transform', 'translate(260 ' + (258 + ph2 * 38).toFixed(1) + ')');
    p.tearL.setAttribute('opacity', (1 - ph * 0.9).toFixed(2));
    p.tearR.setAttribute('opacity', (1 - ph2 * 0.9).toFixed(2));
  };

  Doll.prototype.floatText = function (txt, x, y, dx, dy, size, fill, dur) {
    if (!this.parts.fx || !this.parts.fx.animate) return;
    var t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    t.textContent = txt;
    t.setAttribute('x', x); t.setAttribute('y', y);
    t.setAttribute('font-size', size); t.setAttribute('font-weight', '800');
    t.setAttribute('text-anchor', 'middle'); t.setAttribute('fill', fill);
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
          self.floatText('♥', 200 + (Math.random() * 50 - 25), 292, Math.random() * 90 - 45, -130, 26 + Math.random() * 10, '#F0687B', 1600);
        }, i * 260);
      })(i);
    }
  };
  Doll.prototype.zzz = function () {
    var self = this;
    this.floatText('z', 318, 170, 28, -70, 28, '#5E7FA6', 2600);
    setTimeout(function () { self.floatText('Z', 330, 150, 34, -80, 36, '#5E7FA6', 2800); }, 600);
  };

  Doll.DEFAULTS = DEFAULTS;
  Doll.PALETTES = PALETTES;
  Doll.BGS = BGS;
  global.Doll = Doll;
})(window);
