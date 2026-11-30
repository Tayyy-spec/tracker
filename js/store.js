(function () {
  'use strict';
  var T = window.Tracker = window.Tracker || {};
  var M = T.model;
  var KEY = 'tracker.v1';

  function load(key) {
    key = key || KEY;
    var raw;
    try { raw = localStorage.getItem(key); }
    catch (e) {
      return { state: M.emptyState(), warning: 'Não foi possível acessar o armazenamento do navegador. Suas alterações não serão salvas.' };
    }
    if (raw == null) return { state: M.emptyState(), warning: null };
    try {
      var obj = JSON.parse(raw);
      if (!M.validate(obj)) throw new Error('formato');
      return { state: M.normalize(obj), warning: null };
    } catch (e) {
      try { localStorage.setItem(key + '.corrompido', raw); } catch (e2) { /* sem espaço: segue sem a cópia */ }
      return {
        state: M.emptyState(),
        warning: 'Os dados salvos estavam ilegíveis. Uma cópia foi guardada em "' + key + '.corrompido" e a página abriu vazia.'
      };
    }
  }

  function save(state, key) {
    try { localStorage.setItem(key || KEY, JSON.stringify(state)); return true; }
    catch (e) { return false; }
  }

  function parseBackup(text) {
    var obj;
    try { obj = JSON.parse(text); }
    catch (e) { throw new Error('O arquivo não é um JSON válido.'); }
    if (!M.validate(obj)) throw new Error('O arquivo não é um backup deste tracker.');
    return M.normalize(obj);
  }

  function exportFile(state) {
    var name = 'tracker-backup-' + M.todayKey() + '.json', text = JSON.stringify(state, null, 2);
    /* no celular, abre a folha de compartilhar ("Salvar em Arquivos"), que funciona também com o tracker
       instalado na tela inicial; se o aparelho não aceitar, cai no download comum */
    try {
      var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      var file = touch && typeof File === 'function' ? new File([text], name, { type: 'application/json' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: name }).catch(function (err) {
          if (!err || err.name !== 'AbortError') downloadFile(text, name);
        });
        return;
      }
    } catch (e) { /* segue para o download comum */ }
    downloadFile(text, name);
  }

  function downloadFile(text, name) {
    var blob = new Blob([text], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function importFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        try { resolve(parseBackup(String(reader.result))); }
        catch (e) { reject(e); }
      };
      reader.onerror = function () { reject(new Error('Não foi possível ler o arquivo.')); };
      reader.readAsText(file);
    });
  }

  function loadPref(name, fallback) {
    try { var v = localStorage.getItem('tracker.' + name); return v == null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function savePref(name, value) {
    try { localStorage.setItem('tracker.' + name, value); } catch (e) { /* preferência não é essencial */ }
  }

  T.store = { loadPref: loadPref, savePref: savePref, KEY: KEY, load: load, save: save, parseBackup: parseBackup, exportFile: exportFile, importFile: importFile };
})();
