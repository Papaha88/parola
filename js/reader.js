/* PAROLA — экран чтения: нажатие на слово, карточка, озвучка, место остановки. */
(function () {
  'use strict';
  var St = window.Store, U = window.UI, esc = U.esc, icon = U.icon;

  // Правила деления на слова — те же, что в tools/build (иначе слово останется без карточки).
  var MARK = /\[\[([^\]|]+)\|([^\]|]+)\]\]/g;
  var WORD = /\p{L}+['’]?/gu;
  var SENT = /[^.!?…]+[.!?…]+[»”")\]]*\s*|[^.!?…]+$/g;

  var cur = null; // всё о текущем открытом тексте

  // Превращает абзац в предложения, а предложения — в нажимаемые слова.
  function parseParagraph(t, raw, sents) {
    var plain = '', marks = [], last = 0, m;
    MARK.lastIndex = 0;
    while ((m = MARK.exec(raw))) {
      plain += raw.slice(last, m.index);
      marks.push({ a: plain.length, b: plain.length + m[1].length, key: m[2] });
      plain += m[1];
      last = m.index + m[0].length;
    }
    plain += raw.slice(last);

    // Слова и их место в строке.
    var tokens = [], seenMark = {};
    WORD.lastIndex = 0;
    while ((m = WORD.exec(plain))) {
      var a = m.index, b = a + m[0].length, inMark = null;
      for (var i = 0; i < marks.length; i++) if (marks[i].a <= a && b <= marks[i].b) inMark = i;
      if (inMark !== null) {
        if (seenMark[inMark]) continue;
        seenMark[inMark] = true;
        tokens.push({ a: marks[inMark].a, b: marks[inMark].b, key: marks[inMark].key });
      } else tokens.push({ a: a, b: b });
    }

    // Выражения: слова внутри найденного выражения получают его номер.
    var low = St.norm(plain);
    (t.expr || []).forEach(function (x, xi) {
      (x.m || []).forEach(function (form) {
        var f = St.norm(form), from = 0, at;
        while (f && (at = low.indexOf(f, from)) >= 0) {
          tokens.forEach(function (k) { if (k.a >= at && k.b <= at + f.length && k.x == null) k.x = xi; });
          from = at + f.length;
        }
      });
    });

    var html = '';
    SENT.lastIndex = 0;
    while ((m = SENT.exec(plain))) {
      var sa = m.index, sb = sa + m[0].length, pos = sa, piece = '';
      tokens.forEach(function (k) {
        if (k.a < sa || k.b > sb) return;
        piece += esc(plain.slice(pos, k.a)) + '<span class="w"' + (k.key ? ' data-k="' + esc(k.key) + '"' : '') +
          (k.x != null ? ' data-x="' + k.x + '"' : '') + '>' + esc(plain.slice(k.a, k.b)) + '</span>';
        pos = k.b;
      });
      piece += esc(plain.slice(pos, sb));
      html += '<span class="s" data-s="' + sents.length + '">' + piece + '</span>';
      sents.push(m[0].trim());
      if (m[0].length === 0) break;
    }
    return '<p>' + html + '</p>';
  }

  // ---------- открытие текста ----------
  function open(id) {
    var t = St.textById(id), view = U.$('#view');
    if (!t) { view.innerHTML = '<div class="empty"><p>Questo testo non esiste più.</p><a class="btn" href="#/leggi">Torna alla biblioteca</a></div>'; return; }
    leave();
    var p = St.touch(id), sents = [], body = t.body.map(function (par) { return parseParagraph(t, par, sents); }).join('');
    cur = { t: t, sents: sents, idx: 0, playing: false, gen: 0, lastAct: Date.now(), timers: [] };

    view.innerHTML =
      '<div class="rd" id="rd">' +
        '<div class="rd-top"><a class="icon-btn" href="#/leggi" id="rd-back" aria-label="Indietro">' + icon('back') + '</a>' +
          '<div class="rd-bar"><i id="rd-fill"></i></div>' +
          '<button class="icon-btn only-full" id="rd-fav" aria-label="Preferito">' + icon('heart') + '</button>' +
          '<button class="icon-btn only-full" id="rd-share" aria-label="Condividi">' + icon('share') + '</button>' +
          '<button class="icon-btn" id="rd-set" aria-label="Aspetto del testo">' + icon('type') + '</button></div>' +
        '<header class="rd-head"><div class="eyebrow">' + esc(St.catName(t.cat)) + '</div><h1>' + esc(t.title) + '</h1>' +
          '<p class="rd-desc only-full">' + esc(t.desc) + '</p><div class="meta">' + U.meta(t) + '</div></header>' +
        '<div class="rd-body" id="rd-body">' + body + '</div>' +
        '<div class="rd-end" id="rd-end"></div>' +
        '<div class="rd-audio"><button class="icon-btn" id="au-prev" aria-label="Frase precedente">' + icon('prev') + '</button>' +
          '<button class="play-btn" id="au-play" aria-label="Ascolta il testo">' + icon('play') + '</button>' +
          '<button class="icon-btn" id="au-next" aria-label="Frase successiva">' + icon('next') + '</button>' +
          '<button class="rate-btn" id="au-rate"></button><span class="au-pct" id="au-pct"></span></div>' +
      '</div>';

    applyLook(); paintFav(); paintRate(); renderEnd(); paintProgress();
    var bodyEl = U.$('#rd-body');
    bodyEl.addEventListener('click', function (e) {
      var w = e.target.closest ? e.target.closest('.w') : null;
      if (w) openWord(w, false);
    });
    U.$('#rd-fav').onclick = function () { U.toast(St.toggleFav(t.id) ? 'Aggiunto ai preferiti' : 'Tolto dai preferiti'); paintFav(); };
    U.$('#rd-share').onclick = share;
    U.$('#rd-set').onclick = lookSheet;
    U.$('#au-play').onclick = function () { cur.playing ? pause() : play(); };
    U.$('#au-prev').onclick = function () { jump(-1); };
    U.$('#au-next').onclick = function () { jump(1); };
    U.$('#au-rate').onclick = function () {
      var order = [0.75, 1, 1.25], i = order.indexOf(St.S.settings.rate);
      St.S.settings.rate = order[(i + 1) % order.length]; St.save(); paintRate();
      if (cur.playing) speakNow();
    };

    // Возврат к месту, где чтение остановилось. Номер предложения запоминаем заранее:
    // прокрутка в начало страницы иначе успела бы записать поверх него ноль.
    var resume = p.done ? 0 : (p.sent || 0);
    cur.restoring = true;
    window.scrollTo(0, 0);
    setTimeout(function () {
      if (!cur || cur.t.id !== id) return;
      if (resume > 0) { scrollToSentence(resume, true); U.toast('Riprendi da dove eri rimasta'); }
      setTimeout(function () { if (cur) cur.restoring = false; }, 150);
    }, 60);

    var onScroll = throttle(trackPosition, 250);
    window.addEventListener('scroll', onScroll, { passive: true });
    var act = function () { if (cur) cur.lastAct = Date.now(); };
    window.addEventListener('touchstart', act, { passive: true });
    window.addEventListener('pointerdown', act, { passive: true });
    cur.off = function () {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('touchstart', act);
      window.removeEventListener('pointerdown', act);
    };
    // Время чтения идёт, только пока страница на экране и читатель что-то делал недавно.
    cur.timers.push(setInterval(function () {
      if (!cur || document.hidden) return;
      if (cur.playing || Date.now() - cur.lastAct < 90000) St.addSeconds(5);
    }, 5000));
  }

  function leave() {
    if (!cur) return;
    trackPosition();
    cur.playing = false; cur.gen++;
    U.Speech.stop();
    cur.timers.forEach(clearInterval);
    if (cur.off) cur.off();
    U.closeSheet();
    cur = null;
    document.body.classList.remove('reading');
    St.flush();
  }

  function throttle(fn, ms) {
    var wait = false, again = false;
    return function () {
      if (wait) { again = true; return; }
      fn(); wait = true;
      setTimeout(function () { wait = false; if (again) { again = false; fn(); } }, ms);
    };
  }

  // ---------- место остановки и процент ----------
  function sentenceEls() { return U.$$('#rd-body .s'); }
  function trackPosition() {
    if (!cur || cur.restoring) return;
    cur.lastAct = Date.now();
    var els = sentenceEls(), top = 64, h = window.innerHeight, first = -1, lastSeen = -1;
    for (var i = 0; i < els.length; i++) {
      var r = els[i].getBoundingClientRect();
      if (first < 0 && r.bottom > top) first = i;
      if (r.top < h - 90) lastSeen = i; else if (first >= 0) break;
    }
    if (first < 0) first = els.length - 1;
    var percent = els.length ? Math.min(100, Math.round((lastSeen + 1) / els.length * 100)) : 0;
    St.setPosition(cur.t.id, first, percent);
    paintProgress();
  }
  function paintProgress() {
    if (!cur) return;
    var v = St.pct(cur.t.id);
    U.$('#rd-fill').style.width = v + '%';
    U.$('#au-pct').textContent = v + '%';
  }
  function scrollToSentence(i, instant) {
    var el = sentenceEls()[i]; if (!el) return;
    var y = el.getBoundingClientRect().top + window.scrollY - 84;
    window.scrollTo({ top: Math.max(0, y), behavior: instant ? 'auto' : 'smooth' });
  }

  // ---------- карточка слова ----------
  function describe(e) {
    var p = e.p || '', l = e.l || '';
    if (/^nome (maschile|femminile)/.test(p) && e.a) return p + ' · ' + (/'$/.test(e.a) ? e.a + l : e.a + ' ' + l);
    if (/^verbo/.test(p)) return p + ' · infinito: ' + l;
    if (/^aggettivo/.test(p)) return p + ' · forma base: ' + l;
    return p + (l ? ' · ' + l : '');
  }

  function openWord(el, wordOnly) {
    if (!cur) return;
    U.$$('#rd-body .w.on').forEach(function (x) { x.classList.remove('on'); });
    el.classList.add('on');
    var t = cur.t, surface = el.textContent, xi = el.getAttribute('data-x');
    var expr = (xi !== null && !wordOnly) ? t.expr[+xi] : null;
    var found = St.resolve(t, surface, el.getAttribute('data-k') || '');
    var card;

    if (expr) {
      card = { title: expr.t, sub: 'espressione', def: expr.d, ex: expr.e, lemma: expr.t, pos: 'espressione', say: expr.t };
    } else if (found) {
      var e = found.e;
      card = { title: surface.replace(/’/g, "'"), sub: describe(e), def: e.d, ex: e.e, note: e.n, lemma: e.l, pos: e.p, art: e.a, say: surface.replace(/['’]$/, '') };
    }

    if (!card) {
      U.sheet('<div class="wc"><h3>' + esc(surface) + '</h3><p class="wc-def">Non riesco a spiegare questa parola in questo testo.</p>' +
        '<div class="wc-actions"><button class="btn ghost" data-close>Chiudi</button></div></div>', { light: true, cls: 'word', onClose: unmark });
      bindClose(); return;
    }

    var saved = St.findWord(card.lemma, card.pos);
    var switchBtn = '';
    if (expr) switchBtn = '<button class="chip" id="wc-switch">Solo la parola «' + esc(surface) + '»</button>';
    else if (xi !== null) switchBtn = '<button class="chip" id="wc-switch">Espressione: ' + esc(t.expr[+xi].t) + '</button>';

    var box = U.sheet(
      '<div class="wc"><div class="wc-head"><div><h3>' + esc(card.title) + '</h3><div class="wc-sub">' + esc(card.sub) + '</div></div>' +
        '<button class="icon-btn" id="wc-say" aria-label="Ascolta">' + icon('sound') + '</button></div>' +
        '<div class="wc-label">Definizione</div><p class="wc-def">' + esc(card.def) + '</p>' +
        '<div class="wc-label">Esempio</div><p class="wc-ex">' + esc(card.ex) + '</p>' +
        (card.note ? '<p class="wc-note">' + esc(card.note) + '</p>' : '') + switchBtn +
        '<div class="wc-actions"><button class="btn ' + (saved ? 'done' : '') + '" id="wc-add">' +
          (saved ? icon('check') + 'Nel mio dizionario' : icon('plus') + 'Aggiungi al dizionario') + '</button>' +
          '<button class="btn ghost" data-close>Chiudi</button></div></div>',
      { light: true, cls: 'word', onClose: unmark });

    U.$('#wc-say').onclick = function () { if (cur) { pause(); } U.Speech.say(card.say, { rate: 0.9 }); };
    U.$('#wc-add').onclick = function () {
      if (St.findWord(card.lemma, card.pos)) { U.toast('È già nel tuo dizionario'); return; }
      St.addWord({ word: card.title, lemma: card.lemma, pos: card.pos, art: card.art, def: card.def, ex: card.ex,
        textId: t.id, textTitle: t.title, cat: t.cat, level: t.level });
      this.className = 'btn done'; this.innerHTML = icon('check') + 'Nel mio dizionario';
      U.toast('Parola salvata'); renderEnd();
    };
    var sw = U.$('#wc-switch');
    if (sw) sw.onclick = function () { openWord(el, !wordOnly); };
    bindClose();

    // Если карточка закрыла слово — подвинуть текст, чтобы слово осталось видно.
    setTimeout(function () {
      var r = el.getBoundingClientRect(), limit = window.innerHeight - box.offsetHeight - 16;
      if (r.bottom > limit) window.scrollBy({ top: r.bottom - limit + 8, behavior: 'smooth' });
    }, 30);
  }
  function bindClose() { U.$$('.sheet [data-close]').forEach(function (b) { b.onclick = function () { U.closeSheet(); }; }); }
  function unmark() { U.$$('#rd-body .w.on').forEach(function (x) { x.classList.remove('on'); }); }

  // ---------- озвучка всего текста, по предложениям ----------
  function firstVisible() {
    var els = sentenceEls();
    for (var i = 0; i < els.length; i++) if (els[i].getBoundingClientRect().bottom > 70) return i;
    return 0;
  }
  function play() {
    if (!U.Speech.ok) { U.toast('Su questo dispositivo la voce non è disponibile'); return; }
    if (!U.Speech.voices().length) U.toast('Manca una voce italiana: uso quella del dispositivo');
    if (!cur.started) { cur.idx = firstVisible(); cur.started = true; }
    cur.playing = true; paintPlay(); speakNow();
  }
  function pause() { if (!cur) return; cur.playing = false; cur.gen++; U.Speech.stop(); paintPlay(); }
  function speakNow() {
    if (!cur || !cur.playing) return;
    if (cur.idx >= cur.sents.length) { cur.idx = 0; cur.started = false; pause(); markSpeaking(-1); return; }
    var gen = ++cur.gen;
    markSpeaking(cur.idx);
    U.Speech.say(cur.sents[cur.idx], { rate: St.S.settings.rate, onend: function () {
      if (!cur || !cur.playing || gen !== cur.gen) return; // устаревший сигнал от прерванной фразы
      cur.idx++; speakNow();
    } });
  }
  function jump(d) {
    if (!cur) return;
    if (!cur.started) { cur.idx = firstVisible(); cur.started = true; }
    cur.idx = Math.max(0, Math.min(cur.sents.length - 1, cur.idx + d));
    markSpeaking(cur.idx);
    if (cur.playing) speakNow();
  }
  function markSpeaking(i) {
    var els = sentenceEls();
    els.forEach(function (e) { e.classList.remove('speaking'); });
    if (i < 0 || !els[i]) return;
    els[i].classList.add('speaking');
    var r = els[i].getBoundingClientRect();
    if (r.top < 80 || r.bottom > window.innerHeight - 120) scrollToSentence(i);
  }
  function paintPlay() { var b = U.$('#au-play'); if (b) b.innerHTML = icon(cur && cur.playing ? 'pause' : 'play'); }
  function paintRate() { U.$('#au-rate').textContent = String(St.S.settings.rate).replace('.', ',') + '×'; }
  function paintFav() { var b = U.$('#rd-fav'); if (b) b.classList.toggle('active', !!St.S.fav[cur.t.id]); }

  // ---------- конец текста ----------
  function renderEnd() {
    if (!cur) return;
    var t = cur.t, done = St.isDone(t.id), words = St.wordsOfText(t.id), box = U.$('#rd-end');
    var html = '<div class="end-rule"><span>Fine</span></div>';
    html += done
      ? '<p class="end-ok">' + icon('check') + ' Hai letto questo testo. Brava!</p><button class="btn ghost" id="end-undo">Segna come non letto</button>'
      : '<button class="btn big" id="end-done">' + icon('check') + 'Ho finito di leggere</button>';
    html += '<h4>Parole salvate da questo testo</h4>';
    html += words.length
      ? '<div class="chips">' + words.map(function (w) { return '<span class="chip static">' + esc(w.lemma) + '</span>'; }).join('') + '</div>'
      : '<p class="muted">Tocca una parola del testo e aggiungila al dizionario.</p>';
    var sim = St.similar(t, 2);
    if (sim.length) {
      html += '<h4>Leggi anche</h4><div class="mini-list">' + sim.map(function (x) {
        return '<a class="mini" href="#/testo/' + x.id + '">' + U.cover(x) + '<div><b>' + esc(x.title) + '</b><div class="meta">' + U.meta(x) + '</div></div></a>';
      }).join('') + '</div>';
    }
    box.innerHTML = html;
    var d = U.$('#end-done'); if (d) d.onclick = function () { St.complete(t.id); U.toast('Bravissima! Un altro testo letto.'); renderEnd(); paintProgress(); };
    var u = U.$('#end-undo'); if (u) u.onclick = function () { St.uncomplete(t.id); renderEnd(); paintProgress(); };
  }

  // ---------- вид текста: шрифт, интервал, тема, режим «в дороге» ----------
  function applyLook() {
    var s = St.S.settings, rd = U.$('#rd');
    document.documentElement.setAttribute('data-theme', s.theme);
    document.body.classList.add('reading');
    if (!rd) return;
    rd.style.setProperty('--fs', (s.font + (s.travel ? 3 : 0)) + 'px');
    rd.style.setProperty('--lh', String(s.line + (s.travel ? 0.1 : 0)));
    rd.classList.toggle('travel', !!s.travel);
  }
  function lookSheet() {
    var s = St.S.settings;
    function seg(name, items, val) {
      return '<div class="seg" data-name="' + name + '">' + items.map(function (it) {
        return '<button data-v="' + it[0] + '" class="' + (String(it[0]) === String(val) ? 'on' : '') + '">' + it[1] + '</button>';
      }).join('') + '</div>';
    }
    U.sheet('<div class="look"><h3>Aspetto del testo</h3>' +
      '<div class="row"><span>Grandezza</span><div class="stepper"><button id="fs-minus" aria-label="Più piccolo">A−</button><b id="fs-val">' + s.font + '</b><button id="fs-plus" aria-label="Più grande">A+</button></div></div>' +
      '<div class="row"><span>Spazio tra le righe</span>' + seg('line', [[1.5, 'Stretto'], [1.7, 'Normale'], [1.95, 'Largo']], s.line) + '</div>' +
      '<div class="row"><span>Tema</span>' + seg('theme', [['light', 'Chiaro'], ['dark', 'Scuro']], s.theme) + '</div>' +
      '<label class="row switch"><span>' + icon('train') + ' Modalità viaggio<small>Testo più grande, pochi pulsanti: comodo con una mano.</small></span>' +
        '<input type="checkbox" id="travel" ' + (s.travel ? 'checked' : '') + '><i></i></label>' +
      '<div class="wc-actions"><button class="btn ghost" data-close>Chiudi</button></div></div>');
    function setFont(d) { s.font = Math.max(16, Math.min(28, s.font + d)); U.$('#fs-val').textContent = s.font; St.save(); applyLook(); }
    U.$('#fs-minus').onclick = function () { setFont(-1); };
    U.$('#fs-plus').onclick = function () { setFont(1); };
    U.$$('.look .seg').forEach(function (g) {
      g.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var name = g.getAttribute('data-name'), v = b.getAttribute('data-v');
        s[name] = name === 'line' ? parseFloat(v) : v;
        U.$$('button', g).forEach(function (x) { x.classList.toggle('on', x === b); });
        St.save(); applyLook();
      });
    });
    U.$('#travel').onchange = function () { s.travel = this.checked; St.save(); applyLook(); };
    bindClose();
  }

  function share() {
    var t = cur.t, text = t.title + '\n\n' + cur.sents.join(' ');
    if (navigator.share) { navigator.share({ title: t.title, text: text }).catch(function () { /* пользователь передумал */ }); return; }
    U.copyText(text); U.toast('Testo copiato: ora puoi incollarlo dove vuoi');
  }

  window.Reader = { open: open, leave: leave, applyLook: applyLook };
})();
