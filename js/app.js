/* PAROLA — запуск и переходы между экранами. */
(function () {
  'use strict';
  var St = window.Store, U = window.UI, Views = window.Views, Reader = window.Reader;
  var TABS = ['home', 'leggi', 'dizionario', 'progressi'];

  function route(force) {
    var hash = location.hash.replace(/^#\/?/, '') || 'home', parts = hash.split('/'), name = parts[0];
    var view = U.$('#view');
    Reader.leave();
    U.closeSheet();
    U.Speech.stop();
    document.documentElement.setAttribute('data-theme', St.S.settings.theme);

    if (name === 'testo' && parts[1]) {
      Reader.open(decodeURIComponent(parts[1]));
    } else {
      if (!Views[name]) name = 'home';
      Views[name](view);
      window.scrollTo(0, 0);
    }
    // Нижнее меню: подсветить текущий раздел.
    U.$$('#nav a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-tab') === name); });
    document.body.classList.toggle('no-nav', TABS.indexOf(name) < 0);
  }

  window.App = {
    go: function (name, reload) {
      if (location.hash === '#/' + name) { if (reload) route(); } else location.hash = '#/' + name;
    }
  };

  window.addEventListener('hashchange', function () { route(); });
  window.addEventListener('DOMContentLoaded', function () {
    U.$('#nav').innerHTML = [['home', 'home', 'Home'], ['leggi', 'book', 'Leggi'], ['dizionario', 'dict', 'Dizionario'], ['progressi', 'chart', 'Progressi']]
      .map(function (t) { return '<a href="#/' + t[0] + '" data-tab="' + t[0] + '">' + U.icon(t[1]) + '<span>' + t[2] + '</span></a>'; }).join('');
    route();
    // Офлайн-помощник нужен только когда приложение открыто с сайта, а не с диска.
    if ('serviceWorker' in navigator && location.protocol === 'https:' && U.$('link[rel="manifest"]')) {
      navigator.serviceWorker.register('sw.js').catch(function () { /* без него приложение тоже работает */ });
    }
  });
})();
