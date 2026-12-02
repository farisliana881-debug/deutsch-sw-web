/* Tutorial practice + completion — ports ui/tutorial/TutorialCompose.kt.
 * The tour itself lives in js/tutorial.js; this route is only the seven-question
 * practice and its completion card.
 */
(function (DS) {
  'use strict';

  function renderDone(root) {
    var ui = DS.ui;
    root.innerHTML =
      '<div class="tutorial-done">' +
        '<div class="tutorial-done__icon">' + ui.icon('trophy', 48) + '</div>' +
        '<h1>Tutorial abgeschlossen</h1>' +
        '<p>Du hast alle Aufgabensorten gesehen. Im Tutorial wurden keine XP oder Fortschritte gespeichert.</p>' +
        ui.primaryButton('ZUR STARTSEITE', { action: 'tutorial-home' }) +
      '</div>';

    root.querySelector('[data-action="tutorial-home"]').addEventListener('click', function () {
      DS.app.exitTutorial();
    });
  }

  function render(root) {
    if (DS.app.isTutorialDone()) {
      renderDone(root);
      return;
    }
    // The tutorial practice reuses the real Exercise screen, exactly like the
    // Android TutorialScreen reuses ExerciseScreen.
    DS.screens.exercise.render(root);
  }

  DS.screens = DS.screens || {};
  DS.screens.tutorial = { render: render };
})(window.DS = window.DS || {});
