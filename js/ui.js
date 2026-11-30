/* PAROLA — общие мелочи интерфейса: значки, обложки, всплывающая панель, озвучка. */
(function () {
  'use strict';
  var St = window.Store;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // ---------- значки (тонкие линии, один стиль) ----------
  var PATHS = {
    home: '<path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v16H6.5A2.5 2.5 0 0 0 4 21.5zM20 5.5A2.5 2.5 0 0 0 17.5 3H12v16h5.5a2.5 2.5 0 0 1 2.5 2.5z"/>',
    dict: '<path d="M6 3h11a1 1 0 0 1 1 1v17l-6.5-4L5 21V4a1 1 0 0 1 1-1z"/>',
    chart: '<path d="M5 20V11M12 20V4M19 20v-6"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    share: '<path d="M12 15V4M8 7.5L12 4l4 3.5M6 12v7h12v-7"/>',
    back: '<path d="M14.5 5l-7 7 7 7"/>',
    play: '<path d="M8 5.5v13l10-6.5z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    prev: '<path d="M18 6l-8 6 8 6zM7 6v12"/>',
    next: '<path d="M6 6l8 6-8 6zM17 6v12"/>',
    sound: '<path d="M4 10v4h3l5 4V6l-5 4zM16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
    edit: '<path d="M4 20h4l10-10-4-4L4 16zM13.5 6.5l4 4"/>',
    star: '<path d="M12 4l2.5 5 5.5.8-4 3.9.9 5.5L12 16.6 7.1 19.2l.9-5.5-4-3.9L9.5 9z"/>',
    type: '<path d="M4 18l4.5-12L13 18M5.7 14h5.6M15 18l2.8-7 2.7 7M16 15.5h3.6"/>',
    moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
    train: '<rect x="6" y="3" width="12" height="13" rx="3"/><path d="M6 11h12M9 20l1.5-4M15 20l-1.5-4M9.5 13.5h.01M14.5 13.5h.01"/>',
    download: '<path d="M12 4v11M8 11.5l4 3.5 4-3.5M5 20h14"/>',
    copy: '<rect x="8" y="8" width="11" height="12" rx="2"/><path d="M5 16V5a1 1 0 0 1 1-1h9"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4.5l3 1.5"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    list: '<path d="M8 7h11M8 12h11M8 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>',
    more: '<path d="M6 12h.01M12 12h.01M18 12h.01"/>'
  };
  function icon(name, cls) {
    var solid = name === 'play';
    return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" width="22" height="22" fill="' + (solid ? 'currentColor' : 'none') +
      '" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (PATHS[name] || '') + '</svg>';
  }

  // ---------- обложки: рисуются кодом, у каждой категории своя краска и мотив ----------
  var COVER = {
    vita:       { bg: '#DCE2D3', ink: '#454B38', acc: '#C87555' },
    viaggi:     { bg: '#C87555', ink: '#F7F4ED', acc: '#292A27' },
    relazioni:  { bg: '#EBD9CB', ink: '#8A4A31', acc: '#454B38' },
    cultura:    { bg: '#454B38', ink: '#DCE2D3', acc: '#C87555' },
    cibo:       { bg: '#E3B9A1', ink: '#5F3423', acc: '#F7F4ED' },
    lavoro:     { bg: '#292A27', ink: '#DCE2D3', acc: '#C87555' },
    psicologia: { bg: '#C9D3BD', ink: '#30362A', acc: '#F7F4ED' },
    storie:     { bg: '#EFE5D2', ink: '#454B38', acc: '#C87555' },
    curiosita:  { bg: '#B4623F', ink: '#F7F4ED', acc: '#EFE5D2' },
    italia:     { bg: '#5C6349', ink: '#F7F4ED', acc: '#E3B9A1' }
  };
  function hash(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function motif(cat, c, r) {
    var a = 30 + (r % 40), b = 20 + ((r >> 3) % 30);
    switch (cat) {
      case 'vita': return '<circle cx="' + (60 + a) + '" cy="58" r="26" fill="' + c.acc + '"/><path d="M0 104h160" stroke="' + c.ink + '" stroke-width="1.5"/><path d="M22 104V78h30v26M30 78V66h14v12" fill="none" stroke="' + c.ink + '" stroke-width="1.5"/>';
      case 'viaggi': return '<circle cx="80" cy="74" r="40" fill="none" stroke="' + c.ink + '" stroke-width="1.5"/><path d="M80 44l10 30-10 30-10-30z" fill="' + c.acc + '"/><path d="M40 74h80" stroke="' + c.ink + '" stroke-width="1"/>';
      case 'relazioni': return '<circle cx="' + (58 + b / 3) + '" cy="72" r="30" fill="' + c.ink + '" opacity=".85"/><circle cx="' + (98 + b / 3) + '" cy="72" r="30" fill="none" stroke="' + c.acc + '" stroke-width="1.8"/>';
      case 'cultura': return '<path d="M40 112V58M58 112V58M76 112V58M94 112V58M112 112V58" stroke="' + c.ink + '" stroke-width="5"/><path d="M30 54h92L76 26z" fill="' + c.acc + '"/><path d="M30 116h92" stroke="' + c.ink + '" stroke-width="2"/>';
      case 'cibo': return '<path d="M34 70a46 46 0 0 0 92 0z" fill="' + c.ink + '"/><path d="M62 50c0-10 8-10 8-20M82 54c0-10 8-10 8-20M102 50c0-10 8-10 8-20" fill="none" stroke="' + c.acc + '" stroke-width="2" stroke-linecap="round"/>';
      case 'lavoro': return '<rect x="34" y="40" width="92" height="60" rx="4" fill="none" stroke="' + c.ink + '" stroke-width="1.5"/><path d="M34 60h92M58 40v60" stroke="' + c.ink + '" stroke-width="1"/><rect x="' + (66 + a / 4) + '" y="68" width="34" height="22" fill="' + c.acc + '"/>';
      case 'psicologia': return '<circle cx="80" cy="74" r="44" fill="none" stroke="' + c.ink + '" stroke-width="1"/><circle cx="80" cy="74" r="30" fill="none" stroke="' + c.ink + '" stroke-width="1"/><circle cx="80" cy="74" r="16" fill="' + c.acc + '"/>';
      case 'storie': return '<path d="M80 40c-14-8-30-8-44-2v62c14-6 30-6 44 2 14-8 30-8 44-2V38c-14-6-30-6-44 2z" fill="none" stroke="' + c.ink + '" stroke-width="1.5"/><path d="M80 40v62" stroke="' + c.ink + '" stroke-width="1.5"/><circle cx="' + (104 + b / 5) + '" cy="30" r="9" fill="' + c.acc + '"/>';
      case 'curiosita': return '<path d="M80 30l9 27h28l-23 17 9 27-23-17-23 17 9-27-23-17h28z" fill="' + c.acc + '"/><circle cx="80" cy="74" r="50" fill="none" stroke="' + c.ink + '" stroke-width="1" stroke-dasharray="2 6"/>';
      default: return '<path d="M80 114s-30-30-30-52a30 30 0 0 1 60 0c0 22-30 52-30 52z" fill="' + c.acc + '"/><circle cx="80" cy="62" r="10" fill="' + c.bg + '"/><path d="M24 118h112" stroke="' + c.ink + '" stroke-width="1.5"/>';
    }
  }
  function cover(t, cls) {
    var c = COVER[t.cat] || COVER.vita, r = hash(t.id);
    return '<svg class="cover ' + (cls || '') + '" viewBox="0 0 160 140" preserveAspectRatio="xMidYMid slice" role="img" aria-label="' + esc(St.catName(t.cat)) + '">' +
      '<rect width="160" height="140" fill="' + c.bg + '"/>' + motif(t.cat, c, r) +
      '<text x="12" y="20" font-family="Georgia,serif" font-style="italic" font-size="10" fill="' + c.ink + '" opacity=".75">' + esc(St.catName(t.cat)) + '</text></svg>';
  }

  // ---------- подписи ----------
  function minutes(secs) {
    var m = Math.round(secs / 60);
    if (m < 60) return m + ' min';
    return Math.floor(m / 60) + ' h ' + (m % 60) + ' min';
  }
  var MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  var WEEKDAYS = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'];
  function dateIt(ts) { var d = new Date(ts); return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }
  function meta(t) {
    return '<span class="lvl lvl-' + t.level.replace('+', 'p') + '">' + esc(t.level) + '</span>' +
      '<span>' + t.minutes + ' min</span><span>' + t.words + ' parole</span>';
  }

  // ---------- короткое сообщение внизу экрана ----------
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg; el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 2200);
  }

  // ---------- выезжающая снизу панель ----------
  function sheet(html, opts) {
    opts = opts || {};
    closeSheet();
    var wrap = document.createElement('div');
    wrap.className = 'sheet-wrap' + (opts.light ? ' light' : '');
    wrap.innerHTML = '<div class="sheet-back"></div><div class="sheet ' + (opts.cls || '') + '" role="dialog"><div class="sheet-grip"></div>' + html + '</div>';
    document.body.appendChild(wrap);
    requestAnimationFrame(function () { wrap.classList.add('on'); });
    $('.sheet-back', wrap).addEventListener('click', function () { closeSheet(); });
    wrap._onClose = opts.onClose;
    return $('.sheet', wrap);
  }
  function closeSheet() {
    var w = $('.sheet-wrap');
    if (!w) return;
    var cb = w._onClose;
    w.parentNode.removeChild(w);
    if (cb) cb();
  }

  // ---------- озвучка (голос устройства) ----------
  var Speech = {
    ok: 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window,
    voices: function () {
      if (!this.ok) return [];
      return window.speechSynthesis.getVoices().filter(function (v) { return /^it([-_]|$)/i.test(v.lang); });
    },
    pick: function () {
      var list = this.voices(), want = St.S.settings.voice;
      if (!list.length) return null;
      for (var i = 0; i < list.length; i++) if (list[i].name === want) return list[i];
      // Сначала ищем голоса получше качеством, потом берём любой итальянский.
      var good = list.filter(function (v) { return /natural|google|premium|enhanced|alice|federica|elsa|isabella/i.test(v.name); });
      return good[0] || list[0];
    },
    say: function (text, opts) {
      opts = opts || {};
      if (!this.ok) { toast('Su questo dispositivo la voce non è disponibile'); return false; }
      var u = new SpeechSynthesisUtterance(text), v = this.pick();
      u.lang = 'it-IT';
      if (v) u.voice = v;
      u.rate = opts.rate || 1;
      if (opts.onend) { u.onend = opts.onend; u.onerror = opts.onend; }
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
      return true;
    },
    stop: function () { if (this.ok) window.speechSynthesis.cancel(); }
  };
  if (Speech.ok) { try { window.speechSynthesis.getVoices(); } catch (e) { /* список голосов придёт позже */ } }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { /* не вышло — пользователь увидит текст в окне */ }
    document.body.removeChild(ta);
  }
  function downloadFile(name, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); document.body.removeChild(a); }, 500);
  }

  window.UI = {
    esc: esc, $: $, $$: $$, icon: icon, cover: cover, minutes: minutes, dateIt: dateIt, meta: meta,
    MONTHS: MONTHS, WEEKDAYS: WEEKDAYS, toast: toast, sheet: sheet, closeSheet: closeSheet,
    Speech: Speech, copyText: copyText, downloadFile: downloadFile
  };
})();
