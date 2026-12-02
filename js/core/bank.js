/* Deutsch.SW web — lesson bank and ladder rules.
 * Mirrors: data/content/LessonBank.kt, data/content/LessonLevels.kt.
 */
(function (DS) {
  'use strict';

  var content = null;
  var byLesson = {};
  var bags = {};

  function init(appContent) {
    content = appContent;
    byLesson = {};
    bags = {};
    Object.keys(content.bank || {}).forEach(function (lessonId) {
      var seen = Object.create(null);
      var unique = [];
      (content.bank[lessonId] || []).forEach(function (q) {
        if (!seen[q.prompt]) {
          seen[q.prompt] = true;
          unique.push(q);
        }
      });
      byLesson[lessonId] = unique;
    });
  }

  function questionsFor(lessonId) {
    return byLesson[lessonId] || [];
  }

  // Same shuffle bag as LessonBank.draw: one call never repeats a prompt,
  // refilling mid-draw if the bag runs out.
  function draw(lessonId, count) {
    var all = questionsFor(lessonId);
    if (!all.length || count <= 0) return [];
    var wanted = Math.min(count, all.length);
    var bag = bags[lessonId];
    if (!bag) {
      bag = DS.rng.shuffle(all);
      bags[lessonId] = bag;
    }
    var drawn = [];
    var seen = Object.create(null);
    while (drawn.length < wanted) {
      if (!bag.length) bag = bags[lessonId] = DS.rng.shuffle(all);
      var next = bag.pop();
      if (!seen[next.prompt]) {
        seen[next.prompt] = true;
        drawn.push(next);
      }
    }
    return drawn;
  }

  function resetBags() {
    bags = {};
  }

  // ---------------------------------------------------------------- levels ---
  function levelSpecs(lessonId) {
    return content.levels.levelSpecs[lessonId] || [];
  }

  function forLesson(lessonId) {
    return levelSpecs(lessonId);
  }

  function spec(lessonId, level) {
    var specs = levelSpecs(lessonId);
    for (var i = 0; i < specs.length; i++) {
      if (specs[i].level === level) return specs[i];
    }
    return specs.length ? specs[0] : unlevelled(lessonId);
  }

  function unlevelled(lessonId) {
    return {
      lessonId: lessonId,
      level: content.levels.noLevel,
      mode: 'PRACTICE',
      themeId: content.levels.mixedTheme,
      allowedTypes: content.levels.allTypes.slice(),
      hintsEnabled: true,
      questionCount: 0
    };
  }

  function emptyLadder() {
    return { points: 0, cleared: [], bestPercent: {} };
  }

  function isCleared(ladder, level) {
    return !!ladder && (ladder.cleared || []).indexOf(level) >= 0;
  }

  function threshold(level) {
    return content.levels.thresholds[String(level)] || 0;
  }

  function isUnlocked(level, ladder) {
    if (level <= 1) return true;
    return (ladder ? ladder.points : 0) >= threshold(level);
  }

  function averageBestPercent(ladder) {
    if (!ladder) return null;
    var sum = 0;
    for (var level = 1; level <= content.levels.practiceLevels; level++) {
      var best = ladder.bestPercent[String(level)];
      if (best == null) return null;
      sum += best;
    }
    return Math.trunc(sum / content.levels.practiceLevels);
  }

  function isExamUnlocked(ladder) {
    if (!ladder) return false;
    for (var level = 1; level <= content.levels.practiceLevels; level++) {
      if (!isCleared(ladder, level)) return false;
    }
    var avg = averageBestPercent(ladder);
    return avg != null && avg >= content.levels.examPassPercent;
  }

  function lessonIndex(lessonId) {
    return content.lessons.findIndex(function (l) { return l.lessonId === lessonId; });
  }

  function isLessonUnlocked(lessonId, ladders) {
    var index = lessonIndex(lessonId);
    if (index <= 0) return true;
    var previous = content.lessons[index - 1].lessonId;
    var ladder = ladders && ladders[previous];
    if (!ladder) return false;
    for (var level = 1; level <= content.levels.practiceLevels; level++) {
      if (!isCleared(ladder, level)) return false;
    }
    return true;
  }

  function previousLessonTitle(lessonId) {
    var index = lessonIndex(lessonId);
    return index <= 0 ? null : content.lessons[index - 1].title;
  }

  function nextLevel(ladder) {
    for (var level = 1; level <= content.levels.practiceLevels; level++) {
      if (!isCleared(ladder, level) && isUnlocked(level, ladder)) return level;
    }
    if (isExamUnlocked(ladder)) return content.levels.examLevel;
    for (var replay = content.levels.practiceLevels; replay >= 1; replay--) {
      if (isUnlocked(replay, ladder)) return replay;
    }
    return 1;
  }

  function ladderStatus(ladder) {
    if (isExamUnlocked(ladder)) return 'Prüfung freigeschaltet';

    var allCleared = true;
    for (var level = 1; level <= content.levels.practiceLevels; level++) {
      if (!isCleared(ladder, level)) { allCleared = false; break; }
    }
    if (allCleared) {
      var avg = averageBestPercent(ladder) || 0;
      return 'Schnitt ' + avg + '% - ' + content.levels.examPassPercent + '% für die Prüfung';
    }

    var nextLocked = null;
    for (var l = 2; l <= content.levels.practiceLevels; l++) {
      if (!isUnlocked(l, ladder)) { nextLocked = l; break; }
    }
    if (nextLocked == null) return 'Bereit für das nächste Level';

    var missing = threshold(nextLocked) - (ladder ? ladder.points : 0);
    var unit = missing === 1 ? 'Punkt' : 'Punkte';
    return 'Noch ' + missing + ' ' + unit + ' bis Level ' + nextLocked;
  }

  DS.bank = {
    init: init,
    questionsFor: questionsFor,
    draw: draw,
    resetBags: resetBags,
    byLesson: function () { return byLesson; }
  };

  DS.levels = {
    forLesson: forLesson,
    spec: spec,
    unlevelled: unlevelled,
    emptyLadder: emptyLadder,
    isCleared: isCleared,
    threshold: threshold,
    isUnlocked: isUnlocked,
    averageBestPercent: averageBestPercent,
    isExamUnlocked: isExamUnlocked,
    isLessonUnlocked: isLessonUnlocked,
    previousLessonTitle: previousLessonTitle,
    nextLevel: nextLevel,
    ladderStatus: ladderStatus
  };
})(window.DS = window.DS || {});
