/* PAROLA — данные пользователя и вся «бухгалтерия»: прогресс, словарь, статистика.
   Всё хранится в браузере (localStorage) под ключом parola.v1. */
(function () {
  'use strict';

  var KEY = 'parola.v1';
  var D = window.PAROLA_DATA || { base: { entries: {}, forms: {} }, texts: [], daily: [] };

  var CATS = [
    { id: 'vita', name: 'Vita quotidiana' },
    { id: 'viaggi', name: 'Viaggi e città' },
    { id: 'relazioni', name: 'Relazioni' },
    { id: 'cultura', name: 'Cultura italiana' },
    { id: 'cibo', name: 'Cibo e cucina' },
    { id: 'lavoro', name: 'Lavoro e studio' },
    { id: 'psicologia', name: 'Psicologia e benessere' },
    { id: 'storie', name: 'Storie brevi' },
    { id: 'curiosita', name: 'Curiosità' },
    { id: 'italia', name: 'Vita in Italia' }
  ];
  var LEVELS = ['A2', 'A2+', 'B1'];
  var STATUSES = [
    { id: 'nuovo', name: 'Nuovo' },
    { id: 'ripassare', name: 'Da ripassare' },
    { id: 'apprendimento', name: 'In apprendimento' },
    { id: 'imparato', name: 'Imparato' }
  ];

  // Дата в местном времени пользователя в виде 2026-11-29.
  function dayKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function parseDay(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }

  function fresh() {
    return {
      v: 1,
      first: dayKey(),
      settings: { goal: 10, theme: 'light', font: 19, line: 1.7, travel: false, rate: 1, voice: '' },
      progress: {},   // id текста → { sent, pct, done, opened }
      fav: {},        // id текста → true
      dict: [],       // сохранённые слова
      days: {},       // дата → { secs, words, texts: [], added }
      last: null      // последний открытый текст
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var s = JSON.parse(raw), d = fresh();
        for (var k in s) if (k !== 'settings') d[k] = s[k];
        for (var j in (s.settings || {})) d.settings[j] = s.settings[j];
        return d;
      }
    } catch (e) { /* повреждённые данные — начинаем с чистого листа */ }
    return fresh();
  }

  var S = load();
  var timer = null;
  function flush() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* хранилище недоступно */ } }
  function save() { clearTimeout(timer); timer = setTimeout(flush, 200); }
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });

  function day(k) {
    k = k || dayKey();
    return S.days[k] || (S.days[k] = { secs: 0, words: 0, texts: [], added: 0 });
  }

  // ---------- тексты ----------
  function textById(id) { for (var i = 0; i < D.texts.length; i++) if (D.texts[i].id === id) return D.texts[i]; return null; }
  function catName(id) { for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i].name; return id; }
  // Короткий текст — до 3 минут включительно, средний — до 7, длинный — дольше.
  function lengthClass(t) { return t.minutes <= 3 ? 'breve' : (t.minutes <= 7 ? 'medio' : 'lungo'); }
  function prog(id) { return S.progress[id] || null; }
  function isDone(id) { var p = S.progress[id]; return !!(p && p.done); }
  function pct(id) { var p = S.progress[id]; return p ? (p.done ? 100 : Math.round(p.pct || 0)) : 0; }

  function touch(id) {
    var p = S.progress[id] || (S.progress[id] = { sent: 0, pct: 0, done: null });
    p.opened = Date.now();
    S.last = id;
    save();
    return p;
  }
  function setPosition(id, sent, percent) {
    var p = S.progress[id] || touch(id);
    p.sent = sent;
    if (percent > (p.pct || 0)) p.pct = percent;
    save();
  }
  // Отметить текст прочитанным. Слова засчитываются один раз — при первом прочтении.
  function complete(id) {
    var t = textById(id); if (!t) return;
    var p = S.progress[id] || touch(id);
    if (!p.done) {
      p.done = Date.now(); p.pct = 100;
      var d = day();
      d.words += t.words;
      if (d.texts.indexOf(id) < 0) d.texts.push(id);
      save();
    }
  }
  function uncomplete(id) {
    var p = S.progress[id]; if (!p || !p.done) return;
    var k = dayKey(new Date(p.done)), d = S.days[k], t = textById(id);
    if (d) { d.texts = d.texts.filter(function (x) { return x !== id; }); if (t) d.words = Math.max(0, d.words - t.words); }
    p.done = null; save();
  }
  function addSeconds(n) { day().secs += n; save(); }
  function toggleFav(id) { if (S.fav[id]) delete S.fav[id]; else S.fav[id] = true; save(); return !!S.fav[id]; }

  // ---------- поиск объяснения слова (те же правила, что в tools/build) ----------
  function norm(s) { return s.toLowerCase().replace(/’/g, "'"); }
  function resolve(text, surface, key) {
    var B = D.base, E = text.entries || {}, F = text.forms || {};
    if (key) return E[key] ? { key: key, e: E[key] } : (B.entries[key] ? { key: key, e: B.entries[key] } : null);
    function tryWord(w) {
      var k = F[w];
      if (k) { if (E[k]) return { key: k, e: E[k] }; if (B.entries[k]) return { key: k, e: B.entries[k] }; }
      if (E[w]) return { key: w, e: E[w] };
      k = B.forms[w];
      if (k && B.entries[k]) return { key: k, e: B.entries[k] };
      if (B.entries[w]) return { key: w, e: B.entries[w] };
      return null;
    }
    var w = norm(surface);
    return tryWord(w) || (w.charAt(w.length - 1) === "'" ? tryWord(w.slice(0, -1)) : null);
  }

  // ---------- личный словарь ----------
  function wordId(lemma, pos) { return norm(lemma) + '|' + norm(pos || ''); }
  function findWord(lemma, pos) {
    var id = wordId(lemma, pos);
    for (var i = 0; i < S.dict.length; i++) if (S.dict[i].id === id) return S.dict[i];
    return null;
  }
  function addWord(w) {
    var id = wordId(w.lemma, w.pos), had = findWord(w.lemma, w.pos);
    if (had) return had;
    var rec = {
      id: id, word: w.word || w.lemma, lemma: w.lemma, pos: w.pos || '', art: w.art || '',
      def: w.def || '', ex: w.ex || '', textId: w.textId || '', textTitle: w.textTitle || '',
      cat: w.cat || '', level: w.level || '', added: Date.now(),
      status: 'nuovo', note: '', star: false, exported: null
    };
    S.dict.unshift(rec);
    day().added += 1;
    save();
    return rec;
  }
  function removeWord(id) { S.dict = S.dict.filter(function (w) { return w.id !== id; }); save(); }
  function wordsOfText(textId) { return S.dict.filter(function (w) { return w.textId === textId; }); }

  // ---------- статистика ----------
  function isActive(k) { var d = S.days[k]; return !!(d && (d.secs >= 60 || d.texts.length || d.added)); }
  function streak() {
    var d = new Date(), n = 0;
    if (!isActive(dayKey(d))) d = addDays(d, -1); // сегодняшний день ещё впереди — серию не обнуляем
    while (isActive(dayKey(d))) { n++; d = addDays(d, -1); }
    return n;
  }
  function weekStart(d) { d = d || new Date(); var w = (d.getDay() + 6) % 7; return addDays(d, -w); } // неделя с понедельника
  function totals() {
    var secs = 0, words = 0, texts = 0, k;
    for (k in S.days) { secs += S.days[k].secs; words += S.days[k].words; }
    for (k in S.progress) if (S.progress[k].done) texts++;
    var ws = weekStart(), weekTexts = 0, weekSecs = 0;
    for (var i = 0; i < 7; i++) {
      var dd = S.days[dayKey(addDays(ws, i))];
      if (dd) { weekTexts += dd.texts.length; weekSecs += dd.secs; }
    }
    return {
      secs: secs, words: words, texts: texts, saved: S.dict.length,
      learned: S.dict.filter(function (w) { return w.status === 'imparato'; }).length,
      streak: streak(), weekTexts: weekTexts, weekSecs: weekSecs,
      todaySecs: (S.days[dayKey()] || { secs: 0 }).secs
    };
  }

  // ---------- слово дня и рекомендация ----------
  function dayNumber(d) { d = d || new Date(); return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000); }
  function dailyWord(d) { return D.daily.length ? D.daily[((dayNumber(d) % D.daily.length) + D.daily.length) % D.daily.length] : null; }
  function dailyArchive() {
    var out = [], first = parseDay(S.first), d = addDays(new Date(), -1);
    for (var i = 0; i < 60 && d >= first; i++, d = addDays(d, -1)) out.push({ day: dayKey(d), w: dailyWord(d) });
    return out;
  }
  // Текст дня: из непрочитанных, начиная с самого простого уровня, который ещё не освоен.
  function recommended() {
    var unread = D.texts.filter(function (t) { return !isDone(t.id); });
    if (!unread.length) return D.texts.length ? D.texts[dayNumber() % D.texts.length] : null;
    var doneBy = {};
    D.texts.forEach(function (t) { if (isDone(t.id)) doneBy[t.level] = (doneBy[t.level] || 0) + 1; });
    var want = (doneBy['A2'] || 0) < 3 ? 'A2' : ((doneBy['A2+'] || 0) < 3 ? 'A2+' : 'B1');
    var pool = unread.filter(function (t) { return t.level === want; });
    if (!pool.length) pool = unread;
    return pool[dayNumber() % pool.length];
  }
  function similar(t, n) {
    var rest = D.texts.filter(function (x) { return x.id !== t.id; });
    rest.sort(function (a, b) {
      function score(x) { return (isDone(x.id) ? 0 : 4) + (x.cat === t.cat ? 2 : 0) + (x.level === t.level ? 1 : 0); }
      return score(b) - score(a);
    });
    return rest.slice(0, n || 2);
  }

  // ---------- резервная копия ----------
  function exportAll() { flush(); return JSON.stringify(S, null, 1); }
  function importAll(json) {
    var s = JSON.parse(json);
    if (!s || typeof s !== 'object' || !Array.isArray(s.dict) || !s.settings) throw new Error('formato non valido');
    localStorage.setItem(KEY, JSON.stringify(s));
    S = load(); api.S = S;
  }
  function resetAll() { localStorage.removeItem(KEY); S = load(); api.S = S; }

  var api = {
    S: S, D: D, CATS: CATS, LEVELS: LEVELS, STATUSES: STATUSES,
    save: save, flush: flush, dayKey: dayKey, parseDay: parseDay, addDays: addDays, weekStart: weekStart,
    textById: textById, catName: catName, lengthClass: lengthClass, prog: prog, isDone: isDone, pct: pct,
    touch: touch, setPosition: setPosition, complete: complete, uncomplete: uncomplete, addSeconds: addSeconds, toggleFav: toggleFav,
    norm: norm, resolve: resolve,
    findWord: findWord, addWord: addWord, removeWord: removeWord, wordsOfText: wordsOfText,
    totals: totals, isActive: isActive, dailyWord: dailyWord, dailyArchive: dailyArchive, recommended: recommended, similar: similar,
    exportAll: exportAll, importAll: importAll, resetAll: resetAll
  };
  window.Store = api;
})();
