/* Aufgaben — ports ui/lessons/LessonsCompose.kt. */
(function (DS) {
  'use strict';

  function render(root) {
    var ui = DS.ui;
    var progress = DS.store.progress();
    var freeMode = DS.store.isFreeMode();
    var ladders = progress.ladders || {};

    var tutorialLessonId = DS.content.lessons.length ? DS.content.lessons[0].lessonId : '';
    var groups = [];
    var index = {};
    DS.content.lessons.forEach(function (lesson) {
      if (!index[lesson.category]) {
        index[lesson.category] = { name: lesson.category, lessons: [] };
        groups.push(index[lesson.category]);
      }
      index[lesson.category].lessons.push(lesson);
    });

    var freeNote = freeMode
      ? '<div class="soft-note">Freier Modus - alle Lektionen und Level sind offen, Fehler kosten keine Herzen.</div>'
      : '';

    var body = groups.map(function (group) {
      var cards = group.lessons.map(function (lesson) {
        var ladder = DS.progress.ladderFor(progress, lesson.lessonId);
        var unlocked = freeMode || DS.levels.isLessonUnlocked(lesson.lessonId, ladders);
        var previousTitle = DS.levels.previousLessonTitle(lesson.lessonId);
        var record = DS.store.challengeRecord(lesson.lessonId);

        var status;
        if (unlocked) {
          status = freeMode ? 'Freier Modus - alle Level offen' : DS.levels.ladderStatus(ladder);
        } else {
          status = ui.icon('lock', 12) + ' Schließe ' + ui.esc(previousTitle || 'die vorherige Lektion') + ' ab';
        }

        var chips = DS.levels.forLesson(lesson.lessonId).map(function (spec) {
          var chipUnlocked = freeMode || (unlocked && (spec.mode === 'EXAM'
            ? DS.levels.isExamUnlocked(ladder)
            : DS.levels.isUnlocked(spec.level, ladder)));
          var completed = unlocked && DS.levels.isCleared(ladder, spec.level);
          var label = (spec.mode === 'EXAM' ? 'Prüfung' : 'Level ' + spec.level) + (completed ? ' ✓' : '');
          var classes = 'level-chip' +
            (!chipUnlocked ? ' level-chip--locked' : '') +
            (completed ? ' level-chip--done' : '') +
            (spec.mode === 'EXAM' ? ' level-chip--exam' : '');
          return '<button type="button" class="' + classes + '"' +
            ' data-lesson="' + ui.esc(lesson.lessonId) + '" data-level="' + spec.level + '"' +
            (chipUnlocked ? '' : ' disabled') + '>' +
            (!chipUnlocked ? ui.icon('lock', 12) : '') +
            '<span>' + ui.esc(label) + '</span></button>';
        }).join('');

        var challenge = '';
        if (unlocked && DS.bank.questionsFor(lesson.lessonId).length) {
          var done = record && record.completed;
          challenge = '<button type="button" class="challenge-chip' + (done ? ' challenge-chip--done' : '') +
            '" data-challenge="' + ui.esc(lesson.lessonId) + '">' +
            ui.icon('trophy', 14) +
            '<span>' + (done ? 'Problemlösen ✓' : 'Problemlösen') + '</span>' +
            (done && record.bestMaxPoints > 0
              ? '<span class="challenge-chip__score">' + record.bestPoints + '/' + record.bestMaxPoints + '</span>'
              : '') +
            '</button>';
        }

        return '<div class="card lesson-card' + (unlocked ? '' : ' lesson-card--locked') + '"' +
          (lesson.lessonId === tutorialLessonId ? ' data-tour="LESSONS_LEVELS"' : '') + '>' +
          '<div class="lesson-card__top">' +
            '<div class="lesson-card__titles">' +
              '<div class="lesson-card__title">' + ui.esc(lesson.title) + '</div>' +
              '<div class="muted small">' + ui.esc(lesson.description) + '</div>' +
            '</div>' +
            '<span class="lesson-card__points' + (unlocked ? '' : ' muted') + '">' + ladder.points + ' Pkt</span>' +
          '</div>' +
          '<div class="lesson-card__status' + (unlocked ? '' : ' lesson-card__status--locked') + '">' + status + '</div>' +
          '<div class="level-chips">' + chips + '</div>' +
          challenge +
        '</div>';
      }).join('');

      return '<h2 class="category-title">' + ui.esc(group.name) + '</h2>' + cards;
    }).join('');

    root.innerHTML =
      '<div class="screen-pad lessons">' +
        ui.gradientHeader('Aufgaben', { back: true }) +
        freeNote +
        body +
      '</div>';

    var back = root.querySelector('[data-action="back"]');
    if (back) back.addEventListener('click', function () { DS.router.go('#/home'); });

    ui.$$('.level-chip', root).forEach(function (chip) {
      chip.addEventListener('click', function () {
        if (chip.disabled) return;
        DS.app.startExercise(chip.getAttribute('data-lesson'), Number(chip.getAttribute('data-level')));
      });
    });

    ui.$$('.challenge-chip', root).forEach(function (chip) {
      chip.addEventListener('click', function () {
        DS.app.startChallengeFromLesson(chip.getAttribute('data-challenge'));
      });
    });
  }

  DS.screens = DS.screens || {};
  DS.screens.lessons = { render: render };
})(window.DS = window.DS || {});
