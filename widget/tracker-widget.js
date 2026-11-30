// Widget do Tracker para o aplicativo Scriptable (iPhone).
//
// Como funciona: o widget lê o arquivo de backup mais recente do Tracker
// (tracker-backup-AAAA-MM-DD.json) e mostra as tarefas de hoje e o progresso do mês.
// Ele NÃO lê o Tracker ao vivo: mostra a situação do último backup exportado.
//
// Onde deixar o backup: na pasta "Scriptable" do iCloud Drive (Arquivos > iCloud Drive > Scriptable).
// Se preferir outra pasta, crie no Scriptable um "File Bookmark" chamado  tracker  apontando para ela.
//
// Tipos de widget (escreva no campo "Parameter" ao configurar o widget, ou deixe vazio):
//   tarefas    lista das tarefas de hoje
//   progresso  quadradinhos do mês, por tópico
//   resumo     quantas tarefas feitas hoje e a próxima pendente
//   (vazio)    pequeno = resumo, médio = tarefas, grande = tarefas + progresso

const BOOKMARK = 'tracker';
const ARQUIVO = /^\.?tracker-backup.*\.json(\.icloud)?$/i;
const COR = { fundo: '#0d1117', texto: '#f0f6fc', apagado: '#9198a1', verde: '#39d353', vazio: '#151b23', borda: '#3d444d', hoje: '#f78166' };
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// ---------------------------------------------------------------- contas (sem tela)
function chaveDoDia(d) {
  const m = d.getMonth() + 1, dia = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dia < 10 ? '0' : '') + dia;
}
function diasDoMes(d) {
  const n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), out = [];
  for (let i = 1; i <= n; i++) out.push(chaveDoDia(new Date(d.getFullYear(), d.getMonth(), i)));
  return out;
}
function diaAnterior(chave) {
  const p = chave.split('-').map(Number);
  return chaveDoDia(new Date(p[0], p[1] - 1, p[2] - 1));
}
function textoPuro(html) {
  return String(html || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}
function dadosValidos(o) {
  return !!o && o.version === 1 && Array.isArray(o.topics) && !!o.days && typeof o.days === 'object';
}
// um quadradinho conta como preenchido se foi marcado ou se há tarefa concluída daquele tópico no dia
function preenchido(estado, topicoId, chave) {
  const d = estado.days[chave];
  if (!d) return false;
  if ((d.marks || []).indexOf(topicoId) !== -1) return true;
  return (d.tasks || []).some(function (t) { return t.done && t.topicId === topicoId; });
}
function sequencia(estado, topicoId, hoje) {
  let chave = preenchido(estado, topicoId, hoje) ? hoje : diaAnterior(hoje), n = 0;
  while (preenchido(estado, topicoId, chave)) { n++; chave = diaAnterior(chave); }
  return n;
}
function resumir(estado, agora) {
  const hoje = chaveDoDia(agora), dia = estado.days[hoje] || { tasks: [], marks: [] };
  const porId = {};
  estado.topics.forEach(function (t) { porId[t.id] = t; });
  const tarefas = (dia.tasks || []).map(function (t) {
    const tp = porId[t.topicId];
    return { texto: textoPuro(t.html), feita: !!t.done, cor: tp && /^#[0-9a-fA-F]{6}$/.test(tp.color || '') ? tp.color : COR.apagado };
  }).filter(function (t) { return t.texto; });
  const mes = diasDoMes(agora);
  const topicos = estado.topics.filter(function (t) { return !t.archived && t.type !== 'count'; }).map(function (t) {
    const marcas = mes.map(function (k) { return preenchido(estado, t.id, k); });
    return {
      nome: ((t.emoji ? t.emoji + ' ' : '') + t.name).trim(), cor: /^#[0-9a-fA-F]{6}$/.test(t.color || '') ? t.color : COR.apagado,
      marcas: marcas, total: marcas.filter(Boolean).length, sequencia: sequencia(estado, t.id, hoje), hoje: preenchido(estado, t.id, hoje)
    };
  });
  return {
    hoje: hoje, diaDoMes: agora.getDate(), dias: mes.length,
    titulo: DIAS[agora.getDay()] + ', ' + agora.getDate() + ' ' + MESES[agora.getMonth()],
    tarefas: tarefas, feitas: tarefas.filter(function (t) { return t.feita; }).length,
    proxima: (tarefas.filter(function (t) { return !t.feita; })[0] || {}).texto || '',
    topicos: topicos
  };
}
function tipoDoWidget(parametro, tamanho) {
  const p = String(parametro || '').trim().toLowerCase();
  if (p === 'tarefas' || p === 'progresso' || p === 'resumo') return p;
  return tamanho === 'small' ? 'resumo' : tamanho === 'large' ? 'tudo' : 'tarefas';
}

// ---------------------------------------------------------------- arquivo de backup
async function lerBackup() {
  let fm;
  try { fm = FileManager.iCloud(); fm.documentsDirectory(); } catch (e) { fm = FileManager.local(); }
  const pastas = [];
  try { if (fm.bookmarkExists(BOOKMARK)) pastas.push(fm.bookmarkedPath(BOOKMARK)); } catch (e) { /* sem atalho: usa a pasta do Scriptable */ }
  pastas.push(fm.documentsDirectory());

  let melhor = null;
  pastas.forEach(function (pasta) {
    let nomes = [];
    try { nomes = fm.listContents(pasta); } catch (e) { return; }
    nomes.filter(function (n) { return ARQUIVO.test(n); }).forEach(function (n) {
      // arquivo ainda não baixado do iCloud aparece como ".nome.json.icloud"
      const real = /\.icloud$/i.test(n) ? n.replace(/^\./, '').replace(/\.icloud$/i, '') : n;
      const caminho = fm.joinPath(pasta, real);
      let data = null;
      try { data = fm.modificationDate(fm.joinPath(pasta, n)); } catch (e) { /* segue sem a data */ }
      const quando = data ? data.getTime() : 0;
      if (!melhor || quando > melhor.quando || (quando === melhor.quando && real > melhor.nome)) melhor = { caminho: caminho, nome: real, quando: quando, data: data };
    });
  });
  if (!melhor) return { erro: 'Nenhum backup encontrado.\nNo Tracker, toque em "Exportar backup" e salve em Arquivos > iCloud Drive > Scriptable.' };
  try { await fm.downloadFileFromiCloud(melhor.caminho); } catch (e) { /* arquivo local: não precisa baixar */ }
  let estado;
  try { estado = JSON.parse(fm.readString(melhor.caminho)); } catch (e) { return { erro: 'Não consegui ler o arquivo ' + melhor.nome + '.' }; }
  if (!dadosValidos(estado)) return { erro: 'O arquivo ' + melhor.nome + ' não é um backup do Tracker.' };
  return { estado: estado, data: melhor.data, nome: melhor.nome };
}

// ---------------------------------------------------------------- desenho
function texto(onde, str, tamanho, cor, peso) {
  const t = onde.addText(str);
  t.font = peso === 'forte' ? Font.boldSystemFont(tamanho) : peso === 'medio' ? Font.semiboldSystemFont(tamanho) : Font.systemFont(tamanho);
  t.textColor = new Color(cor);
  return t;
}
function cabecalho(w, r) {
  const linha = w.addStack();
  linha.layoutHorizontally(); linha.centerAlignContent();
  texto(linha, 'Hoje', 13, COR.texto, 'forte');
  linha.addSpacer(6);
  texto(linha, r.titulo, 12, COR.apagado);
  linha.addSpacer();
  if (r.tarefas.length) texto(linha, r.feitas + '/' + r.tarefas.length, 13, r.feitas === r.tarefas.length ? COR.verde : COR.texto, 'medio');
}
function listaDeTarefas(w, r, limite) {
  if (!r.tarefas.length) { w.addSpacer(6); texto(w, 'Nenhuma tarefa para hoje no último backup.', 12, COR.apagado); return; }
  // as pendentes vêm primeiro, para caber o que importa
  const ordem = r.tarefas.filter(function (t) { return !t.feita; }).concat(r.tarefas.filter(function (t) { return t.feita; }));
  const sobra = ordem.length > limite;
  ordem.slice(0, sobra ? limite - 1 : limite).forEach(function (t) {
    w.addSpacer(4);
    const linha = w.addStack();
    linha.layoutHorizontally(); linha.centerAlignContent();
    const ponto = linha.addStack();
    ponto.size = new Size(8, 8); ponto.cornerRadius = 2;
    ponto.backgroundColor = new Color(t.feita ? COR.verde : COR.vazio);
    ponto.borderWidth = 1; ponto.borderColor = new Color(t.feita ? COR.verde : t.cor);
    linha.addSpacer(7);
    const tx = texto(linha, t.texto, 12, t.feita ? COR.apagado : COR.texto);
    tx.lineLimit = 1;
    linha.addSpacer();
  });
  if (sobra) { w.addSpacer(4); texto(w, '+ ' + (ordem.length - limite + 1) + ' tarefas', 11, COR.apagado); }
}
function imagemDoProgresso(r, linhas) {
  const topicos = r.topicos.slice(0, linhas);
  const L = 320, nomeL = 82, totalL = 30, alt = 15, topo = 13, n = r.dias;
  const passo = (L - nomeL - totalL) / n, lado = Math.min(passo - 1.4, 9);
  const ctx = new DrawContext();
  ctx.size = new Size(L, topo + Math.max(1, topicos.length) * alt);
  ctx.opaque = false; ctx.respectScreenScale = true;
  ctx.setFont(Font.systemFont(7.5)); ctx.setTextColor(new Color(COR.apagado));
  [1, 5, 10, 15, 20, 25, n].forEach(function (d) { ctx.drawText(String(d), new Point(nomeL + (d - 1) * passo, 0)); });
  if (!topicos.length) { ctx.setFont(Font.systemFont(10)); ctx.drawText('Nenhum tópico no último backup.', new Point(0, topo)); return ctx.getImage(); }
  topicos.forEach(function (t, i) {
    const y = topo + i * alt;
    ctx.setFillColor(new Color(t.cor));
    ctx.fillEllipse(new Rect(0, y + 3, 5, 5));
    ctx.setFont(Font.systemFont(9.5)); ctx.setTextColor(new Color(COR.texto));
    ctx.drawText(t.nome.length > 14 ? t.nome.slice(0, 13) + '…' : t.nome, new Point(9, y - 1));
    t.marcas.forEach(function (cheio, d) {
      const q = new Path();
      q.addRoundedRect(new Rect(nomeL + d * passo, y + (alt - 3 - lado) / 2, lado, lado), 1.6, 1.6);
      ctx.addPath(q);
      ctx.setFillColor(new Color(cheio ? COR.verde : COR.vazio));
      ctx.fillPath();
      if (d + 1 === r.diaDoMes || !cheio) {
        ctx.addPath(q);
        ctx.setStrokeColor(new Color(d + 1 === r.diaDoMes ? COR.hoje : COR.borda));
        ctx.setLineWidth(d + 1 === r.diaDoMes ? 1.2 : 0.5);
        ctx.strokePath();
      }
    });
    ctx.setFont(Font.systemFont(8.5)); ctx.setTextColor(new Color(COR.apagado));
    ctx.drawText(t.total + '/' + n, new Point(L - totalL + 4, y));
  });
  return ctx.getImage();
}
function rodape(w, backup) {
  w.addSpacer();
  const d = backup.data;
  const quando = d ? d.getDate() + '/' + (d.getMonth() + 1) + ' às ' + d.getHours() + 'h' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes() : backup.nome;
  texto(w, 'backup de ' + quando, 9, COR.apagado);
}

function montar(backup, tipo, tamanho, agora) {
  const w = new ListWidget();
  w.backgroundColor = new Color(COR.fundo);
  w.setPadding(12, 14, 10, 14);
  if (backup.erro) {
    texto(w, 'Tracker', 13, COR.texto, 'forte');
    w.addSpacer(6);
    texto(w, backup.erro, 11, COR.apagado);
    return w;
  }
  const r = resumir(backup.estado, agora);
  if (tipo === 'resumo') {
    texto(w, 'Hoje · ' + r.titulo, 11, COR.apagado);
    w.addSpacer(4);
    texto(w, r.tarefas.length ? r.feitas + ' de ' + r.tarefas.length : '—', 26, r.tarefas.length && r.feitas === r.tarefas.length ? COR.verde : COR.texto, 'forte');
    texto(w, r.tarefas.length ? 'tarefas feitas' : 'sem tarefas hoje', 11, COR.apagado);
    if (r.proxima) { w.addSpacer(6); const p = texto(w, 'Próxima: ' + r.proxima, 11, COR.texto); p.lineLimit = 2; }
    w.addSpacer(6);
    const linha = w.addStack();
    linha.layoutHorizontally();
    r.topicos.slice(0, 9).forEach(function (t) {   // um quadradinho por tópico: verde se já foi feito hoje
      const q = linha.addStack();
      q.size = new Size(10, 10); q.cornerRadius = 2.5;
      q.backgroundColor = new Color(t.hoje ? COR.verde : COR.vazio);
      q.borderWidth = 1; q.borderColor = new Color(t.hoje ? COR.verde : t.cor);
      linha.addSpacer(4);
    });
  } else if (tipo === 'progresso') {
    const linha = w.addStack();
    linha.layoutHorizontally(); linha.centerAlignContent();
    texto(linha, 'Progresso', 13, COR.texto, 'forte');
    linha.addSpacer(6);
    texto(linha, MESES[agora.getMonth()] + ' ' + agora.getFullYear(), 12, COR.apagado);
    w.addSpacer(8);
    const im = w.addImage(imagemDoProgresso(r, tamanho === 'large' ? 16 : 6));
    im.applyFittingContentMode();
  } else {
    cabecalho(w, r);
    listaDeTarefas(w, r, tipo === 'tudo' ? 7 : tamanho === 'large' ? 14 : tamanho === 'small' ? 4 : 5);
    if (tipo === 'tudo') {
      w.addSpacer(10);
      const im = w.addImage(imagemDoProgresso(r, 7));
      im.applyFittingContentMode();
    }
  }
  rodape(w, backup);
  // atualiza de tempos em tempos e sempre logo depois da meia-noite, para "hoje" não ficar no dia anterior
  const emMeiaHora = new Date(agora.getTime() + 30 * 60 * 1000), virada = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1, 0, 1);
  w.refreshAfterDate = virada < emMeiaHora ? virada : emMeiaHora;
  return w;
}

// ---------------------------------------------------------------- execução no Scriptable
if (typeof ListWidget !== 'undefined' && typeof config !== 'undefined') {
  const agora = new Date();
  const tamanho = config.widgetFamily || 'medium';
  const backup = await lerBackup();
  const widget = montar(backup, tipoDoWidget(args.widgetParameter, tamanho), tamanho, agora);
  if (config.runsInWidget) Script.setWidget(widget);
  else if (tamanho === 'small') await widget.presentSmall();
  else if (tamanho === 'large') await widget.presentLarge();
  else await widget.presentMedium();
  Script.complete();
}
// (usado só nos testes, fora do Scriptable)
if (typeof module !== 'undefined' && module.exports && typeof ListWidget === 'undefined') {
  module.exports = { resumir: resumir, textoPuro: textoPuro, tipoDoWidget: tipoDoWidget, dadosValidos: dadosValidos, sequencia: sequencia, chaveDoDia: chaveDoDia, montar: montar, lerBackup: lerBackup };
}
