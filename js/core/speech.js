/* Deutsch.SW web — speech evaluation and browser speech recognition.
 * Mirrors data/../ui/speech/SpeechEvaluationEngine.kt; recognition uses the
 * Web Speech API with the app always offering a typed fallback.
 */
(function (DS) {
  'use strict';

  var PUNCTUATION = /[.,!?;:"'()\-]/g;

  function normalizeText(text) {
    return String(text == null ? '' : text)
      .trim()
      .toLowerCase()
      .replace(PUNCTUATION, '')
      .replace(/\s+/g, ' ');
  }

  function levenshtein(a, b) {
    return DS.text.levenshtein(a, b);
  }

  function calculateAccuracy(spokenText, targetText) {
    var normSpoken = normalizeText(spokenText);
    var normTarget = normalizeText(targetText);
    if (!normTarget) return 100;
    if (!normSpoken) return 0;

    var targetWords = normTarget.split(' ');
    var spokenWords = normSpoken.split(' ');
    var matched = 0;
    var used = Object.create(null);

    targetWords.forEach(function (targetWord) {
      for (var i = 0; i < spokenWords.length; i++) {
        if (used[i]) continue;
        var spokenWord = spokenWords[i];
        var maxLen = Math.max(targetWord.length, spokenWord.length);
        var similarity = maxLen > 0
          ? 1 - levenshtein(targetWord, spokenWord) / maxLen
          : 1;
        if (similarity >= 0.75) {
          matched++;
          used[i] = true;
          break;
        }
      }
    });

    var wordAccuracy = (matched / targetWords.length) * 100;
    var charDistance = levenshtein(normSpoken, normTarget);
    var maxCharLen = Math.max(normSpoken.length, normTarget.length);
    var charAccuracy = maxCharLen > 0 ? (1 - charDistance / maxCharLen) * 100 : 100;
    var finalAccuracy = (wordAccuracy * 0.7) + (charAccuracy * 0.3);
    return Math.max(0, Math.min(100, finalAccuracy));
  }

  function evaluate(spokenText, targetText) {
    var normSpoken = normalizeText(spokenText);
    var targetWords = String(targetText == null ? '' : targetText).trim().split(/\s+/).filter(Boolean);
    var spokenWords = normSpoken ? normSpoken.split(' ') : [];
    var used = Object.create(null);
    var wordMatches = targetWords.map(function (word) {
      var cleanWord = normalizeText(word);
      var matched = false;
      for (var i = 0; i < spokenWords.length; i++) {
        if (used[i]) continue;
        var spokenWord = spokenWords[i];
        var maxLen = Math.max(cleanWord.length, spokenWord.length);
        var similarity = maxLen > 0
          ? 1 - levenshtein(cleanWord, spokenWord) / maxLen
          : 1;
        if (similarity >= 0.75) {
          matched = true;
          used[i] = true;
          break;
        }
      }
      return { word: word, isMatched: matched };
    });

    var accuracy = calculateAccuracy(spokenText, targetText);
    var passed = accuracy >= 60;
    var grade;
    if (accuracy >= 85) grade = 'Ausgezeichnet!';
    else if (accuracy >= 60) grade = 'Gut gemacht!';
    else if (accuracy >= 40) grade = 'Fast geschafft, weiter üben!';
    else grade = 'Probiere es noch einmal!';

    return {
      spokenText: spokenText,
      targetText: targetText,
      accuracyPercentage: accuracy,
      isPassed: passed,
      grade: grade,
      wordMatches: wordMatches
    };
  }

  function recognitionCtor() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }

  function isAvailable() {
    return !!recognitionCtor();
  }

  function errorMessage(code) {
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      return 'Mikrofonzugriff wurde abgelehnt – nutze die Tastatur.';
    }
    if (code === 'no-speech') return 'Keine Sprache erkannt. Versuche es noch einmal.';
    if (code === 'audio-capture') return 'Kein Mikrofon gefunden – nutze die Tastatur.';
    if (code === 'network') return 'Spracherkennung braucht eine Internetverbindung.';
    return 'Spracherkennung nicht verfügbar – nutze die Tastatur.';
  }

  function createRecognizer(handlers) {
    var Ctor = recognitionCtor();
    if (!Ctor) return null;
    var h = handlers || {};
    var rec = new Ctor();
    rec.lang = 'de-DE';
    rec.interimResults = false;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    rec.onstart = function () { if (h.onState) h.onState('listening'); };
    rec.onresult = function (event) {
      var text = '';
      try { text = event.results[0][0].transcript || ''; } catch (_) { text = ''; }
      if (h.onResult) h.onResult(text);
      if (h.onState) h.onState('idle');
    };
    rec.onerror = function (event) {
      var message = errorMessage(event && event.error);
      if (h.onError) h.onError(message);
      if (h.onState) h.onState('error', message);
    };
    rec.onend = function () { if (h.onState) h.onState('idle'); };

    return {
      start: function () {
        try { rec.start(); } catch (_) { /* already started */ }
      },
      stop: function () {
        try { rec.stop(); } catch (_) { /* not running */ }
      },
      abort: function () {
        try { rec.abort(); } catch (_) { /* not running */ }
      }
    };
  }

  DS.speech = {
    normalizeText: normalizeText,
    calculateAccuracy: calculateAccuracy,
    evaluate: evaluate,
    isAvailable: isAvailable,
    createRecognizer: createRecognizer
  };
})(window.DS = window.DS || {});
