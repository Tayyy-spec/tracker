(function () {
  var T = window.Tracker, M = T.model;

  function base() {
    var st = M.emptyState();
    var a = M.addTopic(st, { name: 'Livro', type: 'habit' }, '2026-11-01');
    var b = M.addTopic(st, { name: 'Inglês', type: 'habit' }, '2026-11-01');
    var c = M.addTopic(st, { name: 'Livros lidos', type: 'count', target: 4 }, '2026-11-01');
    return { st: st, a: a, b: b, c: c };
  }
  function mark(st, id, keys) { keys.forEach(function (k) { M.toggleMark(st, id, k); }); }

  test('meta do mês: guardar, limpar e limitar entre 1 e 31', function () {
    var x = base();
    M.setTopicGoal(x.st, x.a.id, '20'); eq(x.a.goal, 20);
    M.setTopicGoal(x.st, x.a.id, ''); eq(x.a.goal, 0);
    M.setTopicGoal(x.st, x.a.id, 99); eq(x.a.goal, 31);
    M.setTopicGoal(x.st, x.a.id, -3); eq(x.a.goal, 0);
    M.setTopicGoal(x.st, x.c.id, 10); eq(x.c.goal, undefined);   // tópico de quantidade não tem meta mensal
  });

  test('situação da meta: batida, no ritmo, atrasada, perdida, mês passado e mês futuro', function () {
    var nov = M.monthKeys(2026, 10);
    eq(M.goalStatus(0, 0, nov, '2026-11-15', false).status, 'none');
    eq(M.goalStatus(20, 20, nov, '2026-11-25', true).status, 'hit');
    eq(M.goalStatus(10, 20, nov, '2026-11-15', false), { status: 'ok', need: 10, left: 16 });      // 14 dias encerrados: esperado 9
    eq(M.goalStatus(5, 20, nov, '2026-11-15', false), { status: 'behind', need: 15, left: 16 });
    eq(M.goalStatus(5, 20, nov, '2026-11-15', true), { status: 'behind', need: 15, left: 15 });    // hoje já marcado não conta como dia livre
    eq(M.goalStatus(5, 20, nov, '2026-11-20', false).status, 'lost');                                // faltam 15, sobram 11
    eq(M.goalStatus(19, 20, nov, '2026-11-30', false), { status: 'ok', need: 1, left: 1 });         // último dia, ainda dá
    eq(M.goalStatus(19, 20, nov, '2026-11-30', true).status, 'lost');
    eq(M.goalStatus(19, 20, nov, '2026-12-01', false), { status: 'missed', need: 1, left: 0 });
    eq(M.goalStatus(0, 20, nov, '2026-10-31', false), { status: 'future', need: 20, left: 30 });
    eq(M.goalStatus(0, 20, nov, '2026-11-01', false).status, 'ok');                                  // primeiro dia: ninguém está atrasado
  });

  test('resumo do mês: dias, metas, sequência, tarefas e comparação com o mês anterior', function () {
    var x = base(), st = x.st;
    M.setTopicGoal(st, x.a.id, 3); M.setTopicGoal(st, x.b.id, 10);
    mark(st, x.a.id, ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-10', '2026-10-30', '2026-10-31']);
    mark(st, x.b.id, ['2026-11-03']);
    var t1 = M.addTask(st, '2026-11-05', 'ler'); t1.done = true; t1.topicId = x.b.id;   // tarefa concluída também preenche o dia
    M.addTask(st, '2026-11-05', 'outra');
    var t3 = M.addTask(st, '2026-12-01', 'fora do mês'); t3.done = true;
    var s = M.monthSummary(st, 2026, 10, '2026-11-12');
    eq(s.topics.map(function (t) { return [t.name, t.filled, t.goal, t.status, t.bestRun]; }),
      [['Livro', 4, 3, 'hit', 3], ['Inglês', 2, 10, 'behind', 1]]);
    eq([s.goalsSet, s.goalsHit, s.filledTotal, s.prevFilledTotal, s.tasksDone, s.tasksTotal, s.days], [2, 1, 6, 2, 1, 2, 30]);
    eq(s.counts, [{ id: x.c.id, name: 'Livros lidos', emoji: '', color: s.counts[0].color, done: 0, target: 4, hit: false }]);
    M.updateTopic(st, x.b.id, { archived: true });
    eq(M.monthSummary(st, 2026, 10, '2026-11-12').topics.length, 1);   // arquivado sai do resumo
    eq(M.monthSummary(st, 2026, 0, '2026-11-12').prevFilledTotal, 0);  // janeiro compara com dezembro do ano anterior, sem erro
  });

  test('objetivos: criar, etapas, porcentagem, prazo e conclusão', function () {
    var st = M.emptyState();
    var g = M.addGoal(st, '  Ler 4 livros  ', '2026-11-30');
    eq([g.title, g.due, g.done, g.steps.length, st.goals.length], ['Ler 4 livros', '', false, 0, 1]);
    eq(M.goalProgress(g, '2026-11-30'), { done: 0, total: 0, complete: false, pct: 0, daysLeft: null, late: false });
    M.updateGoal(st, g.id, { done: true });
    eq(M.goalProgress(g, '2026-11-30').pct, 100);
    M.updateGoal(st, g.id, { done: false, due: '2026-12-31', title: '   ' });   // título vazio não apaga o nome
    eq([g.title, g.due], ['Ler 4 livros', '2026-12-31']);
    eq(M.goalProgress(g, '2026-11-30').daysLeft, 31);
    M.addGoalStep(st, g.id, 'Livro 1'); M.addGoalStep(st, g.id, 'Livro 2'); M.addGoalStep(st, g.id, '   ');
    eq(g.steps.length, 2);
    M.toggleGoalStep(st, g.id, g.steps[0].id);
    eq(M.goalProgress(g, '2027-01-02'), { done: 1, total: 2, complete: false, pct: 50, daysLeft: -2, late: true });
    M.toggleGoalStep(st, g.id, g.steps[1].id);
    var p = M.goalProgress(g, '2027-01-02');
    eq([p.complete, p.pct, p.late], [true, 100, false]);   // concluído não fica "atrasado"
    M.deleteGoalStep(st, g.id, g.steps[0].id); eq(g.steps.length, 1);
    M.updateGoal(st, g.id, { due: 'amanhã' }); eq(g.due, '');
    M.deleteGoal(st, g.id); eq(st.goals.length, 0);
    eq(M.daysBetween('2026-02-27', '2026-03-01'), 2);
  });

  test('backup antigo (sem metas nem objetivos) continua abrindo, e os novos campos sobrevivem ao backup', function () {
    var old = T.store.parseBackup('{"version":1,"topics":[{"id":"t_1","name":"Livro","type":"habit"}],"days":{},"notes":""}');
    eq([old.goals, old.topics[0].goal], [[], 0]);
    var st = M.emptyState(), tp = M.addTopic(st, { name: 'Livro', type: 'habit' });
    M.setTopicGoal(st, tp.id, 12);
    var g = M.addGoal(st, 'Curso', '2026-11-30'); M.addGoalStep(st, g.id, 'Módulo 1'); M.toggleGoalStep(st, g.id, g.steps[0].id);
    M.updateGoal(st, g.id, { due: '2026-12-20' });
    var back = T.store.parseBackup(JSON.stringify(st));
    eq([back.topics[0].goal, back.goals[0].title, back.goals[0].due, back.goals[0].steps[0].done], [12, 'Curso', '2026-12-20', true]);
    var sujo = T.store.parseBackup('{"version":1,"topics":[],"days":{},"goals":[null,{"id":"g1","title":"ok","steps":[{"id":"s1"},7],"due":"x"},{"title":"sem id"}]}');
    eq(sujo.goals, [{ id: 'g1', title: 'ok', due: '', done: false, createdAt: '', steps: [{ id: 's1', text: '', done: false }] }]);
  });
})();
