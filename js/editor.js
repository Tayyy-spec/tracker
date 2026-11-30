(function () {
  'use strict';
  var T = window.Tracker = window.Tracker || {};

  var ALLOWED = { B: 'b', STRONG: 'strong', I: 'i', EM: 'em', S: 's', STRIKE: 'strike', U: 'u', BR: 'br', SPAN: 'span', FONT: 'span' };
  var DROPPED = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, TEMPLATE: 1 };
  var BLOCKS = { DIV: 1, P: 1, LI: 1, H1: 1, H2: 1, H3: 1, H4: 1 };

  var TEXT_COLORS = ['#222222', '#c62828', '#ef6c00', '#2e7d32', '#1565c0', '#6a1b9a'];
  var MARK_COLORS = ['transparent', '#fff59d', '#c8e6c9', '#bbdefb', '#f8bbd0', '#ffe0b2'];

  function cleanChildren(node, doc) {
    var frag = doc.createDocumentFragment();
    Array.prototype.forEach.call(node.childNodes, function (child) {
      if (child.nodeType === 3) { frag.appendChild(doc.createTextNode(child.nodeValue)); return; }
      if (child.nodeType !== 1) return;
      var tag = child.tagName;
      if (DROPPED[tag]) return;
      var inner = cleanChildren(child, doc);
      if (ALLOWED[tag]) {
        var el = doc.createElement(ALLOWED[tag]);
        if (tag === 'FONT' && child.getAttribute('color')) el.style.color = child.getAttribute('color');
        if (child.style && child.style.color) el.style.color = child.style.color;
        // #222222 é o botão "cor padrão": gravar sem cor para acompanhar o tema.
        if (el.style.color === 'rgb(34, 34, 34)') el.style.color = '';
        if (child.style && child.style.backgroundColor) el.style.backgroundColor = child.style.backgroundColor;
        el.appendChild(inner);
        frag.appendChild(el);
      } else {
        if (BLOCKS[tag] && frag.childNodes.length) frag.appendChild(doc.createElement('br'));
        frag.appendChild(inner);
      }
    });
    return frag;
  }

  function sanitize(html) {
    if (!html) return '';
    var doc = new DOMParser().parseFromString('<body>' + html + '</body>', 'text/html');
    var out = doc.createElement('div');
    out.appendChild(cleanChildren(doc.body, doc));
    return out.innerHTML;
  }

  function exec(cmd, value) {
    var isColor = cmd === 'foreColor' || cmd === 'hiliteColor';
    document.execCommand('styleWithCSS', false, isColor);
    document.execCommand(cmd, false, value == null ? null : value);
    // Volta ao modo de tags para que Ctrl+B / Ctrl+I gerem <b>/<i>, que o sanitize mantém.
    document.execCommand('styleWithCSS', false, false);
  }

  var ICON_COLOR = '<span class="ic-color">A</span>';
  var ICON_MARK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg>';

  // Botão com ícone que abre uma paleta de cores ao clicar.
  function palette(cmd, colors, label, icon) {
    return '<span class="tb-pop-wrap">' +
      '<button type="button" class="tb-btn tb-toggle" title="' + label + '" aria-label="' + label + '" aria-haspopup="true" aria-expanded="false">' + icon + '</button>' +
      '<span class="tb-pop" role="group" aria-label="' + label + '" hidden>' +
      colors.map(function (c) {
        var none = c === 'transparent';
        return '<button type="button" class="tb-sw' + (none ? ' none' : '') + '" data-cmd="' + cmd + '" data-value="' + c +
          '" style="background:' + (none ? '#fff' : c) + '" title="' + (none ? 'Sem marca-texto' : (c === '#222222' ? 'Cor padrão' : c)) + '"></button>';
      }).join('') + '</span></span>';
  }

  function toolbarHtml() {
    return '<div class="toolbar" role="toolbar" aria-label="Formatação">' +
      '<button type="button" class="tb-btn" data-cmd="bold" title="Negrito (Ctrl+B)"><b>N</b></button>' +
      '<button type="button" class="tb-btn" data-cmd="italic" title="Itálico (Ctrl+I)"><i>I</i></button>' +
      '<button type="button" class="tb-btn" data-cmd="strikeThrough" title="Riscado"><s>S</s></button>' +
      palette('foreColor', TEXT_COLORS, 'Cor do texto', ICON_COLOR) +
      palette('hiliteColor', MARK_COLORS, 'Marca-texto', ICON_MARK) +
      '</div>';
  }

  function closePalettes(except) {
    Array.prototype.forEach.call(document.querySelectorAll('.tb-pop'), function (pop) {
      if (pop === except) return;
      pop.hidden = true;
      pop.previousElementSibling.setAttribute('aria-expanded', 'false');
    });
  }

  var outsideBound = false;
  function bindToolbar(container) {
    // mousedown + preventDefault mantém a seleção de texto no campo editável.
    container.addEventListener('mousedown', function (ev) {
      var toggle = ev.target.closest('.tb-toggle');
      if (toggle && container.contains(toggle)) {
        ev.preventDefault();
        var pop = toggle.nextElementSibling;
        closePalettes(pop);
        pop.hidden = !pop.hidden;
        toggle.setAttribute('aria-expanded', String(!pop.hidden));
        return;
      }
      var btn = ev.target.closest('[data-cmd]');
      if (!btn || !container.contains(btn)) return;
      ev.preventDefault();
      exec(btn.getAttribute('data-cmd'), btn.getAttribute('data-value'));
      closePalettes(null);
    });
    if (!outsideBound) {
      outsideBound = true;
      document.addEventListener('mousedown', function (ev) {
        if (!ev.target.closest || !ev.target.closest('.tb-pop-wrap')) closePalettes(null);
      });
    }
  }

  function bindPlainPaste(container) {
    container.addEventListener('paste', function (ev) {
      if (!ev.target.closest || !ev.target.closest('.rich')) return;
      ev.preventDefault();
      var text = (ev.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, text);
    });
  }

  T.editor = { sanitize: sanitize, exec: exec, toolbarHtml: toolbarHtml, bindToolbar: bindToolbar, bindPlainPaste: bindPlainPaste };
})();
