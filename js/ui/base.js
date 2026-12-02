/* Deutsch.SW web — DOM helpers, inline icons and shared visual components.
 * Ports ui/components/Components.kt and the palette in ui/theme/Color.kt.
 */
(function (DS) {
  'use strict';

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var PATHS = {
    home: '<path d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    lessons: '<path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm1 5h8v2H8zm0 4h8v2H8zm0 4h5v2H8z"/>',
    material: '<path d="M5 3h12a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2zm2 3v12h10V6z"/>',
    settings: '<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm8.4 4c0 .4 0 .8-.1 1.2l2 1.6-2 3.4-2.4-1a8 8 0 0 1-2 1.2l-.4 2.6h-4l-.4-2.6a8 8 0 0 1-2-1.2l-2.4 1-2-3.4 2-1.6a8.4 8.4 0 0 1-.1-1.2c0-.4 0-.8.1-1.2l-2-1.6 2-3.4 2.4 1a8 8 0 0 1 2-1.2l.4-2.6h4l.4 2.6a8 8 0 0 1 2 1.2l2.4-1 2 3.4-2 1.6c.1.4.1.8.1 1.2z"/>',
    flame: '<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-5 .5 2 1.5 2.5 2.5 2.5C12.5 8 10 6 12 2z"/>',
    star: '<path d="m12 2 2.9 6.2 6.8.8-5 4.6 1.4 6.7L12 17l-6.1 3.3L7.3 13.6l-5-4.6 6.8-.8z"/>',
    heart: '<path d="M12 21s-8-5.1-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.9-8 11-8 11z"/>',
    lock: '<path d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V7a3 3 0 0 0-6 0z"/>',
    book: '<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"/>',
    chart: '<path d="M4 20V10h4v10zm6 0V4h4v16zm6 0v-7h4v7z"/>',
    user: '<path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0 2c-5 0-9 2.5-9 5.5V22h18v-2.5c0-3-4-5.5-9-5.5z"/>',
    trophy: '<path d="M6 3h12v2h3v3a5 5 0 0 1-5 5h-1.1A5 5 0 0 1 13 15.9V19h3v2H8v-2h3v-3.1A5 5 0 0 1 9.1 13H8a5 5 0 0 1-5-5V5h3zM3 7v1a3 3 0 0 0 3 3V7zm18 0h-3v4a3 3 0 0 0 3-3z"/>',
    sparkle: '<path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8zM19 15l.9 3.1L23 19l-3.1.9L19 23l-.9-3.1L15 19l3.1-.9z"/>',
    arrowBack: '<path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z"/>',
    file: '<path d="M6 2h8l6 6v14H6zM13 3.5V9h5.5z"/>',
    info: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2zm0-8h-2V7h2z"/>',
    list: '<path d="M4 6h2v2H4zm4 0h12v2H8zM4 11h2v2H4zm4 0h12v2H8zM4 16h2v2H4zm4 0h12v2H8z"/>',
    play: '<path d="M8 5v14l11-7z"/>',
    close: '<path d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7l1.4-1.4L10.6 10.6l6.3-6.3z"/>'
  };

  function icon(name, size, cls) {
    var s = size || 20;
    return '<svg class="icon ' + (cls || '') + '" width="' + s + '" height="' + s +
      '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
      (PATHS[name] || '') + '</svg>';
  }

  function progressBar(progress, cls) {
    var p = Math.max(0, Math.min(1, progress || 0));
    return '<div class="progress ' + (cls || '') + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
      Math.round(p * 100) + '"><div class="progress__fill" style="width:' + (p * 100).toFixed(2) +
      '%"><span class="progress__sheen"></span></div></div>';
  }

  function primaryButton(label, opts) {
    var o = opts || {};
    var classes = 'btn btn-primary' + (o.block === false ? '' : ' btn-block') + (o.cls ? ' ' + o.cls : '');
    return '<button type="button" class="' + classes + '"' +
      (o.id ? ' id="' + esc(o.id) + '"' : '') +
      (o.action ? ' data-action="' + esc(o.action) + '"' : '') +
      (o.disabled ? ' disabled' : '') + '>' + esc(label) + '</button>';
  }

  function outlinedButton(label, opts) {
    var o = opts || {};
    var classes = 'btn btn-outline' + (o.block === false ? '' : ' btn-block') + (o.cls ? ' ' + o.cls : '');
    return '<button type="button" class="' + classes + '"' +
      (o.id ? ' id="' + esc(o.id) + '"' : '') +
      (o.action ? ' data-action="' + esc(o.action) + '"' : '') +
      (o.disabled ? ' disabled' : '') + '>' + esc(label) + '</button>';
  }

  function topBar(hearts, xp, unlimited) {
    return '<div class="top-bar">' +
      '<span class="top-bar__stat top-bar__stat--heart">' + icon('heart', 18) +
      '<b>' + (unlimited ? '∞' : hearts) + '</b></span>' +
      '<span class="top-bar__stat top-bar__stat--xp">' + icon('star', 18) +
      '<b>' + xp + ' XP</b></span>' +
      '</div>';
  }

  function answerCard(text, opts) {
    var o = opts || {};
    var stateClass = o.state && o.state !== 'IDLE' ? ' answer-card--' + o.state.toLowerCase() : '';
    return '<button type="button" class="answer-card' +
      (o.selected ? ' is-selected' : '') + stateClass + '"' +
      ' data-option="' + esc(text) + '"' +
      (o.disabled ? ' disabled' : '') + '>' +
      '<span class="answer-card__arrow">›</span>' +
      '<span class="answer-card__text">' + esc(text) + '</span></button>';
  }

  function section(title, content, cls) {
    return '<div class="material-section ' + (cls || '') + '">' +
      '<div class="material-section__title">' + esc(title) + '</div>' +
      '<div class="material-section__body">' + esc(content) + '</div></div>';
  }

  function materialBody(material) {
    var html = section('Definition', material.definition) +
      section('Erklärung', material.explanation) +
      section('Verwendung', material.usage);
    if (material.examples && material.examples.length) {
      html += '<div class="material-examples"><b>Beispiele:</b>';
      material.examples.forEach(function (example) {
        html += '<div class="material-example">• ' + esc(example) + '</div>';
      });
      html += '</div>';
    }
    return html;
  }

  function materialPanel(material, opts) {
    if (!material) return '';
    var o = opts || {};
    return '<div class="material-panel' + (o.expanded ? ' is-open' : '') + '" data-material-panel>' +
      '<button type="button" class="material-panel__head" data-action="toggle-material">' +
      icon('book', 16) + '<span class="material-panel__title">' + esc(material.title) + '</span>' +
      '<span class="material-panel__chevron">' + (o.expanded ? '▲' : '▼') + '</span></button>' +
      '<div class="material-panel__body">' + materialBody(material) + '</div>' +
      '</div>';
  }

  function gradientHeader(title, opts) {
    var o = opts || {};
    return '<div class="gradient-header' + (o.compact ? ' gradient-header--compact' : '') + '">' +
      '<div class="gradient-header__inner">' +
      (o.back
        ? '<button type="button" class="icon-btn" data-action="back" aria-label="Zurück">' + icon('arrowBack', 22) + '</button>'
        : '<span class="gradient-header__icon">' + (o.icon ? icon(o.icon, 22) : '') + '</span>') +
      '<h1 class="gradient-header__title">' + esc(title) + '</h1>' +
      '<span class="gradient-header__spacer"></span>' +
      '</div></div>';
  }

  function rewardCard(iconName, label, value) {
    return '<div class="reward-card card">' + icon(iconName, 30) +
      '<span class="reward-card__label">' + esc(label) + '</span>' +
      '<span class="reward-card__value">' + esc(value) + '</span></div>';
  }

  function bottomNav(active) {
    var items = [
      { id: 'home', label: 'Home', iconName: 'home' },
      { id: 'material', label: 'Lernmaterial', iconName: 'material' },
      { id: 'lessons', label: 'Aufgaben', iconName: 'lessons' },
      { id: 'options', label: 'Options', iconName: 'settings' }
    ];
    return items.map(function (item) {
      var isActive = item.id === active || (item.id === 'options' && active === 'profile');
      return '<button type="button" class="bottom-nav__item' + (isActive ? ' is-active' : '') +
        '" data-nav="' + item.id + '" aria-label="' + esc(item.label) +
        '" title="' + esc(item.label) + '">' + icon(item.iconName, 24) + '</button>';
    }).join('');
  }

  function toast(message) {
    var root = document.getElementById('toast-root');
    if (!root) return;
    var node = document.createElement('div');
    node.className = 'toast';
    node.textContent = message;
    root.appendChild(node);
    window.setTimeout(function () {
      node.classList.add('toast--out');
      window.setTimeout(function () { node.remove(); }, 250);
    }, 1900);
  }

  function clearChildren(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $$(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  DS.ui = {
    esc: esc,
    icon: icon,
    progressBar: progressBar,
    primaryButton: primaryButton,
    outlinedButton: outlinedButton,
    topBar: topBar,
    answerCard: answerCard,
    materialBody: materialBody,
    materialPanel: materialPanel,
    gradientHeader: gradientHeader,
    rewardCard: rewardCard,
    bottomNav: bottomNav,
    toast: toast,
    clear: clearChildren,
    $: $,
    $$: $$
  };
})(window.DS = window.DS || {});
