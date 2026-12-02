/* Deutsch.SW web — session construction from the lesson bank.
 * Mirrors ExerciseViewModel.generateBankExercises and its helpers.
 */
(function (DS) {
  'use strict';

  var content = null;
  var WHITESPACE = /\s+/g;
  var SENTENCE_ENDINGS = '.?!';
  var TRAILING_GROUP = /\(([^()]*)\)\s*$/;

  function init(appContent) {
    content = appContent;
  }

  function materialFor(lessonId) {
    if (!content) return null;
    for (var i = 0; i < content.materials.length; i++) {
      if (content.materials[i].id === lessonId) return content.materials[i];
    }
    return null;
  }

  function answerSlots(exercise) {
    if (exercise.cloze) return exercise.cloze.blanks.length;
    if (exercise.matchingPairs && exercise.matchingPairs.length) return exercise.matchingPairs.length;
    return 1;
  }

  function totalPoints(exercises) {
    var total = 0;
    exercises.forEach(function (ex) { total += answerSlots(ex) * DS.scoring.POINTS_PER_SLOT; });
    return total;
  }

  function cue(question) {
    var match = TRAILING_GROUP.exec(question.prompt);
    if (!match) return null;
    var value = (match[1] || '').trim();
    return value || null;
  }

  function stripTrailingCue(text) {
    return String(text).replace(TRAILING_GROUP, '').trim();
  }

  function wordCount(text) {
    var t = String(text == null ? '' : text).trim();
    return t ? t.split(WHITESPACE).filter(Boolean).length : 0;
  }

  function isMatchable(question) {
    if (question.kind === 'NO_BLANK') return false;
    if (question.prompt.indexOf('___') < 0) return false;
    if (question.prompt.length > 70) return false;
    var answer = question.answer.trim();
    if (!answer || answer.length > 24) return false;
    return wordCount(answer) <= 3;
  }

  function distinctMatchableAnswers(candidates) {
    var seen = Object.create(null);
    var count = 0;
    candidates.forEach(function (q) {
      var key = q.answer.trim().toLowerCase();
      if (!seen[key]) { seen[key] = true; count++; }
    });
    return count;
  }

  function selectMatchingGroup(lessonId, sessionQuestions, rng) {
    var r = rng || Math.random;
    var wanted = sessionQuestions.length >= 5 ? DS.rng.randInt(4, 5, r) : 0;
    if (wanted === 0) return [];

    var candidates = sessionQuestions.filter(isMatchable);
    if (distinctMatchableAnswers(candidates) < wanted) {
      var pool = DS.bank.questionsFor(lessonId).filter(isMatchable);
      pool.forEach(function (question) {
        var inSession = sessionQuestions.some(function (q) { return q.prompt === question.prompt; });
        var already = candidates.some(function (q) { return q.prompt === question.prompt; });
        if (!inSession && !already) candidates.push(question);
      });
    }

    var usedPrompts = Object.create(null);
    var usedAnswers = Object.create(null);
    var group = [];
    var shuffled = DS.rng.shuffle(candidates, r);
    for (var i = 0; i < shuffled.length; i++) {
      var question = shuffled[i];
      if (usedPrompts[question.prompt]) continue;
      var answerKey = question.answer.trim().toLowerCase();
      if (usedAnswers[answerKey]) continue;
      usedPrompts[question.prompt] = true;
      usedAnswers[answerKey] = true;
      group.push(question);
      if (group.length === wanted) break;
    }
    return group.length >= 2 ? group : [];
  }

  function orderSentence(question) {
    var sentence;
    if (question.kind === 'NO_BLANK') {
      if (question.prompt.indexOf(':') < 0) return null;
      sentence = question.answer.trim();
    } else {
      var prompt = question.prompt;
      if (prompt.indexOf(' – ') >= 0 || prompt.indexOf('→') >= 0 ||
          prompt.indexOf('->') >= 0 || prompt.indexOf(':') >= 0) {
        return null;
      }
      sentence = stripTrailingCue(prompt).replace('___', question.answer).trim();
    }
    if (sentence.split(WHITESPACE).filter(Boolean).length < 4) return null;
    if (SENTENCE_ENDINGS.indexOf(sentence.charAt(sentence.length - 1)) < 0) return null;
    return sentence;
  }

  function applicableModels(question) {
    var models = ['OPTIONS', 'TYPED'];
    if (question.prompt.indexOf('___') >= 0) models.push('CLOZE');
    if (orderSentence(question) != null) models.push('ORDER');
    return models;
  }

  function bankOptions(lessonId, question) {
    var options = [];
    function add(value) {
      var trimmed = String(value == null ? '' : value).trim();
      if (!trimmed) return;
      var exists = options.some(function (o) {
        return o.toLowerCase() === trimmed.toLowerCase();
      });
      if (!exists) options.push(trimmed);
    }

    (question.choices || []).forEach(add);
    add(question.answer);

    var answerWords = wordCount(question.answer);
    var candidates = DS.bank.questionsFor(lessonId)
      .map(function (q) { return q.answer.trim(); })
      .filter(function (candidate) {
        return candidate && !options.some(function (o) {
          return o.toLowerCase() === candidate.toLowerCase();
        });
      })
      .sort(function (a, b) {
        return Math.abs(wordCount(a) - answerWords) - Math.abs(wordCount(b) - answerWords);
      });

    for (var i = 0; i < candidates.length && options.length < 4; i++) {
      options.push(candidates[i]);
    }
    return DS.rng.shuffle(options);
  }

  function buildBankExercise(lessonId, index, question, model) {
    var id = lessonId + '_bank_' + index;
    var hints = cue(question) ? [cue(question)] : [];
    var explanation = 'Richtige Antwort: ' + question.answer;

    if (model === 'CLOZE') {
      var split = question.prompt.split('___');
      var before = split.length > 0 ? split[0] : '';
      var after = split.length > 1 ? split.slice(1).join('___') : '';
      return {
        id: id,
        lessonId: lessonId,
        type: 'cloze_paragraph',
        instruction: null,
        question: question.prompt,
        options: [],
        correctAnswer: question.answer,
        matchingPairs: null,
        explanation: explanation,
        hints: hints,
        cloze: {
          format: 'sentence',
          title: 'Ergänze den Satz',
          segments: [before, after],
          blanks: [{ answer: question.answer }]
        }
      };
    }

    if (model === 'ORDER') {
      var sentence = orderSentence(question) || question.answer;
      return {
        id: id,
        lessonId: lessonId,
        type: 'word_order',
        instruction: question.kind === 'NO_BLANK'
          ? question.prompt
          : 'Bilde den Satz: ' + question.prompt,
        question: question.prompt,
        options: sentence.split(WHITESPACE).filter(Boolean),
        correctAnswer: sentence,
        matchingPairs: null,
        explanation: 'Richtige Reihenfolge: ' + sentence,
        hints: hints
      };
    }

    if (model === 'TYPED') {
      return {
        id: id,
        lessonId: lessonId,
        type: 'fill_blank_text',
        instruction: null,
        question: question.prompt,
        options: [],
        correctAnswer: question.answer,
        matchingPairs: null,
        explanation: explanation,
        hints: hints
      };
    }

    return {
      id: id,
      lessonId: lessonId,
      type: 'multiple_choice',
      instruction: null,
      question: question.prompt,
      options: bankOptions(lessonId, question),
      correctAnswer: question.answer,
      matchingPairs: null,
      explanation: explanation,
      hints: hints
    };
  }

  function scrambleWordBank(exercise, rng) {
    if (exercise.type !== 'word_order' && exercise.type !== 'sentence_construction') return exercise;
    var words = exercise.options || [];
    if (words.length < 2) return exercise;
    var answer = exercise.correctAnswer.trim();
    var shuffled = DS.rng.shuffle(words, rng);
    var attempts = 0;
    while (shuffled.join(' ').toLowerCase() === answer.toLowerCase() && attempts < 10) {
      shuffled = DS.rng.shuffle(words, rng);
      attempts++;
    }
    var copy = Object.assign({}, exercise);
    copy.options = shuffled;
    return copy;
  }

  function buildMatchingExercise(lessonId, group, rng) {
    var pairs = group.map(function (q) { return { question: q.prompt, answer: q.answer }; });
    var ordered = pairs.map(function (p) { return p.answer; });
    var shuffled = DS.rng.shuffle(ordered, rng);
    var attempts = 0;
    while (shuffled.join('\u0000') === ordered.join('\u0000') && ordered.length > 1 && attempts < 10) {
      shuffled = DS.rng.shuffle(ordered, rng);
      attempts++;
    }
    return {
      id: lessonId + '_matching',
      lessonId: lessonId,
      type: 'matching',
      instruction: 'Ziehe jede Antwort zur passenden Frage.',
      question: 'Ordne die Fragen den Antworten zu.',
      options: shuffled,
      correctAnswer: group.map(function (q) { return q.answer; }).join(' | '),
      matchingPairs: pairs,
      explanation: 'Jede Antwort gehört zu genau einer Frage.',
      hints: []
    };
  }

  function generateBankExercises(lessonId, targetCount, rng) {
    var r = rng || Math.random;
    var pool = DS.bank.questionsFor(lessonId);
    var count = Math.min(targetCount, pool.length);
    var questions = DS.rng.shuffle(DS.bank.draw(lessonId, count), r);

    var matchingGroup = selectMatchingGroup(lessonId, questions, r);
    var grouped = Object.create(null);
    matchingGroup.forEach(function (q) { grouped[q.prompt] = true; });
    var individual = questions.filter(function (q) { return !grouped[q.prompt]; })
      .slice(0, Math.max(0, count - matchingGroup.length));

    var usedPrompts = individual.map(function (q) { return q.prompt; })
      .concat(matchingGroup.map(function (q) { return q.prompt; }));

    var previous = null;
    var exercises = [];
    individual.forEach(function (question, index) {
      var models = applicableModels(question);
      var candidates = models.filter(function (m) { return m !== previous; });
      if (!candidates.length) candidates = models;
      var model = DS.rng.pick(candidates, r);
      previous = model;
      exercises.push(scrambleWordBank(
        buildBankExercise(lessonId, index + 1, question, model),
        r
      ));
    });

    if (matchingGroup.length) {
      var at = DS.rng.randInt(0, exercises.length, r);
      exercises.splice(at, 0, buildMatchingExercise(lessonId, matchingGroup, r));
    }

    return { exercises: exercises, usedPrompts: usedPrompts, matchingGroup: matchingGroup };
  }

  function createSession(lessonId, level, opts) {
    var options = opts || {};
    var r = options.rng || Math.random;
    var isUnlevelled = level === (content ? content.levels.noLevel : 0);
    var levelSpec = isUnlevelled ? DS.levels.unlevelled(lessonId) : DS.levels.spec(lessonId, level);
    var targetCount = levelSpec.questionCount > 0
      ? levelSpec.questionCount
      : DS.rng.randInt(15, 20, r);

    var generated = generateBankExercises(lessonId, targetCount, r);
    var isExam = levelSpec.mode === 'EXAM';
    var material = isExam ? null : materialFor(lessonId);

    return {
      lessonId: lessonId,
      level: level,
      isExam: isExam,
      freeMode: !!options.freeMode,
      material: material,
      exercises: generated.exercises,
      usedPrompts: generated.usedPrompts,
      questionCount: generated.exercises.length,
      totalPoints: totalPoints(generated.exercises)
    };
  }

  function createLevelSession(lessonId, level, opts) {
    return createSession(lessonId, level, opts);
  }

  function createUnlevelledSession(lessonId, opts) {
    var options = Object.assign({}, opts);
    return createSession(lessonId, content.levels.noLevel, options);
  }

  /**
   * The seven hand-written tutorial questions, in fixed order. Free mode keeps
   * every heart, tutorial mode keeps XP at zero, and the app never records a
   * result for this session.
   */
  function createTutorialSession() {
    var tutorial = content.tutorial;
    var lessons = tutorial ? tutorial.lessons : [];
    var exercises = lessons.map(function (lesson) {
      var pairs = (lesson.matchingPairs || []).map(function (pair) {
        return { question: pair[0], answer: pair[1] };
      });
      return {
        id: lesson.id,
        lessonId: lesson.lessonId,
        type: lesson.type,
        instruction: lesson.instruction,
        question: lesson.question,
        options: (lesson.options || []).slice(),
        correctAnswer: lesson.answer,
        matchingPairs: pairs.length ? pairs : null,
        explanation: lesson.explanation,
        hints: lesson.hint ? [lesson.hint] : [],
        cloze: lesson.cloze || null
      };
    });
    return {
      lessonId: tutorial ? tutorial.lessonId : 'tutorial',
      level: 0,
      isExam: false,
      freeMode: true,
      tutorial: true,
      material: null,
      exercises: exercises,
      usedPrompts: [],
      questionCount: exercises.length,
      totalPoints: totalPoints(exercises)
    };
  }

  var defaultInstructions = {
    multiple_choice: 'Wähle die richtige Antwort',
    fill_blank: 'Fülle die Lücke aus',
    word_order: 'Bring die Wörter in die richtige Reihenfolge',
    sentence_construction: 'Setze den Satz aus den Bausteinen zusammen',
    fill_blank_text: 'Tippe die richtige Antwort in die Lücke',
    speech: 'Sprich diesen Satz laut nach',
    cloze_paragraph: 'Ergänze den Text'
  };

  function instructionFor(exercise) {
    return exercise.instruction || defaultInstructions[exercise.type] || 'Wähle die richtige Antwort';
  }

  DS.session = {
    init: init,
    materialFor: materialFor,
    answerSlots: answerSlots,
    totalPoints: totalPoints,
    isMatchable: isMatchable,
    orderSentence: orderSentence,
    applicableModels: applicableModels,
    generateBankExercises: generateBankExercises,
    createLevelSession: createLevelSession,
    createUnlevelledSession: createUnlevelledSession,
    createTutorialSession: createTutorialSession,
    instructionFor: instructionFor
  };
})(window.DS = window.DS || {});
