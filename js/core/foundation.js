/* Deutsch.SW web — random, text comparison and scoring.
 * Mirrors: data/vocab/AnswerNormalizer.kt, data/scoring/Scoring.kt.
 */
(function (DS) {
  'use strict';

  // ---------------------------------------------------------------- random ---
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Java/Kotlin String.hashCode(), used for challenge seeds.
  function hashString(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) {
      h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
    }
    return h;
  }

  function shuffle(list, rng) {
    var r = rng || Math.random;
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1));
      var tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function pick(list, rng) {
    if (!list || !list.length) return undefined;
    var r = rng || Math.random;
    return list[Math.floor(r() * list.length)];
  }

  function randInt(min, max, rng) {
    var r = rng || Math.random;
    return min + Math.floor(r() * (max - min + 1));
  }

  function oneOf(list, rng) {
    return pick(list, rng);
  }

  // ------------------------------------------------------------------ text ---
  var PUNCTUATION = /[.,!?;:"'`()\[\]{}\-–—…]/g;
  var WHITESPACE = /\s+/g;

  function normalize(text) {
    return String(text == null ? '' : text)
      .toLowerCase()
      .replace(/ß/g, 'ss')
      .replace(PUNCTUATION, '')
      .replace(WHITESPACE, ' ')
      .trim();
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;

    var previous = new Array(b.length + 1);
    var current = new Array(b.length + 1);
    for (var j = 0; j <= b.length; j++) previous[j] = j;

    for (var i = 1; i <= a.length; i++) {
      current[0] = i;
      for (var k = 1; k <= b.length; k++) {
        var cost = a[i - 1] === b[k - 1] ? 0 : 1;
        current[k] = Math.min(previous[k] + 1, current[k - 1] + 1, previous[k - 1] + cost);
      }
      var swap = previous;
      previous = current;
      current = swap;
    }
    return previous[b.length];
  }

  function similarity(a, b) {
    var maxLen = Math.max(a.length, b.length);
    if (maxLen === 0) return 1;
    return 1 - levenshtein(a, b) / maxLen;
  }

  function matches(userAnswer, expected) {
    return normalize(userAnswer) === normalize(expected);
  }

  function isNearMiss(userAnswer, expected, threshold) {
    var user = normalize(userAnswer);
    var target = normalize(expected);
    if (!user || !target || user === target) return false;
    return similarity(user, target) >= (threshold == null ? 0.85 : threshold);
  }

  // --------------------------------------------------------------- scoring ---
  var POINTS_PER_SLOT = 2;
  var POINTS_FOR_TYPO = 1;
  var XP_PER_POINT = 5;

  function pointsFor(userAnswer, expected) {
    if (matches(userAnswer, expected)) return POINTS_PER_SLOT;
    if (isNearMiss(userAnswer, expected)) return POINTS_FOR_TYPO;
    return 0;
  }

  function isPassing(earnedPoints, maxPoints, passPercent) {
    var p = passPercent == null ? 70 : passPercent;
    if (maxPoints <= 0) return false;
    return earnedPoints * 100 >= maxPoints * p;
  }

  function pctTrunc(earned, max) {
    return max > 0 ? Math.trunc((earned * 100) / max) : 0;
  }

  function countWords(text) {
    var trimmed = String(text == null ? '' : text).trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).filter(Boolean).length;
  }

  DS.rng = {
    mulberry32: mulberry32,
    hashString: hashString,
    shuffle: shuffle,
    pick: pick,
    randInt: randInt,
    oneOf: oneOf
  };

  DS.text = {
    normalize: normalize,
    levenshtein: levenshtein,
    similarity: similarity,
    matches: matches,
    isNearMiss: isNearMiss,
    countWords: countWords
  };

  DS.scoring = {
    POINTS_PER_SLOT: POINTS_PER_SLOT,
    POINTS_FOR_TYPO: POINTS_FOR_TYPO,
    XP_PER_POINT: XP_PER_POINT,
    pointsFor: pointsFor,
    isPassing: isPassing,
    pctTrunc: pctTrunc
  };
})(window.DS = window.DS || {});
