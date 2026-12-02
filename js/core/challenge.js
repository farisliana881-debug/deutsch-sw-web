/* Deutsch.SW web — Problemlösen challenge builder.
 * Mirrors data/challenge/ChallengeBuilder.kt and ChallengeStore.record.
 */
(function (DS) {
  'use strict';

  var WHITESPACE = /\s+/g;
  var CLOZE_MARKER = /- Lücke \d+$/;

  function wordCount(text) {
    var trimmed = String(text == null ? '' : text).trim();
    return trimmed ? trimmed.split(WHITESPACE).filter(Boolean).length : 0;
  }

  function key(text) {
    return DS.text.normalize(text);
  }

  function isRepairable(mistake) {
    if (!mistake) return false;
    if (CLOZE_MARKER.test(mistake.question || '')) return false;
    if ((mistake.question || '').indexOf('___') < 0) return false;
    if (!(mistake.question || '').trim() || !(mistake.correctAnswer || '').trim()) return false;
    if (mistake.correctAnswer.length > 32) return false;
    return wordCount(mistake.correctAnswer) <= 4;
  }

  function isShortGap(question) {
    if (question.kind === 'NO_BLANK') return false;
    if (question.prompt.indexOf('___') < 0) return false;
    if (question.prompt.split('___').length !== 2) return false;
    if (question.prompt.length > 100) return false;
    if (!question.answer.trim() || question.answer.length > 32) return false;
    return wordCount(question.answer) <= 4;
  }

  function redemptionTask(mistake) {
    return {
      kind: 'REPAIR',
      instruction: 'Repariere deinen Fehler: Tippe die richtige Form.',
      prompt: mistake.question,
      answer: mistake.correctAnswer,
      wrongForm: null,
      explanation: (mistake.explanation || '').trim() || ('Richtige Form: ' + mistake.correctAnswer),
      sourceKey: key(mistake.question)
    };
  }

  function transferTask(bank, usedPrompts, claimed, relaxUnseen, rng) {
    var available = bank.filter(function (q) {
      return isShortGap(q) && !claimed[key(q.prompt)];
    });
    var unseen = available.filter(function (q) { return !usedPrompts[q.prompt]; });
    var pool;
    if (unseen.length) pool = unseen;
    else if (relaxUnseen) pool = available;
    else pool = [];
    if (!pool.length) return null;

    var question = pool[DS.rng.randInt(0, pool.length - 1, rng)];
    claimed[key(question.prompt)] = true;
    return {
      kind: 'TRANSFER',
      instruction: 'Wende die Regel auf einen neuen Satz an.',
      prompt: question.prompt,
      answer: question.answer,
      wrongForm: null,
      explanation: 'Richtige Form: ' + question.answer,
      sourceKey: key(question.prompt)
    };
  }

  function wrongFormFor(question, bank, rng) {
    var answer = question.answer.trim();

    for (var i = 0; i < (question.choices || []).length; i++) {
      var choice = question.choices[i];
      if (!DS.text.matches(choice, answer)) return choice.trim();
    }

    var shape = wordCount(answer);
    var candidates = bank.map(function (q) { return q.answer.trim(); })
      .filter(function (candidate) {
        return candidate && wordCount(candidate) === shape && !DS.text.matches(candidate, answer);
      });
    if (candidates.length) return DS.rng.shuffle(candidates, rng)[0];

    var mutated = answer.slice(0, -1) +
      (answer.charAt(answer.length - 1).toLowerCase() === 'e' ? 'n' : 'e');
    return DS.text.matches(mutated, answer) ? null : mutated;
  }

  function errorHuntTask(bank, claimed, rng) {
    var pool = bank.filter(function (q) {
      return isShortGap(q) && !claimed[key(q.prompt)];
    });
    if (!pool.length) return null;

    var question = pool[DS.rng.randInt(0, pool.length - 1, rng)];
    var wrong = wrongFormFor(question, bank, rng);
    if (!wrong) return null;
    claimed[key(question.prompt)] = true;
    return {
      kind: 'ERROR_HUNT',
      instruction: 'Finde den Fehler und tippe die richtige Form.',
      prompt: question.prompt.replace('___', wrong),
      answer: question.answer,
      wrongForm: wrong,
      explanation: 'Falsch: ' + wrong + ' - richtig: ' + question.answer,
      sourceKey: key(question.prompt.replace('___', wrong))
    };
  }

  function build(lessonId, seed, rng) {
    var r = rng || Math.random;
    var bank = DS.bank.questionsFor(lessonId);
    if (!bank.length) return null;

    var mistakes = (seed && seed.mistakes) || [];
    var usedPrompts = Object.create(null);
    ((seed && seed.usedPrompts) || []).forEach(function (prompt) { usedPrompts[prompt] = true; });

    var claimed = Object.create(null);
    var tasks = [];

    var repairable = mistakes.filter(isRepairable);
    var shuffledMistakes = DS.rng.shuffle(repairable, r);
    for (var i = 0; i < shuffledMistakes.length; i++) {
      var mistake = shuffledMistakes[i];
      if (!claimed[key(mistake.question)]) {
        claimed[key(mistake.question)] = true;
        tasks.push(redemptionTask(mistake));
        break;
      }
    }

    var transfer = transferTask(bank, usedPrompts, claimed, false, r);
    if (transfer) tasks.push(transfer);

    var hunt = errorHuntTask(bank, claimed, r);
    if (hunt) tasks.push(hunt);

    while (tasks.length < 3) {
      var relaxed = transferTask(bank, usedPrompts, claimed, true, r);
      if (!relaxed) break;
      tasks.push(relaxed);
    }

    if (!tasks.length) return null;
    return {
      lessonId: lessonId,
      tasks: tasks,
      maxPoints: tasks.length * DS.scoring.POINTS_PER_SLOT
    };
  }

  DS.challenge = {
    build: build,
    isRepairable: isRepairable,
    record: function (lessonId, points, maxPoints) {
      return DS.store.recordChallenge(lessonId, points, maxPoints);
    }
  };
})(window.DS = window.DS || {});
