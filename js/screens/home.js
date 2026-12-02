/* Home — ports ui/home/HomeCompose.kt, without the deferred tutorial card. */
(function (DS) {
  'use strict';

  function render(root) {
    var ui = DS.ui;
    var progress = DS.store.progress();
    var streak = progress.streak || 0;
    var xp = progress.xp || 0;
    var lessonsCompleted = progress.lessonsCompleted || 0;
    var accuracy = progress.overallAccuracy || 0;
    var recent = progress.lastLessonEvaluation;
    var pathProgress = Math.max(0.05, Math.min(1, lessonsCompleted / 12));
    var syncBanner = '';
    if (DS.sync) {
      var syncStatus = DS.sync.status();
      if (!syncStatus.ready) {
        var syncMessage = syncStatus.permissionDenied
          ? 'Kurs-Datenbank: Regeln fehlen – Fortschritt bleibt lokal.'
          : syncStatus.disabled
            ? 'Kurs-Datenbank nicht verfügbar – Fortschritt bleibt lokal.'
            : syncStatus.lastError
              ? 'Kurs-Datenbank: ' + syncStatus.lastError
              : 'Kurs-Datenbank: verbinde…';
        syncBanner = '<div class="soft-note' +
          (syncStatus.permissionDenied || syncStatus.disabled ? ' soft-note--warn' : '') +
          '">' + ui.esc(syncMessage) + '</div>';
      }
    }

    var summary = recent
      ? '<div class="summary-recent">' +
          '<div><b>Letzte Lektion: ' + ui.esc(recent.lessonTitle) + '</b>' +
          '<div class="muted small">' + recent.correctAnswers + ' von ' + recent.totalExercises +
          ' richtig (+' + recent.xpEarned + ' XP)</div></div>' +
          '<span class="summary-recent__pct">' + Math.trunc(recent.accuracyPercentage) + '%</span>' +
        '</div>'
      : '<div class="muted small">' + lessonsCompleted + ' Lektionen absolviert</div>';

    root.innerHTML =
      '<div class="screen-pad home">' +
        '<div class="home-title">' +
          '<h1>Deutsch.SW</h1>' +
          '<p>Grammatik lernen, Schritt für Schritt.</p>' +
        '</div>' +

        '<div class="card home-header">' +
          '<span class="header-stat header-stat--flame">' + ui.icon('flame', 22) + '<b>' + streak + '</b></span>' +
          '<span class="header-stat header-stat--xp">' + ui.icon('star', 22) + '<b>' + xp + ' XP</b></span>' +
          '<span class="avatar-tile">' + ui.icon('user', 18) + '</span>' +
        '</div>' +
        syncBanner +

        '<div class="card hero-card">' +
          '<div class="hero-card__inner">' +
            '<h2>Fortgeschrittene Grammatik</h2>' +
            '<p>Meistere komplexe Strukturen und verbessere dein Deutsch auf A2/B1-Niveau.</p>' +
            '<button type="button" class="btn btn-hero" data-action="start">JETZT ÜBEN</button>' +
          '</div>' +
        '</div>' +

        '<button type="button" class="card tutorial-card" data-action="tutorial">' +
          '<span class="icon-tile">' + ui.icon('sparkle', 22) + '</span>' +
          '<span class="tutorial-card__text">' +
            '<b>Tutorial</b>' +
            '<span class="muted small">Die App kennenlernen und alle Aufgabensorten ausprobieren</span>' +
          '</span>' +
          '<span class="btn btn-soft btn-compact tutorial-card__action">STARTEN</span>' +
        '</button>' +

        '<div class="card card--pad">' +
          '<div class="summary-head">' +
            '<span class="summary-head__title">' + ui.icon('chart', 20) +
              '<b>Lernfortschritt & Zusammenfassung</b></span>' +
            '<span class="pill pill--green">' + Math.trunc(accuracy) + '% Genauigkeit</span>' +
          '</div>' +
          ui.progressBar(pathProgress) +
          '<div class="summary-meta">' +
            '<span>' + lessonsCompleted + ' von 12 Lektionen absolviert</span>' +
            '<b>' + Math.trunc(pathProgress * 100) + '% Pfad</b>' +
          '</div>' +
          summary +
        '</div>' +

        '<div class="card card--pad">' +
          '<div class="overview-head">' +
            '<span class="icon-tile">' + ui.icon('book', 22) + '</span>' +
            '<div><b>Lernmaterial</b><div class="muted small">12 Grammatikthemen zum Nachschlagen</div></div>' +
          '</div>' +
          '<p class="overview-text">Kompakte Erklärungen zu Adjektiven, Pronominaladverbien, ' +
            'Vorgangs- und Zustandspassiv, Final- und Relativsätzen, Konjunktiv I & II, ' +
            'Plusquamperfekt, Futur I & II, reflexiven Verben und Negation.</p>' +
          ui.primaryButton('ZUM LERNMATERIAL', { action: 'material' }) +
        '</div>' +
      '</div>';

    var start = root.querySelector('[data-action="start"]');
    if (start) {
      start.setAttribute('data-tour', 'HOME_START');
      start.addEventListener('click', function () { DS.router.go('#/lessons'); });
    }
    var material = root.querySelector('[data-action="material"]');
    if (material) {
      material.setAttribute('data-tour', 'HOME_MATERIAL');
      material.addEventListener('click', function () { DS.router.go('#/material'); });
    }

    var tutorialCard = root.querySelector('[data-action="tutorial"]');
    if (tutorialCard) {
      tutorialCard.addEventListener('click', function () {
        DS.store.markTutorialPromptSeen();
        DS.tutorial.start();
      });
    }

    if (!progress.username) {
      openIdentityPrompt();
    } else if (!DS.store.tutorialPromptSeen()) {
      openTutorialOffer();
    }
  }

  function openIdentityPrompt() {
    var ui = DS.ui;
    var modal = document.getElementById('modal-root');
    if (!modal || modal.querySelector('.identity-prompt')) return;
    var progress = DS.store.progress();

    modal.innerHTML = '<div class="modal-backdrop" data-identity-backdrop>' +
      '<div class="modal card identity-prompt" role="dialog" aria-modal="true" aria-label="Dein Profil">' +
        '<div class="tutorial-offer__icon">' + ui.icon('user', 32) + '</div>' +
        '<h2 class="tutorial-offer__title">Dein Profil</h2>' +
        '<p class="identity-note">Spitzname, Klasse und Jahr werden zusammen mit deinem Fortschritt ' +
          'und deiner Nutzungszeit in der Kurs-Datenbank gespeichert.</p>' +
        '<label class="field-label" for="identity-name">Spitzname</label>' +
        '<input type="text" class="text-field" id="identity-name" autocomplete="nickname" ' +
          'placeholder="Dein Name" value="' + ui.esc(progress.username || '') + '">' +
        '<label class="field-label mt-12" for="identity-group">Klasse (optional)</label>' +
        '<input type="text" class="text-field" id="identity-group" autocomplete="off" ' +
          'placeholder="z. B. A, B, C, D" value="' + ui.esc(progress.group || '') + '">' +
        '<label class="field-label mt-12" for="identity-year">Jahr (optional)</label>' +
        '<input type="text" class="text-field" id="identity-year" autocomplete="off" ' +
          'placeholder="z. B. 2023-2026" value="' + ui.esc(progress.year || '') + '">' +
        ui.primaryButton('LOSLEGEN', { action: 'identity-save', id: 'identity-save', disabled: !progress.username }) +
      '</div></div>';

    var nameInput = modal.querySelector('#identity-name');
    var groupInput = modal.querySelector('#identity-group');
    var yearInput = modal.querySelector('#identity-year');
    var save = modal.querySelector('#identity-save');

    function updateSave() {
      save.disabled = !nameInput.value.trim();
    }
    nameInput.addEventListener('input', updateSave);
    groupInput.addEventListener('input', updateSave);
    yearInput.addEventListener('input', updateSave);

    save.addEventListener('click', function () {
      if (save.disabled) return;
      DS.store.updateProfile(
        nameInput.value.trim(),
        DS.store.progress().selectedTitle,
        groupInput.value.trim(),
        yearInput.value.trim()
      );
      if (DS.sync) DS.sync.profileChanged();
      modal.innerHTML = '';
      DS.app.rerender();
    });
  }

  function openTutorialOffer() {
    var ui = DS.ui;
    var modal = document.getElementById('modal-root');
    if (!modal || modal.querySelector('.tutorial-offer')) return;

    modal.innerHTML = '<div class="modal-backdrop" data-offer-backdrop>' +
      '<div class="modal card tutorial-offer" role="dialog" aria-modal="true" aria-label="Tutorial">' +
        '<div class="tutorial-offer__icon">' + ui.icon('sparkle', 32) + '</div>' +
        '<h2 class="tutorial-offer__title">Willkommen bei Deutsch.SW!</h2>' +
        '<p class="tutorial-offer__message">Neu hier? Mach eine kurze Tour durch die App und ' +
          'probiere jede Aufgabensorte einmal aus. Das dauert nur wenige Minuten.</p>' +
        ui.primaryButton('TUTORIAL STARTEN', { action: 'tutorial-start' }) +
        ui.outlinedButton('ÜBERSPRINGEN', { action: 'tutorial-skip', cls: 'mt-8' }) +
      '</div></div>';

    function close() {
      modal.innerHTML = '';
      document.removeEventListener('keydown', onKey);
    }
    function onKey(event) { if (event.key === 'Escape') skip(); }
    function skip() {
      DS.store.markTutorialPromptSeen();
      close();
    }

    modal.querySelector('[data-action="tutorial-start"]').addEventListener('click', function () {
      DS.store.markTutorialPromptSeen();
      close();
      DS.tutorial.start();
    });
    modal.querySelector('[data-action="tutorial-skip"]').addEventListener('click', skip);
    modal.querySelector('[data-offer-backdrop]').addEventListener('click', function (event) {
      if (event.target === modal.querySelector('[data-offer-backdrop]')) skip();
    });
    document.addEventListener('keydown', onKey);
  }

  DS.screens = DS.screens || {};
  DS.screens.home = { render: render };
})(window.DS = window.DS || {});
