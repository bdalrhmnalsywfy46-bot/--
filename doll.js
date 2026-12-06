/* ==========================================================
   doll.js — العروسة (صورة حقيقية بتتحرك)
   بتاخد صورة doll.webp وتحرّكها: لف الراس، ميلان، تكبير،
   رمشة، ضحك، بوسة، نوم، وإكسسوارات فوق الصورة.
   ========================================================== */
(function (global) {
  'use strict';

  var KEY = 'doll-photo-v3';
  var ACT = 'doll-photo-act-v3';
  var IMG = 'doll.webp';

  /* مكان العيون في الصورة (إحداثيات 572 × 582) */
  var EYES = {
    L: { x: 205, y: 244, rx: 26, ry: 17, c1: '#C99590', c2: '#DDB0AC' },
    R: { x: 325, y: 237, rx: 28, ry: 17, c1: '#C28C87', c2: '#D8A9A5' }
  };

  var BGS = [
    { n: 'سماوي',   wall: '#DCE8F2', arch: '#F5CDD1' },
    { n: 'وردي',    wall: '#F8E1E4', arch: '#DCE8F2' },
    { n: 'نعناع',   wall: '#DDEFE4', arch: '#F9E7B8' },
    { n: 'أصفر',    wall: '#FBEFC8', arch: '#F5CDD1' },
    { n: 'لافندر',  wall: '#E6E0F3', arch: '#F8D9E0' }
  ];

  var DEFAULTS = {
    name: 'دودو',
    tilt: 0, zoom: 1,
    lookX: 0, lookY: 0,
    follow: true, autoBlink: true,
    blush: 0, bright: 1, sat: 1, warm: 0,
    bg: 0,
    bow: false, flower: false, crown: false, sparkle: false,
    sleeping: false
  };

  var DUR = { nod: 1500, shake: 1500, giggle: 2400, kiss: 1800, wow: 1700 };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function load() {
    try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY) || '{}')); }
    catch (e) { return Object.assign({}, DEFAULTS); }
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ignore */ } }

  /* ---------- الرسم فوق الصورة ---------- */
  function markup() {
    var defs = '<filter id="pd-soft" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="1.6"/></filter>' +
      '<radialGradient id="pd-bl" cx="50%" cy="50%" r="50%">' +
        '<stop offset="0" stop-color="#F26D86" stop-opacity=".85"/><stop offset="1" stop-color="#F26D86" stop-opacity="0"/>' +
      '</radialGradient>';
    var eyes = '';
    ['L', 'R'].forEach(function (k) {
      var e = EYES[k];
      defs += '<clipPath id="pd-clip' + k + '"><ellipse cx="0" cy="0" rx="' + e.rx + '" ry="' + e.ry + '"/></clipPath>' +
        '<linearGradient id="pd-lg' + k + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' + e.c1 + '"/><stop offset="1" stop-color="' + e.c2 + '"/></linearGradient>';
      eyes += '<g id="pd-eye' + k + '" transform="translate(' + e.x + ' ' + e.y + ')">' +
        '<g filter="url(#pd-soft)"><g clip-path="url(#pd-clip' + k + ')"><path class="lid" fill="url(#pd-lg' + k + ')"/></g></g>' +
        '<path class="lash" fill="none" stroke="#5E3B33" stroke-width="2.4" stroke-linecap="round" opacity="0"/>' +
        '</g>';
    });

    var star = 'M0,-12 L3,-3 L12,0 L3,3 L0,12 L-3,3 L-12,0 L-3,-3Z';
    var sparkles = [[44, 120, 1.2, 0], [535, 170, 1.5, .5], [34, 360, 1, 1], [548, 400, 1.3, .3], [84, 520, 1.1, .8], [500, 540, 1, 1.2]]
      .map(function (p) {
        return '<path class="tw" d="' + star + '" transform="translate(' + p[0] + ' ' + p[1] + ') scale(' + p[2] + ')" ' +
          'fill="#FFF3B0" stroke="#F0C94D" stroke-width="1.5" style="animation-delay:' + p[3] + 's"/>';
      }).join('');

    var petals = '';
    for (var i = 0; i < 6; i++) {
      var a = i * Math.PI / 3;
      petals += '<circle cx="' + (Math.cos(a) * 16).toFixed(1) + '" cy="' + (Math.sin(a) * 16).toFixed(1) + '" r="13" fill="#FFD6E0" stroke="#F1A7BC" stroke-width="2"/>';
    }

    var acc =
      '<g id="pd-sparkle">' + sparkles + '</g>' +
      '<g id="pd-crown" transform="translate(292 62)">' +
        '<path d="M-52,26 L-52,-6 L-26,12 L0,-24 L26,12 L52,-6 L52,26 Z" fill="#F4C84A" stroke="#C9962B" stroke-width="3" stroke-linejoin="round"/>' +
        '<circle cx="-52" cy="-6" r="5.5" fill="#F2678A"/><circle cx="0" cy="-24" r="6" fill="#6FB6F2"/><circle cx="52" cy="-6" r="5.5" fill="#F2678A"/>' +
      '</g>' +
      '<g id="pd-flower" transform="translate(152 96)">' + petals + '<circle r="9" fill="#F7C948" stroke="#D9A526" stroke-width="2"/></g>' +
      '<g id="pd-bow" transform="translate(436 100) rotate(18)">' +
        '<path d="M0,0 C-26,-36 -66,-30 -62,2 C-66,34 -26,38 0,0Z" fill="#F28FA7" stroke="#D9607F" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M0,0 C26,-36 66,-30 62,2 C66,34 26,38 0,0Z" fill="#F28FA7" stroke="#D9607F" stroke-width="3" stroke-linejoin="round"/>' +
        '<ellipse rx="11" ry="13" fill="#E36F8E" stroke="#D9607F" stroke-width="3"/>' +
      '</g>';

    return '' +
      '<div class="pd" role="img" aria-label="العروسة">' +
        '<div class="pd-card">' +
          '<img class="pd-img" src="' + IMG + '" alt="" draggable="false">' +
          '<svg class="pd-ov" viewBox="0 0 572 582" aria-hidden="true">' +
            '<defs>' + defs + '</defs>' +
            '<ellipse id="pd-blushL" cx="150" cy="296" rx="58" ry="40" fill="url(#pd-bl)" opacity="0"/>' +
            '<ellipse id="pd-blushR" cx="388" cy="292" rx="58" ry="40" fill="url(#pd-bl)" opacity="0"/>' +
            eyes + acc +
          '</svg>' +
        '</div>' +
        '<div class="pd-mound" aria-hidden="true"></div>' +
        '<div class="pd-fx"></div>' +
      '</div>';
  }

  /* ---------- الكلاس الرئيسي ---------- */
  function PhotoDoll(el, opts) {
    this.el = el;
    this.opts = Object.assign({ interactive: false, pointer: false }, opts || {});
    el.innerHTML = markup();
    this.card = el.querySelector('.pd-card');
    this.img = el.querySelector('.pd-img');
    this.fxLayer = el.querySelector('.pd-fx');
    this.q = function (id) { return el.querySelector('#' + id); };

    this.state = load();
    this.fx = {};
    this.pointer = null;
    this.blinkUntil = 0;
    this.nextBlink = performance.now() + 1800;
    this.onState = null;
    this._zTimer = null;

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

  PhotoDoll.prototype.applyStatic = function () {
    var s = this.state;
    ['bow', 'flower', 'crown', 'sparkle'].forEach(function (k) {
      this.q('pd-' + k).style.display = s[k] ? '' : 'none';
    }, this);
    var bg = BGS[s.bg] || BGS[0];
    var root = document.documentElement.style;
    root.setProperty('--wall', bg.wall);
    root.setProperty('--arch', bg.arch);
  };

  PhotoDoll.prototype.set = function (partial) {
    Object.assign(this.state, partial);
    save(this.state);
    this.applyStatic();
    if ('sleeping' in partial) this.syncSleepTimer();
    if (this.onState) this.onState(this.state, false);
  };

  PhotoDoll.prototype.reset = function () {
    this.state = Object.assign({}, DEFAULTS);
    save(this.state);
    this.applyStatic();
    this.syncSleepTimer();
    if (this.onState) this.onState(this.state, false);
  };

  PhotoDoll.prototype.play = function (name, broadcast) {
    if (broadcast === undefined) broadcast = true;
    if (name === 'sleep') { this.set({ sleeping: !this.state.sleeping }); return; }
    if (name === 'blink') this.blinkUntil = performance.now() + 150;
    else this.fx[name] = performance.now();
    if (name === 'kiss') this.hearts();
    if (broadcast) {
      try { localStorage.setItem(ACT, JSON.stringify({ name: name, t: Date.now(), r: Math.random() })); } catch (e) { /* ignore */ }
    }
  };

  PhotoDoll.prototype.bind = function () {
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
        var r = self.card.getBoundingClientRect();
        var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        self.pointer = {
          x: clamp((e.clientX - cx) / (window.innerWidth * 0.5), -1, 1),
          y: clamp((e.clientY - cy) / (window.innerHeight * 0.5), -1, 1)
        };
      });
      document.addEventListener('pointerleave', function () { self.pointer = null; });
    }
    if (this.opts.interactive) {
      this.card.addEventListener('click', function (e) {
        var r = self.card.getBoundingClientRect();
        var y = (e.clientY - r.top) / r.height;
        self.play(y < 0.62 ? 'giggle' : 'nod');
      });
    }
  };

  PhotoDoll.prototype.syncSleepTimer = function () {
    var self = this;
    if (this.state.sleeping && !this._zTimer) {
      this._zTimer = setInterval(function () { self.zzz(); }, 1500);
      this.zzz();
    } else if (!this.state.sleeping && this._zTimer) {
      clearInterval(this._zTimer); this._zTimer = null;
    }
  };

  /* القيم المستهدفة في كل لحظة */
  PhotoDoll.prototype.targets = function (now) {
    var s = this.state, F = this.fx;
    var act = function (n) { return F[n] != null && now - F[n] < DUR[n] ? now - F[n] : -1; };
    var t = { tilt: s.tilt, zoom: s.zoom, rx: 0, ry: 0, tx: 0, ty: 0, lid: 0, blush: s.blush, dim: 0 };

    var lx = s.lookX, ly = s.lookY;
    if (s.follow && this.pointer) { lx = this.pointer.x; ly = this.pointer.y; }
    t.ry = lx * 14; t.rx = -ly * 9; t.tx = lx * 1.6; t.ty = ly * 1.2;

    t.zoom *= 1 + Math.sin(now / 1300) * 0.004;   /* تنفّس خفيف */

    if (s.sleeping) { t.lid = 1; t.tilt += 6; t.ty += 2; t.rx += 6; t.dim = 0.1; }
    if (this.blinkUntil > now) t.lid = 1;

    var e, env, w;
    if ((e = act('nod')) >= 0) {
      env = 1 - e / DUR.nod;
      t.rx += Math.sin(e / 105) * 11 * env; t.ty += Math.abs(Math.sin(e / 105)) * 1.2 * env;
    }
    if ((e = act('shake')) >= 0) {
      env = 1 - e / DUR.shake;
      w = Math.sin(e / 90);
      t.ry += w * 16 * env; t.tilt += w * 3 * env;
    }
    if ((e = act('giggle')) >= 0) {
      w = Math.sin(e / 110);
      t.ty -= Math.abs(w) * 2.4; t.tilt += w * 4; t.zoom *= 1.03;
      t.lid = Math.max(t.lid, 0.4); t.blush = Math.max(t.blush, 0.7);
    }
    if ((e = act('kiss')) >= 0) {
      t.tilt += 4; t.zoom *= 1.04; t.lid = Math.max(t.lid, 0.35); t.blush = Math.max(t.blush, 0.8);
    }
    if ((e = act('wow')) >= 0) {
      env = Math.sin(Math.min(e / DUR.wow, 1) * Math.PI);
      t.zoom *= 1 + 0.13 * env; t.ty -= 1.2 * env;
    }
    return t;
  };

  PhotoDoll.prototype.tick = function (now, dt) {
    var s = this.state;
    if (s.autoBlink && !s.sleeping && now > this.nextBlink) {
      this.blinkUntil = now + 140;
      this.nextBlink = now + (Math.random() < 0.2 ? 380 : 2400 + Math.random() * 3600);
    }
    var t = this.targets(now), c = this.cur;
    var k = 1 - Math.pow(1 - 0.16, dt / 16.7);
    var kl = 1 - Math.pow(1 - 0.5, dt / 16.7);
    for (var key in t) {
      if (Object.prototype.hasOwnProperty.call(t, key)) c[key] += (t[key] - c[key]) * (key === 'lid' ? kl : k);
    }
    this.render(now);
  };

  PhotoDoll.prototype.render = function (now) {
    var c = this.cur, s = this.state;
    this.card.style.transform =
      'translate(' + c.tx.toFixed(2) + '%,' + c.ty.toFixed(2) + '%) ' +
      'rotateX(' + c.rx.toFixed(2) + 'deg) rotateY(' + c.ry.toFixed(2) + 'deg) rotateZ(' + c.tilt.toFixed(2) + 'deg) ' +
      'scale(' + c.zoom.toFixed(4) + ')';
    this.img.style.filter =
      'brightness(' + (s.bright * (1 - c.dim)).toFixed(3) + ') saturate(' + s.sat + ') sepia(' + (s.warm * 0.35).toFixed(3) + ')';

    var b = clamp(c.blush, 0, 1).toFixed(2);
    this.q('pd-blushL').setAttribute('opacity', b);
    this.q('pd-blushR').setAttribute('opacity', b);

    /* الرمشة */
    var lid = clamp(c.lid, 0, 1);
    ['L', 'R'].forEach(function (k) {
      var e = EYES[k], g = this.q('pd-eye' + k);
      var edge = -e.ry + 2 * e.ry * lid - 3 * (1 - lid);
      g.querySelector('.lid').setAttribute('d',
        'M-70,-50 H70 V' + edge.toFixed(2) + ' H' + e.rx + ' Q0,' + (edge + 14 * lid).toFixed(2) + ' ' + (-e.rx) + ',' + edge.toFixed(2) + ' H-70 Z');
      var yl = (-e.ry + 2 * e.ry * lid) * 0.5 + 1;
      var lash = g.querySelector('.lash');
      lash.setAttribute('d', 'M' + (-e.rx + 3) + ',' + yl.toFixed(2) + ' Q0,' + (yl + 9).toFixed(2) + ' ' + (e.rx - 3) + ',' + yl.toFixed(2));
      lash.setAttribute('opacity', clamp((lid - 0.55) * 3, 0, 1).toFixed(2));
    }, this);
  };

  /* ---------- مؤثرات: قلوب و Zzz ---------- */
  PhotoDoll.prototype.floatText = function (txt, xPct, yPct, dx, dy, size, color, dur) {
    var layer = this.fxLayer;
    if (!layer || !layer.animate) return;
    var t = document.createElement('span');
    t.textContent = txt;
    t.style.cssText = 'position:absolute;left:' + xPct + '%;top:' + yPct + '%;font:800 ' + size + 'px "Baloo Bhaijaan 2",sans-serif;' +
      'color:' + color + ';line-height:1;transform:translate(-50%,-50%);will-change:transform,opacity';
    layer.appendChild(t);
    var an = t.animate([
      { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
      { opacity: 1, offset: 0.2 },
      { transform: 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + dy + 'px)) scale(1.2)', opacity: 0 }
    ], { duration: dur, easing: 'ease-out' });
    an.onfinish = function () { t.remove(); };
  };

  PhotoDoll.prototype.hearts = function () {
    var self = this, w = this.el.clientWidth || 400;
    for (var i = 0; i < 4; i++) {
      (function (i) {
        setTimeout(function () {
          self.floatText('♥', 47 + (Math.random() * 10 - 5), 58,
            (Math.random() * 0.3 - 0.15) * w, -0.32 * w, w * (0.06 + Math.random() * 0.03), '#F0687B', 1700);
        }, i * 240);
      })(i);
    }
  };

  PhotoDoll.prototype.zzz = function () {
    var self = this, w = this.el.clientWidth || 400;
    this.floatText('z', 80, 22, w * 0.05, -w * 0.12, w * 0.07, '#5E7FA6', 2600);
    setTimeout(function () { self.floatText('Z', 84, 18, w * 0.07, -w * 0.14, w * 0.09, '#5E7FA6', 2800); }, 600);
  };

  PhotoDoll.DEFAULTS = DEFAULTS;
  PhotoDoll.BGS = BGS;
  global.PhotoDoll = PhotoDoll;
})(window);
