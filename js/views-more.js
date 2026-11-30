/* PAROLA — прогресс и настройки. */
(function () {
  'use strict';
  var St = window.Store, U = window.UI, esc = U.esc, icon = U.icon;
  var Views = window.Views = window.Views || {};
  var monthShift = 0; // какой месяц показан в календаре: 0 — текущий, -1 — прошлый…

  function level(secs, texts) {
    if (!secs && !texts) return 0;
    var m = secs / 60;
    return m >= 20 ? 3 : (m >= 8 ? 2 : 1);
  }

  function weekBars() {
    var ws = St.weekStart(), goal = St.S.settings.goal, max = goal, days = [], today = St.dayKey();
    for (var i = 0; i < 7; i++) {
      var k = St.dayKey(St.addDays(ws, i)), d = St.S.days[k], m = d ? d.secs / 60 : 0;
      days.push({ k: k, m: m }); if (m > max) max = m;
    }
    return '<div class="bars">' + days.map(function (d, i) {
      var h = Math.round(d.m / max * 100);
      return '<div class="bar-col' + (d.k === today ? ' today' : '') + '"><span class="bar-val">' + (d.m >= 1 ? Math.round(d.m) : '') + '</span>' +
        '<div class="bar-track"><i style="height:' + h + '%" class="' + (d.m >= goal ? 'full' : '') + '"></i></div><span class="bar-day">' + U.WEEKDAYS[i] + '</span></div>';
    }).join('') + '</div><p class="muted small">Minuti di lettura, giorno per giorno. L’obiettivo è ' + goal + ' minuti al giorno.</p>';
  }

  function calendar() {
    var now = new Date(), first = new Date(now.getFullYear(), now.getMonth() + monthShift, 1);
    var days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), pad = (first.getDay() + 6) % 7, today = St.dayKey();
    var cells = '';
    for (var i = 0; i < pad; i++) cells += '<span class="cal-cell off"></span>';
    for (var d = 1; d <= days; d++) {
      var k = St.dayKey(new Date(first.getFullYear(), first.getMonth(), d)), rec = St.S.days[k];
      var lv = rec ? level(rec.secs, rec.texts.length) : 0;
      cells += '<span class="cal-cell l' + lv + (k === today ? ' today' : '') + '">' + d + (rec && rec.texts.length ? '<i></i>' : '') + '</span>';
    }
    return '<div class="cal"><div class="cal-head"><button class="icon-btn" id="cal-prev" aria-label="Mese precedente">' + icon('back') + '</button>' +
      '<b>' + U.MONTHS[first.getMonth()] + ' ' + first.getFullYear() + '</b>' +
      '<button class="icon-btn flip" id="cal-next" aria-label="Mese successivo"' + (monthShift >= 0 ? ' disabled' : '') + '>' + icon('back') + '</button></div>' +
      '<div class="cal-week">' + U.WEEKDAYS.map(function (w) { return '<span>' + w + '</span>'; }).join('') + '</div>' +
      '<div class="cal-grid">' + cells + '</div><p class="muted small">Più scuro è il giorno, più hai letto. Il punto indica un testo finito.</p></div>';
  }

  Views.progressi = function (view) {
    var T = St.totals();
    var done = St.D.texts.filter(function (t) { return St.isDone(t.id); })
      .sort(function (a, b) { return St.prog(b.id).done - St.prog(a.id).done; });
    function stat(v, label) { return '<div class="stat"><b>' + v + '</b><span>' + label + '</span></div>'; }

    view.innerHTML = '<div class="page"><header class="top"><h1 class="title">I tuoi progressi</h1>' +
      '<a class="icon-btn" href="#/impostazioni" aria-label="Impostazioni">' + icon('gear') + '</a></header>' +
      '<p class="lead">Piano piano si va lontano. Ecco la strada che hai già fatto.</p>' +
      '<div class="stats">' + stat(T.texts, 'testi letti') + stat(T.words, 'parole lette') + stat(T.saved, 'parole salvate') +
        stat(T.learned, 'parole imparate') + stat(U.minutes(T.secs), 'di lettura') + stat(T.streak, T.streak === 1 ? 'giorno di fila' : 'giorni di fila') + '</div>' +
      '<h2 class="sec">Questa settimana</h2><div class="panel">' + weekBars() + '</div>' +
      '<h2 class="sec">Calendario</h2><div class="panel" id="cal-box">' + calendar() + '</div>' +
      '<h2 class="sec">Testi che hai letto</h2>' + (done.length
        ? '<div class="tlist">' + done.map(function (t) {
            return '<a class="hist" href="#/testo/' + t.id + '"><div><b>' + esc(t.title) + '</b><span>' + U.dateIt(St.prog(t.id).done) + ' · ' + t.words + ' parole</span></div>' + icon('back', 'flip') + '</a>';
          }).join('') + '</div>'
        : '<p class="muted pad">Quando finisci un testo, lo trovi qui e puoi rileggerlo quando vuoi.</p>') + '</div>';

    function bindCal() {
      U.$('#cal-prev').onclick = function () { monthShift--; U.$('#cal-box').innerHTML = calendar(); bindCal(); };
      U.$('#cal-next').onclick = function () { if (monthShift < 0) monthShift++; U.$('#cal-box').innerHTML = calendar(); bindCal(); };
    }
    bindCal();
  };

  // ---------- настройки ----------
  Views.impostazioni = function (view) {
    var s = St.S.settings, voices = U.Speech.voices();
    view.innerHTML = '<div class="page"><header class="top"><a class="icon-btn" href="#/home" aria-label="Indietro">' + icon('back') + '</a><h1 class="title">Impostazioni</h1></header>' +
      '<h2 class="sec">Lettura</h2><div class="panel">' +
        '<div class="row"><span>Obiettivo di ogni giorno<small>Quanti minuti vuoi leggere.</small></span><div class="stepper"><button id="goal-minus">−</button><b id="goal-val">' + s.goal + ' min</b><button id="goal-plus">+</button></div></div>' +
        '<div class="row"><span>Tema</span><div class="seg" id="set-theme"><button data-v="light" class="' + (s.theme === 'light' ? 'on' : '') + '">Chiaro</button><button data-v="dark" class="' + (s.theme === 'dark' ? 'on' : '') + '">Scuro</button></div></div>' +
        '<label class="row switch"><span>' + icon('train') + ' Modalità viaggio<small>Testo più grande e pochi pulsanti quando leggi.</small></span><input type="checkbox" id="set-travel" ' + (s.travel ? 'checked' : '') + '><i></i></label></div>' +
      '<h2 class="sec">Voce</h2><div class="panel">' + (voices.length
        ? '<div class="row"><span>Voce italiana</span><select id="set-voice">' + voices.map(function (v) {
            return '<option value="' + esc(v.name) + '"' + (v.name === (U.Speech.pick() || {}).name ? ' selected' : '') + '>' + esc(v.name) + '</option>';
          }).join('') + '</select></div><button class="btn ghost" id="set-try">' + icon('sound') + 'Prova la voce</button>'
        : '<p class="muted">Su questo dispositivo non trovo una voce italiana. Di solito si aggiunge nelle impostazioni del telefono, alla voce «Sintesi vocale».</p><button class="btn ghost" id="set-try">' + icon('sound') + 'Prova lo stesso</button>') + '</div>' +
      '<h2 class="sec">I tuoi dati</h2><div class="panel"><p class="muted">Il dizionario e i progressi restano su questo dispositivo. Salva ogni tanto una copia: serve anche per passare a un altro telefono.</p>' +
        '<div class="wc-actions wrap"><button class="btn ghost" id="set-export">' + icon('download') + 'Salva una copia</button>' +
        '<button class="btn ghost" id="set-import">Ripristina da una copia</button><input type="file" id="set-file" accept="application/json,.json" hidden>' +
        '<button class="btn ghost danger" id="set-reset">' + icon('trash') + 'Cancella tutto</button></div></div>' +
      '<p class="muted small center">PAROLA · ' + St.D.texts.length + ' testi nella biblioteca, tutti disponibili anche senza internet.</p></div>';

    function setGoal(d) { s.goal = Math.max(5, Math.min(60, s.goal + d)); U.$('#goal-val').textContent = s.goal + ' min'; St.save(); }
    U.$('#goal-minus').onclick = function () { setGoal(-5); };
    U.$('#goal-plus').onclick = function () { setGoal(5); };
    U.$('#set-theme').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      s.theme = b.getAttribute('data-v'); St.save();
      document.documentElement.setAttribute('data-theme', s.theme);
      U.$$('button', this).forEach(function (x) { x.classList.toggle('on', x === b); });
    });
    U.$('#set-travel').onchange = function () { s.travel = this.checked; St.save(); };
    var vs = U.$('#set-voice'); if (vs) vs.onchange = function () { s.voice = this.value; St.save(); };
    U.$('#set-try').onclick = function () { U.Speech.say('Ciao! Sono la voce di Parola. Leggiamo insieme?', { rate: s.rate }); };
    U.$('#set-export').onclick = function () { U.downloadFile('parola-copia-' + St.dayKey() + '.json', St.exportAll(), 'application/json'); U.toast('Copia salvata'); };
    U.$('#set-import').onclick = function () { U.$('#set-file').click(); };
    U.$('#set-file').onchange = function () {
      var f = this.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try { St.importAll(String(r.result)); U.toast('Dati ripristinati'); window.App.go('home', true); }
        catch (e) { U.toast('Questo file non è una copia di PAROLA'); }
      };
      r.readAsText(f);
    };
    var armed = false, rs = U.$('#set-reset');
    rs.onclick = function () {
      if (!armed) { armed = true; rs.innerHTML = icon('trash') + 'Tocca ancora: non si può annullare'; return; }
      St.resetAll(); U.toast('Tutti i dati sono stati cancellati'); window.App.go('home', true);
    };
  };
})();
