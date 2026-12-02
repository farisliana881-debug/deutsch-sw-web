/* Exercise — ports ui/exercise/ExerciseCompose.kt and the ViewModel's UI state.
 * Matching is tap-to-assign first (touch friendly) with an optional drag path left
 * out deliberately; speech uses the Web Speech API and always offers typing.
 */
(function (DS) {
  'use strict';

  var recognizer = null;

  function cleanup() {
    if (recognizer) {
      recognizer.abort();
      recognizer = null;
    }
  }

  function escapeAttr(value) { return DS.ui.esc(value); }

  function instruction(exercise) {
    return DS.session.instructionFor(exercise);
  }

  function questionHeadline(exercise) {
    if (exercise.type === 'matching') return '';
    if (exercise.type === 'word_order' || exercise.type === 'sentence_construction') {
      return '<div class="question-sentence">' + DS.ui.esc((exercise.options || []).join(' ')) + '</div>';
    }
    if (exercise.type === 'cloze_paragraph' && exercise.cloze) {
      return '<div class="question-sentence">' + DS.ui.esc(exercise.cloze.title) + '</div>';
    }
    return '<div class="question-sentence">' + DS.ui.esc(exercise.question || '') + '</div>';
  }

  function renderAnswerCards(exercise, state) {
    var html = '<div class="answer-list">';
    (exercise.options || []).forEach(function (option) {
      html += DS.ui.answerCard(option, {
        selected: state.selectedAnswer === option,
        state: state.answerState,
        disabled: state.answerState !== 'IDLE'
      });
    });
    html += '</div>';
    return html;
  }

  function renderTyped(exercise, state) {
    return '<input type="text" class="text-field" id="typed-answer" autocomplete="off" ' +
      'autocapitalize="off" spellcheck="false" placeholder="Tippe deine Antwort hier..." ' +
      'value="' + escapeAttr(state.typedAnswer) + '"' +
      (state.answerState !== 'IDLE' ? ' disabled' : '') + '>';
  }

  function renderWordOrder(exercise, state) {
    var used = {};
    var answerChips = state.orderedWords.map(function (word) {
      return '<button type="button" class="word-chip" data-remove-word="' + escapeAttr(word) + '">' +
        DS.ui.esc(word) + '</button>';
    }).join('');

    var bankChips = (exercise.options || []).map(function (word) {
      var usedCount = used[word] || 0;
      var placedCount = state.orderedWords.filter(function (w) { return w === word; }).length;
      used[word] = usedCount + 1;
      var isUsed = usedCount < placedCount;
      return '<button type="button" class="word-chip word-chip--bank' + (isUsed ? ' is-used' : '') +
        '" data-add-word="' + escapeAttr(word) + '"' + (isUsed ? ' disabled' : '') + '>' +
        DS.ui.esc(word) + '</button>';
    }).join('');

    return '<div class="word-order">' +
      '<div class="word-order__answer" id="word-answer">' +
        (answerChips || '<span class="placeholder">Tippe die Wörter in der richtigen Reihenfolge an...</span>') +
      '</div>' +
      '<div class="word-order__bank">' + bankChips + '</div>' +
      '</div>';
  }

  function renderCloze(exercise, state) {
    var paragraph = exercise.cloze;
    var results = state.clozeResults;
    var html = '<div class="cloze-box">';

    paragraph.segments.forEach(function (segment, index) {
      String(segment).split(' ').filter(Boolean).forEach(function (word) {
        html += '<span class="cloze-word">' + DS.ui.esc(word) + '</span>';
      });
      if (index < paragraph.blanks.length) {
        var value = state.clozeInputs[index] || '';
        var status = results ? results[index] : null;
        html += '<input type="text" class="cloze-gap' +
          (status ? ' cloze-gap--' + status.toLowerCase() : '') +
          '" id="cloze-gap-' + index + '" data-gap="' + index + '"' +
          ' autocomplete="off" autocapitalize="off" spellcheck="false"' +
          ' value="' + escapeAttr(value) + '"' +
          (status ? ' disabled' : '') + ' aria-label="Lücke ' + (index + 1) + '">';
      }
    });

    html += '</div>';
    return html;
  }

  function renderMatching(exercise, state) {
    var pairs = exercise.matchingPairs || [];
    var answers = exercise.options || pairs.map(function (p) { return p.answer; });
    var assignments = state.matchingAssignments || {};
    var results = state.matchingResults;
    var selectedChip = state._selectedChip || null;
    var enabled = state.answerState === 'IDLE' && !results;

    var rows = answers.map(function (answer, index) {
      var question = pairs[index] ? pairs[index].question : '';
      var assigned = assignments[question];
      var answerIsPlaced = Object.keys(assignments).some(function (q) { return assignments[q] === answer; });
      var status = results ? results[question] : null;

      var questionContent;
      if (assigned != null) {
        var assignedClass = status ? ' match-chip--' + status.toLowerCase() : '';
        questionContent = '<button type="button" class="match-chip' + assignedClass + '"' +
          ' data-clear-question="' + escapeAttr(question) + '"' +
          (enabled ? '' : ' disabled') + '>' + DS.ui.esc(assigned) + '</button>';
      } else {
        questionContent = '<span class="match-placeholder">Antwort hier</span>';
      }

      var right;
      if (answerIsPlaced) {
        right = '<div class="match-slot-empty" aria-hidden="true"></div>';
      } else {
        right = '<button type="button" class="match-chip match-chip--answer' +
          (selectedChip === answer ? ' is-selected' : '') + '"' +
          ' data-answer-chip="' + escapeAttr(answer) + '"' +
          (enabled ? '' : ' disabled') + '>' + DS.ui.esc(answer) + '</button>';
      }

      return '<div class="match-row">' +
        '<button type="button" class="match-question" data-question="' + escapeAttr(question) + '"' +
          (enabled ? '' : ' disabled') + '>' +
          '<span class="match-question__text">' + DS.ui.esc(question) + '</span>' +
          questionContent +
        '</button>' +
        '<div class="match-answer-slot">' + right + '</div>' +
        '</div>';
    }).join('');

    return '<div class="matching">' +
      '<div class="match-help">Tippe zuerst auf eine Antwort, dann auf die passende Frage.</div>' +
      '<div class="match-board">' + rows + '</div>' +
      '</div>';
  }

  function renderSpeech(exercise, state) {
    var ui = DS.ui;
    var available = DS.speech.isAvailable();
    if (state._showKeyboard == null) state._showKeyboard = !available;
    if (state._speechStatus == null) state._speechStatus = available ? 'idle' : 'unsupported';
    var listening = state._speechStatus === 'listening';
    var statusText = {
      idle: 'Tippe auf das Mikrofon zum Sprechen',
      listening: '🎧 Höre zu... Sprich jetzt!',
      processing: '⏳ Verarbeite Sprache...',
      unsupported: 'Spracherkennung ist in diesem Browser nicht verfügbar – nutze die Tastatur.',
      error: state._speechError || 'Spracherkennung nicht verfügbar – nutze die Tastatur.'
    }[state._speechStatus] || '';

    var recognized = state._showKeyboard
      ? '<input type="text" class="text-field" id="speech-typed" autocomplete="off" ' +
          'placeholder="Tippe deine Antwort" value="' + escapeAttr(state.spokenText) + '"' +
          (state.answerState !== 'IDLE' ? ' disabled' : '') + '>'
      : (state.spokenText
        ? '<div class="card recognized"><div class="muted small">Erkannte Sprache:</div>' +
          '<b>' + ui.esc(state.spokenText) + '</b></div>'
        : '');

    var evaluation = '';
    if (state.speechEvaluation) {
      var ev = state.speechEvaluation;
      var words = ev.wordMatches.map(function (match) {
        return '<span class="speech-word' + (match.isMatched ? ' is-matched' : '') + '">' +
          ui.esc(match.word) + '</span>';
      }).join('');
      evaluation = '<div class="speech-eval ' + (ev.isPassed ? 'speech-eval--pass' : 'speech-eval--fail') + '">' +
        '<div class="speech-eval__head"><b>' + ui.esc(ev.grade) + '</b>' +
        '<b>' + Math.trunc(ev.accuracyPercentage) + '% Match</b></div>' +
        '<div class="speech-words">' + words + '</div></div>';
    }

    return '<div class="speech">' +
      '<div class="card speech-target">' +
        '<div class="muted small">Sprich diesen Satz auf Deutsch:</div>' +
        '<div class="speech-target__sentence">🔊 "' + ui.esc(exercise.question || '') + '"</div>' +
      '</div>' +
      '<button type="button" class="mic-btn' + (listening ? ' is-listening' : '') + '"' +
        ' data-action="mic" aria-label="Mikrofon">' + (listening ? '⏹' : '🎙') + '</button>' +
      '<div class="speech-status' + (state._speechStatus === 'error' ? ' is-error' : '') + '">' +
        ui.esc(statusText) + '</div>' +
      recognized +
      '<button type="button" class="link-btn" data-action="toggle-keyboard">' +
        (state._showKeyboard ? '🎙 Spracherkennung nutzen' : '⌨️ Tastatur nutzen') + '</button>' +
      evaluation +
      '</div>';
  }

  function feedbackStateClass(state) {
    return state === 'CORRECT' ? 'feedback--correct'
      : state === 'ALMOST' ? 'feedback--almost' : 'feedback--wrong';
  }

  function feedbackIcon(state) {
    return state === 'CORRECT' ? '✓' : state === 'ALMOST' ? '≈' : '✕';
  }

  function feedbackTitle(state) {
    return state === 'CORRECT' ? 'Hervorragend!'
      : state === 'ALMOST' ? 'Fast richtig' : 'Falsch';
  }

  function renderFeedback(exercise, state, session) {
    var ui = DS.ui;
    var showExplanation = state.answerState === 'CORRECT' || state.tutorial;
    var explanation = showExplanation
      ? (exercise.explanation ? '<p class="feedback__explanation">' + ui.esc(exercise.explanation) + '</p>' : '')
      : '<p class="feedback__hint">Die Auflösung steht am Ende der Lektion.</p>';

    var actions;
    if (state.answerState === 'WRONG' && !state.isExam) {
      actions = '<div class="feedback__actions">' +
        '<button type="button" class="btn btn-outline-red" data-action="retry">NOCHMAL</button>' +
        '<button type="button" class="btn btn-red" data-action="next">WEITER</button>' +
        '</div>';
    } else {
      actions = ui.primaryButton('Weiter', { action: 'next' });
    }

    return '<div class="feedback ' + feedbackStateClass(state.answerState) + '" role="status" aria-live="polite">' +
      '<div class="feedback__head"><span class="feedback__icon">' + feedbackIcon(state.answerState) + '</span>' +
      '<span class="feedback__title">' + feedbackTitle(state.answerState) + '</span></div>' +
      explanation + actions + '</div>';
  }

  function renderSubmitArea(exercise, state) {
    var ui = DS.ui;
    var canSubmit = DS.exercise.canSubmit(state, exercise);
    var banner = state.returningSkipped && !state.isExam
      ? '<div class="skip-banner">Übersprungen – eine richtige Antwort zählt hier nur halb.</div>'
      : '';

    if (state.isExam) {
      return banner + '<div class="submit-row submit-row--exam">' +
        ui.primaryButton('Prüfen', { action: 'check', disabled: !canSubmit, id: 'check-btn' }) + '</div>';
    }

    return banner + '<div class="submit-row">' +
      '<button type="button" class="btn btn-outline submit-row__skip" data-action="skip">Überspringen</button>' +
      '<button type="button" class="btn btn-primary submit-row__check" data-action="check" id="check-btn"' +
        (canSubmit ? '' : ' disabled') + '>Prüfen</button>' +
      '</div>';
  }

  function renderQuestionContent(exercise, state) {
    switch (exercise.type) {
      case 'word_order':
      case 'sentence_construction':
        return renderWordOrder(exercise, state);
      case 'fill_blank':
        return renderAnswerCards(exercise, state);
      case 'fill_blank_text':
        return renderTyped(exercise, state);
      case 'cloze_paragraph':
        return renderCloze(exercise, state);
      case 'matching':
        return renderMatching(exercise, state);
      case 'speech':
        return renderSpeech(exercise, state);
      default:
        return renderAnswerCards(exercise, state);
    }
  }

  function openQuitModal() {
    var ui = DS.ui;
    var modal = document.getElementById('modal-root');
    modal.innerHTML = '<div class="modal-backdrop" data-modal-backdrop>' +
      '<div class="modal card" role="dialog" aria-modal="true">' +
        '<div class="modal__body">' +
          '<h3 class="modal__title">Lektion beenden?</h3>' +
          '<p class="muted">Dein Fortschritt wird nicht gespeichert.</p>' +
          ui.primaryButton('Beenden', { action: 'quit-confirm' }) +
          ui.outlinedButton('Weiter lernen', { action: 'quit-cancel', cls: 'mt-8' }) +
        '</div>' +
      '</div></div>';

    function close() {
      modal.innerHTML = '';
      document.removeEventListener('keydown', onKey);
    }
    function onKey(event) { if (event.key === 'Escape') close(); }
    function confirm() { close(); DS.app.quitExercise(); }

    modal.querySelector('[data-action="quit-confirm"]').addEventListener('click', confirm);
    modal.querySelector('[data-action="quit-cancel"]').addEventListener('click', close);
    modal.querySelector('[data-modal-backdrop]').addEventListener('click', function (event) {
      if (event.target === modal.querySelector('[data-modal-backdrop]')) close();
    });
    document.addEventListener('keydown', onKey);
  }

  function syncAnswer(session, state, exercise) {
    if (!DS.sync || !DS.sync.answerSubmitted) return;
    DS.sync.answerSubmitted({
      lessonId: session.lessonId,
      level: session.level,
      tutorial: !!session.tutorial,
      index: state.index,
      total: session.exercises.length,
      answered: state.answeredCount,
      earnedPoints: state.earnedPoints,
      score: state.score,
      hearts: state.hearts,
      answerState: state.answerState,
      exerciseType: exercise.type,
      startedAt: state.startedAt
    });
  }

  function updateCheckButton(root, exercise, state) {
    var button = root.querySelector('#check-btn');
    if (button) button.disabled = !DS.exercise.canSubmit(state, exercise);
  }

  function render(root) {
    var ui = DS.ui;
    var session = DS.app.getSession();
    var state = DS.app.getState();

    if (!session || !state) {
      root.innerHTML = '<div class="screen-pad"><div class="card card--pad">Laden...</div></div>';
      return;
    }

    var exercise = DS.exercise.current(state, session);
    if (!exercise) return;
    if (state.finished || state.index >= session.exercises.length) return;

    var progress = session.exercises.length ? state.answeredCount / session.exercises.length : 0;
    var showMaterial = session.material && !state.isExam;
    var hint = exercise.type === 'fill_blank' && exercise.hints && exercise.hints.length
      ? '<div class="hint">💡 Hinweis: ' + ui.esc(exercise.hints[0]) + '</div>'
      : '';

    root.innerHTML =
      '<div class="screen-pad exercise">' +
        '<div class="exercise__top">' +
          '<button type="button" class="icon-btn" data-action="quit" aria-label="Lektion beenden">' +
            ui.icon('close', 20) + '</button>' +
          ui.progressBar(progress) +
        '</div>' +
        ui.topBar(state.hearts, state.score, state.freeMode) +
        '<div class="exercise__instruction">' + ui.esc(instruction(exercise)) + '</div>' +
        (showMaterial ? ui.materialPanel(session.material, { expanded: exercise.type === 'cloze_paragraph' }) : '') +
        questionHeadline(exercise) +
        hint +
        '<div class="exercise__body">' + renderQuestionContent(exercise, state) + '</div>' +
        '<div class="exercise__foot">' +
          (state.answerState !== 'IDLE'
            ? renderFeedback(exercise, state, session)
            : renderSubmitArea(exercise, state)) +
        '</div>' +
      '</div>';

    // Quit
    var quit = root.querySelector('[data-action="quit"]');
    if (quit) quit.addEventListener('click', openQuitModal);

    // Material collapse
    var panelHead = root.querySelector('[data-action="toggle-material"]');
    if (panelHead) {
      panelHead.addEventListener('click', function () {
        var panel = panelHead.closest('[data-material-panel]');
        if (!panel) return;
        panel.classList.toggle('is-open');
        var chevron = panel.querySelector('.material-panel__chevron');
        if (chevron) chevron.textContent = panel.classList.contains('is-open') ? '▲' : '▼';
      });
    }

    // Option cards
    ui.$$('.answer-card', root).forEach(function (card) {
      card.addEventListener('click', function () {
        DS.exercise.selectAnswer(state, card.getAttribute('data-option'));
        DS.app.rerender();
      });
    });

    // Typed answer
    var typed = root.querySelector('#typed-answer');
    if (typed) {
      typed.addEventListener('input', function () {
        DS.exercise.setTypedAnswer(state, typed.value);
        updateCheckButton(root, exercise, state);
      });
      if (state.answerState === 'IDLE') {
        window.setTimeout(function () { typed.focus({ preventScroll: true }); }, 0);
      }
    }

    // Word order
    ui.$$('[data-add-word]', root).forEach(function (chip) {
      chip.addEventListener('click', function () {
        DS.exercise.addWord(state, chip.getAttribute('data-add-word'));
        DS.app.rerender();
      });
    });
    ui.$$('[data-remove-word]', root).forEach(function (chip) {
      chip.addEventListener('click', function () {
        DS.exercise.removeWord(state, chip.getAttribute('data-remove-word'));
        DS.app.rerender();
      });
    });

    // Cloze gaps
    ui.$$('.cloze-gap', root).forEach(function (input) {
      input.addEventListener('input', function () {
        DS.exercise.setClozeAnswer(state, Number(input.getAttribute('data-gap')), input.value);
        updateCheckButton(root, exercise, state);
      });
      if (state.answerState === 'IDLE') {
        window.setTimeout(function () {
          var firstEmpty = ui.$$('.cloze-gap', root).filter(function (el) { return !el.value; })[0];
          if (firstEmpty && !root.querySelector(':focus')) firstEmpty.focus({ preventScroll: true });
        }, 0);
      }
    });

    // Matching
    ui.$$('[data-answer-chip]', root).forEach(function (chip) {
      chip.addEventListener('click', function () {
        state._selectedChip = chip.getAttribute('data-answer-chip');
        DS.app.rerender();
      });
    });
    ui.$$('[data-question]', root).forEach(function (card) {
      card.addEventListener('click', function () {
        var question = card.getAttribute('data-question');
        if (state._selectedChip) {
          DS.exercise.assignMatching(state, exercise, question, state._selectedChip);
          state._selectedChip = null;
          DS.app.rerender();
        }
      });
    });
    ui.$$('[data-clear-question]', root).forEach(function (chip) {
      chip.addEventListener('click', function (event) {
        event.stopPropagation();
        DS.exercise.clearMatching(state, exercise, chip.getAttribute('data-clear-question'));
        DS.app.rerender();
      });
    });

    // Speech
    var mic = root.querySelector('[data-action="mic"]');
    if (mic) {
      mic.addEventListener('click', function () {
        if (state._speechStatus === 'listening' && recognizer) {
          recognizer.stop();
          return;
        }
        recognizer = DS.speech.createRecognizer({
          onState: function (status, message) {
            if (status === 'listening') {
              state._speechStatus = 'listening';
              state._speechError = '';
            } else if (status === 'error') {
              state._speechStatus = 'error';
              state._speechError = message || '';
            } else if (status === 'idle' && state._speechStatus === 'listening') {
              state._speechStatus = 'processing';
            }
            DS.app.rerender();
          },
          onResult: function (text) {
            DS.exercise.setSpokenText(state, text);
            state._speechStatus = 'idle';
            DS.app.rerender();
          },
          onError: function (message) {
            state._speechStatus = 'error';
            state._speechError = message;
            DS.app.rerender();
          }
        });
        if (recognizer) {
          state._speechStatus = 'listening';
          DS.app.rerender();
          recognizer.start();
        } else {
          state._speechStatus = 'unsupported';
          state._showKeyboard = true;
          DS.app.rerender();
        }
      });
    }
    var keyboardToggle = root.querySelector('[data-action="toggle-keyboard"]');
    if (keyboardToggle) {
      keyboardToggle.addEventListener('click', function () {
        state._showKeyboard = !state._showKeyboard;
        DS.app.rerender();
      });
    }
    var speechTyped = root.querySelector('#speech-typed');
    if (speechTyped) {
      speechTyped.addEventListener('input', function () {
        DS.exercise.setSpokenText(state, speechTyped.value);
        updateCheckButton(root, exercise, state);
      });
      if (state.answerState === 'IDLE') {
        window.setTimeout(function () { speechTyped.focus({ preventScroll: true }); }, 0);
      }
    }

    // Submit / feedback actions
    var check = root.querySelector('[data-action="check"]');
    if (check) {
      check.addEventListener('click', function () {
        if (check.disabled) return;
        if (exercise.type === 'speech') {
          DS.exercise.evaluateSpeech(state, session, exercise.question || '', state.spokenText);
        } else {
          DS.exercise.submit(state, session);
        }
        syncAnswer(session, state, exercise);
        if (state.hearts <= 0) {
          DS.app.finishExercise();
        } else {
          DS.app.rerender();
        }
      });
    }

    var skip = root.querySelector('[data-action="skip"]');
    if (skip) {
      skip.addEventListener('click', function () {
        if (DS.exercise.skip(state, session)) DS.app.rerender();
      });
    }

    var retry = root.querySelector('[data-action="retry"]');
    if (retry) {
      retry.addEventListener('click', function () {
        DS.exercise.retry(state);
        DS.app.rerender();
      });
    }

    var next = root.querySelector('[data-action="next"]');
    if (next) {
      next.addEventListener('click', function () {
        DS.exercise.next(state, session);
        if (state.index >= session.exercises.length) DS.app.finishExercise();
        else DS.app.rerender();
      });
    }
  }

  DS.screens = DS.screens || {};
  DS.screens.exercise = { render: render, cleanup: cleanup };
})(window.DS = window.DS || {});
