/* Results — ports ui/results/ResultsCompose.kt. */
(function (DS) {
  'use strict';

  function render(root) {
    var ui = DS.ui;
    var result = DS.app.lastResult();
    if (!result) {
      root.innerHTML = '<div class="screen-pad"><div class="card card--pad">' +
        '<p>Keine Auswertung vorhanden.</p>' + ui.primaryButton('ZURÜCK ZU DEN AUFGABEN', { action: 'lessons' }) +
        '</div></div>';
      root.querySelector('[data-action="lessons"]').addEventListener('click', function () {
        DS.router.go('#/lessons');
      });
      return;
    }

    var earned = result.earnedPoints;
    var max = result.maxPoints;
    var percentage = DS.scoring.pctTrunc(earned, max);
    var xpEarned = earned * DS.scoring.XP_PER_POINT;
    var passed = DS.scoring.isPassing(earned, max, DS.content.levels.examPassPercent);
    var isExam = result.isExam;

    var verdict;
    if (isExam && passed) verdict = 'Bestanden!';
    else if (isExam) verdict = 'Nicht bestanden';
    else if (percentage >= 80) verdict = 'Ausgezeichnet!';
    else if (percentage >= 60) verdict = 'Gut gemacht!';
    else verdict = 'Weiter so!';

    var headerIcon = isExam && passed ? 'trophy' : isExam ? 'book' : 'sparkle';
    var subtitle = isExam ? 'Prüfung - 70% zum Bestehen' : 'Lektion abgeschlossen';

    var challengeRecord = DS.store.challengeRecord(result.lessonId);
    var challengeCard = result.challengeAvailable
      ? '<div class="challenge-card">' +
          '<div class="challenge-card__head">' + ui.icon('trophy', 26) +
            '<div><b>Problemlösen</b><div class="muted small">Repariere deinen Fehler, wende die Regel an und finde einen Fehler.</div></div>' +
          '</div>' +
          (challengeRecord
            ? '<div class="challenge-card__best">Abgeschlossen - Bestleistung ' +
              challengeRecord.bestPoints + '/' + challengeRecord.bestMaxPoints + '</div>'
            : '') +
          ui.primaryButton(challengeRecord ? 'NOCHMAL' : 'HERAUSFORDERUNG STARTEN', { action: 'challenge' }) +
        '</div>'
      : '';

    var rulePanel = result.rule ? ui.materialPanel(result.rule, { expanded: true }) : '';

    var wrongCard = '';
    if (result.wrongAnswers && result.wrongAnswers.length) {
      var items = result.wrongAnswers.map(function (item, index) {
        return '<div class="wrong-item">' +
          '<div class="wrong-item__question">' + (index + 1) + '. ' + ui.esc(item.question) + '</div>' +
          '<div class="wrong-item__answer">Deine Antwort: ' + ui.esc(item.userAnswer) + '</div>' +
          '<div class="wrong-item__correct">Richtige Lösung: ' + ui.esc(item.correctAnswer) + '</div>' +
        '</div>';
      }).join('<div class="wrong-divider"></div>');

      wrongCard = '<div class="card wrong-card">' +
        '<div class="wrong-card__head">' + ui.icon('file', 16) + '<b>Auswertung & Korrekturen</b></div>' +
        '<div class="muted small">' + result.wrongAnswers.length + ' Fehler - ' +
          (result.rule ? 'die passende Regel findest du im Lernmaterial' : 'prüfe deine Antworten') + '</div>' +
        items +
        (result.rule
          ? '<button type="button" class="btn btn-outline-green btn-block mt-12" data-action="material">' +
            ui.icon('book', 18) + '<span>Regel im Lernmaterial öffnen</span></button>'
          : '') +
      '</div>';
    } else if (earned >= max) {
      wrongCard = '<div class="perfect-card">' + ui.icon('sparkle', 24) +
        '<b>Perfekt! Alle Aufgaben fehlerfrei gelöst!</b></div>';
    }

    root.innerHTML =
      '<div class="screen-pad results">' +
        '<div class="results-header">' +
          ui.icon(headerIcon, 44) +
          '<h1>' + ui.esc(verdict) + '</h1>' +
          '<p>' + ui.esc(subtitle) + '</p>' +
        '</div>' +

        '<div class="card card--pad results-score">' +
          '<div class="muted small">Auswertung & Gesamtleistung</div>' +
          '<div class="results-score__pct">' + percentage + '%</div>' +
          ui.progressBar(percentage / 100) +
          '<div class="results-score__points">' + earned + ' von ' + max + ' Punkten</div>' +
        '</div>' +

        '<div class="rewards">' +
          ui.rewardCard('star', 'XP', '+' + xpEarned) +
          ui.rewardCard('flame', 'Streak', '+1') +
        '</div>' +

        challengeCard +
        rulePanel +
        wrongCard +

        '<div class="results-actions">' +
          '<button type="button" class="btn btn-outline" data-action="all-lessons">ALLE KURSE</button>' +
          ui.primaryButton('WEITER', { action: 'next', block: false }) +
        '</div>' +
        '<button type="button" class="link-btn center" data-action="home">ZUR STARTSEITE</button>' +
      '</div>';

    var lessonsBtn = root.querySelector('[data-action="all-lessons"]');
    if (lessonsBtn) lessonsBtn.addEventListener('click', function () { DS.router.go('#/lessons'); });
    var nextBtn = root.querySelector('[data-action="next"]');
    if (nextBtn) nextBtn.addEventListener('click', function () { DS.router.go('#/lessons'); });
    var homeBtn = root.querySelector('[data-action="home"]');
    if (homeBtn) homeBtn.addEventListener('click', function () { DS.router.go('#/home'); });
    var materialBtn = root.querySelector('[data-action="material"]');
    if (materialBtn) materialBtn.addEventListener('click', function () {
      DS.router.go('#/material?focus=' + encodeURIComponent(result.lessonId));
    });
    var challengeBtn = root.querySelector('[data-action="challenge"]');
    if (challengeBtn) challengeBtn.addEventListener('click', function () {
      DS.app.startChallengeFromResults();
    });
  }

  DS.screens = DS.screens || {};
  DS.screens.results = { render: render };
})(window.DS = window.DS || {});
