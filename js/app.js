(function () {
  'use strict';
  var T = window.Tracker = window.Tracker || {};
  var M = T.model, S = T.store;
  var now = new Date();

  var app = T.app = {
    state: null,
    view: { year: now.getFullYear(), month: now.getMonth(), openDay: null, showArchived: false, collapsed: {} },

    today: function () { return M.todayKey(); },

    persist: function () {
      if (!S.save(app.state)) app.notify('Não foi possível salvar. Exporte um backup para não perder seus dados.');
    },
    commit: function () { app.persist(); app.render(); },

    render: function () {
      var label = new Date(app.view.year, app.view.month, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
      document.getElementById('month-label').textContent = label;
      T.trackerView.render();
      if (T.calendarView) T.calendarView.render();
      if (T.dayCard) T.dayCard.render();
      if (T.notepad) T.notepad.render();
    },

    notify: function (msg) {
      document.getElementById('notice-text').textContent = msg;
      document.getElementById('notice').hidden = false;
    },

    openDay: function (key) {
      app.view.openDay = key;
      app.render();
      var input = document.getElementById('new-task');
      if (input) input.focus();
    },
    closeDay: function () { app.view.openDay = null; app.render(); },

    shiftMonth: function (delta) {
      var d = new Date(app.view.year, app.view.month + delta, 1);
      app.view.year = d.getFullYear(); app.view.month = d.getMonth();
      app.render();
    },
    goToday: function () {
      var d = new Date();
      app.view.year = d.getFullYear(); app.view.month = d.getMonth();
      app.render();
    }
  };

  function onImport(ev) {
    var file = ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    S.importFile(file).then(function (state) {
      if (!confirm('Importar substitui todos os dados atuais por este backup. Continuar?')) return;
      app.state = state;
      app.view.openDay = null;
      app.commit();
    }).catch(function (err) {
      app.notify('Importação cancelada: ' + err.message);
    });
  }

  var THEMES = { light: 1, dark: 1, slate: 1, github: 1 };
  function applyTheme(name) {
    if (!THEMES[name]) name = 'light';
    document.documentElement.setAttribute('data-theme', name);
    document.getElementById('theme-select').value = name;
    return name;
  }

  function boot() {
    var loaded = S.load();
    app.state = loaded.state;

    applyTheme(S.loadPref('tema', 'light'));
    document.getElementById('theme-select').addEventListener('change', function (ev) {
      S.savePref('tema', applyTheme(ev.target.value));
    });

    document.getElementById('prev-month').addEventListener('click', function () { app.shiftMonth(-1); });
    document.getElementById('next-month').addEventListener('click', function () { app.shiftMonth(1); });
    document.getElementById('go-today').addEventListener('click', app.goToday);
    document.getElementById('export-btn').addEventListener('click', function () { S.exportFile(app.state); });
    document.getElementById('import-btn').addEventListener('click', function () { document.getElementById('import-file').click(); });
    document.getElementById('import-file').addEventListener('change', onImport);
    document.getElementById('notice-close').addEventListener('click', function () { document.getElementById('notice').hidden = true; });
    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      if (T.trackerView.isFormOpen()) T.trackerView.closeForm();
      else if (app.view.openDay) app.closeDay();
    });

    T.trackerView.init();
    if (T.calendarView) T.calendarView.init();
    if (T.dayCard) T.dayCard.init();
    if (T.notepad) T.notepad.init();
    app.render();
    if (loaded.warning) app.notify(loaded.warning);
  }

  boot();
})();
