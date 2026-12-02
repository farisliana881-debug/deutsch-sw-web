/* Deutsch.SW web — exercise session state machine.
 * Mirrors the scoring, hearts, skip and retry rules of ExerciseViewModel.
 */
(function (DS) {
  'use strict';

  function createState(session) {
    return {
      index: 0,
      startedAt: Date.now(),
      queue: session.exercises.map(function (_, i) { return i; }),
      skipped: Object.create(null),
      scored: Object.create(null),
      answerState: 'IDLE',
      selectedAnswer: null,
      typedAnswer: '',
      orderedWords: [],
      spokenText: '',
      speechEvaluation: null,
      clozeInputs: [],
      clozeResults: null,
      matchingAssignments: {},
      matchingResults: null,
      hearts: 5,
      score: 0,
      earnedPoints: 0,
      correctAnswersCount: 0,
      answeredCount: 0,
      wrongAnswers: [],
      returningSkipped: false,
      freeMode: !!session.freeMode,
      isExam: !!session.isExam,
      tutorial: !!session.tutorial,
      finished: false
    };
  }

  function current(state, session) {
    return session.exercises[state.index] || null;
  }

  function selected(state, exercise) {
    return state.answerState !== 'IDLE';
  }

  function resetAnswerState(state) {
    state.selectedAnswer = null;
    state.typedAnswer = '';
    state.answerState = 'IDLE';
    state.orderedWords = [];
    state.spokenText = '';
    state.speechEvaluation = null;
    state.clozeInputs = [];
    state.clozeResults = null;
    state.matchingAssignments = {};
    state.matchingResults = null;
  }

  function answerStatus(points) {
    if (points === DS.scoring.POINTS_PER_SLOT) return 'CORRECT';
    if (points === DS.scoring.POINTS_FOR_TYPO) return 'ALMOST';
    return 'WRONG';
  }

  function selectAnswer(state, option) {
    if (state.answerState === 'IDLE') state.selectedAnswer = option;
  }

  function addWord(state, word) {
    if (state.answerState !== 'IDLE') return;
    state.orderedWords = state.orderedWords.concat([word]);
  }

  function removeWord(state, word) {
    if (state.answerState !== 'IDLE') return;
    var index = state.orderedWords.indexOf(word);
    if (index >= 0) {
      var copy = state.orderedWords.slice();
      copy.splice(index, 1);
      state.orderedWords = copy;
    }
  }

  function setTypedAnswer(state, text) {
    if (state.answerState === 'IDLE') state.typedAnswer = text;
  }

  function setSpokenText(state, text) {
    if (state.answerState === 'IDLE') state.spokenText = text;
  }

  function setClozeAnswer(state, blankIndex, text) {
    if (state.answerState !== 'IDLE') return;
    var inputs = state.clozeInputs.slice();
    while (inputs.length <= blankIndex) inputs.push('');
    inputs[blankIndex] = text;
    state.clozeInputs = inputs;
  }

  function assignMatching(state, exercise, question, answer) {
    if (state.answerState !== 'IDLE') return;
    var pairs = exercise.matchingPairs || [];
    var questionExists = pairs.some(function (p) { return p.question === question; });
    var answerExists = pairs.some(function (p) { return p.answer === answer; });
    if (!questionExists || !answerExists) return;

    var assignments = {};
    Object.keys(state.matchingAssignments).forEach(function (key) {
      if (state.matchingAssignments[key] !== answer) assignments[key] = state.matchingAssignments[key];
    });
    assignments[question] = answer;
    state.matchingAssignments = assignments;
  }

  function clearMatching(state, exercise, question) {
    if (state.answerState !== 'IDLE') return;
    var pairs = exercise.matchingPairs || [];
    if (!pairs.some(function (p) { return p.question === question; })) return;
    var assignments = Object.assign({}, state.matchingAssignments);
    if (assignments[question] != null) {
      delete assignments[question];
      state.matchingAssignments = assignments;
    }
  }

  function scoreSingle(state, exercise, index) {
    var correctAnswer = exercise.correctAnswer || '';
    var userAnswer;
    if (exercise.type === 'word_order' || exercise.type === 'sentence_construction') {
      userAnswer = (state.orderedWords || []).join(' ');
    } else if (exercise.type === 'fill_blank_text') {
      userAnswer = state.typedAnswer || '';
    } else {
      userAnswer = state.selectedAnswer == null ? '' : state.selectedAnswer;
    }

    var firstAttempt = !state.scored[index];
    if (firstAttempt) state.scored[index] = true;

    var rawPoints = DS.scoring.pointsFor(userAnswer, correctAnswer);
    var points = state.skipped[index]
      ? Math.min(rawPoints, DS.scoring.POINTS_FOR_TYPO)
      : rawPoints;

    if (firstAttempt) {
      state.answeredCount++;
      state.earnedPoints += points;
      if (!state.tutorial) state.score += points * DS.scoring.XP_PER_POINT;
      if (rawPoints === DS.scoring.POINTS_PER_SLOT) state.correctAnswersCount++;
    }

    state.answerState = answerStatus(rawPoints);

    if (rawPoints < DS.scoring.POINTS_PER_SLOT && firstAttempt) {
      if (rawPoints === 0 && !state.freeMode) state.hearts = Math.max(0, state.hearts - 1);
      state.wrongAnswers.push({
        question: exercise.cloze ? exercise.cloze.title : (exercise.question || ''),
        userAnswer: userAnswer || 'Keine Antwort',
        correctAnswer: correctAnswer,
        explanation: exercise.explanation || ''
      });
    }
    return state.answerState;
  }

  function scoreCloze(state, exercise, index) {
    var cloze = exercise.cloze;
    var inputs = state.clozeInputs || [];
    var rawPerGap = cloze.blanks.map(function (blank, gap) {
      return DS.scoring.pointsFor(inputs[gap] || '', blank.answer);
    });
    var states = rawPerGap.map(function (points) {
      if (points === DS.scoring.POINTS_PER_SLOT) return 'CORRECT';
      if (points === DS.scoring.POINTS_FOR_TYPO) return 'ALMOST';
      return 'WRONG';
    });
    var earnedPerGap = state.skipped[index]
      ? rawPerGap.map(function (p) { return Math.min(p, DS.scoring.POINTS_FOR_TYPO); })
      : rawPerGap;
    state.clozeResults = states;

    var firstAttempt = !state.scored[index];
    if (firstAttempt) {
      state.scored[index] = true;
      state.answeredCount++;
      var earned = earnedPerGap.reduce(function (a, b) { return a + b; }, 0);
      state.earnedPoints += earned;
      if (!state.tutorial) state.score += earned * DS.scoring.XP_PER_POINT;
      state.correctAnswersCount += rawPerGap.filter(function (p) {
        return p === DS.scoring.POINTS_PER_SLOT;
      }).length;
    }

    if (states.every(function (s) { return s === 'CORRECT'; })) {
      state.answerState = 'CORRECT';
    } else if (states.every(function (s) { return s !== 'WRONG'; })) {
      state.answerState = 'ALMOST';
    } else {
      state.answerState = 'WRONG';
    }

    if (firstAttempt && states.some(function (s) { return s !== 'CORRECT'; })) {
      if (states.some(function (s) { return s === 'WRONG'; }) && !state.freeMode) {
        state.hearts = Math.max(0, state.hearts - 1);
      }
      cloze.blanks.forEach(function (blank, gap) {
        if (states[gap] === 'CORRECT') return;
        state.wrongAnswers.push({
          question: cloze.title + ' - Lücke ' + (gap + 1),
          userAnswer: (inputs[gap] || '') || 'Keine Antwort',
          correctAnswer: blank.answer,
          explanation: 'Ergänze den Text mit der richtigen Form.'
        });
      });
    }
    return state.answerState;
  }

  function scoreMatching(state, exercise, index) {
    var pairs = exercise.matchingPairs || [];
    var assignments = state.matchingAssignments || {};
    var rawPerPair = pairs.map(function (pair) {
      var given = assignments[pair.question];
      var correct = given != null &&
        given.trim().toLowerCase() === pair.answer.trim().toLowerCase();
      return correct ? DS.scoring.POINTS_PER_SLOT : 0;
    });
    var states = {};
    pairs.forEach(function (pair, i) {
      states[pair.question] = rawPerPair[i] > 0 ? 'CORRECT' : 'WRONG';
    });
    state.matchingResults = states;

    var firstAttempt = !state.scored[index];
    if (firstAttempt) state.scored[index] = true;
    var earnedPerPair = state.skipped[index]
      ? rawPerPair.map(function (p) { return Math.min(p, DS.scoring.POINTS_FOR_TYPO); })
      : rawPerPair;

    if (firstAttempt) {
      state.answeredCount++;
      var earned = earnedPerPair.reduce(function (a, b) { return a + b; }, 0);
      state.earnedPoints += earned;
      if (!state.tutorial) state.score += earned * DS.scoring.XP_PER_POINT;
      state.correctAnswersCount += rawPerPair.filter(function (p) {
        return p === DS.scoring.POINTS_PER_SLOT;
      }).length;
    }

    var allCorrect = pairs.every(function (_, i) { return rawPerPair[i] === DS.scoring.POINTS_PER_SLOT; });
    state.answerState = allCorrect ? 'CORRECT' : 'WRONG';

    if (firstAttempt && !allCorrect) {
      if (!state.freeMode) state.hearts = Math.max(0, state.hearts - 1);
      pairs.forEach(function (pair, i) {
        if (rawPerPair[i] === DS.scoring.POINTS_PER_SLOT) return;
        state.wrongAnswers.push({
          question: pair.question,
          userAnswer: assignments[pair.question] || 'Keine Antwort',
          correctAnswer: pair.answer,
          explanation: 'Ordne die Antwort der richtigen Frage zu.'
        });
      });
    }
    return state.answerState;
  }

  function submit(state, session) {
    var exercise = current(state, session);
    if (!exercise || state.answerState !== 'IDLE') return null;

    if (exercise.matchingPairs && exercise.matchingPairs.length) {
      scoreMatching(state, exercise, state.index);
      return state.answerState;
    }
    if (exercise.cloze) {
      scoreCloze(state, exercise, state.index);
      return state.answerState;
    }
    scoreSingle(state, exercise, state.index);
    return state.answerState;
  }

  function evaluateSpeech(state, session, targetSentence, spokenText) {
    var result = DS.speech.evaluate(spokenText, targetSentence);
    state.speechEvaluation = result;
    if (state.answerState !== 'IDLE') return result;

    var index = state.index;
    var firstAttempt = !state.scored[index];
    if (firstAttempt) state.scored[index] = true;
    if (firstAttempt) state.answeredCount++;

    if (result.isPassed && firstAttempt) {
      var points = state.skipped[index]
        ? DS.scoring.POINTS_FOR_TYPO
        : DS.scoring.POINTS_PER_SLOT;
      state.earnedPoints += points;
      if (!state.tutorial) state.score += points * DS.scoring.XP_PER_POINT;
      if (points === DS.scoring.POINTS_PER_SLOT) state.correctAnswersCount++;
    }

    if (result.isPassed) {
      state.answerState = 'CORRECT';
    } else {
      state.answerState = 'WRONG';
      if (firstAttempt) {
        if (!state.freeMode) state.hearts = Math.max(0, state.hearts - 1);
        state.wrongAnswers.push({
          question: targetSentence,
          userAnswer: spokenText || 'Keine Sprache erkannt',
          correctAnswer: targetSentence,
          explanation: 'Achte auf eine deutliche Aussprache.'
        });
      }
    }
    return result;
  }

  function retry(state) {
    state.answerState = 'IDLE';
    state.selectedAnswer = null;
    state.typedAnswer = '';
    state.spokenText = '';
    state.speechEvaluation = null;
    state.orderedWords = [];
    state.clozeResults = null;
    state.matchingResults = null;
  }

  function canSubmit(state, exercise) {
    if (!exercise) return false;
    switch (exercise.type) {
      case 'word_order':
      case 'sentence_construction':
        return state.orderedWords.length > 0;
      case 'fill_blank_text':
        return state.typedAnswer.length > 0;
      case 'speech':
        return state.spokenText.length > 0;
      case 'cloze_paragraph': {
        var gaps = exercise.cloze ? exercise.cloze.blanks.length : 0;
        return gaps > 0 && state.clozeInputs.length >= gaps &&
          state.clozeInputs.slice(0, gaps).every(function (v) { return v.trim() !== ''; });
      }
      case 'matching': {
        var pairs = exercise.matchingPairs || [];
        return pairs.length > 0 && pairs.every(function (p) {
          return state.matchingAssignments[p.question] != null;
        });
      }
      default:
        return state.selectedAnswer != null;
    }
  }

  function next(state, session) {
    if (state.queue.length) state.queue.shift();
    var nextIndex = state.queue.length ? state.queue[0] : session.exercises.length;
    state.index = nextIndex;
    state.returningSkipped = !!state.skipped[nextIndex];
    state.finished = nextIndex >= session.exercises.length;
    resetAnswerState(state);
  }

  function skip(state, session) {
    if (state.answerState !== 'IDLE') return false;
    if (state.isExam) return false;
    var index = state.index;
    if (state.scored[index]) return false;
    if (state.queue.length <= 1) return false;
    if (state.queue[0] !== index) return false;

    state.queue.shift();
    state.queue.push(index);
    state.skipped[index] = true;
    state.index = state.queue[0];
    state.returningSkipped = true;
    resetAnswerState(state);
    return true;
  }

  function isFinished(state, session) {
    return state.index >= session.exercises.length || state.hearts <= 0;
  }

  DS.exercise = {
    createState: createState,
    current: current,
    selected: selected,
    resetAnswerState: resetAnswerState,
    selectAnswer: selectAnswer,
    addWord: addWord,
    removeWord: removeWord,
    setTypedAnswer: setTypedAnswer,
    setSpokenText: setSpokenText,
    setClozeAnswer: setClozeAnswer,
    assignMatching: assignMatching,
    clearMatching: clearMatching,
    submit: submit,
    evaluateSpeech: evaluateSpeech,
    retry: retry,
    canSubmit: canSubmit,
    next: next,
    skip: skip,
    isFinished: isFinished
  };
})(window.DS = window.DS || {});
