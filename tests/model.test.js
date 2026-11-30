(function () {
  'use strict';
  var M = window.Tracker && window.Tracker.model;
  if (!M) { test('model.js carregado', function () { throw new Error('Tracker.model não existe'); }); return; }

  function fixture() {
    var s = M.emptyState();
    s.topics.push({ id: 'h1', name: 'Exercício', emoji: '', color: '#e4572e', category: 'Saúde', type: 'habit', archived: false, createdAt: '2026-11-01' });
    s.topics.push({ id: 'c1', name: 'Livros', emoji: '', color: '#3d5a80', category: 'Estudo', type: 'count', target: 12, manualCount: 2, archived: false, createdAt: '2026-11-01' });
    return s;
  }
  function day(s, key, marks, tasks) {
    s.days[key] = { tasks: tasks || [], notesHtml: '', marks: marks || [] };
  }

  test('dateKey usa mês base 0 e zeros à esquerda', function () {
    eq(M.dateKey(2026, 10, 5), '2026-11-05');
  });
  test('todayKey formata a data recebida', function () {
    eq(M.todayKey(new Date(2026, 10, 30)), '2026-11-30');
  });
  test('daysInMonth: fevereiro bissexto e comum', function () {
    eq(M.daysInMonth(2028, 1), 29);
    eq(M.daysInMonth(2027, 1), 28);
  });
  test('monthKeys lista todos os dias do mês', function () {
    var k = M.monthKeys(2026, 10);
    eq(k.length, 30); eq(k[0], '2026-11-01'); eq(k[29], '2026-11-30');
  });
  test('addDays cruza mês e ano', function () {
    eq(M.addDays('2026-12-01', -1), '2026-11-30');
    eq(M.addDays('2026-12-31', 1), '2027-01-01');
  });

  test('isFilled: dia sem nada não está preenchido', function () {
    eq(M.isFilled(fixture(), 'h1', '2026-11-10'), false);
  });
  test('isFilled: marca manual preenche', function () {
    var s = fixture(); day(s, '2026-11-10', ['h1']);
    eq(M.isFilled(s, 'h1', '2026-11-10'), true);
    eq(M.isFilledByTask(s, 'h1', '2026-11-10'), false);
  });
  test('isFilled: tarefa concluída ligada preenche', function () {
    var s = fixture(); day(s, '2026-11-10', [], [{ id: 'k1', html: 'x', done: true, topicId: 'h1' }]);
    eq(M.isFilled(s, 'h1', '2026-11-10'), true);
    eq(M.isFilledByTask(s, 'h1', '2026-11-10'), true);
    eq(M.isMarked(s, 'h1', '2026-11-10'), false);
  });
  test('isFilled: tarefa não concluída não preenche', function () {
    var s = fixture(); day(s, '2026-11-10', [], [{ id: 'k1', html: 'x', done: false, topicId: 'h1' }]);
    eq(M.isFilled(s, 'h1', '2026-11-10'), false);
  });

  test('toggleMark liga, desliga e remove o dia vazio', function () {
    var s = fixture();
    M.toggleMark(s, 'h1', '2026-11-10');
    eq(s.days['2026-11-10'].marks, ['h1']);
    M.toggleMark(s, 'h1', '2026-11-10');
    eq(s.days['2026-11-10'], undefined);
  });
  test('monthTotal conta os dias preenchidos do mês', function () {
    var s = fixture();
    day(s, '2026-11-01', ['h1']); day(s, '2026-11-15', ['h1']); day(s, '2026-12-01', ['h1']);
    eq(M.monthTotal(s, 'h1', 2026, 10), 2);
  });

  test('streak: hoje preenchido', function () {
    var s = fixture();
    day(s, '2026-11-28', ['h1']); day(s, '2026-11-29', ['h1']); day(s, '2026-11-30', ['h1']);
    eq(M.streak(s, 'h1', '2026-11-30'), 3);
  });
  test('streak: hoje vazio conta até ontem', function () {
    var s = fixture();
    day(s, '2026-11-28', ['h1']); day(s, '2026-11-29', ['h1']);
    eq(M.streak(s, 'h1', '2026-11-30'), 2);
  });
  test('streak: quebrada e inexistente', function () {
    var s = fixture();
    eq(M.streak(s, 'h1', '2026-11-30'), 0);
    day(s, '2026-11-27', ['h1']); day(s, '2026-11-29', ['h1']); day(s, '2026-11-30', ['h1']);
    eq(M.streak(s, 'h1', '2026-11-30'), 2);
  });
  test('streak: atravessa a virada do mês', function () {
    var s = fixture();
    day(s, '2026-11-30', ['h1']); day(s, '2026-12-01', ['h1']);
    eq(M.streak(s, 'h1', '2026-12-01'), 2);
  });

  test('countProgress soma ajuste manual e tarefas concluídas ligadas', function () {
    var s = fixture();
    day(s, '2026-11-10', [], [
      { id: 'k1', html: 'a', done: true, topicId: 'c1' },
      { id: 'k2', html: 'b', done: false, topicId: 'c1' },
      { id: 'k3', html: 'c', done: true, topicId: 'h1' }
    ]);
    eq(M.countProgress(s, s.topics[1]), 3);
  });
  test('adjustCount não fica negativo', function () {
    var s = fixture();
    M.adjustCount(s, 'c1', -5); eq(s.topics[1].manualCount, 0);
    M.adjustCount(s, 'c1', 1); eq(s.topics[1].manualCount, 1);
  });

  test('daySummary resume tarefas e tópicos com progresso', function () {
    var s = fixture();
    day(s, '2026-11-10', ['h1'], [
      { id: 'k1', html: 'a', done: true, topicId: 'c1' },
      { id: 'k2', html: 'b', done: false, topicId: null }
    ]);
    eq(M.daySummary(s, '2026-11-10'), { done: 1, total: 2, topicIds: ['h1', 'c1'] });
    eq(M.daySummary(s, '2026-11-11'), { done: 0, total: 0, topicIds: [] });
  });

  test('addTopic cria hábito e meta com meta mínima 1', function () {
    var s = M.emptyState();
    var h = M.addTopic(s, { name: '  Ler  ', type: 'habit', category: ' Estudo ' }, '2026-11-30');
    eq(h.name, 'Ler'); eq(h.category, 'Estudo'); eq(h.type, 'habit'); eq(h.archived, false);
    eq(h.createdAt, '2026-11-30'); eq(h.target, undefined);
    var c = M.addTopic(s, { name: 'Projetos', type: 'count', target: '0' }, '2026-11-30');
    eq(c.target, 1); eq(c.manualCount, 0);
    eq(s.topics.length, 2);
    eq(h.id === c.id, false);
  });
  test('updateTopic altera campos mas não o tipo', function () {
    var s = fixture();
    M.updateTopic(s, 'c1', { name: 'Leituras', target: '20', type: 'habit', archived: true });
    eq(s.topics[1].name, 'Leituras'); eq(s.topics[1].target, 20);
    eq(s.topics[1].type, 'count'); eq(s.topics[1].archived, true);
  });
  test('deleteTopic remove marcas e desvincula tarefas', function () {
    var s = fixture();
    day(s, '2026-11-10', ['h1']);
    day(s, '2026-11-11', ['h1'], [{ id: 'k1', html: 'a', done: true, topicId: 'h1' }]);
    M.deleteTopic(s, 'h1');
    eq(s.topics.map(function (t) { return t.id; }), ['c1']);
    eq(s.days['2026-11-10'], undefined);
    eq(s.days['2026-11-11'].marks, []);
    eq(s.days['2026-11-11'].tasks[0].topicId, null);
  });

  test('addTask e deleteTask; dia vazio é removido', function () {
    var s = fixture();
    var t = M.addTask(s, '2026-11-10', 'Treino');
    eq(t.done, false); eq(t.topicId, null); eq(t.html, 'Treino');
    eq(M.findTask(s, '2026-11-10', t.id).html, 'Treino');
    M.deleteTask(s, '2026-11-10', t.id);
    eq(s.days['2026-11-10'], undefined);
  });
  test('setNotes grava e limpa', function () {
    var s = fixture();
    M.setNotes(s, '2026-11-10', '<b>oi</b>');
    eq(s.days['2026-11-10'].notesHtml, '<b>oi</b>');
    M.setNotes(s, '2026-11-10', '');
    eq(s.days['2026-11-10'], undefined);
  });

  test('groupByCategory agrupa na ordem e esconde arquivados', function () {
    var s = fixture();
    s.topics.push({ id: 'h2', name: 'Sono', category: 'Saúde', type: 'habit', archived: true });
    s.topics.push({ id: 'h3', name: 'Solto', category: '', type: 'habit', archived: false });
    var g = M.groupByCategory(s.topics, false);
    eq(g.map(function (x) { return x.category; }), ['Saúde', 'Estudo', '']);
    eq(g[0].topics.map(function (t) { return t.id; }), ['h1']);
    eq(M.groupByCategory(s.topics, true)[0].topics.map(function (t) { return t.id; }), ['h1', 'h2']);
  });

  test('validate aceita só o formato da versão 1', function () {
    eq(M.validate(M.emptyState()), true);
    eq(M.validate(null), false);
    eq(M.validate({ version: 2, topics: [], days: {} }), false);
    eq(M.validate({ version: 1, topics: {}, days: {} }), false);
    eq(M.validate({ version: 1, topics: [], days: [] }), false);
  });
  test('normalize completa campos ausentes dos dias', function () {
    var s = M.normalize({ version: 1, topics: [], days: { '2026-11-10': { tasks: [{ id: 'k1', html: 'a', done: 1 }] } } });
    eq(s.days['2026-11-10'], { tasks: [{ id: 'k1', html: 'a', done: true, topicId: null }], notesHtml: '', marks: [] });
  });

  test('normalize cria o bloco de notas quando o backup é antigo', function () {
    eq(M.normalize({ version: 1, topics: [], days: {} }).notes, '');
    eq(M.normalize({ version: 1, topics: [], days: {}, notes: '<b>a</b>' }).notes, '<b>a</b>');
    eq(M.emptyState().notes, '');
  });

  test('esc escapa HTML', function () {
    eq(M.esc('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
    eq(M.esc(null), '');
  });
  test('safeColor só aceita #rrggbb', function () {
    eq(M.safeColor('#E4572e'), '#E4572e');
    eq(M.safeColor('red;background:url(x)'), '#4f7cac');
    eq(M.safeColor(undefined), '#4f7cac');
  });
})();
