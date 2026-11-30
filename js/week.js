/* Metas da semana: o que fechar nesta semana (domingo a sábado), com anel de porcentagem,
   a semana que vem para planejar e o resultado da semana passada. */
(function () {
  'use strict';
  var T = window.Tracker = window.Tracker || {};
  var M = T.model;
  var root, shown = null;   // semana em exibição (data do domingo); null = a semana de hoje

  var R = 34, VOLTA = 2 * Math.PI * R;
  function ring(pct, centro, vazio) {
    var arco = Math.max(0, Math.min(100, pct)) / 100 * VOLTA;
    return '<svg class="ring" viewBox="0 0 84 84" width="84" height="84" aria-hidden="true">' +
      '<circle class="ring-track' + (vazio ? ' empty' : '') + '" cx="42" cy="42" r="' + R + '"></circle>' +
      (arco > 0 ? '<circle class="ring-fill" cx="42" cy="42" r="' + R + '" stroke-dasharray="' + arco.toFixed(2) + ' ' + VOLTA.toFixed(2) + '" transform="rotate(-90 42 42)"></circle>' : '') +
      '<text class="ring-text" x="42" y="42" text-anchor="middle" dominant-baseline="central">' + centro + '</text></svg>';
  }
  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }
  function range(s) {
    var a = s.start.split('-').map(Number), b = s.end.split('-').map(Number);
    var mes = function (m) { return new Date(2000, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long' }); };
    return a[1] === b[1] ? a[2] + ' a ' + b[2] + ' de ' + mes(b[1]) : a[2] + ' de ' + mes(a[1]) + ' a ' + b[2] + ' de ' + mes(b[1]);
  }

  function item(g, week) {
    var id = M.esc(g.id);
    return '<li class="week-item' + (g.done ? ' done' : '') + '">' +
      '<input type="checkbox" data-week-goal="' + id + '" data-week="' + week + '"' + (g.done ? ' checked' : '') + ' aria-label="' + M.esc(g.text) + '">' +
      '<span data-action="rename" data-id="' + id + '" data-week="' + week + '" title="Clique para mudar o texto">' + M.esc(g.text) + '</span>' +
      '<button class="icon" data-action="delete" data-id="' + id + '" data-week="' + week + '" title="Excluir meta" aria-label="Excluir meta">✕</button></li>';
  }

  function render() {
    if (!root) return;
    var st = T.app.state, today = T.app.today(), thisWeek = M.weekStart(today);
    var week = shown || thisWeek, s = M.weekSummary(st, week, today), list = M.weekGoals(st, week);
    var next = M.addDays(week, 7), prev = M.addDays(week, -7);
    var sn = M.weekSummary(st, next, today), sp = M.weekSummary(st, prev, today);

    var nome = s.current ? 'Esta semana' : week === M.addDays(thisWeek, 7) ? 'Semana que vem' : week === M.addDays(thisWeek, -7) ? 'Semana passada' : 'Semana';
    var estado = s.complete ? '<span class="chip hit">✓ completa</span>'
      : s.current ? '<span class="chip">' + (s.daysLeft === 0 ? 'último dia' : 'faltam ' + plural(s.daysLeft, 'dia', 'dias')) + '</span>'
      : s.past && s.total ? '<span class="chip missed">ficaram ' + (s.total - s.done) + ' sem fazer</span>' : '';

    var h = '<div class="week">' +
      '<div class="week-ring" title="' + (s.total ? s.done + ' de ' + plural(s.total, 'meta', 'metas') + ' (' + s.pct + '%)' : 'Nenhuma meta nesta semana') + '">' +
      ring(s.pct, s.total ? s.pct + '%' : '–', !s.total) + '</div>' +
      '<div class="week-main">' +
      '<div class="week-head"><h2>' + nome + '</h2><span class="muted">' + range(s) + '</span>' + estado +
      '<span class="week-nav">' +
      '<button class="btn" data-action="go" data-week="' + prev + '" title="Semana anterior" aria-label="Semana anterior">‹</button>' +
      (s.current ? '' : '<button class="btn" data-action="go" data-week="" title="Voltar para esta semana">Hoje</button>') +
      '<button class="btn" data-action="go" data-week="' + next + '" title="Próxima semana" aria-label="Próxima semana">›</button></span></div>' +
      (list.length ? '<ul class="week-list">' + list.map(function (g) { return item(g, week); }).join('') + '</ul>'
        : '<p class="empty">Nenhuma meta ' + (s.current ? 'para esta semana ainda.' : 'nesta semana.') + '</p>') +
      '<input class="week-add" maxlength="120" data-week="' + week + '" placeholder="+ meta da semana, como “Ler Raízes do Brasil” (digite e Enter)" aria-label="Nova meta da semana">' +
      '</div>';

    /* ao lado: a semana seguinte, para planejar, e como terminou a anterior */
    var proximas = M.weekGoals(st, next);
    h += '<div class="week-side">' +
      '<h4>' + (s.current ? 'Semana que vem' : 'Semana seguinte') + '</h4>' +
      (proximas.length ? '<ul>' + proximas.slice(0, 4).map(function (g) { return '<li' + (g.done ? ' class="muted"' : '') + '>' + M.esc(g.text) + '</li>'; }).join('') +
        (proximas.length > 4 ? '<li class="muted">+ ' + (proximas.length - 4) + '</li>' : '') + '</ul>' : '') +
      '<input class="week-add" maxlength="120" data-week="' + next + '" data-side="1" placeholder="+ planejar" aria-label="Nova meta da semana seguinte">' +
      '<h4 class="gap">' + (s.current ? 'Semana passada' : 'Semana anterior') + '</h4>' +
      (sp.total
        ? '<div><span class="chip' + (sp.complete ? ' hit' : '') + '">' + (sp.complete ? '✓ ' : '') + sp.done + ' de ' + sp.total + '</span></div>' +
          (sp.done < sp.total ? '<button class="link" data-action="pull" data-from="' + prev + '" data-to="' + week + '">trazer ' + plural(sp.total - sp.done, 'pendente', 'pendentes') + ' para cá</button>' : '')
        : '<div class="muted">sem metas</div>') +
      '</div></div>';
    root.innerHTML = h;
  }

  function onKeydown(ev) {
    var el = ev.target;
    if (!el.classList.contains('week-add')) return;
    if (ev.key === 'Escape') { el.value = ''; el.blur(); ev.stopPropagation(); return; }
    if (ev.key !== 'Enter' || !el.value.trim()) return;
    var week = el.getAttribute('data-week'), side = el.hasAttribute('data-side');
    M.addWeekGoal(T.app.state, week, el.value);
    T.app.commit();
    var again = root.querySelector('.week-add[data-week="' + week + '"]' + (side ? '[data-side]' : ':not([data-side])'));
    if (again) again.focus();   // continua digitando a próxima meta
  }

  function onChange(ev) {
    var el = ev.target;
    if (!el.hasAttribute('data-week-goal')) return;
    M.toggleWeekGoal(T.app.state, el.getAttribute('data-week'), el.getAttribute('data-week-goal'));
    T.app.commit();
  }

  function onClick(ev) {
    var el = ev.target.closest('[data-action]');
    if (!el) return;
    var st = T.app.state, week = el.getAttribute('data-week'), id = el.getAttribute('data-id');
    switch (el.getAttribute('data-action')) {
      case 'go': shown = week || null; render(); break;
      case 'delete': M.deleteWeekGoal(st, week, id); T.app.commit(); break;
      case 'rename':
        var g = M.weekGoals(st, week).filter(function (x) { return x.id === id; })[0];
        var text = g && prompt('Meta da semana:', g.text);
        if (text && text.trim()) { M.renameWeekGoal(st, week, id, text); T.app.commit(); }
        break;
      case 'pull':
        M.moveWeekPending(st, el.getAttribute('data-from'), el.getAttribute('data-to')); T.app.commit();
        break;
    }
  }

  function init() {
    root = document.getElementById('week');
    if (!root) return;
    root.addEventListener('keydown', onKeydown);
    root.addEventListener('change', onChange);
    root.addEventListener('click', onClick);
  }

  T.weekView = { init: init, render: render };
})();
