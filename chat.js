/* ==========================================================
   chat.js — الدردشة مع الشخصية (ذكاء اصطناعي + صوت)
   - الرد من نموذج ذكاء اصطناعي (مجاني بدون مفتاح، أو بمفتاح Claude بتاعك)
   - بتتكلم بصوت المتصفح وفمها بيتحرك مع الكلام
   - بتسمعك بالمايك لو المتصفح بيدعم
   ========================================================== */
(function (global) {
  'use strict';

  var SKEY = 'doll-chat-v1';
  var DEF = { voice: true, pitch: 1.5, rate: 1, provider: 'free', apiKey: '' };
  var MOODS = ['happy', 'laugh', 'love', 'wow', 'sad', 'sleepy', 'shy', 'neutral'];

  function loadS() {
    try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(SKEY) || '{}')); }
    catch (e) { return Object.assign({}, DEF); }
  }
  function saveS(s) { try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) { /* ignore */ } }
  function rand(a) { return a[Math.floor(Math.random() * a.length)]; }

  /* ردود بسيطة لو مفيش اتصال بالذكاء الاصطناعي */
  var FALLBACK = [
    { re: /(سلام|اهلا|أهلا|هاي|هلا|مرحبا|ازيك|إزيك|صباح|مساء)/, r: ['[happy] أهلاً أهلاً! أنا دودو! عايزة نلعب؟', '[happy] هاي! وحشتني! عملتي إيه النهارده؟'] },
    { re: /(اسمك|انتي مين|إنتي مين|مين انتي)/, r: ['[happy] أنا دودو! وإنت اسمك إيه؟'] },
    { re: /(بحبك|حبيبتي|وحشتيني)/, r: ['[love] وأنا كمان بحبك أوي أوي!', '[shy] خجلت! بحبك برضه.'] },
    { re: /(زعلان|حزين|تعبان|بعيط)/, r: ['[sad] ماتزعلش... تعالى أحضنك. هنلعب حاجة حلوة؟'] },
    { re: /(نامي|تصبحي|ليلة سعيدة)/, r: ['[sleepy] أوووف... نعسانة. تصبح على خير!'] },
    { re: /(ضحك|نكتة|اضحك)/, r: ['[laugh] هههه! أنا بضحك على أي حاجة! ههه!'] },
    { re: /(اكل|أكل|جعان|شوكولاتة|ايس)/, r: ['[wow] أمممم! أنا بحب الأيس كريم أوي! وإنت؟'] }
  ];
  var FALLBACK_DEFAULT = [
    '[wow] ممم... مش فاهمة أوي بس حلو! احكيلي تاني؟',
    '[happy] حلو أوي! وبعدين؟',
    '[shy] هههه إنت بتضحكني! قولي حاجة تانية.',
    '[neutral] أنا دودو وبحب اللعب! عايزة أسمع حكاية.'
  ];

  function Chat(doll, ui) {
    this.doll = doll;
    this.ui = ui;                       /* {form,input,mic,bubble,bubbleText,status} */
    this.s = loadS();
    this.history = [];
    this.busy = false;
    this.hideTimer = null;
    this.speakTimer = null;
    this.rec = null;
    this.listening = false;
    var self = this;

    ui.form.addEventListener('submit', function (e) { e.preventDefault(); self.send(ui.input.value); });

    var SR = global.SpeechRecognition || global.webkitSpeechRecognition;
    if (SR && ui.mic) {
      ui.mic.hidden = false;
      this.rec = new SR();
      this.rec.lang = 'ar-EG';
      this.rec.interimResults = false;
      this.rec.maxAlternatives = 1;
      this.rec.onresult = function (e) {
        var t = e.results[0] && e.results[0][0] ? e.results[0][0].transcript : '';
        self.stopMic();
        if (t) { ui.input.value = t; self.send(t); }
      };
      this.rec.onerror = function () { self.stopMic(); self.showBubble('ماسمعتش كويس، جرّب تاني.', 3500); };
      this.rec.onend = function () { self.stopMic(); };
      ui.mic.addEventListener('click', function () { self.listening ? self.stopMic() : self.startMic(); });
    }
    if ('speechSynthesis' in global) {
      global.speechSynthesis.getVoices();
      global.speechSynthesis.addEventListener && global.speechSynthesis.addEventListener('voiceschanged', function () { /* warm up */ });
    }
  }

  Chat.prototype.setSettings = function (p) { Object.assign(this.s, p); saveS(this.s); };
  Chat.prototype.clear = function () { this.history = []; this.status('اتمسحت المحادثة.', true); };
  Chat.prototype.status = function (msg, ok) {
    if (!this.ui.status) return;
    this.ui.status.textContent = msg || '';
    this.ui.status.dataset.ok = ok ? '1' : '0';
  };

  Chat.prototype.persona = function () {
    var n = this.doll.state.name || 'دودو';
    return 'أنتِ «' + n + '»، طفلة صغيرة لطيفة عمرها حوالي 3 سنين، شعرها مجعد وعينيها زرقا رمادي. ' +
      'بتتكلمي بالعامية المصرية بجمل قصيرة جدًا (جملة أو جملتين بالكتير)، بريئة وحنينة ومرحة، وبتحبي اللعب والحكايات والألوان والأيس كريم. ' +
      'لو سؤال صعب أو كبير جاوبي ببساطة طفولية، ولو مش عارفة قولي "معرفش" بدلع. ' +
      'ماتتكلميش في حاجات مش مناسبة للأطفال، وغيّري الموضوع بلطافة لو حد طلب كده. ' +
      'ابدئي ردك دايمًا بوسم المزاج بين أقواس مربعة، واحد بس من: [happy] [laugh] [love] [wow] [sad] [sleepy] [shy] [neutral]، وبعده الكلام مباشرة. ' +
      'استخدمي إيموجي واحد بالكتير، ومن غير ماركداون.';
  };

  /* ---------- طلب الرد ---------- */
  Chat.prototype.askAI = async function (text) {
    var msgs = this.history.slice(-12).concat([{ role: 'user', content: text }]);
    var ctl = new AbortController();
    var to = setTimeout(function () { ctl.abort(); }, 25000);
    try {
      if (this.s.provider === 'claude' && this.s.apiKey) {
        var r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST', signal: ctl.signal,
          headers: {
            'content-type': 'application/json',
            'x-api-key': this.s.apiKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true'
          },
          body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 250, system: this.persona(), messages: msgs })
        });
        if (!r.ok) { var er = new Error('HTTP ' + r.status); er.code = r.status; throw er; }
        var d = await r.json();
        return (d.content || []).map(function (b) { return b.text || ''; }).join('');
      }
      var r2 = await fetch('https://text.pollinations.ai/openai', {
        method: 'POST', signal: ctl.signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'system', content: this.persona() }].concat(msgs),
          temperature: 0.9, max_tokens: 700, private: true
        })
      });
      if (!r2.ok) { var e2 = new Error('HTTP ' + r2.status); e2.code = r2.status; throw e2; }
      var raw = await r2.text();
      try { var j = JSON.parse(raw); return (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || ''; }
      catch (e) { return raw; }
    } finally { clearTimeout(to); }
  };

  Chat.prototype.parse = function (raw) {
    var t = String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    var mood = 'neutral';
    var m = t.match(/^\s*\[(\w+)\]\s*/);
    if (m) { if (MOODS.indexOf(m[1].toLowerCase()) >= 0) mood = m[1].toLowerCase(); t = t.slice(m[0].length); }
    t = t.replace(/\[(\w+)\]/g, '').replace(/[*_#`>]+/g, '').replace(/\s+/g, ' ').trim();
    if (t.length > 260) { var cut = t.slice(0, 260), p = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('!'), cut.lastIndexOf('؟'), cut.lastIndexOf('?')); t = p > 80 ? cut.slice(0, p + 1) : cut; }
    return { mood: mood, text: t, raw: m ? '[' + mood + '] ' + t : t };
  };

  Chat.prototype.fallback = function (text) {
    var hit = null;
    for (var i = 0; i < FALLBACK.length; i++) { if (FALLBACK[i].re.test(text)) { hit = FALLBACK[i]; break; } }
    return this.parse(hit ? rand(hit.r) : rand(FALLBACK_DEFAULT));
  };

  /* ---------- الإرسال ---------- */
  Chat.prototype.send = async function (raw) {
    var text = String(raw || '').trim();
    if (!text || this.busy) return;
    this.busy = true;
    this.stopSpeech();
    this.ui.input.value = '';
    this.ui.input.blur();
    this.showTyping(text);
    this.doll.setThinking(true);

    var parsed = null, offline = false, errMsg = '';
    try { parsed = this.parse(await this.askAI(text)); }
    catch (e) {
      offline = true;
      errMsg = e && e.code === 401 ? 'مفتاح Claude مش مظبوط.' :
               e && e.code === 429 ? 'الخدمة مزحومة دلوقتي، جرّب بعد شوية.' :
               'مفيش اتصال بالذكاء الاصطناعي دلوقتي.';
    }
    if (!parsed || !parsed.text) { if (!offline) errMsg = 'الرد جه فاضي.'; offline = true; parsed = null; }
    if (offline) { parsed = this.fallback(text); this.status(errMsg + ' دودو بترد بكلام بسيط.', false); }
    else this.status('متصلة بالذكاء الاصطناعي ✔', true);

    this.history.push({ role: 'user', content: text });
    this.history.push({ role: 'assistant', content: parsed.raw });
    if (this.history.length > 24) this.history = this.history.slice(-24);

    this.doll.setThinking(false);
    this.doll.emote(parsed.mood);
    this.showBubble(parsed.text);
    await this.speak(parsed.text);
    this.scheduleHide(4500);
    this.busy = false;
  };

  /* ---------- الفقاعة ---------- */
  Chat.prototype.showTyping = function (you) {
    var b = this.ui.bubble, bt = this.ui.bubbleText;
    clearTimeout(this.hideTimer);
    bt.textContent = '';
    if (you) { var s = document.createElement('small'); s.className = 'you'; s.textContent = you; bt.appendChild(s); }
    var d = document.createElement('span'); d.className = 'dots'; d.innerHTML = '<i></i><i></i><i></i>';
    bt.appendChild(d);
    b.hidden = false; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
  };
  Chat.prototype.showBubble = function (text, autoHideMs) {
    var b = this.ui.bubble;
    clearTimeout(this.hideTimer);
    this.ui.bubbleText.textContent = text;
    b.hidden = false; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    if (autoHideMs) this.scheduleHide(autoHideMs);
  };
  Chat.prototype.scheduleHide = function (ms) {
    var b = this.ui.bubble;
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(function () { b.hidden = true; }, ms);
  };

  /* ---------- الصوت ---------- */
  Chat.prototype.stopSpeech = function () {
    clearTimeout(this.speakTimer);
    if ('speechSynthesis' in global) { try { global.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
    this.doll.setSpeaking(false);
  };

  Chat.prototype.speak = function (text) {
    var self = this, doll = this.doll;
    return new Promise(function (resolve) {
      var done = false;
      function finish() {
        if (done) return; done = true;
        clearTimeout(self.speakTimer);
        doll.setSpeaking(false);
        resolve();
      }
      var clean = text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim();
      var ms = Math.max(1400, clean.length * 75);
      doll.setSpeaking(true);
      if (!self.s.voice || !('speechSynthesis' in global) || !clean) {
        self.speakTimer = setTimeout(finish, ms);
        return;
      }
      try {
        global.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(clean);
        var vs = global.speechSynthesis.getVoices();
        var v = vs.filter(function (x) { return /^ar-EG/i.test(x.lang); })[0] || vs.filter(function (x) { return /^ar/i.test(x.lang); })[0];
        u.lang = v ? v.lang : 'ar-EG';
        if (v) u.voice = v;
        u.pitch = self.s.pitch; u.rate = self.s.rate;
        u.onend = finish; u.onerror = finish;
        global.speechSynthesis.speak(u);
        self.speakTimer = setTimeout(finish, ms + 6000);   /* لو الأحداث ماجتش */
      } catch (e) { self.speakTimer = setTimeout(finish, ms); }
    });
  };

  Chat.prototype.testVoice = function () {
    if (this.busy) return;
    var t = 'أنا ' + (this.doll.state.name || 'دودو') + '! إزيك؟';
    this.showBubble(t, 4000);
    this.doll.emote('happy');
    this.speak(t);
  };

  /* ---------- المايك ---------- */
  Chat.prototype.startMic = function () {
    if (!this.rec || this.busy) return;
    this.stopSpeech();
    try {
      this.rec.start();
      this.listening = true;
      this.ui.mic.classList.add('on');
      this.ui.mic.setAttribute('aria-pressed', 'true');
      this.doll.setListening(true);
      this.showBubble('بسمعك…');
    } catch (e) { this.stopMic(); }
  };
  Chat.prototype.stopMic = function () {
    if (!this.listening) return;
    this.listening = false;
    try { this.rec.stop(); } catch (e) { /* ignore */ }
    this.ui.mic.classList.remove('on');
    this.ui.mic.setAttribute('aria-pressed', 'false');
    this.doll.setListening(false);
    if (!this.busy) this.scheduleHide(1200);
  };

  global.Chat = Chat;
})(window);
