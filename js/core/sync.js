/* Deutsch.SW web — optional Firebase sync for shared progress and usage stats.
 *
 * Uses anonymous Firebase Auth and Firestore REST directly, so the app keeps
 * its no-build-step structure. Data lives in the named database "kenwdsw":
 *   webUsers/{uid}     one progress snapshot per browser, plus active time
 *   webUsage/{eventId} append-only usage events
 *   webStats/global    aggregate counters for the Firebase console
 *   webGroups/{key}    per-group aggregate counters
 *
 * The app works fully offline/local if Firebase or the rules are unavailable.
 */
(function (DS) {
  'use strict';

  var CFG = DS.FIREBASE_CONFIG;
  var AUTH_KEY = 'deutschsw.web.v1.auth';
  var ACTIVE_KEY = 'deutschsw.web.v1.activeMs';
  var TUTORIAL_KEY = 'deutschsw.web.v1.tutorialCompleted';
  var HEARTBEAT_MS = 15000;

  var started = false;
  var ready = false;
  var disabled = false;
  var permissionDenied = false;
  var warned = false;
  var auth = null;
  var sessionId = null;
  var sessionMs = 0;
  var activeMs = 0;
  var pendingActiveMs = 0;
  var lastTick = 0;
  var heartbeatTimer = null;
  var flushChain = Promise.resolve();
  var pendingEvents = [];
  var lastError = '';
  var lastSyncAt = 0;
  var retryTimer = null;
  var retryAttempts = 0;
  var listenersBound = false;
  var peopleDenied = false;

  function lsGet(key) {
    try { return window.localStorage.getItem(key); } catch (_) { return null; }
  }

  function lsSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (_) { /* memory-less */ }
  }

  function lsRemove(key) {
    try { window.localStorage.removeItem(key); } catch (_) { /* memory-less */ }
  }

  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function log(message) {
    if (window.console && console.info) console.info('[Deutsch.SW sync] ' + message);
  }

  function notifyStatus() {
    try { window.dispatchEvent(new Event('ds-sync-status')); } catch (_) { /* no DOM event */ }
  }

  function warnOnce(message) {
    if (warned) return;
    warned = true;
    log(message);
  }

  function groupDisplay() {
    var progress = DS.store.progress();
    return (progress.group || '').trim() || 'Ohne Gruppe';
  }

  function groupKey() {
    var display = groupDisplay();
    var key = display.toLowerCase()
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48);
    return key || 'ohne_gruppe';
  }

  function formatDuration(seconds) {
    var total = Math.max(0, Math.floor(seconds || 0));
    var minutes = Math.floor(total / 60);
    var rest = total % 60;
    return minutes + ':' + String(rest).padStart(2, '0');
  }

  function safeKey(value) {
    return (value || '').toLowerCase()
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24) || 'gast';
  }

  function peopleKey() {
    var progress = DS.store.progress();
    var parts = [safeKey(progress.username), safeKey(progress.group)];
    if ((progress.year || '').trim()) parts.push(safeKey(progress.year));
    parts.push(auth ? auth.uid.slice(0, 6).toLowerCase() : 'unknown');
    return parts.join('_');
  }

  function peopleFields(extra) {
    var progress = DS.store.progress();
    var now = Date.now();
    var activeSeconds = Math.floor(activeMs / 1000);
    var sessionSeconds = Math.floor(sessionMs / 1000);
    var fields = {
      nickname: progress.username || '',
      group: progress.group || '',
      year: progress.year || '',
      groupKey: groupKey(),
      uid: auth ? auth.uid : '',
      xp: progress.xp || 0,
      lessonsCompleted: progress.lessonsCompleted || 0,
      exercisesCompleted: progress.exercisesCompleted || 0,
      overallAccuracy: progress.overallAccuracy || 0,
      streak: progress.streak || 0,
      totalActiveSeconds: activeSeconds,
      totalActiveTime: formatDuration(activeSeconds),
      sessionSeconds: sessionSeconds,
      sessionTime: formatDuration(sessionSeconds),
      tutorialCompleted: tutorialCompleted(),
      lastActiveAt: now,
      updatedAt: now
    };
    if (extra) Object.keys(extra).forEach(function (key) { fields[key] = extra[key]; });
    return fields;
  }

  function writePeople(extra) {
    if (!ready || !auth || peopleDenied) return Promise.resolve(null);
    var fields = peopleFields(extra);
    return patchQuiet('webPeople/' + encodeURIComponent(peopleKey()), fields, Object.keys(fields))
      .catch(function (error) {
        warnOnce('readable-name mirror failed: ' + error.message);
      });
  }

  function firestoreUrl(path) {
    return 'https://firestore.googleapis.com/v1/projects/' + CFG.projectId +
      '/databases/' + (CFG.databaseId || '(default)') + '/documents/' + path;
  }

  function identityUrl(path) {
    return 'https://identitytoolkit.googleapis.com/v1/' + path + '?key=' + CFG.apiKey;
  }

  function saveAuth() {
    if (!auth) return;
    lsSet(AUTH_KEY, JSON.stringify(auth));
  }

  function restoreAuth() {
    var raw = lsGet(AUTH_KEY);
    if (!raw) return;
    try {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.uid && parsed.refreshToken) {
        auth = {
          uid: parsed.uid,
          idToken: parsed.idToken || '',
          refreshToken: parsed.refreshToken,
          expiresAt: parsed.expiresAt || 0,
          firstSyncDone: !!parsed.firstSyncDone
        };
      }
    } catch (_) {
      auth = null;
    }
  }

  function authAfter(response, firstSyncDone) {
    auth = {
      uid: response.localId || response.user_id,
      idToken: response.idToken || response.id_token,
      refreshToken: response.refreshToken || response.refresh_token,
      expiresAt: Date.now() + Number(response.expiresIn || response.expires_in || 3600) * 1000 - 60000,
      firstSyncDone: !!firstSyncDone
    };
    saveAuth();
  }

  function signUp() {
    return window.fetch(identityUrl('accounts:signUp'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"returnSecureToken":true}'
    }).then(function (response) {
      if (!response.ok) throw new Error('anonymous auth failed (' + response.status + ')');
      return response.json();
    }).then(function (json) {
      authAfter(json, false);
    });
  }

  function refreshToken() {
    if (!auth || !auth.refreshToken) return Promise.reject(new Error('no refresh token'));
    var body = 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(auth.refreshToken);
    return window.fetch('https://securetoken.googleapis.com/v1/token?key=' + CFG.apiKey, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body
    }).then(function (response) {
      if (!response.ok) throw new Error('token refresh failed (' + response.status + ')');
      return response.json();
    }).then(function (json) {
      var firstSyncDone = !!(auth && auth.firstSyncDone);
      authAfter(json, firstSyncDone);
    });
  }

  function ensureAuth() {
    restoreAuth();
    if (auth && auth.idToken && auth.expiresAt > Date.now() + 10000) {
      return Promise.resolve();
    }
    if (auth && auth.refreshToken) {
      return refreshToken().catch(function () {
        auth = null;
        return signUp();
      });
    }
    return signUp();
  }

  function fsValue(value) {
    if (value === null || value === undefined) return { nullValue: null };
    if (typeof value === 'string') return { stringValue: value };
    if (typeof value === 'boolean') return { booleanValue: value };
    if (typeof value === 'number') {
      if (!isFinite(value)) return { nullValue: null };
      return Number.isInteger(value)
        ? { integerValue: String(value) }
        : { doubleValue: value };
    }
    if (Array.isArray(value)) {
      return { arrayValue: { values: value.map(fsValue) } };
    }
    if (typeof value === 'object') {
      var fields = {};
      Object.keys(value).forEach(function (key) {
        if (value[key] !== undefined) fields[key] = fsValue(value[key]);
      });
      return { mapValue: { fields: fields } };
    }
    return { nullValue: null };
  }

  function fsFields(object) {
    var fields = {};
    Object.keys(object).forEach(function (key) {
      if (object[key] !== undefined) fields[key] = fsValue(object[key]);
    });
    return fields;
  }

  function firestoreRequest(method, path, body, keepalive, quietForbidden) {
    if (!auth) return Promise.resolve(null);
    var options = {
      method: method,
      headers: { Authorization: 'Bearer ' + auth.idToken },
      keepalive: !!keepalive
    };
    if (body) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }

    function send() {
      return window.fetch(firestoreUrl(path), options).then(function (response) {
        if (response.status === 401 && !options._retried) {
          options._retried = true;
          return refreshToken().then(function () {
            options.headers.Authorization = 'Bearer ' + auth.idToken;
            return send();
          });
        }
        if (response.status === 403) {
          // The optional webPeople mirror is allowed to fail without taking the
          // main per-user sync down. Stop retrying it until the next reload.
          if (quietForbidden) {
            peopleDenied = true;
            return null;
          }
          permissionDenied = true;
          ready = false;
          lastError = 'Firestore rules deny writes';
          warnOnce('Firestore rules deny writes. Publish the web rules block in the Firebase console.');
          scheduleRetry(60000);
          notifyStatus();
          return null;
        }
        if (!response.ok) {
          throw new Error('Firestore request failed (' + response.status + ')');
        }
        if (response.status === 204) return null;
        var text = response.text();
        return text.then(function (raw) { return raw ? JSON.parse(raw) : null; });
      });
    }
    return send();
  }

  function patch(path, fields, mask) {
    var query = (mask || Object.keys(fields)).map(function (field) {
      return 'updateMask.fieldPaths=' + encodeURIComponent(field);
    }).join('&');
    return firestoreRequest('PATCH', path + (query ? '?' + query : ''), { fields: fsFields(fields) });
  }

  function patchQuiet(path, fields, mask) {
    var query = (mask || Object.keys(fields)).map(function (field) {
      return 'updateMask.fieldPaths=' + encodeURIComponent(field);
    }).join('&');
    return firestoreRequest('PATCH', path + (query ? '?' + query : ''),
      { fields: fsFields(fields) }, false, true);
  }

  function commitTransforms(entries) {
    var writes = [];
    entries.forEach(function (entry) {
      var fieldTransforms = [];
      Object.keys(entry.transforms || {}).forEach(function (field) {
        var value = entry.transforms[field];
        if (typeof value === 'number' && value !== 0) {
          fieldTransforms.push({
            fieldPath: field,
            increment: { integerValue: String(value) }
          });
        }
      });
      if (entry.serverTime) {
        fieldTransforms.push({ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' });
      }
      if (fieldTransforms.length) {
        writes.push({
          transform: {
            document: 'projects/' + CFG.projectId + '/databases/' +
              (CFG.databaseId || '(default)') + '/documents/' + entry.doc,
            fieldTransforms: fieldTransforms
          }
        });
      }
    });
    if (!writes.length) return Promise.resolve(null);
    return firestoreRequest('POST', ':commit', { writes: writes });
  }

  function createEvent(type, details) {
    var progress = DS.store.progress();
    var now = Date.now();
    var eventId = auth.uid + '_' + now + '_' + Math.random().toString(36).slice(2, 8);
    var fields = Object.assign({
      uid: auth.uid,
      nickname: progress.username || '',
      group: progress.group || '',
      year: progress.year || '',
      groupKey: groupKey(),
      type: type,
      at: now,
      atIso: new Date(now).toISOString(),
      sessionId: sessionId
    }, details || {});
    return firestoreRequest('POST', 'webUsage?documentId=' + encodeURIComponent(eventId),
      { fields: fsFields(fields) });
  }

  function ensureGroupDoc() {
    var now = Date.now();
    return patch('webGroups/' + encodeURIComponent(groupKey()), {
      group: groupDisplay(),
      lastSessionAt: now
    }, ['group', 'lastSessionAt']);
  }

  function statsEntries(details) {
    var key = groupKey();
    return [
      { doc: 'webStats/global', transforms: details, serverTime: true },
      { doc: 'webGroups/' + key, transforms: details, serverTime: true }
    ];
  }

  function snapshotFields() {
    var progress = DS.store.progress();
    var now = Date.now();
    var fields = {
      uid: auth.uid,
      nickname: progress.username || '',
      group: progress.group || '',
      year: progress.year || '',
      groupKey: groupKey(),
      xp: progress.xp || 0,
      lessonsCompleted: progress.lessonsCompleted || 0,
      exercisesCompleted: progress.exercisesCompleted || 0,
      overallAccuracy: progress.overallAccuracy || 0,
      streak: progress.streak || 0,
      tutorialCompleted: tutorialCompleted(),
      totalActiveSeconds: Math.floor(activeMs / 1000),
      totalActiveTime: formatDuration(Math.floor(activeMs / 1000)),
      sessionSeconds: Math.floor(sessionMs / 1000),
      sessionTime: formatDuration(Math.floor(sessionMs / 1000)),
      lastActiveAt: now,
      updatedAt: now,
      ladders: progress.ladders || {},
      lastLessonEvaluation: progress.lastLessonEvaluation || null
    };
    if (!auth.firstSyncDone) fields.firstSeenAt = now;
    return fields;
  }

  function flush(keepalive) {
    if (!ready || !auth) return Promise.resolve(null);
    var fields = snapshotFields();
    var mask = Object.keys(fields);
    var deltaSeconds = Math.floor(pendingActiveMs / 1000);

    return patch('webUsers/' + encodeURIComponent(auth.uid), fields, mask).then(function (result) {
      if (result === null) return null;
      if (!auth.firstSyncDone) {
        auth.firstSyncDone = true;
        saveAuth();
      }
      lastError = '';
      lastSyncAt = Date.now();
      var stats = deltaSeconds > 0
        ? commitTransforms(statsEntries({ totalActiveSeconds: deltaSeconds })).then(function () {
            pendingActiveMs = Math.max(0, pendingActiveMs - deltaSeconds * 1000);
          })
        : Promise.resolve();
      return stats.then(function () { return writePeople(); });
    });
  }

  function queueFlush(keepalive) {
    flushChain = flushChain.then(function () {
      return flush(keepalive);
    }).catch(function (error) {
      lastError = error.message;
      warnOnce('flush failed: ' + error.message);
    });
    return flushChain;
  }

  function addActiveDelta(force) {
    if (!ready || (!force && document.visibilityState !== 'visible')) {
      lastTick = Date.now();
      return;
    }
    var now = Date.now();
    var delta = Math.max(0, now - lastTick);
    lastTick = now;
    if (delta <= 0) return;
    activeMs += delta;
    sessionMs += delta;
    pendingActiveMs += delta;
    lsSet(ACTIVE_KEY, String(activeMs));
  }

  function tick() {
    if (!ready) return;
    if (document.visibilityState === 'visible') {
      addActiveDelta();
      queueFlush();
    } else {
      lastTick = Date.now();
    }
  }

  function onVisibilityChange() {
    if (!ready) return;
    if (document.visibilityState === 'hidden') {
      addActiveDelta(true);
      queueFlush();
    } else {
      lastTick = Date.now();
      if (!ready) retry();
    }
  }

  function onPageHide() {
    if (!ready) return;
    addActiveDelta(true);
    queueFlush(true);
  }

  function onSessionStart() {
    var newUser = auth.firstSyncDone ? 0 : 1;
    return ensureGroupDoc().then(function () {
      return patch('webStats/global', { lastSessionAt: Date.now() }, ['lastSessionAt']);
    }).then(function () {
      return commitTransforms([
        {
          doc: 'webStats/global',
          transforms: { totalSessions: 1, totalUsers: newUser },
          serverTime: true
        },
        {
          doc: 'webGroups/' + groupKey(),
          transforms: { totalSessions: 1, totalUsers: newUser },
          serverTime: true
        },
        {
          doc: 'webUsers/' + encodeURIComponent(auth.uid),
          transforms: { sessionCount: 1 }
        }
      ]);
    }).then(function () {
      return createEvent('app_open', { sessionId: sessionId });
    }).then(function () {
      return queueFlush();
    });
  }

  function event(type, details) {
    if (!ready || !auth) {
      // The first-run identity can be saved before anonymous auth finishes.
      // Keep the event and send it once sync is ready.
      if (started && !disabled) {
        pendingEvents.push({ type: type, details: details });
        if (pendingEvents.length > 100) pendingEvents.shift();
      }
      return Promise.resolve(null);
    }
    var extra = {};
    if (type === 'lesson_completed') {
      extra.lessonsCompleted = 1;
      extra.xpEarned = (details && details.xp) || 0;
    } else if (type === 'tutorial_started') {
      extra.tutorialStarts = 1;
    } else if (type === 'tutorial_completed') {
      extra.tutorialCompletions = 1;
    } else if (type === 'challenge_completed') {
      extra.challengeCompletions = 1;
      extra.xpEarned = (details && details.xp) || 0;
    }

    return createEvent(type, details).then(function () {
      if (Object.keys(extra).length) return commitTransforms(statsEntries(extra));
      return null;
    }).then(function () {
      return queueFlush();
    }).catch(function (error) {
      lastError = error.message;
      warnOnce('event failed: ' + error.message);
    });
  }

  /**
   * Writes the live answer state after every submission, so the Firebase
   * console shows the session progressing instead of only a finished result.
   */
  function answerSubmitted(details) {
    if (!ready || !auth) return Promise.resolve(null);
    var now = Date.now();
    var live = {
      lessonId: details.lessonId || '',
      level: details.level || 0,
      tutorial: !!details.tutorial,
      index: details.index || 0,
      total: details.total || 0,
      answered: details.answered || 0,
      earnedPoints: details.earnedPoints || 0,
      score: details.score || 0,
      hearts: details.hearts || 0,
      answerState: details.answerState || '',
      exerciseType: details.exerciseType || '',
      startedAt: details.startedAt || 0,
      sessionSeconds: Math.floor(sessionMs / 1000),
      sessionTime: formatDuration(Math.floor(sessionMs / 1000)),
      updatedAt: now
    };
    var fields = { liveSession: live, lastActiveAt: now, updatedAt: now };
    var increments = { answersSubmitted: 1 };
    if (details.answerState === 'CORRECT') increments.correctAnswers = 1;
    else if (details.answerState === 'ALMOST') increments.typos = 1;

    return patch('webUsers/' + encodeURIComponent(auth.uid), fields,
      ['liveSession', 'lastActiveAt', 'updatedAt']).then(function (result) {
      if (result === null) return null;
      lastSyncAt = now;
      lastError = '';
      return commitTransforms(statsEntries(increments));
    }).then(function () {
      return writePeople({ liveSession: live });
    }).catch(function (error) {
      lastError = error.message;
    });
  }

  function clearLiveSession() {
    if (!ready || !auth) return Promise.resolve(null);
    var now = Date.now();
    return patch('webUsers/' + encodeURIComponent(auth.uid), {
      liveSession: null,
      lastActiveAt: now,
      updatedAt: now
    }, ['liveSession', 'lastActiveAt', 'updatedAt']).then(function () {
      return writePeople({ liveSession: null });
    }).catch(function (error) {
      lastError = error.message;
    });
  }

  function drainPendingEvents() {
    if (!ready || !pendingEvents.length) return Promise.resolve();
    var queued = pendingEvents.slice();
    pendingEvents = [];
    return queued.reduce(function (chain, item) {
      return chain.then(function () { return event(item.type, item.details); });
    }, Promise.resolve());
  }

  function tutorialCompleted() {
    return lsGet(TUTORIAL_KEY) === '1';
  }

  function markTutorialCompleted() {
    lsSet(TUTORIAL_KEY, '1');
    return event('tutorial_completed', {});
  }

  function bindListeners() {
    if (listenersBound) return;
    listenersBound = true;
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('online', function () { retry(); });
    heartbeatTimer = window.setInterval(tick, HEARTBEAT_MS);
  }

  function scheduleRetry(fixedDelay) {
    if (retryTimer || disabled) return;
    retryAttempts++;
    var delay = fixedDelay || Math.min(60000, 5000 * Math.pow(2, Math.min(retryAttempts - 1, 4)));
    retryTimer = window.setTimeout(function () {
      retryTimer = null;
      attemptConnect();
    }, delay);
  }

  function attemptConnect() {
    if (disabled) return Promise.resolve();
    return ensureAuth().then(function () {
      ready = true;
      permissionDenied = false;
      lastError = '';
      retryAttempts = 0;
      peopleDenied = false;
      lastTick = Date.now();
      notifyStatus();
      return onSessionStart().then(drainPendingEvents);
    }).then(function () {
      if (ready) lastSyncAt = Date.now();
    }).catch(function (error) {
      ready = false;
      lastError = error.message;
      warnOnce('sync failed: ' + error.message);
      notifyStatus();
      if (!permissionDenied) scheduleRetry();
    });
  }

  /**
   * Clears the device's sync identity and local screen-time counters.
   * Used when starting a completely fresh study session; the page reloads
   * afterwards and receives a new anonymous user.
   */
  function resetLocal() {
    lsRemove(AUTH_KEY);
    lsRemove(ACTIVE_KEY);
    lsRemove(TUTORIAL_KEY);
    auth = null;
    ready = false;
    activeMs = 0;
    sessionMs = 0;
    pendingActiveMs = 0;
    pendingEvents = [];
    lastSyncAt = 0;
    lastError = '';
    peopleDenied = false;
    if (retryTimer) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (heartbeatTimer) {
      window.clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  }

  function retry() {
    if (disabled) return Promise.resolve();
    if (retryTimer) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (permissionDenied) {
      permissionDenied = false;
      ready = false;
    }
    return ready ? queueFlush() : attemptConnect();
  }

  function init() {
    if (started) return Promise.resolve();
    started = true;
    if (!CFG || !CFG.apiKey || !CFG.projectId || typeof window.fetch !== 'function') {
      disabled = true;
      lastError = 'Firebase sync unavailable in this browser';
      notifyStatus();
      return Promise.resolve();
    }
    activeMs = Number(lsGet(ACTIVE_KEY) || 0) || 0;
    sessionId = uuid();
    sessionMs = 0;
    bindListeners();
    return attemptConnect();
  }

  function status() {
    return {
      ready: ready,
      disabled: disabled,
      permissionDenied: permissionDenied,
      uid: auth ? auth.uid : null,
      lastError: lastError,
      lastSyncAt: lastSyncAt,
      pendingEvents: pendingEvents.length,
      activeMs: activeMs,
      sessionMs: sessionMs,
      activeSeconds: Math.floor(activeMs / 1000),
      sessionSeconds: Math.floor(sessionMs / 1000),
      activeTime: formatDuration(Math.floor(activeMs / 1000)),
      sessionTime: formatDuration(Math.floor(sessionMs / 1000))
    };
  }

  DS.sync = {
    init: init,
    status: status,
    retry: retry,
    resetLocal: resetLocal,
    answerSubmitted: answerSubmitted,
    clearLiveSession: clearLiveSession,
    tutorialCompleted: tutorialCompleted,
    markTutorialCompleted: markTutorialCompleted,
    lessonCompleted: function (details) { return event('lesson_completed', details); },
    tutorialStarted: function () { return event('tutorial_started', {}); },
    challengeCompleted: function (details) { return event('challenge_completed', details); },
    profileChanged: function () {
      return ensureGroupDoc().then(function () {
        return event('profile_updated', {});
      });
    },
    progressReset: function () { return event('progress_reset', {}); },
    flush: function () { return queueFlush(); }
  };
})(window.DS = window.DS || {});
