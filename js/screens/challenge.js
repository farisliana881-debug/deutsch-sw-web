/* Problemlösen — ports ui/challenge/ChallengeCompose.kt + ChallengeViewModel. */
(function (DS) {
  'use strict';

  function stepLabel(kind) {
    if (kind === 'REPAIR') return 'Fehler beheben';
    if (kind === 'TRANSFER') return 'Regel anwenden';
    return 'Fehler finden';
  }

  function promptCard(task) {
    if (task.kind === 'ERROR_HUNT' && task.wrongForm) {
      var at = task.prompt.indexOf(task.wrongForm);
      if (at >= 0) {
        return '<div class="challenge-prompt">' +
          DS.ui.esc(task.prompt.substring(0, at)) +
          '<span class="wrong-form">' + DS.ui.esc(task.wrongForm) + '</span>' +
          DS.ui.esc(task.prompt.substring(at + task.wrongForm.length)) +
          '</div>';
      }
    }
    return '<div class="challenge-prompt">' + DS.ui.esc(task.prompt) + '</div>';
  }

  function finish(challengeState) {
    if (challengeState.finished || challengeState.recording) return;
    challengeState.recording = true;
    var result = DS.challenge.record(
      challengeState.lessonId,
      challengeState.points,
      challengeState.maxPoints
    );
    challengeState.finished = true;
    challengeState.recording = false;
    challengeState.bestPoints = result.record.bestPoints;
    challengeState.bestMaxPoints = result.record.bestMaxPoints;
    challengeState.xpAwarded = result.xpAward;
    if (result.xpAward > 0) DS.store.awardBonusXp(result.xpAward);
    if (DS.sync) {
      DS.sync.challengeCompleted({
        lessonId: challengeState.lessonId,
        points: challengeState.points,
        maxPoints: challengeState.maxPoints,
        xp: result.xpAward
      });
    }
    DS.app.rerender();
  }

  function render(root) {
    var ui = DS.ui;
    var session = DS.app.getChallengeState();
    if (!session) {
      root.innerHTML = '<div class="screen-pad"><div class="card card--pad">Laden...</div></div>';
      return;
    }

    var state = session.state;
    var challenge = session.challenge;
    var lessonTitle = session.lessonId ? DS.app.lessonTitle(session.lessonId) : '';

    var header = '<div class="challenge-header">' +
      '<button type="button" class="icon-btn" data-action="back" aria-label="Zurück">' + ui.icon('arrowBack', 22) + '</button>' +
      '<div class="challenge-header__titles"><b>Problemlösen</b>' +
        (lessonTitle ? '<span class="muted small">' + ui.esc(lessonTitle) + '</span>' : '') + '</div>' +
      (state.tasks.length && !state.finished
        ? '<span class="challenge-counter">' + (state.index + 1) + '/' + state.tasks.length + '</span>'
        : '') +
      '</div>';

    var body;

    if (state.unavailable) {
      body = '<div class="challenge-empty">' +
        '<p>Für diese Lektion gibt es keine Problemlösen-Aufgabe.</p>' +
        ui.primaryButton('Zurück', { action: 'done' }) + '</div>';
    } else if (state.finished) {
      body = '<div class="challenge-complete">' +
        ui.icon('trophy', 56) +
        '<h2>Herausforderung geschafft!</h2>' +
        '<div class="challenge-complete__points">' + state.points + ' von ' + state.maxPoints + ' Punkten</div>' +
        '<div class="muted small">Bestleistung: ' + state.bestPoints + '/' + state.bestMaxPoints + '</div>' +
        '<div class="challenge-complete__xp ' + (state.xpAwarded > 0 ? 'is-award' : '') + '">' +
          (state.xpAwarded > 0 ? '+' + state.xpAwarded + ' XP' : 'Keine neuen XP - Bestleistung bleibt.') +
        '</div>' +
        ui.primaryButton('Fertig', { action: 'done' }) +
        ui.outlinedButton('Nochmal', { action: 'restart', cls: 'mt-8' }) +
        '<button type="button" class="link-btn" data-action="lessons">Zu den Aufgaben</button>' +
        '</div>';
    } else {
      var task = state.tasks[state.index];
      var progress = (state.index + 1) / state.tasks.length;

      if (state.gradedPoints == null) {
        body = ui.progressBar(progress) +
          '<div class="challenge-step">' + stepLabel(task.kind) + '</div>' +
          '<div class="challenge-instruction">' + ui.esc(task.instruction) + '</div>' +
          promptCard(task) +
          '<input type="text" class="text-field mt-14" id="challenge-answer" autocomplete="off" ' +
            'autocapitalize="off" spellcheck="false" placeholder="Tippe deine Antwort hier..." ' +
            'value="' + ui.esc(state.typedAnswer) + '">' +
          '<div class="mt-10">' +
            ui.primaryButton('Prüfen', { action: 'check', disabled: !state.typedAnswer.trim(), id: 'challenge-check' }) +
          '</div>';
      } else {
        var accent = state.gradedState === 'CORRECT' ? 'feedback--correct'
          : state.gradedState === 'ALMOST' ? 'feedback--almost' : 'feedback--wrong';
        var title = state.gradedState === 'CORRECT' ? 'Richtig!'
          : state.gradedState === 'ALMOST' ? 'Fast richtig' : 'Falsch';
        var expected = 'Richtige Form: ' + task.answer;
        var explanation = task.explanation && task.explanation !== expected
          ? '<p class="feedback__explanation">' + ui.esc(task.explanation) + '</p>' : '';

        body = ui.progressBar(progress) +
          '<div class="challenge-step">' + stepLabel(task.kind) + '</div>' +
          '<div class="challenge-instruction">' + ui.esc(task.instruction) + '</div>' +
          promptCard(task) +
          '<div class="feedback ' + accent + ' mt-14" role="status" aria-live="polite">' +
            '<div class="feedback__head"><span class="feedback__icon">' +
              (state.gradedState === 'CORRECT' ? '✓' : state.gradedState === 'ALMOST' ? '≈' : '✕') +
            '</span><span class="feedback__title">' + title + '</span></div>' +
            '<p class="challenge-expected">' + ui.esc(expected) + '</p>' +
            explanation +
            ui.primaryButton(state.index >= state.tasks.length - 1 ? 'Fertig' : 'Weiter', { action: 'next' }) +
          '</div>';
      }
    }

    root.innerHTML = '<div class="screen-pad challenge">' + header + '<div class="challenge-body">' + body + '</div></div>';

    var back = root.querySelector('[data-action="back"]');
    if (back) back.addEventListener('click', function () { DS.app.closeChallenge(); });

    var done = root.querySelector('[data-action="done"]');
    if (done) done.addEventListener('click', function () { DS.app.closeChallenge(); });

    var lessons = root.querySelector('[data-action="lessons"]');
    if (lessons) lessons.addEventListener('click', function () { DS.router.go('#/lessons'); });

    var restart = root.querySelector('[data-action="restart"]');
    if (restart) restart.addEventListener('click', function () { DS.app.restartChallenge(); });

    var input = root.querySelector('#challenge-answer');
    if (input) {
      input.addEventListener('input', function () {
        state.typedAnswer = input.value;
        var button = root.querySelector('#challenge-check');
        if (button) button.disabled = !state.typedAnswer.trim();
      });
      window.setTimeout(function () { input.focus({ preventScroll: true }); }, 0);
    }

    var check = root.querySelector('[data-action="check"]');
    if (check) {
      check.addEventListener('click', function () {
        if (check.disabled) return;
        var currentTask = state.tasks[state.index];
        if (!currentTask) return;
        var points = DS.scoring.pointsFor(state.typedAnswer, currentTask.answer);
        state.gradedPoints = points;
        state.gradedState = points === DS.scoring.POINTS_PER_SLOT ? 'CORRECT'
          : points === DS.scoring.POINTS_FOR_TYPO ? 'ALMOST' : 'WRONG';
        state.points += points;
        DS.app.rerender();
      });
    }

    var next = root.querySelector('[data-action="next"]');
    if (next) {
      next.addEventListener('click', function () {
        if (state.index >= state.tasks.length - 1) {
          finish(state);
        } else {
          state.index++;
          state.typedAnswer = '';
          state.gradedPoints = null;
          state.gradedState = 'IDLE';
          DS.app.rerender();
        }
      });
    }
  }

  DS.screens = DS.screens || {};
  DS.screens.challenge = { render: render };
})(window.DS = window.DS || {});
