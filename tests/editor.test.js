(function () {
  'use strict';
  var E = window.Tracker.editor;
  if (!E) { test('editor.js carregado', function () { throw new Error('Tracker.editor não existe'); }); return; }

  test('sanitize mantém negrito, itálico e riscado', function () {
    eq(E.sanitize('<b>a</b><i>b</i><s>c</s><strike>d</strike>'), '<b>a</b><i>b</i><s>c</s><strike>d</strike>');
  });
  test('sanitize remove script com o conteúdo', function () {
    eq(E.sanitize('a<script>alert(1)<\/script>b<style>x{}</style>'), 'ab');
  });
  test('sanitize remove tags não permitidas e atributos de evento', function () {
    eq(E.sanitize('<img src="x" onerror="alert(1)"><a href="javascript:x" onclick="y">link</a>'), 'link');
    eq(E.sanitize('<b onclick="x" class="y" id="z">a</b>'), '<b>a</b>');
  });
  test('sanitize mantém só cor e cor de fundo no style', function () {
    eq(E.sanitize('<span style="color: rgb(198, 40, 40); font-size: 40px; position: fixed">x</span>'),
      '<span style="color: rgb(198, 40, 40);">x</span>');
    eq(E.sanitize('<span style="background-color: rgb(255, 245, 157);">x</span>'),
      '<span style="background-color: rgb(255, 245, 157);">x</span>');
  });
  test('sanitize converte font color em span', function () {
    eq(E.sanitize('<font color="#c62828">x</font>'), '<span style="color: rgb(198, 40, 40);">x</span>');
  });
  test('sanitize transforma div e p em quebra de linha', function () {
    eq(E.sanitize('a<div>b</div><p>c</p>'), 'a<br>b<br>c');
  });
  test('sanitize preserva texto escapado', function () {
    eq(E.sanitize('1 &lt; 2 &amp; 3'), '1 &lt; 2 &amp; 3');
    eq(E.sanitize(''), '');
    eq(E.sanitize(null), '');
  });
  test('toolbarHtml tem os cinco recursos', function () {
    var h = E.toolbarHtml();
    ['data-cmd="bold"', 'data-cmd="italic"', 'data-cmd="strikeThrough"', 'data-cmd="foreColor"', 'data-cmd="hiliteColor"']
      .forEach(function (s) { eq(h.indexOf(s) !== -1, true); });
  });
})();
