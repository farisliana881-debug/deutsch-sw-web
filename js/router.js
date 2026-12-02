/* Hash router. Bottom-nav visibility follows MainActivity's destination listener. */
(function (DS) {
  'use strict';

  var onRoute = null;
  var NAV_HIDDEN = { exercise: true, results: true, challenge: true, tutorial: true };

  function parse() {
    var hash = window.location.hash || '';
    if (hash.charAt(0) === '#') hash = hash.slice(1);
    if (!hash || hash === '/') hash = '/home';

    var queryAt = hash.indexOf('?');
    var path = queryAt >= 0 ? hash.slice(0, queryAt) : hash;
    var query = queryAt >= 0 ? hash.slice(queryAt + 1) : '';
    var name = path.replace(/^\/+/, '').replace(/\/+$/, '') || 'home';

    var params = {};
    try {
      new URLSearchParams(query).forEach(function (value, key) { params[key] = value; });
    } catch (_) { /* old browser: empty params */ }

    return { name: name, params: params, path: path };
  }

  function handle() {
    if (!onRoute) return;
    onRoute(parse());
  }

  function go(hash, force) {
    if (!onRoute) return;
    if (window.location.hash === hash) {
      if (force) onRoute(parse());
      return;
    }
    window.location.hash = hash;
  }

  function start(callback) {
    onRoute = callback;
    if (!window.location.hash) {
      try {
        window.history.replaceState(null, '', '#/home');
      } catch (_) {
        window.location.hash = '#/home';
      }
    }
    window.addEventListener('hashchange', handle);
    handle();
  }

  DS.router = {
    parse: parse,
    go: go,
    start: start,
    hidesNav: function (name) { return !!NAV_HIDDEN[name]; },
    hasRoute: function (name) {
      return ['home', 'lessons', 'material', 'options', 'profile', 'exercise', 'results', 'challenge', 'tutorial'].indexOf(name) >= 0;
    }
  };
})(window.DS = window.DS || {});
