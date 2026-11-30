(function () {
  'use strict';
  var M = window.Tracker.model, S = window.Tracker.store, K = 'tracker.test';
  if (!S) { test('store.js carregado', function () { throw new Error('Tracker.store não existe'); }); return; }

  function clean() { localStorage.removeItem(K); localStorage.removeItem(K + '.corrompido'); }
  function throws(fn) { try { fn(); } catch (e) { return e.message; } return null; }

  test('load sem dados devolve estado vazio sem aviso', function () {
    clean();
    eq(S.load(K), { state: M.emptyState(), warning: null });
  });
  test('save e load fazem ida e volta', function () {
    clean();
    var s = M.emptyState();
    M.addTopic(s, { name: 'Ler', type: 'habit' }, '2026-11-30');
    M.toggleMark(s, s.topics[0].id, '2026-11-30');
    eq(S.save(s, K), true);
    eq(S.load(K).state, s);
    clean();
  });
  test('JSON ilegível: guarda cópia, abre vazio e avisa', function () {
    clean();
    localStorage.setItem(K, '{nao json');
    var r = S.load(K);
    eq(r.state, M.emptyState());
    eq(typeof r.warning, 'string');
    eq(localStorage.getItem(K + '.corrompido'), '{nao json');
    clean();
  });
  test('formato desconhecido é tratado como ilegível', function () {
    clean();
    localStorage.setItem(K, '{"version":2}');
    var r = S.load(K);
    eq(r.state, M.emptyState());
    eq(localStorage.getItem(K + '.corrompido'), '{"version":2}');
    clean();
  });
  test('parseBackup aceita backup válido e normaliza', function () {
    var s = S.parseBackup('{"version":1,"topics":[],"days":{"2026-11-10":{}}}');
    eq(s.days['2026-11-10'], { tasks: [], notesHtml: '', marks: [] });
  });
  test('parseBackup recusa JSON inválido e formato errado', function () {
    eq(throws(function () { S.parseBackup('abc'); }), 'O arquivo não é um JSON válido.');
    eq(throws(function () { S.parseBackup('{"version":3}'); }), 'O arquivo não é um backup deste tracker.');
  });
  test('a chave de produção é tracker.v1', function () {
    eq(S.KEY, 'tracker.v1');
  });
})();
