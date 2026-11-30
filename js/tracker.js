(function () {
  'use strict';
  var T = window.Tracker = window.Tracker || {};
  var M = T.model;
  var root, overlay, form, editingId = null;
  var PALETTE = ['#e4572e', '#3b6ea5', '#2e9e6b', '#c9a227', '#8e5bb5', '#d1495b', '#2a9d8f', '#e07a2f'];

  function labelCell(tp) {
    return '<div class="g-label' + (tp.archived ? ' archived' : '') + '" style="--c:' + M.safeColor(tp.color) + '">' +
      '<span class="dot"></span>' +
      '<span class="name" data-action="edit-topic" data-id="' + M.esc(tp.id) + '" title="' + M.esc(tp.name) + ' — clique para editar">' + M.esc(tp.emoji) + ' ' + M.esc(tp.name) + '</span>' +
      '<span class="acts">' +
      '<button class="icon" data-action="edit-topic" data-id="' + M.esc(tp.id) + '" title="Editar" aria-label="Editar">✎</button>' +
      '<button class="icon" data-action="archive-topic" data-id="' + M.esc(tp.id) + '" title="' + (tp.archived ? 'Restaurar' : 'Arquivar') + '" aria-label="' + (tp.archived ? 'Restaurar' : 'Arquivar') + '">' + (tp.archived ? '↩' : '⊟') + '</button>' +
      '<button class="icon" data-action="delete-topic" data-id="' + M.esc(tp.id) + '" title="Excluir" aria-label="Excluir">✕</button>' +
      '</span></div>';
  }

  function habitRow(tp, keys, today) {
    var st = T.app.state, v = T.app.view, color = M.safeColor(tp.color);
    var h = labelCell(tp);
    keys.forEach(function (k, i) {
      var byTask = M.isFilledByTask(st, tp.id, k), marked = M.isMarked(st, tp.id, k);
      var filled = byTask || marked, future = k > today;
      var title = future ? 'Dia futuro' : (byTask && !marked ? 'Preenchido por tarefa concluída' : (filled ? 'Feito — clique para desmarcar' : 'Marcar dia ' + (i + 1)));
      h += '<button class="sq' + (filled ? ' filled' : '') + (k === today ? ' today' : '') + '" style="--c:' + color + '"' +
        ' data-action="toggle-mark" data-id="' + M.esc(tp.id) + '" data-key="' + k + '"' +
        ' aria-pressed="' + filled + '" aria-label="' + M.esc(tp.name) + ', dia ' + (i + 1) + '" title="' + title + '"' +
        (future ? ' disabled' : '') + '></button>';
    });
    var total = M.monthTotal(st, tp.id, v.year, v.month), hit = tp.goal && total >= tp.goal;
    h += '<div class="g-stat' + (hit ? ' hit' : '') + '" title="' + (tp.goal ? 'Meta do mês: ' + tp.goal + ' dias' : 'Sem meta do mês') + '">' +
      (hit ? '✓ ' : '') + total + '/' + (tp.goal || keys.length) + ' · 🔥 ' + M.streak(st, tp.id, today) + '</div>';
    return h;
  }

  function countRow(tp) {
    var st = T.app.state, color = M.safeColor(tp.color);
    var p = M.countProgress(st, tp), pct = Math.min(100, Math.round(p / tp.target * 100));
    return labelCell(tp) +
      '<div class="g-bar" style="--c:' + color + '"><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + tp.target + '" aria-valuenow="' + p + '"><div class="fill" style="width:' + pct + '%"></div></div></div>' +
      '<div class="g-stat">' +
      '<button class="step" data-action="count-dec" data-id="' + M.esc(tp.id) + '" title="Diminuir" aria-label="Diminuir">−</button> ' +
      '<b>' + p + '/' + tp.target + '</b> ' +
      '<button class="step" data-action="count-inc" data-id="' + M.esc(tp.id) + '" title="Aumentar" aria-label="Aumentar">+</button>' +
      '</div>';
  }

  function render() {
    var app = T.app, st = app.state, v = app.view;
    var keys = M.monthKeys(v.year, v.month), today = app.today();
    var groups = M.groupByCategory(st.topics, v.showArchived);
    var h = '<div class="tracker-head"><h2>Progresso</h2>' +
      '<label class="chk"><input type="checkbox" data-action="toggle-archived"' + (v.showArchived ? ' checked' : '') + '> Mostrar arquivados</label>' +
      '<button class="btn primary" data-action="new-topic">+ Novo tópico</button></div>';

    h += '<div class="grid-scroll"><div class="grid" style="--n:' + keys.length + '">';
    h += '<div class="g-label g-head">Tópico</div>';
    keys.forEach(function (k, i) {
      h += '<button class="g-day' + (k === today ? ' today' : '') + '" data-action="open-day" data-key="' + k + '" title="Abrir o dia ' + (i + 1) + '">' + (i + 1) + '</button>';
    });
    h += '<div class="g-stat g-head">Mês · Sequência</div>';

    // Com um único grupo sem categoria, o cabeçalho "Sem categoria" só atrapalha.
    var showCats = !(groups.length === 1 && !groups[0].category);
    groups.forEach(function (g) {
      var closed = showCats && !!v.collapsed[g.category];
      if (showCats) {
        h += '<button class="g-cat" data-action="toggle-cat" data-cat="' + M.esc(g.category) + '" aria-expanded="' + !closed + '">' +
          '<span class="g-cat-in">' + (closed ? '▸ ' : '▾ ') + M.esc(g.category || 'Sem categoria') + ' <span class="muted">(' + g.topics.length + ')</span></span></button>';
      }
      if (closed) return;
      g.topics.forEach(function (tp) {
        h += tp.type === 'count' ? countRow(tp) : habitRow(tp, keys, today);
      });
    });

    // Linha de criação rápida: digitar o nome e Enter já cria um hábito com quadradinhos.
    h += '<div class="g-label g-new"><input class="g-add" maxlength="60" placeholder="+ novo tópico" title="Digite o nome e pressione Enter" aria-label="Nome do novo tópico"></div>';
    keys.forEach(function () {
      h += '<button class="sq ghost" data-action="focus-add" tabindex="-1" title="Digite o nome do tópico ao lado para começar a marcar"></button>';
    });
    h += '<div class="g-stat"></div>';
    root.innerHTML = h + '</div></div>';
  }

  function focusAdd() {
    var input = root.querySelector('.g-add');
    if (input) input.focus();
  }

  function onKeydown(ev) {
    var el = ev.target;
    if (!el.classList || !el.classList.contains('g-add')) return;
    if (ev.key === 'Escape') { el.value = ''; el.blur(); ev.stopPropagation(); return; }
    if (ev.key !== 'Enter') return;
    var name = el.value.trim();
    if (!name) return;
    var st = T.app.state;
    M.addTopic(st, { name: name, type: 'habit', color: PALETTE[st.topics.length % PALETTE.length] });
    T.app.commit();
    focusAdd();
  }

  // ---------- formulário ----------
  function syncTargetField() {
    document.getElementById('target-field').hidden = form.elements.type.value !== 'count';
  }

  function openForm(topic) {
    editingId = topic ? topic.id : null;
    form.reset();
    document.getElementById('topic-form-title').textContent = topic ? 'Editar tópico' : 'Novo tópico';
    document.getElementById('type-field').disabled = !!topic;
    /* arquivar e excluir também ficam aqui dentro, porque no celular não há como "passar o mouse" no nome */
    document.getElementById('topic-extra').hidden = !topic;
    document.getElementById('topic-archive').textContent = topic && topic.archived ? 'Restaurar' : 'Arquivar';
    if (topic) {
      form.elements.name.value = topic.name;
      form.elements.emoji.value = topic.emoji || '';
      form.elements.color.value = M.safeColor(topic.color);
      form.elements.category.value = topic.category || '';
      form.elements.type.value = topic.type;
      if (topic.type === 'count') form.elements.target.value = topic.target;
    }
    var cats = {};
    T.app.state.topics.forEach(function (t) { if (t.category) cats[t.category] = 1; });
    document.getElementById('cat-list').innerHTML = Object.keys(cats).map(function (c) {
      return '<option value="' + M.esc(c) + '">';
    }).join('');
    syncTargetField();
    overlay.hidden = false;
    form.elements.name.focus();
  }

  function closeForm() { overlay.hidden = true; editingId = null; }
  function isFormOpen() { return !overlay.hidden; }

  function onSubmit(ev) {
    ev.preventDefault();
    var f = form.elements;
    var data = { name: f.name.value, emoji: f.emoji.value, color: f.color.value, category: f.category.value, type: f.type.value, target: f.target.value };
    if (!data.name.trim()) { f.name.focus(); return; }
    if (editingId) M.updateTopic(T.app.state, editingId, data);
    else M.addTopic(T.app.state, data);
    closeForm();
    T.app.commit();
  }

  // ---------- eventos ----------
  function onClick(ev) {
    var el = ev.target.closest('[data-action]');
    if (!el || el.tagName === 'INPUT') return;
    var app = T.app, st = app.state, id = el.getAttribute('data-id'), key = el.getAttribute('data-key');
    switch (el.getAttribute('data-action')) {
      case 'new-topic': openForm(null); break;
      case 'focus-add': focusAdd(); break;
      case 'edit-topic': openForm(M.findTopic(st, id)); break;
      case 'archive-topic':
        M.updateTopic(st, id, { archived: !M.findTopic(st, id).archived });
        app.commit(); break;
      case 'delete-topic':
        var tp = M.findTopic(st, id);
        if (confirm('Excluir o tópico “' + tp.name + '”? As marcas dele serão apagadas e as tarefas ligadas ficarão sem tópico.')) {
          M.deleteTopic(st, id); app.commit();
        }
        break;
      case 'toggle-mark':
        // Preenchido só por tarefa: o clique não esvazia nem cria marca manual.
        if (M.isFilledByTask(st, id, key) && !M.isMarked(st, id, key)) return;
        M.toggleMark(st, id, key); app.commit(); break;
      case 'count-inc': M.adjustCount(st, id, 1); app.commit(); break;
      case 'count-dec': M.adjustCount(st, id, -1); app.commit(); break;
      case 'open-day': app.openDay(key); break;
      case 'toggle-cat':
        var cat = el.getAttribute('data-cat');
        app.view.collapsed[cat] = !app.view.collapsed[cat];
        render(); break;
    }
  }

  function onChange(ev) {
    if (ev.target.getAttribute('data-action') === 'toggle-archived') {
      T.app.view.showArchived = ev.target.checked;
      render();
    }
  }

  function init() {
    root = document.getElementById('tracker');
    overlay = document.getElementById('topic-overlay');
    form = document.getElementById('topic-form');
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    root.addEventListener('keydown', onKeydown);
    form.addEventListener('submit', onSubmit);
    form.addEventListener('change', syncTargetField);
    document.getElementById('topic-cancel').addEventListener('click', closeForm);
    document.getElementById('topic-archive').addEventListener('click', function () {
      var st = T.app.state, id = editingId;
      if (!id) return;
      M.updateTopic(st, id, { archived: !M.findTopic(st, id).archived });
      closeForm(); T.app.commit();
    });
    document.getElementById('topic-delete').addEventListener('click', function () {
      var st = T.app.state, id = editingId, tp = id && M.findTopic(st, id);
      if (!tp) return;
      if (!confirm('Excluir o tópico “' + tp.name + '”? As marcas dele serão apagadas e as tarefas ligadas ficarão sem tópico.')) return;
      M.deleteTopic(st, id);
      closeForm(); T.app.commit();
    });
    overlay.addEventListener('mousedown', function (ev) { if (ev.target === overlay) closeForm(); });
  }

  T.trackerView = { init: init, render: render, closeForm: closeForm, isFormOpen: isFormOpen };
})();
