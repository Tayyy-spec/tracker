(function () {
  'use strict';
  var T = window.Tracker = window.Tracker || {};
  var E = T.editor;
  var root, text;

  // Só reescreve o campo quando o conteúdo salvo mudou por fora (ex.: importar backup),
  // para nunca mexer no cursor enquanto a pessoa digita.
  function render() {
    var saved = E.sanitize(T.app.state.notes || '');
    if (document.activeElement === text) return;
    if (E.sanitize(text.innerHTML) !== saved) text.innerHTML = saved;
  }

  function init() {
    root = document.getElementById('notepad');
    root.innerHTML = '<h2>Bloco de notas</h2>' + E.toolbarHtml() +
      '<div id="notepad-text" class="notepad-text rich" contenteditable="true" role="textbox" aria-multiline="true"' +
      ' aria-label="Bloco de notas" data-placeholder="Anote qualquer coisa aqui…"></div>';
    text = document.getElementById('notepad-text');
    text.addEventListener('input', function () {
      T.app.state.notes = text.textContent.trim() ? E.sanitize(text.innerHTML) : '';
      T.app.persist();
    });
    E.bindToolbar(root);
    E.bindPlainPaste(root);
  }

  T.notepad = { init: init, render: render };
})();
