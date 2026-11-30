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
      /* a grade é refeita a cada mudança; em tela pequena ela rola de lado, então guarda a posição */
      var before = document.querySelector('.grid-scroll'), left = before ? before.scrollLeft : 0;
      T.trackerView.render();
      var after = document.querySelector('.grid-scroll');
      if (after && left) after.scrollLeft = left;
      if (T.weekView) T.weekView.render();
      if (T.goalsView) T.goalsView.render();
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
      app.showToday(true);
    },
    /* no celular: rola a grade de progresso até a coluna de hoje e, se pedido, a página até o dia de hoje */
    showToday: function (alsoCalendar) {
      if (!window.matchMedia || !window.matchMedia('(max-width: 700px)').matches) return;
      var box = document.querySelector('.grid-scroll'), col = document.querySelector('.g-day.today');
      if (box && col) {
        var first = box.querySelector('.g-label, .g-head');
        var fixed = first ? first.getBoundingClientRect().width : 120;
        box.scrollLeft += col.getBoundingClientRect().left - box.getBoundingClientRect().left - fixed - (box.clientWidth - fixed) / 2;
      }
      var day = alsoCalendar && document.querySelector('.cal-day.today');
      if (day && day.scrollIntoView) day.scrollIntoView({ block: 'center' });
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
    /* a barra do sistema (no celular) acompanha a cor do topo */
    var meta = document.querySelector('meta[name="theme-color"]'), bar = document.querySelector('.topbar');
    if (meta && bar) meta.setAttribute('content', getComputedStyle(bar).backgroundColor);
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
    if (T.weekView) T.weekView.init();
    if (T.goalsView) T.goalsView.init();
    if (T.calendarView) T.calendarView.init();
    if (T.dayCard) T.dayCard.init();
    if (T.notepad) T.notepad.init();
    app.render();
    app.showToday(false);
    if (loaded.warning) app.notify(loaded.warning);
  }

  boot();
})();
