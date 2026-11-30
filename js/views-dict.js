/* PAROLA — личный словарь и экспорт карточек для Quizlet. */
(function () {
  'use strict';
  var St = window.Store, U = window.UI, esc = U.esc, icon = U.icon;
  var Views = window.Views = window.Views || {};

  var Q = { q: '', sort: 'data', status: '' };
  var selecting = false, sel = {};

  function withArticle(w) {
    if (!w.art) return w.lemma;
    return /'$/.test(w.art) ? w.art + w.lemma : w.art + ' ' + w.lemma;
  }
  function statusName(id) { for (var i = 0; i < St.STATUSES.length; i++) if (St.STATUSES[i].id === id) return St.STATUSES[i].name; return id; }

  function visible() {
    var q = Q.q.toLowerCase();
    var list = St.S.dict.filter(function (w) {
      if (Q.status === 'stella') { if (!w.star) return false; } else if (Q.status && w.status !== Q.status) return false;
      if (q && (w.lemma + ' ' + w.word + ' ' + w.def + ' ' + (w.note || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var byLemma = function (a, b) { return a.lemma.localeCompare(b.lemma, 'it'); };
    var group = null;
    if (Q.sort === 'data') list.sort(function (a, b) { return b.added - a.added; });
    else if (Q.sort === 'alfabeto') list.sort(byLemma);
    else {
      group = Q.sort === 'tipo' ? function (w) { return w.pos || 'altro'; }
        : Q.sort === 'categoria' ? function (w) { return w.cat ? St.catName(w.cat) : 'Altre parole'; }
        : function (w) { return w.level || 'Senza livello'; };
      list.sort(function (a, b) { return group(a).localeCompare(group(b), 'it') || byLemma(a, b); });
    }
    return { list: list, group: group };
  }

  function row(w) {
    return '<div class="wrow' + (sel[w.id] ? ' picked' : '') + '" data-id="' + esc(w.id) + '">' +
      (selecting ? '<span class="tick">' + (sel[w.id] ? icon('check') : '') + '</span>' : '') +
      '<div class="wrow-main"><b>' + esc(withArticle(w)) + '</b><small>' + esc(w.pos) + '</small><p>' + esc(w.def) + '</p></div>' +
      '<div class="wrow-side"><span class="pill st-' + w.status + '">' + statusName(w.status) + '</span>' +
      (w.star ? '<span class="mark star">★</span>' : '') + (w.exported ? '<span class="mark" title="Già esportata su Quizlet">Q</span>' : '') + '</div></div>';
  }
  function paint() {
    var v = visible(), box = U.$('#dz-list'), total = St.S.dict.length;
    U.$('#dz-count').textContent = total + (total === 1 ? ' parola' : ' parole');
    if (!total) {
      box.innerHTML = '<div class="empty"><p>Il tuo dizionario è ancora vuoto.</p><p class="muted">Apri un testo, tocca una parola che non conosci e scegli «Aggiungi al dizionario».</p><a class="btn" href="#/leggi">Vai alla biblioteca</a></div>';
    } else if (!v.list.length) {
      box.innerHTML = '<div class="empty"><p>Nessuna parola trovata.</p></div>';
    } else {
      var html = '', lastG = null;
      v.list.forEach(function (w) {
        if (v.group) { var g = v.group(w); if (g !== lastG) { html += '<div class="group">' + esc(g) + '</div>'; lastG = g; } }
        html += row(w);
      });
      box.innerHTML = html;
    }
    var n = Object.keys(sel).length, b = U.$('#dz-select');
    b.textContent = selecting ? (n ? 'Scelte: ' + n + ' · Fine' : 'Fine') : 'Seleziona';
    b.classList.toggle('on', selecting);
  }

  Views.dizionario = function (view) {
    view.innerHTML = '<div class="page"><header class="top"><h1 class="title">Il mio dizionario</h1><span class="count" id="dz-count"></span></header>' +
      '<label class="search">' + icon('search') + '<input id="dz-q" type="search" placeholder="Cerca una parola" value="' + esc(Q.q) + '"></label>' +
      '<div class="chips scroll" id="dz-status">' + [['', 'Tutte']].concat(St.STATUSES.map(function (s) { return [s.id, s.name]; }), [['stella', '★ Preferite']]).map(function (it) {
        return '<button class="chip' + (Q.status === it[0] ? ' on' : '') + '" data-v="' + it[0] + '">' + it[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="tools"><label class="select">Ordina per <select id="dz-sort">' +
        [['data', 'data'], ['alfabeto', 'alfabeto'], ['tipo', 'tipo di parola'], ['categoria', 'categoria'], ['livello', 'livello']].map(function (o) {
          return '<option value="' + o[0] + '"' + (Q.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select></label><button class="chip" id="dz-select">Seleziona</button></div>' +
      '<div id="dz-list"></div>' +
      '<button class="fab" id="dz-export">' + icon('download') + 'Esporta su Quizlet</button></div>';
    paint();
    U.$('#dz-q').oninput = function () { Q.q = this.value.trim(); paint(); };
    U.$('#dz-sort').onchange = function () { Q.sort = this.value; paint(); };
    U.$('#dz-status').addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      Q.status = b.getAttribute('data-v');
      U.$$('.chip', this).forEach(function (x) { x.classList.toggle('on', x === b); });
      paint();
    });
    U.$('#dz-select').onclick = function () { selecting = !selecting; if (!selecting && !Object.keys(sel).length) sel = {}; paint(); };
    U.$('#dz-list').addEventListener('click', function (e) {
      var r = e.target.closest('.wrow'); if (!r) return;
      var id = r.getAttribute('data-id');
      if (selecting) { if (sel[id]) delete sel[id]; else sel[id] = true; paint(); }
      else detail(id);
    });
    U.$('#dz-export').onclick = function () { exportSheet(); };
  };

  function byId(id) { for (var i = 0; i < St.S.dict.length; i++) if (St.S.dict[i].id === id) return St.S.dict[i]; return null; }

  // ---------- карточка слова в словаре ----------
  function detail(id, editing) {
    var w = byId(id); if (!w) return;
    var src = w.textId && St.textById(w.textId);
    var body;
    if (editing) {
      body = '<label class="field">Parola (forma base)<input id="ed-lemma" value="' + esc(w.lemma) + '"></label>' +
        '<label class="field">Tipo di parola<input id="ed-pos" value="' + esc(w.pos) + '"></label>' +
        '<label class="field">Definizione<textarea id="ed-def" rows="3">' + esc(w.def) + '</textarea></label>' +
        '<label class="field">Esempio<textarea id="ed-ex" rows="2">' + esc(w.ex) + '</textarea></label>';
    } else {
      body = '<div class="wc-label">Definizione</div><p class="wc-def">' + esc(w.def) + '</p>' +
        '<div class="wc-label">Esempio</div><p class="wc-ex">' + esc(w.ex) + '</p>';
    }
    U.sheet('<div class="wc dz"><div class="wc-head"><div><h3>' + esc(withArticle(w)) + '</h3><div class="wc-sub">' + esc(w.pos) + '</div></div>' +
      '<button class="icon-btn' + (w.star ? ' active' : '') + '" id="dz-star" aria-label="Preferita">' + icon('star') + '</button>' +
      '<button class="icon-btn" id="dz-say" aria-label="Ascolta">' + icon('sound') + '</button></div>' +
      '<div class="seg four" id="dz-st">' + St.STATUSES.map(function (s) {
        return '<button data-v="' + s.id + '" class="' + (w.status === s.id ? 'on' : '') + '">' + s.name + '</button>';
      }).join('') + '</div>' + body +
      '<label class="field">La mia nota<textarea id="dz-note" rows="2" placeholder="Scrivi qui un ricordo, una frase tua…">' + esc(w.note || '') + '</textarea></label>' +
      '<p class="muted small">' + (src ? 'Dal testo <a href="#/testo/' + src.id + '" data-close>«' + esc(src.title) + '»</a> · ' : (w.textTitle ? esc(w.textTitle) + ' · ' : '')) +
        'aggiunta il ' + U.dateIt(w.added) + (w.exported ? ' · esportata su Quizlet il ' + U.dateIt(w.exported) : '') + '</p>' +
      '<div class="wc-actions wrap">' +
        (editing ? '<button class="btn" id="dz-save">' + icon('check') + 'Salva</button>' : '<button class="btn ghost" id="dz-edit">' + icon('edit') + 'Modifica</button>') +
        '<button class="btn ghost" id="dz-one">' + icon('download') + 'Quizlet</button>' +
        '<button class="btn ghost danger" id="dz-del">' + icon('trash') + 'Elimina</button>' +
        '<button class="btn ghost" data-close>Chiudi</button></div></div>', { onClose: function () { if (U.$('#dz-list')) paint(); } });

    U.$('#dz-say').onclick = function () { U.Speech.say(w.lemma, { rate: 0.9 }); };
    U.$('#dz-star').onclick = function () { w.star = !w.star; St.save(); this.classList.toggle('active', w.star); };
    U.$('#dz-st').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      w.status = b.getAttribute('data-v'); St.save();
      U.$$('button', this).forEach(function (x) { x.classList.toggle('on', x === b); });
    });
    U.$('#dz-note').oninput = function () { w.note = this.value; St.save(); };
    var ed = U.$('#dz-edit'); if (ed) ed.onclick = function () { detail(id, true); };
    var sv = U.$('#dz-save'); if (sv) sv.onclick = function () {
      var lemma = U.$('#ed-lemma').value.trim();
      if (!lemma) { U.toast('La parola non può essere vuota'); return; }
      w.lemma = lemma; w.pos = U.$('#ed-pos').value.trim(); w.def = U.$('#ed-def').value.trim(); w.ex = U.$('#ed-ex').value.trim();
      St.save(); U.toast('Modifiche salvate'); detail(id, false);
    };
    U.$('#dz-one').onclick = function () { sel = {}; sel[w.id] = true; exportSheet('scelte'); };
    var del = U.$('#dz-del'), armed = false;
    del.onclick = function () {
      if (!armed) { armed = true; del.innerHTML = icon('trash') + 'Tocca ancora per eliminare'; return; }
      St.removeWord(w.id); delete sel[w.id]; U.closeSheet(); U.toast('Parola eliminata');
    };
    U.$$('.sheet [data-close]').forEach(function (b) { b.addEventListener('click', function () { U.closeSheet(); }); });
  }

  // ---------- экспорт для Quizlet ----------
  // У Quizlet нет открытого доступа для сторонних приложений, поэтому экспорт — это
  // текст «термин<Tab>определение», по карточке на строку: его принимает импорт Quizlet.
  function clean(s) { return String(s || '').replace(/[\t\r\n]+/g, ' ').trim(); }
  function exportSheet(startMode) {
    var picked = Object.keys(sel).length;
    var mode = startMode || (picked ? 'scelte' : 'nuove'), withEx = true, cat = '', from = '', to = '';

    function chosen() {
      return St.S.dict.filter(function (w) {
        if (mode === 'scelte') return !!sel[w.id];
        if (mode === 'nuove') return w.status === 'nuovo';
        if (mode === 'mai') return !w.exported;
        if (mode === 'categoria') return cat ? w.cat === cat : false;
        if (mode === 'periodo') {
          var k = St.dayKey(new Date(w.added));
          return (!from || k >= from) && (!to || k <= to);
        }
        return true;
      });
    }
    function cards() {
      return chosen().map(function (w) {
        return { term: clean(w.lemma), def: clean(w.def) + (withEx && w.ex ? ' — Esempio: ' + clean(w.ex) : '') };
      });
    }
    function tsv() { return cards().map(function (c) { return c.term + '\t' + c.def; }).join('\n'); }
    function finish() {
      var now = Date.now();
      chosen().forEach(function (w) { w.exported = now; });
      St.save();
    }
    function opt(id, label, n) {
      return '<label class="opt"><input type="radio" name="ex-mode" value="' + id + '"' + (mode === id ? ' checked' : '') + '><span>' + label + (n != null ? ' <i>' + n + '</i>' : '') + '</span></label>';
    }
    var d = St.S.dict;
    U.sheet('<div class="export"><h3>Esporta su Quizlet</h3><div class="wc-label">Quali parole?</div>' +
      (picked ? opt('scelte', 'Le parole che ho scelto', picked) : '') +
      opt('nuove', 'Tutte le parole nuove', d.filter(function (w) { return w.status === 'nuovo'; }).length) +
      opt('mai', 'Quelle non ancora esportate', d.filter(function (w) { return !w.exported; }).length) +
      opt('categoria', 'Le parole di una categoria') +
      '<select id="ex-cat" class="sub"><option value="">Scegli la categoria…</option>' + St.CATS.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('') + '</select>' +
      opt('periodo', 'Le parole aggiunte in un periodo') +
      '<div class="sub dates"><label>dal <input type="date" id="ex-from"></label><label>al <input type="date" id="ex-to"></label></div>' +
      opt('tutte', 'Tutto il dizionario', d.length) +
      '<label class="row switch"><span>Aggiungi l’esempio alla definizione</span><input type="checkbox" id="ex-with" checked><i></i></label>' +
      '<div class="wc-label">Anteprima delle schede <span id="ex-n"></span></div><div class="preview" id="ex-prev"></div>' +
      '<p class="muted small">In Quizlet: crea un set, scegli «Importa» e incolla. Tra termine e definizione c’è una tabulazione, ogni scheda è su una riga nuova.</p>' +
      '<div class="wc-actions wrap"><button class="btn" id="ex-copy">' + icon('copy') + 'Copia per Quizlet</button>' +
      '<button class="btn ghost" id="ex-file">' + icon('download') + 'Scarica il file</button><button class="btn ghost" data-close>Chiudi</button></div></div>',
      { onClose: function () { if (U.$('#dz-list')) paint(); } });

    function preview() {
      var c = cards();
      U.$('#ex-n').textContent = '· ' + c.length;
      U.$('#ex-prev').innerHTML = c.length ? c.map(function (x) { return '<div class="pcard"><b>' + esc(x.term) + '</b><span>' + esc(x.def) + '</span></div>'; }).join('')
        : '<p class="muted">Nessuna parola con questa scelta.</p>';
      U.$('#ex-copy').disabled = U.$('#ex-file').disabled = !c.length;
    }
    preview();
    U.$$('input[name="ex-mode"]').forEach(function (r) { r.onchange = function () { mode = this.value; preview(); }; });
    U.$('#ex-cat').onchange = function () { cat = this.value; mode = 'categoria'; U.$('input[value="categoria"]').checked = true; preview(); };
    U.$('#ex-from').onchange = function () { from = this.value; mode = 'periodo'; U.$('input[value="periodo"]').checked = true; preview(); };
    U.$('#ex-to').onchange = function () { to = this.value; mode = 'periodo'; U.$('input[value="periodo"]').checked = true; preview(); };
    U.$('#ex-with').onchange = function () { withEx = this.checked; preview(); };
    U.$('#ex-copy').onclick = function () {
      var n = cards().length;
      U.copyText(tsv()); finish(); preview();
      U.toast(n + (n === 1 ? ' scheda copiata' : ' schede copiate') + ': incollale in Quizlet');
    };
    U.$('#ex-file').onclick = function () {
      U.downloadFile('parola-quizlet-' + St.dayKey() + '.tsv', tsv(), 'text/tab-separated-values;charset=utf-8');
      finish(); preview(); U.toast('File scaricato');
    };
    U.$$('.sheet [data-close]').forEach(function (b) { b.onclick = function () { U.closeSheet(); }; });
  }
})();
