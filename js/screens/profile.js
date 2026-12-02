/* Profile — ports ui/profile/ProfileCompose.kt. */
(function (DS) {
  'use strict';

  function render(root) {
    var ui = DS.ui;
    var progress = DS.store.progress();
    var username = progress.username || '';
    var group = progress.group || '';
    var year = progress.year || '';
    var selectedTitle = progress.selectedTitle || '';
    var titles = progress.unlockedTitles || [];
    var accuracy = progress.overallAccuracy || 0;
    var lessons = progress.lessonsCompleted || 0;
    var xp = progress.xp || 0;

    var titleList = titles.length
      ? titles.map(function (title) {
          return '<button type="button" class="title-item' +
            (title === selectedTitle ? ' is-selected' : '') + '" data-title="' + ui.esc(title) + '">' +
            ui.esc(title) + '</button>';
        }).join('')
      : '<div class="empty-titles">Noch keine Titel freigeschaltet.</div>';

    root.innerHTML =
      '<div class="screen-pad profile">' +
        '<div class="profile-header">' +
          '<button type="button" class="icon-btn" data-action="close" aria-label="Schließen">' +
            ui.icon('close', 22) + '</button>' +
          '<h1>Profil bearbeiten</h1>' +
        '</div>' +

        '<div class="avatar avatar--lg">' + ui.icon('user', 60) + '</div>' +

        '<label class="field-label" for="username-input">Benutzername</label>' +
        '<input type="text" class="text-field" id="username-input" autocomplete="off" ' +
          'placeholder="Dein Name" value="' + ui.esc(username) + '">' +

        '<label class="field-label mt-12" for="group-input">Klasse</label>' +
        '<input type="text" class="text-field" id="group-input" autocomplete="off" ' +
          'placeholder="z. B. A, B, C, D" value="' + ui.esc(group) + '">' +
        '<label class="field-label mt-12" for="year-input">Jahr</label>' +
        '<input type="text" class="text-field" id="year-input" autocomplete="off" ' +
          'placeholder="z. B. 2023-2026" value="' + ui.esc(year) + '">' +

        '<div class="card card--pad stats-card">' +
          '<div class="stats-head">' +
            '<span class="stats-head__title">' + ui.icon('chart', 16) + '<b>Gesamter Lernfortschritt</b></span>' +
            '<b class="green">' + xp + ' XP</b>' +
          '</div>' +
          ui.progressBar(Math.max(0, Math.min(1, accuracy / 100))) +
          '<div class="summary-meta">' +
            '<span>' + lessons + ' Lektionen absolviert</span>' +
            '<span>' + Math.trunc(accuracy) + '% Genauigkeit</span>' +
          '</div>' +
        '</div>' +

        '<h2 class="section-title section-title--left">Deine Titel</h2>' +
        '<div class="title-list" id="title-list">' + titleList + '</div>' +

        '<div class="profile-save">' + ui.primaryButton('SPEICHERN', { action: 'save' }) + '</div>' +
      '</div>';

    var close = root.querySelector('[data-action="close"]');
    if (close) close.addEventListener('click', function () { DS.router.go('#/options'); });

    var input = root.querySelector('#username-input');
    var groupInput = root.querySelector('#group-input');
    var yearInput = root.querySelector('#year-input');
    var chosenTitle = selectedTitle;
    ui.$$('[data-title]', root).forEach(function (button) {
      button.addEventListener('click', function () {
        chosenTitle = button.getAttribute('data-title');
        ui.$$('[data-title]', root).forEach(function (other) {
          other.classList.toggle('is-selected', other === button);
        });
      });
    });

    var save = root.querySelector('[data-action="save"]');
    if (save) save.addEventListener('click', function () {
      DS.store.updateProfile(
        input ? input.value.trim() : '',
        chosenTitle,
        groupInput ? groupInput.value.trim() : '',
        yearInput ? yearInput.value.trim() : ''
      );
      if (DS.sync) DS.sync.profileChanged();
      ui.toast('Profil gespeichert');
    });
  }

  DS.screens = DS.screens || {};
  DS.screens.profile = { render: render };
})(window.DS = window.DS || {});
