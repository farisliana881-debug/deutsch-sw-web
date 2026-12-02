/* Options — ports ui/options/OptionsCompose.kt with web guest adaptations. */
(function (DS) {
  'use strict';

  function openResetModal() {
    var ui = DS.ui;
    var modal = document.getElementById('modal-root');
    modal.innerHTML = '<div class="modal-backdrop" data-modal-backdrop>' +
      '<div class="modal card" role="dialog" aria-modal="true">' +
        '<div class="modal__body">' +
          '<h3 class="modal__title">Fortschritt zurücksetzen?</h3>' +
          '<p class="muted">Alle XP, Lektionen, Bestleistungen und Einstellungen in diesem Browser werden gelöscht. Das kann nicht rückgängig gemacht werden.</p>' +
          '<button type="button" class="btn btn-danger btn-block" data-confirm-reset>Alles zurücksetzen</button>' +
          ui.outlinedButton('Abbrechen', { action: 'cancel-reset', cls: 'mt-8' }) +
        '</div>' +
      '</div></div>';

    function close() {
      modal.innerHTML = '';
      document.removeEventListener('keydown', onKey);
    }
    function onKey(event) { if (event.key === 'Escape') close(); }

    modal.querySelector('[data-confirm-reset]').addEventListener('click', function () {
      if (DS.sync) DS.sync.progressReset();
      DS.store.resetAll();
      if (DS.sync) DS.sync.resetLocal();
      DS.app.clearSessionContext();
      close();
      ui.toast('Fortschritt zurückgesetzt');
      DS.router.go('#/home', true);
      // A reload guarantees a fresh anonymous user and zeroed screen time.
      window.setTimeout(function () { window.location.reload(); }, 250);
    });
    modal.querySelector('[data-action="cancel-reset"]').addEventListener('click', close);
    modal.querySelector('[data-modal-backdrop]').addEventListener('click', function (event) {
      if (event.target === modal.querySelector('[data-modal-backdrop]')) close();
    });
    document.addEventListener('keydown', onKey);
  }

  function syncNote() {
    if (!DS.sync) return 'Keine Anmeldung nötig. Dein Fortschritt bleibt in diesem Browser gespeichert.';
    var status = DS.sync.status();
    if (status.ready) return 'Keine Anmeldung nötig. Fortschritt und Nutzungszeit werden mit der Kurs-Datenbank geteilt.';
    if (status.permissionDenied) return 'Die Datenbankregeln fehlen noch. Dein Fortschritt bleibt vorerst lokal.';
    if (status.disabled) return 'Keine Anmeldung nötig. Dein Fortschritt bleibt in diesem Browser gespeichert.';
    return 'Verbindung zur Kurs-Datenbank wird hergestellt.';
  }

  function formatClock(timestamp) {
    if (!timestamp) return 'noch nicht';
    try {
      return new Date(timestamp).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    } catch (_) {
      return 'noch nicht';
    }
  }

  function syncCardHtml() {
    if (!DS.sync) return '';
    var ui = DS.ui;
    var status = DS.sync.status();
    var label = status.ready ? 'Verbunden'
      : status.permissionDenied ? 'Regeln fehlen'
      : status.disabled ? 'Lokal'
      : 'Verbinde…';
    var pill = status.ready ? 'status-pill--ready'
      : (status.permissionDenied ? 'status-pill--warn' : 'status-pill--idle');
    var uid = status.uid ? status.uid.slice(0, 8) + '…' : '—';
    var pending = status.pendingEvents ? status.pendingEvents + ' ausstehend' : '';
    var error = status.lastError
      ? '<div class="sync-error">' + ui.esc(status.lastError) + '</div>'
      : '';
    var progress = DS.store.progress();
    var studyLabel = [progress.group, progress.year].filter(Boolean).join(' · ');
    var participant = (progress.username || 'Gast') +
      (studyLabel ? ' · ' + studyLabel : '');

    return '<div class="card card--pad sync-card">' +
      '<div class="sync-card__head">' +
        '<b>Kurs-Datenbank</b>' +
        '<span class="status-pill ' + pill + '">' + label + '</span>' +
      '</div>' +
      '<div class="sync-row">Teilnehmer: <b>' + ui.esc(participant) + '</b></div>' +
      '<div class="sync-row">Geräte-ID: <b>' + ui.esc(uid) + '</b></div>' +
      '<div class="sync-row">Zuletzt synchronisiert: <b>' + formatClock(status.lastSyncAt) + '</b></div>' +
      '<div class="sync-row">Aktive Zeit: <b>' + ui.esc(status.activeTime || '0:00') + '</b>' +
        ' · Sitzung <b>' + ui.esc(status.sessionTime || '0:00') + '</b>' +
        (pending ? ' · ' + ui.esc(pending) : '') + '</div>' +
      '<div class="sync-row">Speicherort: Firestore <b>webUsers</b> · <b>webUsage</b> · <b>webStats</b></div>' +
      '<div class="sync-row sync-auto">Automatisch: alle 15 s, nach jeder Antwort und beim Verlassen der Seite</div>' +
      error +
      '</div>';
  }

  function render(root) {
    var ui = DS.ui;
    var progress = DS.store.progress();
    var freeMode = DS.store.isFreeMode();
    var username = progress.username || 'Gast';
    var group = progress.group || '';
    var year = progress.year || '';
    var studyLabel = [group, year].filter(Boolean).join(' · ');
    var subtitle = (studyLabel ? studyLabel + ' · ' : '') + (progress.selectedTitle ||
      'Gast - Fortschritt wird mit der Kurs-Datenbank geteilt (' + (progress.xp || 0) + ' XP)');

    var storageNote = DS.store.isPersistent()
      ? ''
      : '<div class="soft-note soft-note--warn">Dieser Browser blockiert lokalen Speicher. ' +
        'Dein Fortschritt bleibt nur, solange die Seite geöffnet ist.</div>';

    root.innerHTML =
      '<div class="screen-pad options">' +
        ui.gradientHeader('Einstellungen', { compact: true }) +
        storageNote +

        '<button type="button" class="card profile-row" data-action="profile">' +
          '<span class="avatar avatar--sm">' + ui.icon('user', 26) + '</span>' +
          '<span class="profile-row__titles"><b>' + ui.esc(username) + '</b>' +
            '<span class="muted small">' + ui.esc(subtitle) + '</span></span>' +
          '<span class="chevron">›</span>' +
        '</button>' +

        '<h2 class="section-title">Lernmodus</h2>' +
        '<button type="button" class="mode-card' + (freeMode ? ' is-free' : '') + '" data-action="toggle-mode" data-tour="OPTIONS_MODE">' +
          '<span class="mode-card__icon">' + ui.icon(freeMode ? 'sparkle' : 'lock', 22) + '</span>' +
          '<span class="mode-card__text">' +
            '<b>' + (freeMode ? 'Freier Modus' : 'Lernpfad-Modus') + '</b>' +
            '<span class="muted small">' + (freeMode
              ? 'Alle Level offen - Fehler kosten keine Herzen'
              : 'Level schalten sich mit Punkten frei - 5 Herzen pro Lektion') + '</span>' +
          '</span>' +
          '<span class="switch' + (freeMode ? ' is-on' : '') + '" aria-hidden="true"><i></i></span>' +
        '</button>' +

        '<h2 class="section-title">Kurs-Datenbank</h2>' +
        syncCardHtml() +

        '<h2 class="section-title">App-Optionen</h2>' +
        '<button type="button" class="card option-row option-row--danger" data-action="reset">' +
          '<span class="icon-tile icon-tile--danger">' + ui.icon('file', 22) + '</span>' +
          '<span class="option-row__text"><b>Fortschritt zurücksetzen</b>' +
            '<span class="muted small">XP, Lektionen und Bestleistungen löschen</span></span>' +
        '</button>' +
        '<div class="card option-row option-row--info">' +
          '<span class="icon-tile">' + ui.icon('info', 22) + '</span>' +
          '<span class="option-row__text"><b>Web-Version · Build ' +
            ui.esc(DS.BUILD || 'dev') + '</b>' +
            '<span class="muted small">' + ui.esc(syncNote()) + '</span></span>' +
        '</div>' +
      '</div>';

    var profile = root.querySelector('[data-action="profile"]');
    if (profile) profile.addEventListener('click', function () { DS.router.go('#/profile'); });

    var mode = root.querySelector('[data-action="toggle-mode"]');
    if (mode) mode.addEventListener('click', function () {
      var next = !DS.store.isFreeMode();
      DS.store.setFreeMode(next);
      ui.toast(next ? 'Freier Modus aktiviert' : 'Lernpfad-Modus aktiviert');
      DS.app.rerender();
    });

    var reset = root.querySelector('[data-action="reset"]');
    if (reset) reset.addEventListener('click', openResetModal);
  }

  DS.screens = DS.screens || {};
  DS.screens.options = { render: render };
})(window.DS = window.DS || {});
