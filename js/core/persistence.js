/* Deutsch.SW web — local guest progress, settings and challenge badges.
 * Mirrors ProgressRepository.recordLessonResult, LocalProgressStore and
 * ChallengeStore. All storage access is guarded: sandboxed Artifact frames and
 * file:// pages may block localStorage, in which case an in-memory copy is used.
 */
(function (DS) {
  'use strict';

  var PREFIX = 'deutschsw.web.v1.';
  var memory = Object.create(null);
  var persistent = null;

  function storageAvailable() {
    if (persistent != null) return persistent;
    try {
      var key = PREFIX + '__probe__';
      window.localStorage.setItem(key, '1');
      window.localStorage.removeItem(key);
      persistent = true;
    } catch (_) {
      persistent = false;
    }
    return persistent;
  }

  function rawGet(key) {
    if (storageAvailable()) {
      try { return window.localStorage.getItem(PREFIX + key); } catch (_) { /* fall through */ }
    }
    return memory[key] == null ? null : memory[key];
  }

  function rawSet(key, value) {
    memory[key] = value;
    if (storageAvailable()) {
      try { window.localStorage.setItem(PREFIX + key, value); } catch (_) { /* memory only */ }
    }
  }

  function rawRemove(key) {
    delete memory[key];
    if (storageAvailable()) {
      try { window.localStorage.removeItem(PREFIX + key); } catch (_) { /* memory only */ }
    }
  }

  function load(key, fallback) {
    var raw = rawGet(key);
    if (raw == null) return fallback;
    try {
      var parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch (_) {
      return fallback;
    }
  }

  function save(key, value) {
    try { rawSet(key, JSON.stringify(value)); } catch (_) { /* ignore */ }
  }

  function isPersistent() {
    return storageAvailable();
  }

  // ------------------------------------------------------------- progress ---
  function emptyProgress() {
    return {
      userId: 'guest',
      lessonId: '',
      username: '',
      group: '',
      year: '',
      selectedTitle: '',
      unlockedTitles: [],
      lessonsCompleted: 0,
      exercisesCompleted: 0,
      correctAnswers: 0,
      totalAttemptedExercises: 0,
      overallAccuracy: 0,
      streak: 0,
      xp: 0,
      lastAccessedDate: 0,
      lastLessonEvaluation: null,
      ladders: {}
    };
  }

  function number(value, fallback) {
    return typeof value === 'number' && isFinite(value) ? value : fallback;
  }

  function sanitizeLadder(value) {
    var ladder = { points: 0, cleared: [], bestPercent: {} };
    if (!value || typeof value !== 'object') return ladder;
    ladder.points = number(value.points, 0);
    if (Array.isArray(value.cleared)) {
      ladder.cleared = value.cleared.map(Number).filter(function (n) {
        return isFinite(n) && n > 0;
      });
    }
    if (value.bestPercent && typeof value.bestPercent === 'object') {
      Object.keys(value.bestPercent).forEach(function (key) {
        var level = Number(key);
        var percent = Number(value.bestPercent[key]);
        if (isFinite(level) && isFinite(percent)) ladder.bestPercent[String(level)] = percent;
      });
    }
    return ladder;
  }

  function sanitizeProgress(value) {
    if (!value || typeof value !== 'object') return emptyProgress();
    var p = emptyProgress();
    p.userId = typeof value.userId === 'string' ? value.userId : 'guest';
    p.username = typeof value.username === 'string' ? value.username : '';
    p.group = typeof value.group === 'string' ? value.group : '';
    p.year = typeof value.year === 'string' ? value.year : '';
    p.selectedTitle = typeof value.selectedTitle === 'string' ? value.selectedTitle : '';
    p.unlockedTitles = Array.isArray(value.unlockedTitles)
      ? value.unlockedTitles.filter(function (t) { return typeof t === 'string'; })
      : [];
    p.lessonsCompleted = number(value.lessonsCompleted, 0);
    p.exercisesCompleted = number(value.exercisesCompleted, 0);
    p.correctAnswers = number(value.correctAnswers, 0);
    p.totalAttemptedExercises = number(value.totalAttemptedExercises, 0);
    p.overallAccuracy = number(value.overallAccuracy, 0);
    p.streak = number(value.streak, 0);
    p.xp = number(value.xp, 0);
    p.lastAccessedDate = number(value.lastAccessedDate, 0);
    p.lastLessonEvaluation = value.lastLessonEvaluation && typeof value.lastLessonEvaluation === 'object'
      ? value.lastLessonEvaluation
      : null;
    if (value.ladders && typeof value.ladders === 'object') {
      Object.keys(value.ladders).forEach(function (lessonId) {
        p.ladders[lessonId] = sanitizeLadder(value.ladders[lessonId]);
      });
    }
    return p;
  }

  function ladderFor(progress, lessonId) {
    if (!progress || !progress.ladders || !progress.ladders[lessonId]) return DS.levels.emptyLadder();
    var stored = progress.ladders[lessonId];
    return {
      points: number(stored.points, 0),
      cleared: Array.isArray(stored.cleared) ? stored.cleared.slice() : [],
      bestPercent: Object.assign({}, stored.bestPercent || {})
    };
  }

  function withResult(ladder, level, earnedPoints, percentage) {
    if (level <= 0) return ladder;
    var cleared = ladder.cleared.slice();
    if (cleared.indexOf(level) < 0) cleared.push(level);
    var bestPercent = Object.assign({}, ladder.bestPercent);
    bestPercent[String(level)] = Math.max(
      bestPercent[String(level)] == null ? 0 : bestPercent[String(level)],
      percentage
    );
    return {
      points: ladder.points + earnedPoints,
      cleared: cleared,
      bestPercent: bestPercent
    };
  }

  function applyLessonResult(current, lessonId, lessonTitle, earnedPoints, maxPoints) {
    var accuracy = maxPoints > 0 ? (earnedPoints / maxPoints) * 100 : 0;
    var grade;
    if (accuracy >= 85) grade = 'Ausgezeichnet!';
    else if (accuracy >= 60) grade = 'Gut gemacht!';
    else grade = 'Weiter so!';

    var exercisesCompleted = current.exercisesCompleted + earnedPoints;
    var attempted = current.totalAttemptedExercises + maxPoints;
    var now = Date.now();
    var updated = Object.assign({}, current);
    updated.lessonsCompleted = current.lessonsCompleted + 1;
    updated.exercisesCompleted = exercisesCompleted;
    updated.totalAttemptedExercises = attempted;
    updated.overallAccuracy = attempted > 0 ? (exercisesCompleted / attempted) * 100 : 0;
    updated.xp = current.xp + earnedPoints * DS.scoring.XP_PER_POINT;
    updated.streak = current.streak === 0 ? 1 : current.streak;
    updated.lastAccessedDate = now;
    updated.lastLessonEvaluation = {
      lessonId: lessonId,
      lessonTitle: lessonTitle,
      accuracyPercentage: accuracy,
      correctAnswers: earnedPoints,
      totalExercises: maxPoints,
      xpEarned: earnedPoints * DS.scoring.XP_PER_POINT,
      grade: grade,
      timestamp: now
    };
    return updated;
  }

  // ----------------------------------------------------------------- store ---
  var progress = emptyProgress();
  var settings = { freeMode: false };
  var challenges = {};
  var tutorial = { promptSeen: false };

  function init() {
    progress = sanitizeProgress(load('progress', null));
    var storedSettings = load('settings', null);
    settings = { freeMode: !!(storedSettings && storedSettings.freeMode) };
    var storedChallenges = load('challenges', null);
    challenges = storedChallenges && typeof storedChallenges === 'object' ? storedChallenges : {};
    var storedTutorial = load('tutorial', null);
    tutorial = { promptSeen: !!(storedTutorial && storedTutorial.promptSeen) };
  }

  function persistProgress() {
    save('progress', progress);
  }

  function persistSettings() {
    save('settings', settings);
  }

  function persistChallenges() {
    save('challenges', challenges);
  }

  function getProgress() { return progress; }
  function getSettings() { return settings; }
  function isFreeMode() { return !!settings.freeMode; }

  function setFreeMode(free) {
    settings.freeMode = !!free;
    persistSettings();
  }

  function recordLessonResult(lessonId, lessonTitle, earnedPoints, maxPoints, level) {
    var levelValue = level == null ? 0 : level;
    var updated = applyLessonResult(progress, lessonId, lessonTitle, earnedPoints, maxPoints);
    if (levelValue > 0) {
      var percentage = maxPoints > 0 ? Math.trunc((earnedPoints * 100) / maxPoints) : 0;
      var ladder = ladderFor(updated, lessonId);
      updated.ladders = Object.assign({}, updated.ladders);
      updated.ladders[lessonId] = withResult(ladder, levelValue, earnedPoints, percentage);
    }
    progress = updated;
    persistProgress();
    return updated;
  }

  function awardBonusXp(xp) {
    if (!xp || xp <= 0) return progress;
    progress = Object.assign({}, progress, { xp: progress.xp + xp });
    persistProgress();
    return progress;
  }

  function updateProfile(username, selectedTitle, group, year) {
    var updated = Object.assign({}, progress, {
      username: username || '',
      selectedTitle: selectedTitle || ''
    });
    if (group !== undefined) updated.group = group || '';
    if (year !== undefined) updated.year = year || '';
    progress = updated;
    persistProgress();
    return progress;
  }

  function challengeRecord(lessonId) {
    return challenges[lessonId] || null;
  }

  function recordChallenge(lessonId, points, maxPoints) {
    var old = challenges[lessonId] || null;
    var better = !old ||
      points * Math.max(old.bestMaxPoints, 1) > old.bestPoints * Math.max(maxPoints, 1);
    var updated = {
      completed: true,
      bestPoints: better ? points : old.bestPoints,
      bestMaxPoints: better ? maxPoints : old.bestMaxPoints,
      attempts: (old ? old.attempts : 0) + 1
    };
    challenges = Object.assign({}, challenges);
    challenges[lessonId] = updated;
    persistChallenges();

    var previous = old ? old.bestPoints : 0;
    var delta = better ? Math.max(points - previous, 0) : 0;
    return {
      record: updated,
      previousBestPoints: previous,
      xpAward: delta * DS.scoring.XP_PER_POINT
    };
  }

  function tutorialPromptSeen() {
    return !!tutorial.promptSeen;
  }

  function markTutorialPromptSeen() {
    tutorial = { promptSeen: true };
    save('tutorial', tutorial);
  }

  function resetAll() {
    rawRemove('progress');
    rawRemove('settings');
    rawRemove('challenges');
    rawRemove('tutorial');
    progress = emptyProgress();
    settings = { freeMode: false };
    challenges = {};
    tutorial = { promptSeen: false };
  }

  DS.storage = {
    load: load,
    save: save,
    remove: rawRemove,
    isPersistent: isPersistent
  };

  DS.progress = {
    empty: emptyProgress,
    applyLessonResult: applyLessonResult,
    withResult: withResult,
    ladderFor: ladderFor,
    recordLessonResult: recordLessonResult
  };

  DS.store = {
    init: init,
    progress: getProgress,
    settings: getSettings,
    isFreeMode: isFreeMode,
    setFreeMode: setFreeMode,
    recordLessonResult: recordLessonResult,
    awardBonusXp: awardBonusXp,
    updateProfile: updateProfile,
    challengeRecord: challengeRecord,
    recordChallenge: recordChallenge,
    tutorialPromptSeen: tutorialPromptSeen,
    markTutorialPromptSeen: markTutorialPromptSeen,
    resetAll: resetAll,
    isPersistent: isPersistent
  };
})(window.DS = window.DS || {});
