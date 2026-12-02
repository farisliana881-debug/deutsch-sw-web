/* Lernmaterial — ports ui/material/MaterialCompose.kt. */
(function (DS) {
  'use strict';

  function openTable(material, opts) {
    var ui = DS.ui;
    var options = opts || {};
    var modal = document.getElementById('modal-root');
    var rows = (material.transformations || []).map(function (pair, index, all) {
      return '<div class="table-row"><span class="table-row__key">' + ui.esc(pair[0]) +
        '</span><span class="table-row__value">' + ui.esc(pair[1]) + '</span></div>' +
        (index < all.length - 1 ? '<div class="table-divider"></div>' : '');
    }).join('');

    modal.innerHTML = '<div class="modal-backdrop" data-modal-backdrop>' +
      '<div class="modal card" role="dialog" aria-modal="true" aria-label="' +
      ui.esc(material.tableTitle || 'Übersicht') + '">' +
        '<h3 class="modal__title">' + ui.esc(material.tableTitle || 'Übersicht') + '</h3>' +
        (options.tutorialNote
          ? '<p class="tutorial-note">' + ui.esc(options.tutorialNote) + '</p>'
          : '') +
        '<div class="table-scroll">' + rows + '</div>' +
        '<button type="button" class="btn btn-primary btn-block" data-modal-close>Schließen</button>' +
      '</div></div>';

    var closed = false;
    function close() {
      if (closed) return;
      closed = true;
      modal.innerHTML = '';
      document.removeEventListener('keydown', onKey);
      if (options.onClose) options.onClose();
    }
    function onKey(event) {
      if (event.key === 'Escape') close();
    }
    modal.querySelector('[data-modal-close]').addEventListener('click', close);
    modal.querySelector('[data-modal-backdrop]').addEventListener('click', function (event) {
      if (event.target === modal.querySelector('[data-modal-backdrop]')) close();
    });
    document.addEventListener('keydown', onKey);
  }

  /** Opens the real table dialog for the tour's demo step. */
  function openTutorialTable() {
    var material = DS.content.materials.filter(function (m) {
      return m.transformations && m.transformations.length;
    })[0] || DS.content.materials[0];
    if (!material) return;
    openTable(material, {
      tutorialNote: 'So sieht eine Tabelle aus. Mit „Schließen“ geht es weiter.',
      onClose: function () { DS.tutorial.onTableDemoClosed(); }
    });
  }

  function render(root, params) {
    var ui = DS.ui;
    var focus = (params && params.focus) || '';
    var tutorialMaterial = DS.content.materials.filter(function (material) {
      return material.transformations && material.transformations.length;
    })[0] || DS.content.materials[0];
    var tutorialId = tutorialMaterial ? tutorialMaterial.id : '';

    var cards = DS.content.materials.map(function (material) {
      var isTutorial = material.id === tutorialId;
      return '<div class="card material-card' + (material.id === focus ? ' material-card--focus' : '') +
        '" id="material-' + ui.esc(material.id) + '">' +
        '<div class="material-card__head"><span class="icon-tile">' + ui.icon('info', 20) + '</span>' +
        '<b>' + ui.esc(material.title) + '</b></div>' +
        '<div class="material-sections">' + ui.materialBody(material) + '</div>' +
        '<div class="material-card__actions">' +
          '<button type="button" class="btn btn-outline btn-compact" data-table="' + ui.esc(material.id) + '"' +
            (isTutorial ? ' data-tour="MATERIAL_TABLE"' : '') + '>' +
            ui.icon('list', 16) + '<span>Tabellen</span></button>' +
          '<button type="button" class="btn btn-compact btn-soft" data-practice="' + ui.esc(material.id) + '"' +
            (isTutorial ? ' data-tour="MATERIAL_EXERCISES"' : '') + '>' +
            ui.icon('play', 16) + '<span>Übungen</span></button>' +
        '</div>' +
      '</div>';
    }).join('');

    root.innerHTML =
      '<div class="screen-pad material">' +
        ui.gradientHeader('Lernmaterial', { icon: 'info' }) +
        '<div class="material-list" data-tour="MATERIAL_SCROLL">' + cards + '</div>' +
      '</div>';

    ui.$$('[data-table]', root).forEach(function (button) {
      button.addEventListener('click', function () {
        var id = button.getAttribute('data-table');
        var material = DS.content.materials.filter(function (m) { return m.id === id; })[0];
        if (material) openTable(material);
      });
    });

    ui.$$('[data-practice]', root).forEach(function (button) {
      button.addEventListener('click', function () {
        DS.app.startExercise(button.getAttribute('data-practice'), 0);
      });
    });

    if (focus) {
      var target = document.getElementById('material-' + focus);
      if (target) {
        window.setTimeout(function () {
          target.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }, 60);
      }
    }
  }

  DS.screens = DS.screens || {};
  DS.screens.material = { render: render, openTutorialTable: openTutorialTable };
})(window.DS = window.DS || {});
