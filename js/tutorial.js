/* Guided tutorial tour over the real screens.
 * Mirrors TutorialTour.kt, TutorialController.kt and TutorialSpotlight.kt:
 * nine steps, tab switching behind a dimmed spotlight, a live table demo, then
 * the seven-question practice session.
 */
(function (DS) {
  'use strict';

  var TAB_HASH = {
    HOME: '#/home',
    MATERIAL: '#/material',
    LESSONS: '#/lessons',
    OPTIONS: '#/options'
  };

  var STEPS = [
    {
      id: 'HOME_START', tab: 'HOME', anchor: '[data-tour="HOME_START"]', expand: 6,
      title: 'JETZT ÜBEN',
      body: 'Mit „JETZT ÜBEN“ öffnest du die Aufgaben. Dort wählst du eine Lektion und ein Level und startest die Übung.'
    },
    {
      id: 'HOME_MATERIAL', tab: 'HOME', anchor: '[data-tour="HOME_MATERIAL"]', expand: 6,
      title: 'ZUM LERNMATERIAL',
      body: 'Mit „ZUM LERNMATERIAL“ öffnest du die Grammatikregeln zum Nachschlagen – ohne eine Übung zu starten.'
    },
    {
      id: 'MATERIAL_SCROLL', tab: 'MATERIAL', anchor: '[data-tour="MATERIAL_SCROLL"]', expand: 18,
      title: 'Dein Lernmaterial',
      body: 'Hier findest du alle zwölf Grammatikthemen. Ich scrolle einmal bis zum Ende und wieder nach oben, damit du siehst, was dich erwartet.'
    },
    {
      id: 'MATERIAL_TABLE', tab: 'MATERIAL', anchor: '[data-tour="MATERIAL_TABLE"]', expand: 6,
      title: 'Tabellen',
      body: 'Die Schaltfläche „Tabellen“ öffnet eine Übersicht der wichtigsten Formen zu diesem Thema. Tippe auf „TABELLE ÖFFNEN“, um sie anzusehen.'
    },
    {
      id: 'MATERIAL_TABLE_DEMO', tab: 'MATERIAL', anchor: null, expand: 0,
      title: 'So sieht eine Tabelle aus',
      body: 'In der Tabelle siehst du die Formen auf einen Blick. Schließe das Fenster, um mit der Tour fortzufahren.'
    },
    {
      id: 'MATERIAL_EXERCISES', tab: 'MATERIAL', anchor: '[data-tour="MATERIAL_EXERCISES"]', expand: 6,
      title: 'Übungen',
      body: 'Mit „Übungen“ springst du direkt in die passende Übung zu diesem Grammatikthema.'
    },
    {
      id: 'LESSONS_LEVELS', tab: 'LESSONS', anchor: '[data-tour="LESSONS_LEVELS"]', expand: 10,
      title: 'Level für Level',
      body: 'Level 1 ist immer offen. Mit den Punkten aus den Leveln schaltest du Level 2 bis 5 frei; im geführten Modus kostet ein Fehler ein Herz. Die Prüfung öffnet sich, wenn du alle fünf Level bestanden hast und im Schnitt mindestens 70 % erreichst.'
    },
    {
      id: 'OPTIONS_MODE', tab: 'OPTIONS', anchor: '[data-tour="OPTIONS_MODE"]', expand: 8,
      title: 'Der Lernmodus',
      body: 'Hier wählst du den Lernmodus. Im Lernpfad-Modus schalten sich Level mit Punkten frei und Fehler kosten Herzen. Im freien Modus ist alles offen und Fehler kosten keine Herzen.'
    },
    {
      id: 'PRACTICE_INTRO', tab: 'HOME', anchor: null, expand: 0,
      title: 'Jetzt bist du dran',
      body: 'Du probierst jetzt jede Aufgabenart einmal aus – ohne Herzen zu verlieren und ohne XP zu sammeln. Viel Erfolg!'
    }
  ];

  var TOUR_NAV_HEIGHT = 44;

  var active = false;
  var index = -1;
  var tableDemoOpen = false;
  var overlay = null;
  var expectedHash = '';
  var positionFrame = null;

  function currentStep() {
    return active ? STEPS[index] : null;
  }

  function setTourNav(compact) {
    var nav = document.getElementById('bottom-nav');
    if (nav) nav.classList.toggle('bottom-nav--tour', !!compact);
  }

  function shell() {
    return document.getElementById('app-shell');
  }

  function screen() {
    return document.getElementById('screen');
  }

  function minZero(value) {
    return Math.max(0, value);
  }

  function anchorRect(step) {
    if (!step.anchor) return null;
    var element = document.querySelector(step.anchor);
    var root = shell();
    if (!element || !root) return null;
    var bounds = element.getBoundingClientRect();
    var base = root.getBoundingClientRect();
    var margin = step.expand || 0;
    var left = bounds.left - base.left - margin;
    var top = bounds.top - base.top - margin;
    var right = bounds.right - base.left + margin;
    var bottom = bounds.bottom - base.top + margin;
    var width = root.clientWidth;
    var height = root.clientHeight;
    left = Math.max(0, Math.min(left, width));
    right = Math.max(0, Math.min(right, width));
    top = Math.max(0, Math.min(top, height));
    bottom = Math.max(0, Math.min(bottom, height));
    return { left: left, top: top, right: right, bottom: bottom };
  }

  function scrollToAnchor(step) {
    var element = step.anchor ? document.querySelector(step.anchor) : null;
    if (element && element.scrollIntoView) {
      element.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  function sweepMaterial() {
    var target = screen();
    if (!target) return;
    var max = Math.max(0, target.scrollHeight - target.clientHeight);
    if (!max) return;
    target.scrollTo({ top: max, behavior: 'smooth' });
    window.setTimeout(function () {
      if (active && STEPS[index] && STEPS[index].id === 'MATERIAL_SCROLL') {
        target.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 1100);
  }

  function dotsHtml() {
    var html = '<div class="tour-dots" aria-hidden="true">';
    for (var i = 0; i < STEPS.length; i++) {
      html += '<span class="tour-dot' + (i === index ? ' is-active' : '') + '"></span>';
    }
    html += '</div>';
    return html;
  }

  function panelHtml(rect) {
    if (!rect) return '<div class="tour-scrim tour-scrim--full"></div>';
    var height = minZero(rect.bottom - rect.top);
    return (
      '<div class="tour-scrim" data-panel="top" style="left:0;top:0;right:0;height:' + rect.top + 'px"></div>' +
      '<div class="tour-scrim" data-panel="bottom" style="left:0;right:0;top:' + rect.bottom + 'px;bottom:0"></div>' +
      '<div class="tour-scrim" data-panel="left" style="left:0;top:' + rect.top + 'px;width:' + rect.left + 'px;height:' + height + 'px"></div>' +
      '<div class="tour-scrim" data-panel="right" style="left:' + rect.right + 'px;right:0;top:' + rect.top + 'px;height:' + height + 'px"></div>' +
      '<div class="tour-highlight" data-highlight style="left:' + rect.left + 'px;top:' + rect.top +
        'px;width:' + minZero(rect.right - rect.left) + 'px;height:' + height + 'px"></div>'
    );
  }

  /**
   * Recomputes the spotlight and card side after a scroll or resize without
   * rebuilding the card, so manual scrolling stays smooth and buttons remain
   * interactive.
   */
  function updateOverlayGeometry() {
    if (!overlay || !active || tableDemoOpen) return;
    var root = shell();
    var step = STEPS[index];
    if (!root || !step) return;
    var card = overlay.querySelector('.tour-card');
    if (!card) return;
    var rect = anchorRect(step);

    if (!rect) {
      card.style.maxHeight = '';
      card.classList.remove('is-top');
      card.classList.add('is-bottom');
      return;
    }

    var highlight = overlay.querySelector('[data-highlight]');
    var topPanel = overlay.querySelector('[data-panel="top"]');
    var bottomPanel = overlay.querySelector('[data-panel="bottom"]');
    var leftPanel = overlay.querySelector('[data-panel="left"]');
    var rightPanel = overlay.querySelector('[data-panel="right"]');
    if (!highlight || !topPanel || !bottomPanel || !leftPanel || !rightPanel) return;

    // The card keeps the side chosen when the step opened and sizes itself to
    // its content. The dimmed page remains manually scrollable; taps are
    // blocked separately so scrolling cannot navigate the app.
    var navHeight = TOUR_NAV_HEIGHT;
    var placeTop = card.classList.contains('is-top');
    var cardHeight = card.offsetHeight || 220;
    var visible = {
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom
    };
    if (placeTop) {
      var cardBottom = 16 + cardHeight;
      if (visible.top < cardBottom + 8 && cardBottom + 8 < visible.bottom - 4) {
        visible.top = cardBottom + 8;
      }
    } else {
      var cardTop = root.clientHeight - navHeight - cardHeight;
      if (visible.bottom > cardTop - 8 && cardTop - 8 > visible.top + 4) {
        visible.bottom = cardTop - 8;
      }
    }

    var height = minZero(visible.bottom - visible.top);
    highlight.style.left = visible.left + 'px';
    highlight.style.top = visible.top + 'px';
    highlight.style.width = minZero(visible.right - visible.left) + 'px';
    highlight.style.height = height + 'px';
    topPanel.style.height = visible.top + 'px';
    bottomPanel.style.top = visible.bottom + 'px';
    leftPanel.style.top = visible.top + 'px';
    leftPanel.style.width = visible.left + 'px';
    leftPanel.style.height = height + 'px';
    rightPanel.style.left = visible.right + 'px';
    rightPanel.style.top = visible.top + 'px';
    rightPanel.style.height = height + 'px';
  }

  /** Chooses the card side once per step; scrolling does not move it. */
  function lockCardSide() {
    if (!overlay) return;
    var root = shell();
    var step = STEPS[index];
    var card = overlay.querySelector('.tour-card');
    if (!root || !step || !card) return;
    var rect = anchorRect(step);
    var placeTop = false;
    // Every step in the Lernmaterial section keeps its card at the bottom.
    if (rect && step.tab !== 'MATERIAL') {
      var spaceTop = Math.max(0, rect.top - 16);
      var spaceBottom = Math.max(0, root.clientHeight - rect.bottom - TOUR_NAV_HEIGHT - 16);
      placeTop = spaceTop > spaceBottom;
    }
    card.style.maxHeight = '';
    card.classList.toggle('is-top', placeTop);
    card.classList.toggle('is-bottom', !placeTop);
  }

  function renderOverlay() {
    var root = shell();
    if (!root || !active) return;
    var step = STEPS[index];
    if (!step || tableDemoOpen) return;

    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);

    var rect = anchorRect(step);
    var isLast = index === STEPS.length - 1;
    var label = isLast ? 'ÜBUNG STARTEN'
      : step.id === 'MATERIAL_TABLE' ? 'TABELLE ÖFFNEN'
      : 'WEITER';

    overlay = document.createElement('div');
    overlay.className = 'tutorial-overlay';
    overlay.setAttribute('data-tutorial-overlay', '');
    overlay.innerHTML =
      panelHtml(rect) +
      '<div class="tour-hit" aria-hidden="true"></div>' +
      '<div class="tour-card is-bottom" role="dialog" aria-modal="true">' +
        '<div class="tour-card__top">' + dotsHtml() +
          '<button type="button" class="tour-close" data-tour-close aria-label="Tour schließen">✕</button>' +
        '</div>' +
        '<h3 class="tour-card__title">' + DS.ui.esc(step.title) + '</h3>' +
        '<p class="tour-card__body">' + DS.ui.esc(step.body) + '</p>' +
        '<button type="button" class="btn btn-primary btn-block" data-tour-next>' + label + '</button>' +
        '<button type="button" class="tour-skip" data-tour-skip>ÜBERSPRINGEN</button>' +
      '</div>';
    root.appendChild(overlay);

    overlay.querySelector('[data-tour-next]').addEventListener('click', next);
    overlay.querySelector('[data-tour-close]').addEventListener('click', skip);
    overlay.querySelector('[data-tour-skip]').addEventListener('click', skip);
    lockCardSide();
    updateOverlayGeometry();
  }

  function schedulePosition() {
    if (!active) return;
    if (positionFrame != null) return;
    positionFrame = window.requestAnimationFrame(function () {
      positionFrame = null;
      updateOverlayGeometry();
    });
  }

  function bindPositionListeners() {
    window.addEventListener('resize', schedulePosition);
    var target = screen();
    if (target) target.addEventListener('scroll', schedulePosition, { passive: true });
  }

  function unbindPositionListeners() {
    window.removeEventListener('resize', schedulePosition);
    var target = screen();
    if (target) target.removeEventListener('scroll', schedulePosition);
  }

  function onKeyDown(event) {
    if (event.key === 'Escape' && active) skip();
  }

  /**
   * Blocks taps on the real app while the tour runs, but leaves touches free to
   * scroll the screen underneath. The tour card and the table dialog still work.
   */
  function blockBackgroundClick(event) {
    if (!active) return;
    var target = event.target;
    if (target && target.closest &&
        (target.closest('.tutorial-overlay') || target.closest('#modal-root'))) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  function onUnexpectedHashChange() {
    if (!active) return;
    if (window.location.hash !== expectedHash) {
      // The viewer navigated with Back or a link; leave the tour where they are.
      active = false;
      tableDemoOpen = false;
      setTourNav(false);
      removeOverlay();
      unbindPositionListeners();
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', blockBackgroundClick, true);
      window.removeEventListener('hashchange', onUnexpectedHashChange);
    }
  }

  function removeOverlay() {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null;
  }

  function prepareStep(step) {
    var target = screen();
    if (step.id === 'HOME_START' || step.id === 'PRACTICE_INTRO' || step.id === 'MATERIAL_SCROLL') {
      if (target) target.scrollTop = 0;
    } else if (step.id === 'MATERIAL_TABLE' || step.id === 'MATERIAL_EXERCISES' ||
               step.id === 'MATERIAL_TABLE_DEMO') {
      var card = document.querySelector('[data-tour="MATERIAL_TABLE"]');
      if (card && card.scrollIntoView) card.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } else {
      scrollToAnchor(step);
    }
  }

  function goToStep(nextIndex) {
    if (!active) return;
    index = nextIndex;
    var step = STEPS[index];
    tableDemoOpen = step.id === 'MATERIAL_TABLE_DEMO';
    expectedHash = TAB_HASH[step.tab];
    DS.router.go(expectedHash, true);

    window.setTimeout(function () {
      if (!active || STEPS[index].id !== step.id) return;
      prepareStep(step);
      if (tableDemoOpen) {
        removeOverlay();
        openTableDemo();
      } else {
        renderOverlay();
        if (step.id === 'MATERIAL_SCROLL') sweepMaterial();
      }
    }, 90);
  }

  function openTableDemo() {
    if (DS.screens.material && DS.screens.material.openTutorialTable) {
      DS.screens.material.openTutorialTable();
    } else {
      // Never leave the tour stuck without its demo.
      tableDemoOpen = false;
      goToStep(index + 1);
    }
  }

  function start() {
    if (active) return;
    if (DS.sync) DS.sync.tutorialStarted();
    active = true;
    setTourNav(true);
    tableDemoOpen = false;
    index = 0;
    DS.app.resetTutorialDone();
    bindPositionListeners();
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', blockBackgroundClick, true);
    window.addEventListener('hashchange', onUnexpectedHashChange);
    goToStep(0);
  }

  function next() {
    if (!active) return;
    if (index >= STEPS.length - 1) {
      finish();
      return;
    }
    goToStep(index + 1);
  }

  function finish() {
    active = false;
    tableDemoOpen = false;
    setTourNav(false);
    removeOverlay();
    unbindPositionListeners();
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('click', blockBackgroundClick, true);
    window.removeEventListener('hashchange', onUnexpectedHashChange);
    DS.app.startTutorialPractice();
  }

  function skip() {
    if (!active) return;
    active = false;
    tableDemoOpen = false;
    setTourNav(false);
    removeOverlay();
    unbindPositionListeners();
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('click', blockBackgroundClick, true);
    window.removeEventListener('hashchange', onUnexpectedHashChange);
    DS.router.go('#/home', true);
  }

  function onTableDemoClosed() {
    if (!active || !STEPS[index] || STEPS[index].id !== 'MATERIAL_TABLE_DEMO') return;
    tableDemoOpen = false;
    goToStep(index + 1);
  }

  DS.tutorial = {
    steps: STEPS,
    start: start,
    next: next,
    skip: skip,
    onTableDemoClosed: onTableDemoClosed,
    isActive: function () { return active; },
    currentStep: currentStep,
    currentIndex: function () { return active ? index : -1; }
  };
})(window.DS = window.DS || {});
