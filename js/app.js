/* Deutsch.SW web — boot, session context, result handoff and routing. */
(function (DS) {
  'use strict';

  var screenRoot;
  var navRoot;
  var currentRoute = null;

  var sessionCtx = null;
  var lastResultData = null;
  var challengeCtx = null;
  var tutorialDone = false;
  var challengeSeeds = {};
  var memoryTransient = {};

  var RESULT_KEY = 'deutschsw.web.v1.lastResult';
  var SEEDS_KEY = 'deutschsw.web.v1.challengeSeeds';

  function ssGet(key) {
    try {
      var value = window.sessionStorage.getItem(key);
      return value == null ? (memoryTransient[key] || null) : value;
    } catch (_) {
      return memoryTransient[key] || null;
    }
  }

  function ssSet(key, value) {
    memoryTransient[key] = value;
    try { window.sessionStorage.setItem(key, value); } catch (_) { /* memory only */ }
  }

  function ssRemove(key) {
    delete memoryTransient[key];
    try { window.sessionStorage.removeItem(key); } catch (_) { /* memory only */ }
  }

  function restoreTransient() {
    var resultRaw = ssGet(RESULT_KEY);
    if (resultRaw) {
      try { lastResultData = JSON.parse(resultRaw); } catch (_) { lastResultData = null; }
    }
    var seedsRaw = ssGet(SEEDS_KEY);
    if (seedsRaw) {
      try {
        var parsed = JSON.parse(seedsRaw);
        if (parsed && typeof parsed === 'object') challengeSeeds = parsed;
      } catch (_) { challengeSeeds = {}; }
    }
  }

  function saveResult() {
    if (lastResultData) ssSet(RESULT_KEY, JSON.stringify(lastResultData));
    else ssRemove(RESULT_KEY);
  }

  function saveSeeds() {
    ssSet(SEEDS_KEY, JSON.stringify(challengeSeeds));
  }

  function rememberSeed(seedId, seed) {
    challengeSeeds[seedId] = seed;
    saveSeeds();
  }

  function lessonTitle(lessonId) {
    for (var i = 0; i < DS.content.lessons.length; i++) {
      if (DS.content.lessons[i].lessonId === lessonId) return DS.content.lessons[i].title;
    }
    return 'Grammatik-Lektion';
  }

  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'seed-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function newSession(lessonId, level) {
    var created = DS.session.createLevelSession(lessonId, level, {
      freeMode: DS.store.isFreeMode()
    });
    if (!created.exercises.length) return null;
    return { session: created, state: DS.exercise.createState(created), saved: false };
  }

  function startExercise(lessonId, level) {
    if (!lessonId) { DS.router.go('#/lessons'); return; }
    var numericLevel = Number(level) || 0;
    var created = newSession(lessonId, numericLevel);
    if (!created) {
      DS.ui.toast('Für diese Lektion sind keine Fragen vorhanden.');
      DS.router.go('#/lessons');
      return;
    }
    sessionCtx = created;
    DS.router.go('#/exercise?lesson=' + encodeURIComponent(lessonId) + '&level=' + numericLevel, true);
  }

  function finishExercise() {
    if (!sessionCtx || sessionCtx.saved) return;
    sessionCtx.saved = true;

    var session = sessionCtx.session;
    var state = sessionCtx.state;
    if (DS.sync) DS.sync.clearLiveSession();

    // The tutorial is not a lesson: it never writes progress or opens Results.
    if (session.tutorial) {
      if (DS.sync) DS.sync.markTutorialCompleted();
      sessionCtx = null;
      tutorialDone = true;
      DS.router.go('#/tutorial', true);
      return;
    }

    var earned = state.earnedPoints;
    var max = session.totalPoints;
    var title = lessonTitle(session.lessonId);

    DS.store.recordLessonResult(session.lessonId, title, earned, max, session.level);
    if (DS.sync) {
      DS.sync.lessonCompleted({
        lessonId: session.lessonId,
        lessonTitle: title,
        level: session.level,
        isExam: session.isExam,
        earned: earned,
        max: max,
        xp: earned * DS.scoring.XP_PER_POINT
      });
    }

    var seedId = uuid();
    rememberSeed(seedId, {
      lessonId: session.lessonId,
      mistakes: state.wrongAnswers.slice(),
      usedPrompts: session.usedPrompts.slice()
    });

    lastResultData = {
      lessonId: session.lessonId,
      lessonTitle: title,
      earnedPoints: earned,
      maxPoints: max,
      level: session.level,
      isExam: session.isExam,
      wrongAnswers: state.wrongAnswers.slice(),
      rule: session.material,
      challengeAvailable: DS.bank.questionsFor(session.lessonId).length > 0,
      challengeSeedId: seedId,
      usedPrompts: session.usedPrompts.slice()
    };
    saveResult();
    sessionCtx = null;
    DS.router.go('#/results', true);
  }

  function quitExercise() {
    var wasTutorial = !!(sessionCtx && sessionCtx.session.tutorial);
    if (DS.sync) DS.sync.clearLiveSession();
    sessionCtx = null;
    if (wasTutorial) {
      tutorialDone = false;
      DS.router.go('#/home');
    } else {
      DS.router.go('#/lessons');
    }
  }

  function startTutorialPractice() {
    var created = DS.session.createTutorialSession();
    if (!created.exercises.length) {
      DS.ui.toast('Tutorial-Inhalt nicht gefunden.');
      DS.router.go('#/home');
      return;
    }
    sessionCtx = { session: created, state: DS.exercise.createState(created), saved: false };
    tutorialDone = false;
    DS.router.go('#/tutorial', true);
  }

  function exitTutorial() {
    sessionCtx = null;
    tutorialDone = false;
    DS.router.go('#/home', true);
  }

  function buildChallenge(lessonId, seedId) {
    var seed = challengeSeeds[seedId];
    if (!seed || seed.lessonId !== lessonId) {
      seed = { lessonId: lessonId, mistakes: [], usedPrompts: [] };
    }
    var rng = DS.rng.mulberry32(DS.rng.hashString(seedId || lessonId));
    var challenge = DS.challenge.build(lessonId, seed, rng);
    var record = DS.store.challengeRecord(lessonId);

    if (!challenge || !challenge.tasks.length) {
      challengeCtx = {
        lessonId: lessonId,
        seedId: seedId,
        challenge: null,
        state: {
          lessonId: lessonId,
          seedId: seedId,
          tasks: [],
          index: 0,
          typedAnswer: '',
          gradedPoints: null,
          gradedState: 'IDLE',
          points: 0,
          maxPoints: 0,
          finished: false,
          recording: false,
          unavailable: true,
          bestPoints: record ? record.bestPoints : 0,
          bestMaxPoints: record ? record.bestMaxPoints : 0,
          xpAwarded: 0
        }
      };
      return;
    }

    challengeCtx = {
      lessonId: lessonId,
      seedId: seedId,
      challenge: challenge,
      state: {
        lessonId: lessonId,
        seedId: seedId,
        tasks: challenge.tasks,
        index: 0,
        typedAnswer: '',
        gradedPoints: null,
        gradedState: 'IDLE',
        points: 0,
        maxPoints: challenge.maxPoints,
        finished: false,
        recording: false,
        unavailable: false,
        bestPoints: record ? record.bestPoints : 0,
        bestMaxPoints: record ? record.bestMaxPoints : 0,
        xpAwarded: 0
      }
    };
  }

  function startChallengeFromLesson(lessonId) {
    var seedId = uuid();
    rememberSeed(seedId, { lessonId: lessonId, mistakes: [], usedPrompts: [] });
    challengeCtx = null;
    DS.router.go('#/challenge?lesson=' + encodeURIComponent(lessonId) + '&seed=' + encodeURIComponent(seedId), true);
  }

  function startChallengeFromResults() {
    var result = lastResultData;
    if (!result) return;
    var seedId = result.challengeSeedId || uuid();
    rememberSeed(seedId, {
      lessonId: result.lessonId,
      mistakes: result.wrongAnswers || [],
      usedPrompts: result.usedPrompts || []
    });
    challengeCtx = null;
    DS.router.go('#/challenge?lesson=' + encodeURIComponent(result.lessonId) +
      '&seed=' + encodeURIComponent(seedId), true);
  }

  function restartChallenge() {
    if (!challengeCtx) return;
    buildChallenge(challengeCtx.lessonId, challengeCtx.seedId);
    rerender();
  }

  function closeChallenge() {
    var lessonId = challengeCtx ? challengeCtx.lessonId : null;
    challengeCtx = null;
    if (lastResultData && lastResultData.lessonId === lessonId) {
      DS.router.go('#/results', true);
    } else {
      DS.router.go('#/lessons');
    }
  }

  function clearSessionContext() {
    if (DS.sync && sessionCtx) DS.sync.clearLiveSession();
    sessionCtx = null;
    lastResultData = null;
    challengeCtx = null;
    tutorialDone = false;
    saveResult();
  }

  function activeTab(name) {
    return name === 'profile' ? 'options' : name;
  }

  function renderNav(route) {
    if (!navRoot) return;
    if (DS.router.hidesNav(route.name)) {
      navRoot.style.display = 'none';
      navRoot.innerHTML = '';
      return;
    }
    navRoot.style.display = 'flex';
    navRoot.innerHTML = DS.ui.bottomNav(activeTab(route.name));
    DS.ui.$$('[data-nav]', navRoot).forEach(function (button) {
      button.addEventListener('click', function () {
        var target = button.getAttribute('data-nav');
        DS.router.go('#/' + target);
      });
    });
  }

  function renderCurrent(route, resetScroll) {
    var screen = DS.screens[route.name];
    if (!screen) {
      DS.router.go('#/home', true);
      return;
    }
    renderNav(route);
    try {
      screen.render(screenRoot, route.params || {});
    } catch (error) {
      if (window.console && console.error) console.error(error);
      screenRoot.innerHTML = '<div class="screen-pad"><div class="card card--pad">' +
        '<b>Die Ansicht konnte nicht geladen werden.</b>' +
        '<p class="muted">' + DS.ui.esc(error && error.message ? error.message : 'Unbekannter Fehler') + '</p>' +
        '</div></div>';
    }
    if (resetScroll) screenRoot.scrollTop = 0;
  }

  function handleRoute(route) {
    var previous = currentRoute ? currentRoute.name : null;
    if (previous === 'exercise' && route.name !== 'exercise') {
      if (DS.sync) DS.sync.clearLiveSession();
      if (DS.screens.exercise.cleanup) DS.screens.exercise.cleanup();
    }

    if (!DS.router.hasRoute(route.name)) {
      try { window.history.replaceState(null, '', '#/home'); } catch (_) { /* ignore */ }
      route = { name: 'home', params: {}, path: '/home' };
    }

    if (route.name === 'exercise') {
      var lessonId = route.params.lesson;
      var level = Number(route.params.level || 0);
      if (!lessonId) { DS.router.go('#/lessons'); return; }
      if (!sessionCtx || sessionCtx.session.lessonId !== lessonId || sessionCtx.session.level !== level) {
        var created = newSession(lessonId, level);
        if (!created) {
          DS.ui.toast('Für diese Lektion sind keine Fragen vorhanden.');
          DS.router.go('#/lessons');
          return;
        }
        sessionCtx = created;
      }
    }

    if (route.name === 'results' && !lastResultData) {
      DS.router.go('#/lessons');
      return;
    }

    if (route.name === 'tutorial' && !tutorialDone) {
      if (!sessionCtx || !sessionCtx.session.tutorial) {
        var tutorialSession = DS.session.createTutorialSession();
        if (!tutorialSession.exercises.length) {
          DS.ui.toast('Tutorial-Inhalt nicht gefunden.');
          DS.router.go('#/home');
          return;
        }
        sessionCtx = {
          session: tutorialSession,
          state: DS.exercise.createState(tutorialSession),
          saved: false
        };
      }
    }

    if (route.name === 'challenge') {
      var challengeLesson = route.params.lesson;
      var seedId = route.params.seed || '';
      if (!challengeLesson) { DS.router.go('#/lessons'); return; }
      if (!challengeCtx || challengeCtx.lessonId !== challengeLesson || challengeCtx.seedId !== seedId) {
        buildChallenge(challengeLesson, seedId);
      }
    }

    currentRoute = route;
    renderCurrent(route, true);
  }

  function rerender() {
    if (currentRoute) renderCurrent(currentRoute, false);
  }

  function boot() {
    screenRoot = document.getElementById('screen');
    navRoot = document.getElementById('bottom-nav');

    if (!window.DS.CONTENT) {
      screenRoot.innerHTML = '<div class="screen-pad"><div class="card card--pad">' +
        '<b>Inhalt nicht gefunden.</b><p class="muted">Bitte die Web-Dateien vollständig laden.</p></div></div>';
      return;
    }

    DS.content = window.DS.CONTENT;
    DS.bank.init(DS.content);
    DS.session.init(DS.content);
    DS.store.init();
    restoreTransient();

    window.addEventListener('ds-sync-status', function () {
      if (currentRoute && (currentRoute.name === 'home' || currentRoute.name === 'options')) {
        rerender();
      }
    });
    if (DS.sync) DS.sync.init();

    DS.router.start(handleRoute);
  }

  DS.app = {
    startExercise: startExercise,
    finishExercise: finishExercise,
    quitExercise: quitExercise,
    startTutorialPractice: startTutorialPractice,
    exitTutorial: exitTutorial,
    isTutorialDone: function () { return tutorialDone; },
    resetTutorialDone: function () { tutorialDone = false; },
    startChallengeFromLesson: startChallengeFromLesson,
    startChallengeFromResults: startChallengeFromResults,
    restartChallenge: restartChallenge,
    closeChallenge: closeChallenge,
    clearSessionContext: clearSessionContext,
    getSession: function () { return sessionCtx ? sessionCtx.session : null; },
    getState: function () { return sessionCtx ? sessionCtx.state : null; },
    getChallengeState: function () { return challengeCtx; },
    lastResult: function () { return lastResultData; },
    lessonTitle: lessonTitle,
    rerender: rerender
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.DS = window.DS || {});
