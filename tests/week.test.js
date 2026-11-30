(function () {
  var T = window.Tracker, M = T.model;

  test('a semana começa no domingo, como o calendário', function () {
    eq(M.weekStart('2026-12-06'), '2026-12-06');   // domingo
    eq(M.weekStart('2026-12-07'), '2026-12-06');   // segunda
    eq(M.weekStart('2026-12-12'), '2026-12-06');   // sábado
    eq(M.weekStart('2026-12-13'), '2026-12-13');
    eq(M.weekStart('2026-12-01'), '2026-11-29');   // semana que atravessa o mês
    eq(M.weekStart('2027-01-01'), '2026-12-27');   // e o ano
  });

  test('metas da semana: criar, marcar, renomear, excluir e resumo', function () {
    var st = M.emptyState(), w = '2026-12-06';
    eq(M.weekSummary(st, w, '2026-12-09'), { start: w, end: '2026-12-12', total: 0, done: 0, pct: 0, complete: false, current: true, past: false, future: false, daysLeft: 3 });
    var a = M.addWeekGoal(st, '2026-12-09', '  Ler Raízes do Brasil ');   // qualquer dia da semana cai na mesma lista
    var b = M.addWeekGoal(st, w, 'Escrever a resenha');
    eq(M.addWeekGoal(st, w, '   '), null);
    M.addWeekGoal(st, w, 'Módulo 2 de DevOps');
    eq([Object.keys(st.weeks), a.text, st.weeks[w].length], [[w], 'Ler Raízes do Brasil', 3]);
    M.toggleWeekGoal(st, w, a.id); M.toggleWeekGoal(st, w, b.id);
    var s = M.weekSummary(st, w, '2026-12-12');
    eq([s.done, s.total, s.pct, s.complete, s.daysLeft], [2, 3, 67, false, 0]);
    M.renameWeekGoal(st, w, b.id, 'Resenha pronta'); M.renameWeekGoal(st, w, b.id, '  ');
    eq(st.weeks[w][1].text, 'Resenha pronta');
    M.deleteWeekGoal(st, w, st.weeks[w][2].id);
    eq(M.weekSummary(st, w, '2026-12-12').complete, true);
    eq([M.weekSummary(st, w, '2026-12-13').past, M.weekSummary(st, w, '2026-12-13').current, M.weekSummary(st, w, '2026-12-13').daysLeft], [true, false, null]);
    eq(M.weekSummary(st, w, '2026-12-05').future, true);
    M.deleteWeekGoal(st, w, a.id); M.deleteWeekGoal(st, w, b.id);
    eq(st.weeks, {});   // semana vazia não fica guardada
  });

  test('trazer as pendentes da semana passada', function () {
    var st = M.emptyState(), w1 = '2026-11-29', w2 = '2026-12-06';
    var a = M.addWeekGoal(st, w1, 'Livro 1'), b = M.addWeekGoal(st, w1, 'Resenha 1');
    M.addWeekGoal(st, w2, 'Livro 2');
    M.toggleWeekGoal(st, w1, a.id);
    eq(M.moveWeekPending(st, w1, w2), 1);
    eq([st.weeks[w1].map(function (g) { return g.text; }), st.weeks[w2].map(function (g) { return g.text; })], [['Livro 1'], ['Livro 2', 'Resenha 1']]);
    eq(M.moveWeekPending(st, w1, w2), 0);   // nada mais pendente
    M.toggleWeekGoal(st, w1, a.id);         // desmarca: agora a única meta da semana está pendente
    eq(M.moveWeekPending(st, w1, w2), 1);
    eq([st.weeks[w1], st.weeks[w2].length], [undefined, 3]);
    eq(M.moveWeekPending(st, w2, w2), 0);
  });

  test('metas da semana sobrevivem ao backup, e backup antigo abre sem elas', function () {
    var st = M.emptyState();
    var g = M.addWeekGoal(st, '2026-12-08', 'Ler um livro'); M.toggleWeekGoal(st, '2026-12-06', g.id);
    var back = T.store.parseBackup(JSON.stringify(st));
    eq(back.weeks, { '2026-12-06': [{ id: g.id, text: 'Ler um livro', done: true }] });
    eq(T.store.parseBackup('{"version":1,"topics":[],"days":{}}').weeks, {});
    var sujo = T.store.parseBackup('{"version":1,"topics":[],"days":{},"weeks":{"2026-12-09":[{"id":"w1","text":"ok"},null,{"id":"w2","text":"  "}],"lixo":[{"id":"w3","text":"x"}],"2026-12-13":"nada"}}');
    eq(sujo.weeks, { '2026-12-06': [{ id: 'w1', text: 'ok', done: false }] });   // data no meio da semana é corrigida para o domingo
  });
})();
