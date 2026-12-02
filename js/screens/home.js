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

        '<div class="card hero-card">' +
          '<div class="hero-card__inner">' +
            '<h2>Fortgeschrittene Grammatik</h2>' +
            '<p>Meistere komplexe Strukturen und verbessere dein Deutsch auf A2/B1-Niveau.</p>' +
            '<button type="button" class="btn btn-hero" data-action="start">JETZT ÜBEN</button>' +
          '</div>' +
        '</div>' +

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
    if (start) start.addEventListener('click', function () { DS.router.go('#/lessons'); });
    var material = root.querySelector('[data-action="material"]');
    if (material) material.addEventListener('click', function () { DS.router.go('#/material'); });
  }

  DS.screens = DS.screens || {};
  DS.screens.home = { render: render };
})(window.DS = window.DS || {});
