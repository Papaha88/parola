/* PAROLA — главная, библиотека и слово дня. */
(function () {
  'use strict';
  var St = window.Store, U = window.UI, esc = U.esc, icon = U.icon;
  var Views = window.Views = window.Views || {};

  function greeting() {
    var h = new Date().getHours();
    return h < 12 ? 'Buongiorno!' : (h < 18 ? 'Buon pomeriggio!' : 'Buonasera!');
  }

  // Кольцо дневной цели: сколько минут прочитано сегодня из намеченных.
  function ring(done, goal) {
    var p = Math.min(1, goal ? done / goal : 0), r = 26, c = 2 * Math.PI * r;
    return '<svg class="ring" viewBox="0 0 64 64" width="64" height="64"><circle cx="32" cy="32" r="' + r + '" class="ring-bg"/>' +
      '<circle cx="32" cy="32" r="' + r + '" class="ring-fg" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - p)).toFixed(1) + '" transform="rotate(-90 32 32)"/>' +
      '<text x="32" y="37" text-anchor="middle">' + Math.round(done) + '</text></svg>';
  }

  function stateBadge(t) {
    if (St.isDone(t.id)) return '<span class="state done">' + icon('check') + 'Letto</span>';
    var p = St.pct(t.id);
    return p > 0 ? '<span class="state">' + p + '%</span>' : '<span class="state new">Nuovo</span>';
  }
  function rowCard(t) {
    return '<a class="tcard" href="#/testo/' + t.id + '">' + U.cover(t) +
      '<div class="tcard-body"><h3>' + esc(t.title) + (St.S.fav[t.id] ? ' <span class="fav-dot" title="Preferito">♥</span>' : '') + '</h3><p>' + esc(t.desc) + '</p>' +
      '<div class="meta">' + U.meta(t) + stateBadge(t) + '</div></div></a>';
  }
  function tileCard(t) {
    return '<a class="tile" href="#/testo/' + t.id + '">' + U.cover(t) + '<b>' + esc(t.title) + '</b><div class="meta">' + U.meta(t) + '</div></a>';
  }
  Views.rowCard = rowCard;

  function dailyCard(w, small) {
    if (!w) return '';
    var saved = St.findWord(w.w, w.p);
    return '<div class="daily' + (small ? ' small' : '') + '"><div class="daily-head"><div><h3>' + esc(w.w) + '</h3><span>' + esc(w.p) + '</span></div>' +
      '<button class="icon-btn" data-say="' + esc(w.w) + '" aria-label="Ascolta">' + icon('sound') + '</button></div>' +
      '<p class="daily-def">«' + esc(w.d) + '»</p><p class="daily-ex">' + esc(w.e) + '</p>' +
      '<button class="btn sm ' + (saved ? 'done' : '') + '" data-daily="' + esc(w.w) + '">' +
      (saved ? icon('check') + 'Nel mio dizionario' : icon('plus') + 'Aggiungi al dizionario') + '</button></div>';
  }
  function bindDaily(root) {
    U.$$('[data-say]', root).forEach(function (b) { b.onclick = function () { U.Speech.say(b.getAttribute('data-say'), { rate: 0.9 }); }; });
    U.$$('[data-daily]', root).forEach(function (b) {
      b.onclick = function () {
        var name = b.getAttribute('data-daily'), w = null;
        St.D.daily.forEach(function (x) { if (x.w === name) w = x; });
        if (!w || St.findWord(w.w, w.p)) return;
        St.addWord({ word: w.w, lemma: w.w, pos: w.p, def: w.d, ex: w.e, textTitle: 'Una parola al giorno' });
        b.className = 'btn sm done'; b.innerHTML = icon('check') + 'Nel mio dizionario';
        U.toast('Parola salvata');
      };
    });
  }

  // ---------- главная ----------
  Views.home = function (view) {
    var S = St.S, T = St.totals(), rec = St.recommended();
    var last = S.last && St.textById(S.last), cont = last && !St.isDone(last.id) && St.pct(last.id) > 0 ? last : null;
    var fresh = St.D.texts.filter(function (t) { return !St.prog(t.id) && (!rec || t.id !== rec.id); }).slice(0, 8);
    var favs = St.D.texts.filter(function (t) { return S.fav[t.id]; });
    var todayMin = T.todaySecs / 60;

    var html = '<div class="page home">' +
      '<header class="top"><div class="logo">PAROLA<i>Leggi. Scopri. Impara.</i></div><a class="icon-btn" href="#/impostazioni" aria-label="Impostazioni">' + icon('gear') + '</a></header>' +
      '<section class="hello"><h1>' + greeting() + '<em>Pronta a leggere?</em></h1>' +
        '<div class="goal">' + ring(todayMin, S.settings.goal) +
          '<div><b>' + (todayMin >= S.settings.goal ? 'Obiettivo di oggi raggiunto' : 'Obiettivo di oggi: ' + S.settings.goal + ' minuti') + '</b>' +
          '<span>Questa settimana: ' + T.weekTexts + (T.weekTexts === 1 ? ' testo letto' : ' testi letti') + '</span></div></div></section>';

    if (rec) {
      var started = St.pct(rec.id) > 0, done = St.isDone(rec.id);
      html += '<section><h2 class="sec">Il tuo libro di oggi</h2><a class="hero" href="#/testo/' + rec.id + '">' + U.cover(rec, 'wide') +
        '<div class="hero-body"><div class="eyebrow">' + esc(St.catName(rec.cat)) + '</div><h3>' + esc(rec.title) + '</h3><p>' + esc(rec.desc) + '</p>' +
        '<div class="meta">' + U.meta(rec) + '</div><span class="btn">' + (done ? 'Rileggi' : (started ? 'Continua a leggere' : 'Inizia a leggere')) + '</span></div></a></section>';
    } else {
      html += '<section><div class="empty"><p>La biblioteca è ancora vuota.</p></div></section>';
    }

    if (cont && (!rec || cont.id !== rec.id)) {
      html += '<section><h2 class="sec">Continua a leggere</h2><a class="cont" href="#/testo/' + cont.id + '">' + U.cover(cont) +
        '<div><b>' + esc(cont.title) + '</b><div class="bar"><i style="width:' + St.pct(cont.id) + '%"></i></div><span>' + St.pct(cont.id) + '% letto</span></div></a></section>';
    }
    if (fresh.length) {
      html += '<section><div class="sec-row"><h2 class="sec">Nuove letture</h2><a href="#/leggi">Tutte</a></div><div class="hscroll">' + fresh.map(tileCard).join('') + '</div></section>';
    }
    html += '<section><h2 class="sec">I tuoi preferiti</h2>' + (favs.length
      ? '<div class="hscroll">' + favs.map(tileCard).join('') + '</div>'
      : '<p class="muted pad">Quando un testo ti piace, tocca il cuore in alto: lo ritrovi qui.</p>') + '</section>';

    html += '<section><div class="sec-row"><h2 class="sec">Una parola al giorno</h2><a href="#/parola">Archivio</a></div>' + dailyCard(St.dailyWord()) + '</section>';

    html += '<section><h2 class="sec">Il tuo percorso</h2><div class="trio">' +
      '<div><b>' + T.texts + '</b><span>testi letti</span></div>' +
      '<div><b>' + T.saved + '</b><span>parole nuove</span></div>' +
      '<div><b>' + U.minutes(T.secs) + '</b><span>di lettura</span></div></div></section></div>';

    view.innerHTML = html;
    bindDaily(view);
  };

  // ---------- библиотека ----------
  var F = { q: '', cat: '', level: '', len: '', state: '' };

  function matches(t) {
    if (F.cat && t.cat !== F.cat) return false;
    if (F.level && t.level !== F.level) return false;
    if (F.len && St.lengthClass(t) !== F.len) return false;
    if (F.state === 'letti' && !St.isDone(t.id)) return false;
    if (F.state === 'nuovi' && St.isDone(t.id)) return false;
    if (F.state === 'preferiti' && !St.S.fav[t.id]) return false;
    if (F.q) {
      var q = F.q.toLowerCase();
      if ((t.title + ' ' + t.desc + ' ' + t.body.join(' ')).toLowerCase().indexOf(q) < 0) return false;
    }
    return true;
  }
  function chips(name, items) {
    return '<div class="chips scroll" data-filter="' + name + '">' + items.map(function (it) {
      return '<button class="chip' + (F[name] === it[0] ? ' on' : '') + '" data-v="' + it[0] + '">' + esc(it[1]) + '</button>';
    }).join('') + '</div>';
  }
  function paintList() {
    var list = St.D.texts.filter(matches), box = U.$('#lib-list');
    // Порядок: сначала непрочитанные, внутри — от простого уровня к сложному и от коротких к длинным.
    list.sort(function (a, b) {
      return (St.isDone(a.id) - St.isDone(b.id)) || (St.LEVELS.indexOf(a.level) - St.LEVELS.indexOf(b.level)) || (a.words - b.words);
    });
    U.$('#lib-count').textContent = list.length + (list.length === 1 ? ' testo' : ' testi');
    box.innerHTML = list.length ? list.map(rowCard).join('')
      : '<div class="empty"><p>Nessun testo con questi filtri.</p><button class="btn ghost" id="lib-reset">Togli i filtri</button></div>';
    var r = U.$('#lib-reset');
    if (r) r.onclick = function () { F = { q: '', cat: '', level: '', len: '', state: '' }; Views.leggi(U.$('#view')); };
  }
  Views.leggi = function (view) {
    view.innerHTML = '<div class="page"><header class="top"><h1 class="title">Biblioteca</h1><span class="count" id="lib-count"></span></header>' +
      '<label class="search">' + icon('search') + '<input id="lib-q" type="search" placeholder="Cerca un testo o una parola" value="' + esc(F.q) + '"></label>' +
      chips('cat', [['', 'Tutte']].concat(St.CATS.map(function (c) { return [c.id, c.name]; }))) +
      '<div class="filters">' +
        chips('level', [['', 'Ogni livello'], ['A2', 'A2'], ['A2+', 'A2+'], ['B1', 'B1']]) +
        chips('len', [['', 'Ogni durata'], ['breve', 'Brevi · fino a 3 min'], ['medio', 'Medi · 4–7 min'], ['lungo', 'Lunghi · più di 7 min']]) +
        chips('state', [['', 'Tutti'], ['nuovi', 'Nuovi'], ['letti', 'Già letti'], ['preferiti', 'Preferiti']]) +
      '</div><div class="tlist" id="lib-list"></div></div>';
    paintList();
    U.$('#lib-q').oninput = function () { F.q = this.value.trim(); paintList(); };
    U.$$('[data-filter]', view).forEach(function (g) {
      g.addEventListener('click', function (e) {
        var b = e.target.closest('.chip'); if (!b) return;
        F[g.getAttribute('data-filter')] = b.getAttribute('data-v');
        U.$$('.chip', g).forEach(function (x) { x.classList.toggle('on', x === b); });
        paintList();
      });
    });
  };

  // ---------- слово дня и архив ----------
  Views.parola = function (view) {
    var arch = St.dailyArchive();
    view.innerHTML = '<div class="page"><header class="top"><a class="icon-btn" href="#/home" aria-label="Indietro">' + icon('back') + '</a><h1 class="title">Una parola al giorno</h1></header>' +
      '<h2 class="sec">Oggi</h2>' + dailyCard(St.dailyWord()) +
      '<h2 class="sec">I giorni passati</h2>' + (arch.length
        ? arch.map(function (a) { return '<div class="arch-day">' + U.dateIt(St.parseDay(a.day).getTime()) + '</div>' + dailyCard(a.w, true); }).join('')
        : '<p class="muted pad">Torna domani: qui trovi le parole dei giorni passati.</p>') + '</div>';
    bindDaily(view);
  };
})();
