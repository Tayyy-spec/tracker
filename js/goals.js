/* Metas e objetivos: a meta do mês de cada tópico, o resumo do mês e os objetivos grandes com prazo. */
(function () {
  'use strict';
  var T = window.Tracker = window.Tracker || {};
  var M = T.model;
  var root;

  var CHIP = {
    hit: 'completo', ok: 'no ritmo', missed: 'meta não batida', future: 'ainda não começou'
  };
  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

  function chip(t) {
    if (t.status === 'none') return '<span class="chip">sem meta</span>';
    if (t.status === 'behind') return '<span class="chip behind">atrasada: faltam ' + t.need + ' em ' + plural(t.left, 'dia', 'dias') + '</span>';
    if (t.status === 'lost') return '<span class="chip lost">não dá mais neste mês</span>';
    if (t.status === 'ok') return '<span class="chip">no ritmo: faltam ' + t.need + '</span>';
    return '<span class="chip ' + t.status + '">' + CHIP[t.status] + '</span>';
  }

  /* anel de porcentagem: a parte colorida é o quanto da meta já foi feito; fecha por completo ao bater a meta */
  var R = 34, VOLTA = 2 * Math.PI * R;
  function ring(pct, color, centro, vazio) {
    var arco = Math.max(0, Math.min(100, pct)) / 100 * VOLTA;
    return '<svg class="ring" viewBox="0 0 84 84" width="84" height="84" aria-hidden="true">' +
      '<circle class="ring-track' + (vazio ? ' empty' : '') + '" cx="42" cy="42" r="' + R + '"></circle>' +
      (arco > 0 ? '<circle class="ring-fill" cx="42" cy="42" r="' + R + '" style="stroke:' + color + '" stroke-dasharray="' + arco.toFixed(2) + ' ' + VOLTA.toFixed(2) + '" transform="rotate(-90 42 42)"></circle>' : '') +
      '<text class="ring-text" x="42" y="42" text-anchor="middle" dominant-baseline="central">' + centro + '</text>' +
      '</svg>';
  }

  function topicCard(t) {
    var pct = t.goal ? Math.min(100, Math.round(t.filled / t.goal * 100)) : 0, hit = t.status === 'hit';
    var dica = t.goal
      ? t.name + ': ' + t.filled + ' de ' + t.goal + ' dias (' + pct + '%). Maior sequência no mês: ' + plural(t.bestRun, 'dia', 'dias') + '.'
      : t.name + ': ' + plural(t.filled, 'dia', 'dias') + ' no mês, sem meta definida. Maior sequência: ' + plural(t.bestRun, 'dia', 'dias') + '.';
    return '<div class="goal-card' + (hit ? ' hit' : '') + '" style="--c:' + t.color + '" title="' + M.esc(dica) + '">' +
      ring(pct, t.color, t.goal ? pct + '%' : '–', !t.goal) +
      '<div class="goal-name"><span class="dot"></span><span>' + M.esc(t.emoji) + ' ' + M.esc(t.name) + '</span></div>' +
      '<div class="goal-num"><b>' + t.filled + '</b>' +
      '<label>de <input class="goal-input" type="number" min="1" max="31" inputmode="numeric" data-goal="' + M.esc(t.id) + '" value="' + (t.goal || '') + '" placeholder="?"' +
      ' title="Meta do mês, em dias. Digite e aperte Enter; deixe vazio para tirar a meta." aria-label="Meta do mês de ' + M.esc(t.name) + ', em dias"> dias</label></div>' +
      (hit ? '<span class="chip hit">✓ completo</span>' : chip(t)) +
      '</div>';
  }

  function countCard(c) {
    var pct = Math.min(100, Math.round(c.done / c.target * 100));
    return '<div class="goal-card' + (c.hit ? ' hit' : '') + '" style="--c:' + c.color + '" title="' + M.esc(c.name + ': ' + c.done + ' de ' + c.target + ' (' + pct + '%). Meta de quantidade, não depende do mês.') + '">' +
      ring(pct, c.color, pct + '%', false) +
      '<div class="goal-name"><span class="dot"></span><span>' + M.esc(c.emoji) + ' ' + M.esc(c.name) + '</span></div>' +
      '<div class="goal-num"><b>' + c.done + '</b><label>de ' + c.target + '</label></div>' +
      (c.hit ? '<span class="chip hit">✓ completo</span>' : '<span class="chip">faltam ' + (c.target - c.done) + '</span>') +
      '</div>';
  }

  function dueText(p) {
    if (p.daysLeft === null) return '';
    if (p.complete) return '';
    if (p.daysLeft < 0) return '<span class="chip late">atrasado há ' + plural(-p.daysLeft, 'dia', 'dias') + '</span>';
    if (p.daysLeft === 0) return '<span class="chip late">vence hoje</span>';
    return '<span class="chip">faltam ' + plural(p.daysLeft, 'dia', 'dias') + '</span>';
  }

  function objective(g, today) {
    var p = M.goalProgress(g, today), id = M.esc(g.id);
    var h = '<li class="objective' + (p.complete ? ' complete' : '') + '">' +
      '<div class="obj-top">' +
      (g.steps.length ? '' : '<input type="checkbox" data-obj-done="' + id + '"' + (g.done ? ' checked' : '') + ' aria-label="Marcar objetivo como concluído">') +
      '<span class="obj-title" data-action="rename-obj" data-id="' + id + '" title="Clique para mudar o nome">' + M.esc(g.title) + '</span>' +
      (p.complete ? '<span class="chip hit">concluído</span>' : dueText(p)) +
      '<span class="obj-pct">' + p.pct + '%</span>' +
      '<input class="obj-due" type="date" data-obj-due="' + id + '" value="' + M.esc(g.due) + '" title="Prazo (opcional)" aria-label="Prazo do objetivo">' +
      '<button class="icon" data-action="delete-obj" data-id="' + id + '" title="Excluir objetivo" aria-label="Excluir objetivo">✕</button>' +
      '</div>' +
      '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p.pct + '"><div class="fill" style="width:' + p.pct + '%"></div></div>';
    if (g.steps.length) {
      h += '<ul class="obj-steps">' + g.steps.map(function (s) {
        return '<li class="obj-step' + (s.done ? ' done' : '') + '"><input type="checkbox" data-step="' + M.esc(s.id) + '" data-obj="' + id + '"' + (s.done ? ' checked' : '') + '>' +
          '<span>' + M.esc(s.text) + '</span>' +
          '<button class="icon" data-action="delete-step" data-id="' + id + '" data-step="' + M.esc(s.id) + '" title="Excluir etapa" aria-label="Excluir etapa">✕</button></li>';
      }).join('') + '</ul>';
    }
    h += '<input class="step-add" maxlength="120" data-obj="' + id + '" placeholder="+ etapa (digite e Enter)" aria-label="Nova etapa de ' + M.esc(g.title) + '">';
    return h + '</li>';
  }

  function render() {
    if (!root) return;
    var app = T.app, st = app.state, v = app.view, today = app.today();
    var s = M.monthSummary(st, v.year, v.month, today);
    var mes = new Date(v.year, v.month, 1).toLocaleDateString('pt-BR', { month: 'long' });
    var h = '<div class="goals-head"><h2>Metas e objetivos</h2></div>';

    h += '<h4>Metas de ' + M.esc(mes) + '</h4>';
    if (!s.topics.length && !s.counts.length) {
      h += '<p class="empty">Crie um tópico no quadro de progresso para definir a meta do mês.</p>';
    } else {
      h += '<div class="goal-cards">' + s.topics.map(topicCard).join('') + s.counts.map(countCard).join('') + '</div>';
      var dif = s.filledTotal - s.prevFilledTotal;
      h += '<p class="month-line">' +
        (s.goalsSet ? '<span>Metas batidas: <b>' + s.goalsHit + ' de ' + s.goalsSet + '</b></span>' : '<span>Nenhuma meta definida: digite o número de dias em cada cartão.</span>') +
        '<span>Dias marcados: <b>' + s.filledTotal + '</b>' + (s.prevFilledTotal || s.filledTotal ? ' (mês anterior: ' + s.prevFilledTotal + (dif ? ', ' + (dif > 0 ? '+' : '−') + Math.abs(dif) : '') + ')' : '') + '</span>' +
        (s.tasksTotal ? '<span>Tarefas concluídas: <b>' + s.tasksDone + ' de ' + s.tasksTotal + '</b></span>' : '') +
        '</p>';
    }

    var feitos = st.goals.filter(function (g) { return M.goalProgress(g, today).complete; }).length;
    h += '<h4>Objetivos' + (st.goals.length ? ' <span class="muted">· ' + feitos + ' de ' + st.goals.length + ' concluídos</span>' : '') + '</h4>';
    if (st.goals.length) h += '<ul class="objectives">' + st.goals.map(function (g) { return objective(g, today); }).join('') + '</ul>';
    h += '<input class="obj-add" maxlength="100" placeholder="+ novo objetivo, como “Ler 4 livros até dezembro” (digite e Enter)" aria-label="Novo objetivo">';
    root.innerHTML = h;
  }

  /* depois de redesenhar, devolve o cursor para o campo em que a pessoa estava digitando */
  function commitAndFocus(selector) {
    T.app.commit();
    var el = selector && root.querySelector(selector);
    if (el) el.focus();
  }

  function onKeydown(ev) {
    var el = ev.target, st = T.app.state;
    if (ev.key === 'Escape' && (el.classList.contains('obj-add') || el.classList.contains('step-add'))) { el.value = ''; el.blur(); ev.stopPropagation(); return; }
    if (ev.key !== 'Enter') return;
    if (el.classList.contains('obj-add')) {
      if (!el.value.trim()) return;
      var g = M.addGoal(st, el.value);
      commitAndFocus('.step-add[data-obj="' + g.id + '"]');
    } else if (el.classList.contains('step-add')) {
      if (!el.value.trim()) return;
      var id = el.getAttribute('data-obj');
      M.addGoalStep(st, id, el.value);
      commitAndFocus('.step-add[data-obj="' + id + '"]');
    } else if (el.classList.contains('goal-input')) {
      el.blur();   // o "change" grava
    }
  }

  function onChange(ev) {
    var el = ev.target, st = T.app.state;
    if (el.hasAttribute('data-goal')) { M.setTopicGoal(st, el.getAttribute('data-goal'), el.value); T.app.commit(); }
    else if (el.hasAttribute('data-obj-done')) { M.updateGoal(st, el.getAttribute('data-obj-done'), { done: el.checked }); T.app.commit(); }
    else if (el.hasAttribute('data-obj-due')) { M.updateGoal(st, el.getAttribute('data-obj-due'), { due: el.value }); T.app.commit(); }
    else if (el.hasAttribute('data-step')) { M.toggleGoalStep(st, el.getAttribute('data-obj'), el.getAttribute('data-step')); T.app.commit(); }
  }

  function onClick(ev) {
    var el = ev.target.closest('[data-action]');
    if (!el) return;
    var st = T.app.state, id = el.getAttribute('data-id'), g = M.findGoal(st, id);
    if (!g) return;
    switch (el.getAttribute('data-action')) {
      case 'rename-obj':
        var name = prompt('Nome do objetivo:', g.title);
        if (name && name.trim()) { M.updateGoal(st, id, { title: name }); T.app.commit(); }
        break;
      case 'delete-obj':
        if (confirm('Excluir o objetivo “' + g.title + '”' + (g.steps.length ? ' e suas etapas' : '') + '?')) { M.deleteGoal(st, id); T.app.commit(); }
        break;
      case 'delete-step':
        M.deleteGoalStep(st, id, el.getAttribute('data-step')); T.app.commit();
        break;
    }
  }

  function init() {
    root = document.getElementById('goals');
    if (!root) return;
    root.addEventListener('keydown', onKeydown);
    root.addEventListener('change', onChange);
    root.addEventListener('click', onClick);
  }

  T.goalsView = { init: init, render: render };
})();
