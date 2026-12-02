/* Deutsch.SW web — shared test suite.
 * Runs in web/tests.html in a browser and in tools/run_web_tests.js under Node.
 */
(function (root) {
  'use strict';

  var DS = root.DS;
  if (!DS.content && DS.CONTENT) DS.content = DS.CONTENT;
  // The browser page and the Node runner both need the same bootstrap before
  // any content or session test runs.
  if (DS.CONTENT && DS.bank && DS.session) {
    DS.bank.init(DS.CONTENT);
    DS.session.init(DS.CONTENT);
  }
  if (DS.store && DS.store.init) DS.store.init();
  var results = [];
  var passes = 0;
  var failures = 0;

  function assert(condition, message) {
    if (!condition) throw new Error(message || 'assertion failed');
  }

  function eq(actual, expected, message) {
    if (actual !== expected) {
      throw new Error((message || 'value') + ': expected ' + JSON.stringify(expected) +
        ', got ' + JSON.stringify(actual));
    }
  }

  function test(name, fn) {
    try {
      fn();
      passes++;
      results.push({ name: name, pass: true });
    } catch (error) {
      failures++;
      results.push({ name: name, pass: false, error: error.message });
    }
  }

  function syntheticSession(exercises, opts) {
    var o = opts || {};
    return {
      lessonId: o.lessonId || 'test',
      level: o.level || 0,
      isExam: !!o.isExam,
      freeMode: !!o.freeMode,
      material: null,
      exercises: exercises,
      usedPrompts: [],
      totalPoints: DS.session.totalPoints(exercises)
    };
  }

  function single(type, answer, options) {
    return {
      id: 'q', lessonId: 'test', type: type, instruction: null,
      question: 'Testfrage', options: options || [], correctAnswer: answer,
      matchingPairs: null, explanation: 'Richtige Antwort: ' + answer, hints: [], cloze: null
    };
  }

  function clozeExercise(blanks) {
    var segments = [];
    for (var i = 0; i <= blanks.length; i++) segments.push('Text ');
    return {
      id: 'cloze', lessonId: 'test', type: 'cloze_paragraph', instruction: null,
      question: 'Lückentext', options: [], correctAnswer: blanks.join(' · '),
      matchingPairs: null, explanation: 'Ergänze', hints: [],
      cloze: {
        format: 'story', title: 'Lückentext', segments: segments,
        blanks: blanks.map(function (answer) { return { answer: answer }; })
      }
    };
  }

  function matchingExercise(pairs) {
    return {
      id: 'match', lessonId: 'test', type: 'matching', instruction: 'Zuordnen',
      question: 'Ordne zu', options: pairs.map(function (p) { return p[1]; }),
      correctAnswer: pairs.map(function (p) { return p[1]; }).join(' | '),
      matchingPairs: pairs.map(function (p) { return { question: p[0], answer: p[1] }; }),
      explanation: 'Zuordnung', hints: []
    };
  }

  // --------------------------------------------------------------- content ---
  test('content: counts and lesson order', function () {
    eq(DS.content.meta.bankRawCount, 1200, 'bank raw count');
    eq(DS.content.lessons.length, 12, 'lessons');
    eq(DS.content.materials.length, 12, 'materials');
    eq(DS.content.featuredLessonIds.length, 6, 'featured');
    eq(DS.content.meta.bankRuntimeUniqueCount, 1199, 'unique prompts');
    eq(DS.content.meta.tutorialQuestionCount, 7, 'tutorial question count');
    eq(DS.content.meta.tutorialAnswerSlots, 12, 'tutorial answer slots');
    assert(DS.content.tutorial && DS.content.tutorial.lessons.length === 7, 'tutorial content present');
  });

  test('content: tutorial has all seven question types in order', function () {
    var types = DS.content.tutorial.lessons.map(function (lesson) { return lesson.type; });
    eq(types.join(','), 'multiple_choice,fill_blank,fill_blank_text,word_order,matching,cloze_paragraph,speech',
      'tutorial type order');
    DS.content.tutorial.lessons.forEach(function (lesson) {
      assert(lesson.answer, lesson.id + ' answer');
      assert(lesson.explanation, lesson.id + ' explanation');
    });
    var matching = DS.content.tutorial.lessons.filter(function (l) { return l.type === 'matching'; })[0];
    eq(matching.matchingPairs.length, 4, 'matching pairs');
    var cloze = DS.content.tutorial.lessons.filter(function (l) { return l.type === 'cloze_paragraph'; })[0];
    eq(cloze.cloze.blanks.length, 3, 'cloze gaps');
    eq(cloze.cloze.segments.length, 4, 'cloze segments');
  });

  test('content: tour has nine steps over the real tabs', function () {
    assert(DS.tutorial && DS.tutorial.steps, 'tour controller present');
    eq(DS.tutorial.steps.length, 9, 'tour steps');
    eq(DS.tutorial.steps[0].id, 'HOME_START', 'first step');
    eq(DS.tutorial.steps[4].id, 'MATERIAL_TABLE_DEMO', 'table demo step');
    eq(DS.tutorial.steps[8].id, 'PRACTICE_INTRO', 'last step');
  });

  test('content: every lesson has 100 raw questions and >=95 unique', function () {
    DS.content.lessons.forEach(function (lesson) {
      var raw = DS.content.bank[lesson.lessonId] || [];
      eq(raw.length, 100, lesson.lessonId + ' raw');
      var unique = DS.bank.questionsFor(lesson.lessonId).length;
      assert(unique >= 95, lesson.lessonId + ' unique ' + unique);
    });
  });

  test('content: materials match lesson ids and German text survives', function () {
    DS.content.lessons.forEach(function (lesson) {
      assert(DS.content.materials.some(function (m) { return m.id === lesson.lessonId; }),
        'missing material ' + lesson.lessonId);
    });
    var json = JSON.stringify(DS.content);
    assert(json.indexOf('größer') >= 0, 'umlaut/ß fixture');
    assert(json.indexOf('„') >= 0, 'German quotation marks');
    assert(json.indexOf('–') >= 0, 'en dash');
    assert(json.indexOf('→') >= 0, 'arrow');
    assert(json.indexOf('\\u00e4') < 0, 'German letters must not be unicode-escaped');
  });

  test('content: level thresholds and counts', function () {
    eq(DS.levels.threshold(1), 0, 'threshold 1');
    eq(DS.levels.threshold(2), 18, 'threshold 2');
    eq(DS.levels.threshold(3), 39, 'threshold 3');
    eq(DS.levels.threshold(4), 66, 'threshold 4');
    eq(DS.levels.threshold(5), 93, 'threshold 5');
    eq(DS.levels.threshold(6), 126, 'threshold 6');
    eq(DS.levels.forLesson('adj_1').length, 6, 'six specs');
    eq(DS.levels.forLesson('adj_1')[0].questionCount, 10, 'level 1 count');
    eq(DS.levels.forLesson('adj_1')[5].questionCount, 20, 'exam count');
    eq(DS.levels.forLesson('adj_1')[5].mode, 'EXAM', 'exam mode');
  });

  // ------------------------------------------------------------ text/score ---
  test('text: normalization and typo tolerance', function () {
    assert(DS.text.matches('Gebäude', 'gebäude'), 'case');
    assert(DS.text.matches('Straße', 'Strasse'), 'ß/ss');
    assert(!DS.text.matches('Gebäude', 'Gebaeude'), 'umlauts are not folded');
    assert(DS.text.matches('  Ich lerne.  ', 'ich lerne'), 'punctuation and space');
    eq(DS.scoring.pointsFor('größer', 'größer'), 2, 'exact');
    eq(DS.scoring.pointsFor('grosser', 'größer'), 1, 'typo');
    eq(DS.scoring.pointsFor('kleiner', 'größer'), 0, 'wrong');
    assert(DS.scoring.isPassing(14, 20, 70), '14/20 passes');
    assert(!DS.scoring.isPassing(13, 20, 70), '13/20 fails');
    assert(!DS.scoring.isPassing(0, 0, 70), '0/0 fails');
  });

  test('speech: evaluation and 60% pass threshold', function () {
    var perfect = DS.speech.evaluate('Ich lerne jeden Tag Deutsch.', 'Ich lerne jeden Tag Deutsch.');
    eq(perfect.isPassed, true, 'perfect passes');
    eq(Math.trunc(perfect.accuracyPercentage), 100, 'perfect accuracy');
    eq(perfect.wordMatches.length, 5, 'word matches');
    var empty = DS.speech.evaluate('', 'Ich lerne.');
    eq(empty.isPassed, false, 'empty fails');
    eq(empty.wordMatches.length, 2, 'target words still listed');
    var grade = DS.speech.evaluate('Ich lerne jeden Tag Deutsch.', 'Ich lerne jeden Tag Deutsch.').grade;
    eq(grade, 'Ausgezeichnet!', 'grade');
  });

  // -------------------------------------------------------------- sessions ---
  test('session: level sizes, matching board and total slots', function () {
    var counts = { 1: 10, 2: 12, 3: 15, 4: 15, 5: 18, 6: 20 };
    Object.keys(counts).forEach(function (levelKey) {
      var level = Number(levelKey);
      var session = DS.session.createLevelSession('adj_1', level, { freeMode: false });
      var boards = session.exercises.filter(function (ex) { return ex.type === 'matching'; });
      eq(boards.length, 1, 'one matching board at level ' + level);
      var pairs = boards[0].matchingPairs.length;
      assert(pairs === 4 || pairs === 5, 'pair count ' + pairs);
      eq(session.totalPoints, counts[level] * 2, 'points level ' + level);
      var slots = session.exercises.reduce(function (sum, ex) { return sum + DS.session.answerSlots(ex); }, 0);
      eq(slots, counts[level], 'slots level ' + level);
      eq(session.exercises.length, counts[level] - pairs + 1, 'exercise count level ' + level);
      eq(session.isExam, level === 6, 'exam flag level ' + level);
      eq(!!session.material, level !== 6, 'material visibility level ' + level);
    });
  });

  test('session: presentations and options are valid', function () {
    for (var run = 0; run < 5; run++) {
      var session = DS.session.createLevelSession('pas_1', 5, { freeMode: false });
      var previous = null;
      session.exercises.forEach(function (ex) {
        if (ex.type === 'matching') { previous = null; return; }
        assert(ex.type !== previous, 'two consecutive ' + ex.type);
        previous = ex.type;

        if (ex.type === 'multiple_choice') {
          assert(ex.options.indexOf(ex.correctAnswer) >= 0, 'options contain answer');
          eq(ex.options.length, 4, 'four options');
        }
        if (ex.type === 'word_order') {
          var expected = ex.correctAnswer.split(/\s+/).sort();
          var actual = ex.options.slice().sort();
          eq(actual.join('|'), expected.join('|'), 'word bank is a permutation');
          assert(ex.options.join(' ').toLowerCase() !== ex.correctAnswer.toLowerCase(), 'not pre-solved');
        }
        if (ex.type === 'cloze_paragraph') {
          eq(ex.cloze.segments.length, ex.cloze.blanks.length + 1, 'cloze segments');
          eq(ex.cloze.blanks.length, 1, 'bank cloze has one gap');
        }
      });
    }
  });

  test('session: matching pairs are distinct and options are a permutation', function () {
    var session = DS.session.createLevelSession('neg_1', 4, { freeMode: false });
    var board = session.exercises.filter(function (ex) { return ex.type === 'matching'; })[0];
    var answers = board.matchingPairs.map(function (p) { return p.answer; });
    var seen = {};
    answers.forEach(function (answer) {
      assert(!seen[answer.toLowerCase()], 'duplicate answer');
      seen[answer.toLowerCase()] = true;
      assert(board.options.indexOf(answer) >= 0, 'answer chip present');
    });
    eq(board.options.length, answers.length, 'one chip per answer');
  });

  test('session: tutorial session is fixed, free and worth 24 points', function () {
    var session = DS.session.createTutorialSession();
    eq(session.exercises.length, 7, 'seven questions');
    eq(session.totalPoints, 24, '12 slots x 2');
    eq(session.tutorial, true, 'tutorial flag');
    eq(session.freeMode, true, 'free mode');
    eq(session.isExam, false, 'not exam');
    assert(!session.material, 'no grammar panel');
    var slots = session.exercises.reduce(function (sum, ex) { return sum + DS.session.answerSlots(ex); }, 0);
    eq(slots, 12, 'answer slots');
    eq(session.exercises[0].type, 'multiple_choice', 'first type');
    eq(session.exercises[6].type, 'speech', 'last type');
  });

  test('session: unlevelled session has 15-20 slots', function () {
    var session = DS.session.createUnlevelledSession('fut1_1', { freeMode: false });
    var slots = session.exercises.reduce(function (sum, ex) { return sum + DS.session.answerSlots(ex); }, 0);
    assert(slots >= 15 && slots <= 20, 'slots ' + slots);
    eq(session.totalPoints, slots * 2, 'points');
    eq(session.isExam, false, 'not exam');
  });

  // -------------------------------------------------------------- exercises ---
  test('exercise: correct answer scores 2 points / 10 XP', function () {
    var session = syntheticSession([single('multiple_choice', 'lerne', ['lerne', 'lernst'])]);
    var state = DS.exercise.createState(session);
    DS.exercise.selectAnswer(state, 'lerne');
    DS.exercise.submit(state, session);
    eq(state.answerState, 'CORRECT', 'state');
    eq(state.earnedPoints, 2, 'earned');
    eq(state.score, 10, 'xp');
    eq(state.hearts, 5, 'hearts');
    eq(state.answeredCount, 1, 'answered');
  });

  test('exercise: wrong answer costs a heart; retry cannot earn points', function () {
    var session = syntheticSession([single('multiple_choice', 'lerne', ['lerne', 'lernst'])]);
    var state = DS.exercise.createState(session);
    DS.exercise.selectAnswer(state, 'lernst');
    DS.exercise.submit(state, session);
    eq(state.answerState, 'WRONG', 'wrong');
    eq(state.hearts, 4, 'heart lost');
    eq(state.earnedPoints, 0, 'no points');
    eq(state.wrongAnswers.length, 1, 'review entry');
    DS.exercise.retry(state);
    eq(state.answerState, 'IDLE', 'retry reopens');
    DS.exercise.selectAnswer(state, 'lerne');
    DS.exercise.submit(state, session);
    eq(state.answerState, 'CORRECT', 'retry correct');
    eq(state.earnedPoints, 0, 'retry still no points');
    eq(state.hearts, 4, 'retry costs no heart');
  });

  test('exercise: a tolerated typo scores 1 and costs no heart', function () {
    var session = syntheticSession([single('fill_blank_text', 'größer')]);
    var state = DS.exercise.createState(session);
    DS.exercise.setTypedAnswer(state, 'grosser');
    DS.exercise.submit(state, session);
    eq(state.answerState, 'ALMOST', 'almost');
    eq(state.earnedPoints, 1, 'half points');
    eq(state.hearts, 5, 'no heart lost');
  });

  test('exercise: skip moves to the tail and caps the return at 1 point', function () {
    var first = single('multiple_choice', 'a', ['a', 'b']);
    var second = single('multiple_choice', 'b', ['a', 'b']);
    var session = syntheticSession([first, second]);
    var state = DS.exercise.createState(session);
    eq(DS.exercise.skip(state, session), true, 'skip allowed');
    eq(state.index, 1, 'moved to second');
    assert(state.skipped[0], 'marked skipped');
    DS.exercise.next(state, session);
    eq(state.index, 0, 'skipped question returned');
    eq(state.returningSkipped, true, 'returning flag');
    DS.exercise.selectAnswer(state, 'a');
    DS.exercise.submit(state, session);
    eq(state.earnedPoints, 1, 'capped at one');
    eq(state.answerState, 'CORRECT', 'feedback is still correct');
  });

  test('exercise: exam block skips and free mode protects hearts', function () {
    var exam = syntheticSession([single('multiple_choice', 'a', ['a', 'b']),
      single('multiple_choice', 'b', ['a', 'b'])], { isExam: true });
    var examState = DS.exercise.createState(exam);
    eq(DS.exercise.skip(examState, exam), false, 'exam cannot skip');

    var free = syntheticSession([single('multiple_choice', 'a', ['a', 'b'])], { freeMode: true });
    var freeState = DS.exercise.createState(free);
    DS.exercise.selectAnswer(freeState, 'b');
    DS.exercise.submit(freeState, free);
    eq(freeState.hearts, 5, 'free mode keeps heart');
    eq(freeState.answerState, 'WRONG', 'still wrong');
  });

  test('exercise: cloze scores per gap and costs one heart for the paragraph', function () {
    var ex = clozeExercise(['fahre', 'treffe', 'gehen']);
    var session = syntheticSession([ex]);
    var state = DS.exercise.createState(session);
    DS.exercise.setClozeAnswer(state, 0, 'fahre');
    DS.exercise.setClozeAnswer(state, 1, 'treffe');
    DS.exercise.setClozeAnswer(state, 2, 'gehen');
    DS.exercise.submit(state, session);
    eq(state.answerState, 'CORRECT', 'all gaps');
    eq(state.earnedPoints, 6, '6 points');
    eq(state.score, 30, '30 xp');

    var bad = DS.exercise.createState(session);
    DS.exercise.setClozeAnswer(bad, 0, 'fahre');
    DS.exercise.setClozeAnswer(bad, 1, 'falsch');
    DS.exercise.setClozeAnswer(bad, 2, 'auch');
    DS.exercise.submit(bad, session);
    eq(bad.answerState, 'WRONG', 'wrong gap');
    eq(bad.hearts, 4, 'one heart');
    eq(bad.wrongAnswers.length, 2, 'two review entries');
    eq(bad.wrongAnswers[0].question, 'Lückentext - Lücke 2', 'review title');
  });

  test('exercise: matching scores per pair and one heart per board', function () {
    var ex = matchingExercise([['q1', 'a1'], ['q2', 'a2'], ['q3', 'a3']]);
    var session = syntheticSession([ex]);
    var state = DS.exercise.createState(session);
    DS.exercise.assignMatching(state, ex, 'q1', 'a1');
    DS.exercise.assignMatching(state, ex, 'q2', 'a2');
    DS.exercise.assignMatching(state, ex, 'q3', 'a3');
    DS.exercise.submit(state, session);
    eq(state.answerState, 'CORRECT', 'board correct');
    eq(state.earnedPoints, 6, 'six points');
    eq(state.hearts, 5, 'no heart');

    var wrong = DS.exercise.createState(session);
    DS.exercise.assignMatching(wrong, ex, 'q1', 'a2');
    DS.exercise.assignMatching(wrong, ex, 'q2', 'a1');
    DS.exercise.assignMatching(wrong, ex, 'q3', 'a3');
    DS.exercise.submit(wrong, session);
    eq(wrong.answerState, 'WRONG', 'board wrong');
    eq(wrong.hearts, 4, 'one heart');
    eq(wrong.earnedPoints, 2, 'one correct pair');
    eq(wrong.wrongAnswers.length, 2, 'two review entries');
  });

  test('exercise: matching exact comparison ignores case and trim only', function () {
    var ex = matchingExercise([['q1', ' Danke, gut. ']]);
    var session = syntheticSession([ex]);
    var state = DS.exercise.createState(session);
    // The assignment itself is exact (as the UI's chip value is); only the
    // grading comparison is trim/case-insensitive, matching scoreMatching.
    state.matchingAssignments.q1 = '  danke, gut.  ';
    DS.exercise.submit(state, session);
    eq(state.answerState, 'CORRECT', 'trim + case');
  });

  test('exercise: heart depletion finishes the session', function () {
    var session = syntheticSession([
      single('multiple_choice', 'a', ['a', 'b']),
      single('multiple_choice', 'a', ['a', 'b'])
    ]);
    var state = DS.exercise.createState(session);
    state.hearts = 1;
    DS.exercise.selectAnswer(state, 'b');
    DS.exercise.submit(state, session);
    eq(state.hearts, 0, 'heart zero');
    eq(DS.exercise.isFinished(state, session), true, 'finished');
  });

  test('exercise: tutorial earns no XP and never spends a heart', function () {
    var session = DS.session.createTutorialSession();
    var state = DS.exercise.createState(session);
    DS.exercise.selectAnswer(state, 'lerne');
    DS.exercise.submit(state, session);
    eq(state.answerState, 'CORRECT', 'correct');
    eq(state.earnedPoints, 2, 'points tracked internally');
    eq(state.score, 0, 'no XP shown');

    var wrong = DS.exercise.createState(session);
    var first = session.exercises[0];
    var wrongOption = first.options.filter(function (option) { return option !== first.correctAnswer; })[0];
    DS.exercise.selectAnswer(wrong, wrongOption);
    DS.exercise.submit(wrong, session);
    eq(wrong.answerState, 'WRONG', 'wrong');
    eq(wrong.hearts, 5, 'free mode keeps hearts');
    eq(wrong.score, 0, 'no XP on wrong');
    assert(wrong.wrongAnswers.length === 1, 'tutorial review entry');
  });

  test('exercise: speech pass awards points, failure costs a heart', function () {
    var ex = single('speech', 'Ich lerne jeden Tag Deutsch.');
    var session = syntheticSession([ex]);
    var state = DS.exercise.createState(session);
    DS.exercise.evaluateSpeech(state, session, ex.correctAnswer, ex.correctAnswer);
    eq(state.answerState, 'CORRECT', 'pass');
    eq(state.earnedPoints, 2, 'points');

    var failState = DS.exercise.createState(session);
    DS.exercise.evaluateSpeech(failState, session, ex.correctAnswer, 'Hallo');
    eq(failState.answerState, 'WRONG', 'fail');
    eq(failState.hearts, 4, 'heart');
    assert(failState.speechEvaluation && !failState.speechEvaluation.isPassed, 'evaluation stored');
  });

  // --------------------------------------------------------------- ladders ---
  test('ladder: unlock thresholds and exam rules', function () {
    var empty = DS.levels.emptyLadder();
    eq(DS.levels.isUnlocked(1, empty), true, 'level 1 open');
    eq(DS.levels.isUnlocked(2, empty), false, 'level 2 locked');
    eq(DS.levels.isUnlocked(2, { points: 18, cleared: [], bestPercent: {} }), true, 'boundary');
    eq(DS.levels.isUnlocked(2, { points: 17, cleared: [], bestPercent: {} }), false, 'one short');

    var partial = { points: 200, cleared: [1, 2, 3, 4], bestPercent: { 1: 90, 2: 90, 3: 90, 4: 90 } };
    eq(DS.levels.isExamUnlocked(partial), false, 'needs level 5');
    eq(DS.levels.averageBestPercent(partial), null, 'average needs all five');

    var ready = { points: 200, cleared: [1, 2, 3, 4, 5], bestPercent: { 1: 70, 2: 70, 3: 70, 4: 70, 5: 70 } };
    eq(DS.levels.averageBestPercent(ready), 70, 'average 70');
    eq(DS.levels.isExamUnlocked(ready), true, 'exam open');
    var weak = { points: 200, cleared: [1, 2, 3, 4, 5], bestPercent: { 1: 69, 2: 69, 3: 69, 4: 69, 5: 69 } };
    eq(DS.levels.isExamUnlocked(weak), false, 'below 70 average');
  });

  test('ladder: lesson path order and next level', function () {
    eq(DS.levels.isLessonUnlocked('adj_1', {}), true, 'first lesson');
    eq(DS.levels.isLessonUnlocked('prn_1', {}), false, 'second locked');
    var ladders = { adj_1: { points: 500, cleared: [1, 2, 3, 4, 5], bestPercent: { 1: 80 } } };
    eq(DS.levels.isLessonUnlocked('prn_1', ladders), true, 'previous practice cleared');
    eq(DS.levels.nextLevel(DS.levels.emptyLadder()), 1, 'next level empty');
    eq(DS.levels.nextLevel({ points: 18, cleared: [1], bestPercent: { 1: 80 } }), 2, 'next level 2');
  });

  test('ladder: status strings match the app', function () {
    eq(DS.levels.ladderStatus(DS.levels.emptyLadder()), 'Noch 18 Punkte bis Level 2', 'status empty');
    var near = { points: 10, cleared: [], bestPercent: {} };
    eq(DS.levels.ladderStatus(near), 'Noch 8 Punkte bis Level 2', 'missing points');
    var openAll = { points: 1000, cleared: [], bestPercent: {} };
    eq(DS.levels.ladderStatus(openAll), 'Bereit für das nächste Level', 'all levels open');
    var allCleared = { points: 200, cleared: [1, 2, 3, 4, 5], bestPercent: { 1: 80, 2: 80, 3: 80, 4: 80, 5: 80 } };
    eq(DS.levels.ladderStatus(allCleared), 'Prüfung freigeschaltet', 'exam status');
  });

  // -------------------------------------------------------------- progress ---
  test('progress: a level-0 result updates aggregates only', function () {
    DS.store.resetAll();
    DS.store.recordLessonResult('adj_1', 'Vergleiche', 16, 20, 0);
    var p = DS.store.progress();
    eq(p.lessonsCompleted, 1, 'lessons');
    eq(p.exercisesCompleted, 16, 'points');
    eq(p.totalAttemptedExercises, 20, 'attempted');
    eq(Math.trunc(p.overallAccuracy), 80, 'accuracy');
    eq(p.xp, 80, 'xp');
    eq(p.streak, 1, 'streak');
    eq(Object.keys(p.ladders).length, 0, 'no ladder');
    eq(p.lastLessonEvaluation.grade, 'Gut gemacht!', 'grade');
    eq(p.lastLessonEvaluation.correctAnswers, 16, 'points stored in correctAnswers');
  });

  test('progress: levelled results accumulate the ladder and best percentage', function () {
    DS.store.resetAll();
    DS.store.recordLessonResult('adj_1', 'Vergleiche', 16, 20, 3);
    var p = DS.store.progress();
    eq(p.ladders.adj_1.points, 16, 'points');
    eq(p.ladders.adj_1.cleared.join(','), '3', 'cleared');
    eq(p.ladders.adj_1.bestPercent['3'], 80, 'best');
    DS.store.recordLessonResult('adj_1', 'Vergleiche', 20, 20, 3);
    p = DS.store.progress();
    eq(p.ladders.adj_1.points, 36, 'accumulated');
    eq(p.ladders.adj_1.bestPercent['3'], 100, 'best improved');
    eq(p.lessonsCompleted, 2, 'session count');
  });

  test('progress: wrong-best does not lower the ladder or overall accuracy', function () {
    DS.store.resetAll();
    DS.store.recordLessonResult('adj_1', 'Vergleiche', 20, 20, 1);
    DS.store.recordLessonResult('adj_1', 'Vergleiche', 4, 20, 1);
    var p = DS.store.progress();
    eq(p.ladders.adj_1.bestPercent['1'], 100, 'best kept');
    eq(p.ladders.adj_1.points, 24, 'points still add');
    eq(Math.trunc(p.overallAccuracy), 60, 'points-weighted accuracy');
    eq(p.xp, 120, 'xp');
  });

  test('progress: profile update and reset', function () {
    DS.store.resetAll();
    DS.store.updateProfile('Lena', 'A1', 'Class A', '2026');
    eq(DS.store.progress().username, 'Lena', 'username');
    eq(DS.store.progress().selectedTitle, 'A1', 'title');
    eq(DS.store.progress().group, 'Class A', 'class');
    eq(DS.store.progress().year, '2026', 'year');
    DS.store.resetAll();
    eq(DS.store.progress().username, '', 'reset username');
    eq(DS.store.progress().group, '', 'reset class');
    eq(DS.store.progress().year, '', 'reset year');
    eq(DS.store.progress().xp, 0, 'reset xp');
  });

  test('progress: the tutorial prompt is one-time and reset clears it', function () {
    DS.store.resetAll();
    eq(DS.store.tutorialPromptSeen(), false, 'starts unseen');
    DS.store.markTutorialPromptSeen();
    eq(DS.store.tutorialPromptSeen(), true, 'marked seen');
    DS.store.resetAll();
    eq(DS.store.tutorialPromptSeen(), false, 'reset restores offer');
  });

  // ------------------------------------------------------------- challenge ---
  test('challenge: builds three tasks with a stable seeded order', function () {
    var rng1 = DS.rng.mulberry32(DS.rng.hashString('seed-1'));
    var first = DS.challenge.build('adj_1', { mistakes: [], usedPrompts: [] }, rng1);
    var rng2 = DS.rng.mulberry32(DS.rng.hashString('seed-1'));
    var second = DS.challenge.build('adj_1', { mistakes: [], usedPrompts: [] }, rng2);
    eq(first.tasks.length, 3, 'three tasks');
    eq(first.maxPoints, 6, 'max points');
    eq(first.tasks.map(function (t) { return t.prompt; }).join('\n'),
      second.tasks.map(function (t) { return t.prompt; }).join('\n'), 'same seed same tasks');
    first.tasks.forEach(function (task) {
      assert(task.answer, 'answer present');
      assert(['REPAIR', 'TRANSFER', 'ERROR_HUNT'].indexOf(task.kind) >= 0, 'known kind');
    });
    var hunt = first.tasks.filter(function (t) { return t.kind === 'ERROR_HUNT'; })[0];
    assert(hunt && hunt.wrongForm, 'error hunt has a wrong form');
    assert(hunt.prompt.indexOf(hunt.wrongForm) >= 0, 'wrong form in prompt');
  });

  test('challenge: repairs a real mistake first', function () {
    var mistake = {
      question: 'Mein Bruder ist ___ als ich.',
      userAnswer: 'groß',
      correctAnswer: 'größer',
      explanation: 'Komparativ'
    };
    var challenge = DS.challenge.build('adj_1', { mistakes: [mistake], usedPrompts: [] },
      DS.rng.mulberry32(1));
    eq(challenge.tasks[0].kind, 'REPAIR', 'repair first');
    eq(challenge.tasks[0].answer, 'größer', 'repair answer');
    eq(challenge.tasks[0].prompt, mistake.question, 'repair prompt');
  });

  test('challenge: record keeps best and awards only new best XP', function () {
    DS.store.resetAll();
    var first = DS.store.recordChallenge('adj_1', 4, 6);
    eq(first.xpAward, 20, 'first best xp');
    eq(first.record.bestPoints, 4, 'best points');
    var worse = DS.store.recordChallenge('adj_1', 2, 6);
    eq(worse.xpAward, 0, 'no xp for worse');
    eq(worse.record.bestPoints, 4, 'best kept');
    var better = DS.store.recordChallenge('adj_1', 6, 6);
    eq(better.xpAward, 10, 'difference xp');
    eq(better.record.bestPoints, 6, 'new best');
    eq(better.record.attempts, 3, 'attempts');
    eq(better.record.completed, true, 'completed');
  });

  // ---------------------------------------------------------------- report ---
  if (typeof document !== 'undefined') {
    var container = document.getElementById('test-results');
    if (container) {
      var html = '<h1>Deutsch.SW Web Tests</h1>' +
        '<p class="summary">' + passes + ' bestanden, ' + failures + ' fehlgeschlagen</p>' +
        '<ul>' + results.map(function (r) {
          return '<li class="' + (r.pass ? 'pass' : 'fail') + '">' +
            (r.pass ? '✓ ' : '✗ ') + r.name +
            (r.pass ? '' : '<div class="error">' + r.error + '</div>') + '</li>';
        }).join('') + '</ul>';
      container.innerHTML = html;
    }
    document.title = (failures ? 'FAIL ' : 'PASS ') + passes + '/' + (passes + failures);
  }

  if (typeof process !== 'undefined' && process.stdout) {
    results.forEach(function (r) {
      console.log((r.pass ? 'PASS ' : 'FAIL ') + r.name + (r.pass ? '' : ' — ' + r.error));
    });
    console.log('\n' + passes + ' passed, ' + failures + ' failed');
    if (failures) process.exitCode = 1;
  }

  root.DS_TEST_RESULTS = { passes: passes, failures: failures, results: results };
})(typeof window !== 'undefined' ? window : globalThis);
