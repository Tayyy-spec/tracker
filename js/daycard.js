(function () {
  'use strict';
  var T = window.Tracker = window.Tracker || {};
  var M = T.model, E = T.editor;
  var overlay, card;

  function topicOptions(task) {
    var st = T.app.state;
    var h = '<option value="">Sem tópico</option>';
    st.topics.forEach(function (tp) {
      if (tp.archived && tp.id !== task.topicId) return;
      h += '<option value="' + M.esc(tp.id) + '"' + (tp.id === task.topicId ? ' selected' : '') + '>' +
        M.esc((tp.emoji ? tp.emoji + ' ' : '') + tp.name) + '</option>';
    });
    return h;
  }

  function taskHtml(task) {
    return '<li class="task' + (task.done ? ' done' : '') + '" data-id="' + M.esc(task.id) + '">' +
      '<input type="checkbox" data-action="toggle-done"' + (task.done ? ' checked' : '') + ' aria-label="Concluir tarefa">' +
      '<div class="task-text rich" contenteditable="true" role="textbox" aria-label="Texto da tarefa">' + E.sanitize(task.html) + '</div>' +
      '<select data-action="set-topic" aria-label="Tópico da tarefa">' + topicOptions(task) + '</select>' +
      '<button class="icon" data-action="del-task" title="Excluir tarefa" aria-label="Excluir tarefa">✕</button>' +
      '</li>';
  }

  function render() {
    var app = T.app, key = app.view.openDay;
    overlay.hidden = !key;
    if (!key) { card.innerHTML = ''; return; }
    var d = app.state.days[key] || { tasks: [], notesHtml: '', marks: [] };
    var p = key.split('-').map(Number);
    var title = new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    card.innerHTML =
      '<div class="card-head"><h3>' + M.esc(title) + '</h3>' +
      '<button class="icon" data-action="close" title="Fechar (Esc)" aria-label="Fechar">✕</button></div>' +
      E.toolbarHtml() +
      '<h4>Tarefas</h4>' +
      (d.tasks.length ? '<ul class="tasks">' + d.tasks.map(taskHtml).join('') + '</ul>' : '<p class="empty">Nenhuma tarefa neste dia.</p>') +
      '<input id="new-task" class="new-task" maxlength="200" placeholder="Nova tarefa — digite e pressione Enter">' +
      '<h4>Anotações</h4>' +
      '<div id="notes" class="notes rich" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Anotações do dia" data-placeholder="Escreva livremente…">' +
      E.sanitize(d.notesHtml) + '</div>';
  }

  function taskOf(el) {
    var li = el.closest('.task');
    return li ? M.findTask(T.app.state, T.app.view.openDay, li.getAttribute('data-id')) : null;
  }

  function onClick(ev) {
    var el = ev.target.closest('[data-action]');
    if (!el) return;
    var action = el.getAttribute('data-action');
    if (action === 'close') { T.app.closeDay(); return; }
    if (action === 'del-task') {
      var task = taskOf(el);
      if (task) { M.deleteTask(T.app.state, T.app.view.openDay, task.id); T.app.commit(); }
    }
  }

  function onChange(ev) {
    var action = ev.target.getAttribute('data-action');
    var task = taskOf(ev.target);
    if (!task) return;
    if (action === 'toggle-done') { task.done = ev.target.checked; T.app.commit(); }
    else if (action === 'set-topic') { task.topicId = ev.target.value || null; T.app.commit(); }
  }

  function onInput(ev) {
    var el = ev.target;
    if (el.id === 'notes') {
      M.setNotes(T.app.state, T.app.view.openDay, el.textContent.trim() ? E.sanitize(el.innerHTML) : '');
      T.app.persist();
    } else if (el.classList && el.classList.contains('task-text')) {
      var task = taskOf(el);
      if (task) { task.html = E.sanitize(el.innerHTML); T.app.persist(); }
    }
  }

  function onKeydown(ev) {
    if (ev.key !== 'Enter') return;
    var el = ev.target;
    if (el.id === 'new-task') {
      var text = el.value.trim();
      if (!text) return;
      M.addTask(T.app.state, T.app.view.openDay, M.esc(text));
      T.app.commit();
      document.getElementById('new-task').focus();
    } else if (el.classList && el.classList.contains('task-text')) {
      ev.preventDefault();   // tarefa é de uma linha só
      el.blur();
    }
  }

  function init() {
    overlay = document.getElementById('day-overlay');
    card = document.getElementById('daycard');
    card.addEventListener('click', onClick);
    card.addEventListener('change', onChange);
    card.addEventListener('input', onInput);
    card.addEventListener('keydown', onKeydown);
    E.bindToolbar(card);
    E.bindPlainPaste(card);
    overlay.addEventListener('mousedown', function (ev) { if (ev.target === overlay) T.app.closeDay(); });
  }

  T.dayCard = { init: init, render: render };
})();
