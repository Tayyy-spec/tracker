(function () {
  'use strict';
  var T = window.Tracker = window.Tracker || {};
  var M = T.model, E = T.editor;
  var WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  var root;

  function taskHtml(st, task) {
    var tp = task.topicId ? M.findTopic(st, task.topicId) : null;
    return '<li class="cal-task' + (task.done ? ' done' : '') + '" data-id="' + M.esc(task.id) + '">' +
      '<input type="checkbox"' + (task.done ? ' checked' : '') + ' aria-label="Concluir tarefa">' +
      '<span class="cal-text" data-action="open"' +
      (tp ? ' style="border-left-color:' + M.safeColor(tp.color) + '" title="' + M.esc(tp.name) + '"' : '') + '>' +
      E.sanitize(task.html).replace(/<br>/g, ' ') + '</span></li>';
  }

  function render() {
    var app = T.app, st = app.state, v = app.view;
    var keys = M.monthKeys(v.year, v.month), today = app.today();
    var lead = new Date(v.year, v.month, 1).getDay();
    var h = '<h2>Calendário</h2><div class="cal">';
    WEEKDAYS.forEach(function (w) { h += '<div class="cal-wd">' + w + '</div>'; });
    for (var i = 0; i < lead; i++) h += '<div class="cal-blank"></div>';
    keys.forEach(function (k, idx) {
      var s = M.daySummary(st, k), d = st.days[k];
      var tasks = d ? d.tasks : [];
      // Pontinhos só para tópicos marcados à mão; os ligados a tarefas já aparecem na própria tarefa.
      var dots = (d ? d.marks : []).map(function (id) {
        var tp = M.findTopic(st, id);
        return tp ? '<i style="background:' + M.safeColor(tp.color) + '" title="' + M.esc(tp.name) + '"></i>' : '';
      }).join('');
      h += '<div class="cal-day' + (k === today ? ' today' : '') + (s.total && s.done === s.total ? ' alldone' : '') + '" data-key="' + k + '">' +
        '<div class="cal-top">' +
        '<span class="num">' + (idx + 1) + '</span>' +
        '<span class="wd">' + WEEKDAYS[(lead + idx) % 7] + '</span>' +
        '<span class="dots">' + dots + '</span>' +
        (s.total ? '<span class="sum">' + s.done + '/' + s.total + '</span>' : '') +
        '<button class="icon cal-open" data-action="open" title="Abrir o dia: formatação, tópicos e anotações" aria-label="Abrir o dia ' + (idx + 1) + '">⤢</button>' +
        '</div>' +
        (tasks.length ? '<ul class="cal-tasks">' + tasks.map(function (t) { return taskHtml(st, t); }).join('') + '</ul>' : '') +
        '<input class="cal-add" maxlength="200" placeholder="+ tarefa" aria-label="Nova tarefa no dia ' + (idx + 1) + '">' +
        '</div>';
    });
    root.innerHTML = h + '</div>';
  }

  function focusAdd(key) {
    var input = root.querySelector('.cal-day[data-key="' + key + '"] .cal-add');
    if (input) input.focus();
  }

  function init() {
    root = document.getElementById('calendar');

    root.addEventListener('click', function (ev) {
      var cell = ev.target.closest('.cal-day');
      if (!cell) return;
      var key = cell.getAttribute('data-key');
      if (ev.target.closest('[data-action="open"]')) { T.app.openDay(key); return; }
      if (ev.target.tagName === 'INPUT') return;
      focusAdd(key);   // clicar em qualquer área livre do dia já deixa pronto para digitar
    });

    root.addEventListener('change', function (ev) {
      if (ev.target.type !== 'checkbox') return;
      var cell = ev.target.closest('.cal-day'), li = ev.target.closest('.cal-task');
      var task = M.findTask(T.app.state, cell.getAttribute('data-key'), li.getAttribute('data-id'));
      if (task) { task.done = ev.target.checked; T.app.commit(); }
    });

    root.addEventListener('keydown', function (ev) {
      var el = ev.target;
      if (!el.classList || !el.classList.contains('cal-add')) return;
      if (ev.key === 'Escape') { el.value = ''; el.blur(); ev.stopPropagation(); return; }
      if (ev.key !== 'Enter') return;
      var text = el.value.trim();
      if (!text) return;
      var key = el.closest('.cal-day').getAttribute('data-key');
      M.addTask(T.app.state, key, M.esc(text));
      T.app.commit();
      focusAdd(key);
    });
  }

  T.calendarView = { init: init, render: render };
})();
