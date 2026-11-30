(function () {
  'use strict';
  var T = window.Tracker = window.Tracker || {};
  var DEFAULT_COLOR = '#4f7cac';

  // ---------- datas ----------
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function dateKey(y, m, d) { return y + '-' + pad(m + 1) + '-' + pad(d); }
  function todayKey(now) {
    now = now || new Date();
    return dateKey(now.getFullYear(), now.getMonth(), now.getDate());
  }
  function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }
  function monthKeys(y, m) {
    var out = [], n = daysInMonth(y, m);
    for (var d = 1; d <= n; d++) out.push(dateKey(y, m, d));
    return out;
  }
  function addDays(key, n) {
    var p = key.split('-').map(Number);
    var dt = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return dateKey(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
  }

  // ---------- utilidades ----------
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function safeColor(c) { return /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : DEFAULT_COLOR; }
  function uid(prefix) { return prefix + '_' + Math.random().toString(36).slice(2, 10); }

  // ---------- estado ----------
  function emptyState() { return { version: 1, topics: [], days: {}, notes: '', goals: [], weeks: {} }; }
  function validate(obj) {
    return !!obj && obj.version === 1 && Array.isArray(obj.topics) &&
      !!obj.days && typeof obj.days === 'object' && !Array.isArray(obj.days);
  }
  function normalize(state) {
    if (typeof state.notes !== 'string') state.notes = '';
    state.topics = state.topics.filter(function (t) { return t && typeof t.id === 'string' && typeof t.name === 'string'; });
    state.topics.forEach(function (t) {
      t.type = t.type === 'count' ? 'count' : 'habit';
      t.archived = !!t.archived;
      if (typeof t.category !== 'string') t.category = '';
      if (typeof t.emoji !== 'string') t.emoji = '';
      if (t.type === 'count') {
        t.target = Math.max(1, parseInt(t.target, 10) || 1);
        t.manualCount = Math.max(0, parseInt(t.manualCount, 10) || 0);
      } else {
        t.goal = cleanGoal(t.goal);   // meta do mês, em dias (0 = sem meta)
      }
    });
    /* metas da semana: uma lista por semana, guardada pela data do domingo em que a semana começa */
    var weeks = {};
    if (state.weeks && typeof state.weeks === 'object' && !Array.isArray(state.weeks)) {
      Object.keys(state.weeks).forEach(function (k) {
        if (!isDateKey(k) || !Array.isArray(state.weeks[k])) return;
        var list = state.weeks[k].filter(function (g) { return g && typeof g.id === 'string' && typeof g.text === 'string' && g.text.trim(); })
          .map(function (g) { return { id: g.id, text: g.text, done: !!g.done }; });
        if (list.length) weeks[weekStart(k)] = (weeks[weekStart(k)] || []).concat(list);
      });
    }
    state.weeks = weeks;
    /* objetivos grandes: título, prazo opcional e etapas */
    state.goals = (Array.isArray(state.goals) ? state.goals : []).filter(function (g) {
      return g && typeof g.id === 'string' && typeof g.title === 'string';
    }).map(function (g) {
      return {
        id: g.id, title: g.title, due: isDateKey(g.due) ? g.due : '', done: !!g.done,
        createdAt: isDateKey(g.createdAt) ? g.createdAt : '',
        steps: (Array.isArray(g.steps) ? g.steps : []).filter(function (s) { return s && typeof s.id === 'string'; }).map(function (s) {
          return { id: s.id, text: typeof s.text === 'string' ? s.text : '', done: !!s.done };
        })
      };
    });
    Object.keys(state.days).forEach(function (key) {
      var d = state.days[key] || {};
      var tasks = Array.isArray(d.tasks) ? d.tasks : [];
      state.days[key] = {
        tasks: tasks.filter(function (t) { return t && typeof t.id === 'string'; }).map(function (t) {
          return { id: t.id, html: typeof t.html === 'string' ? t.html : '', done: !!t.done, topicId: typeof t.topicId === 'string' ? t.topicId : null };
        }),
        notesHtml: typeof d.notesHtml === 'string' ? d.notesHtml : '',
        marks: Array.isArray(d.marks) ? d.marks.filter(function (m) { return typeof m === 'string'; }) : []
      };
    });
    return state;
  }
  function cleanGoal(v) { var n = parseInt(v, 10); return n >= 1 ? Math.min(31, n) : 0; }
  function isDateKey(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
  function getDay(state, key) {
    if (!state.days[key]) state.days[key] = { tasks: [], notesHtml: '', marks: [] };
    return state.days[key];
  }
  function pruneDay(state, key) {
    var d = state.days[key];
    if (d && !d.tasks.length && !d.marks.length && !d.notesHtml) delete state.days[key];
  }
  function findTopic(state, id) {
    for (var i = 0; i < state.topics.length; i++) if (state.topics[i].id === id) return state.topics[i];
    return null;
  }
  function findTask(state, key, taskId) {
    var d = state.days[key];
    if (!d) return null;
    for (var i = 0; i < d.tasks.length; i++) if (d.tasks[i].id === taskId) return d.tasks[i];
    return null;
  }

  // ---------- progresso ----------
  function isMarked(state, topicId, key) {
    var d = state.days[key];
    return !!d && d.marks.indexOf(topicId) !== -1;
  }
  function isFilledByTask(state, topicId, key) {
    var d = state.days[key];
    return !!d && d.tasks.some(function (t) { return t.done && t.topicId === topicId; });
  }
  function isFilled(state, topicId, key) {
    return isMarked(state, topicId, key) || isFilledByTask(state, topicId, key);
  }
  function monthTotal(state, topicId, y, m) {
    return monthKeys(y, m).filter(function (k) { return isFilled(state, topicId, k); }).length;
  }
  function streak(state, topicId, today) {
    var key = isFilled(state, topicId, today) ? today : addDays(today, -1);
    var n = 0;
    while (isFilled(state, topicId, key)) { n++; key = addDays(key, -1); }
    return n;
  }
  function countProgress(state, topic) {
    var n = topic.manualCount || 0;
    Object.keys(state.days).forEach(function (key) {
      state.days[key].tasks.forEach(function (t) { if (t.done && t.topicId === topic.id) n++; });
    });
    return n;
  }
  /* maior sequência de dias seguidos preenchidos dentro de uma lista de dias */
  function bestRun(state, topicId, keys) {
    var best = 0, run = 0;
    keys.forEach(function (k) {
      if (isFilled(state, topicId, k)) { run++; if (run > best) best = run; } else run = 0;
    });
    return best;
  }
  /* Situação da meta do mês de um tópico.
     status: none (sem meta) · hit (batida) · ok (no ritmo) · behind (atrasada, ainda dá) ·
             lost (não dá mais neste mês) · missed (mês passado, não bateu) · future (mês que ainda não começou) */
  function goalStatus(filled, goal, keys, today, filledToday) {
    var n = keys.length, past = keys[n - 1] < today, future = keys[0] > today;
    var before = keys.filter(function (k) { return k < today; }).length;          // dias do mês já encerrados
    var left = past ? 0 : future ? n : n - before - (filledToday ? 1 : 0);        // dias em que ainda dá para marcar
    var need = Math.max(0, goal - filled), status;
    if (!goal) status = 'none';
    else if (filled >= goal) status = 'hit';
    else if (past) status = 'missed';
    else if (future) status = 'future';
    else if (need > left) status = 'lost';
    else status = filled >= Math.floor(goal * before / n) ? 'ok' : 'behind';
    return { status: status, need: need, left: left };
  }
  function monthSummary(state, y, m, today) {
    var keys = monthKeys(y, m), prev = new Date(y, m - 1, 1), prevKeys = monthKeys(prev.getFullYear(), prev.getMonth());
    var out = { topics: [], counts: [], goalsSet: 0, goalsHit: 0, filledTotal: 0, prevFilledTotal: 0, tasksDone: 0, tasksTotal: 0, days: keys.length };
    state.topics.forEach(function (tp) {
      if (tp.archived) return;
      if (tp.type === 'count') {
        var p = countProgress(state, tp);
        out.counts.push({ id: tp.id, name: tp.name, emoji: tp.emoji, color: safeColor(tp.color), done: p, target: tp.target, hit: p >= tp.target });
        return;
      }
      var filled = keys.filter(function (k) { return isFilled(state, tp.id, k); }).length, goal = tp.goal || 0;
      var gs = goalStatus(filled, goal, keys, today, isFilled(state, tp.id, today));
      out.topics.push({
        id: tp.id, name: tp.name, emoji: tp.emoji, color: safeColor(tp.color), filled: filled, goal: goal,
        status: gs.status, need: gs.need, left: gs.left, bestRun: bestRun(state, tp.id, keys)
      });
      out.filledTotal += filled;
      out.prevFilledTotal += prevKeys.filter(function (k) { return isFilled(state, tp.id, k); }).length;
      if (goal) { out.goalsSet++; if (gs.status === 'hit') out.goalsHit++; }
    });
    keys.forEach(function (k) {
      var d = state.days[k];
      if (!d) return;
      out.tasksTotal += d.tasks.length;
      out.tasksDone += d.tasks.filter(function (t) { return t.done; }).length;
    });
    return out;
  }
  /* andamento de um objetivo grande: pelas etapas, ou pela caixinha dele quando não há etapas */
  function daysBetween(a, b) {
    var p = a.split('-').map(Number), q = b.split('-').map(Number);
    return Math.round((Date.UTC(q[0], q[1] - 1, q[2]) - Date.UTC(p[0], p[1] - 1, p[2])) / 86400000);
  }
  function goalProgress(goal, today) {
    var total = goal.steps.length, done = goal.steps.filter(function (s) { return s.done; }).length;
    var complete = total ? done === total : !!goal.done;
    var left = goal.due ? daysBetween(today, goal.due) : null;
    return {
      done: done, total: total, complete: complete,
      pct: total ? Math.round(done / total * 100) : (complete ? 100 : 0),
      daysLeft: left, late: !complete && left !== null && left < 0
    };
  }
  function findGoal(state, id) {
    for (var i = 0; i < state.goals.length; i++) if (state.goals[i].id === id) return state.goals[i];
    return null;
  }
  function addGoal(state, title, today) {
    var g = { id: uid('g'), title: String(title || '').trim(), due: '', done: false, steps: [], createdAt: today || todayKey() };
    state.goals.push(g);
    return g;
  }
  function updateGoal(state, id, data) {
    var g = findGoal(state, id);
    if (!g) return;
    if ('title' in data && String(data.title || '').trim()) g.title = String(data.title).trim();
    if ('due' in data) g.due = isDateKey(data.due) ? data.due : '';
    if ('done' in data) g.done = !!data.done;
  }
  function deleteGoal(state, id) { state.goals = state.goals.filter(function (g) { return g.id !== id; }); }
  function addGoalStep(state, id, text) {
    var g = findGoal(state, id), t = String(text || '').trim();
    if (g && t) g.steps.push({ id: uid('s'), text: t, done: false });
  }
  function toggleGoalStep(state, id, stepId) {
    var g = findGoal(state, id);
    if (g) g.steps.forEach(function (s) { if (s.id === stepId) s.done = !s.done; });
  }
  function deleteGoalStep(state, id, stepId) {
    var g = findGoal(state, id);
    if (g) g.steps = g.steps.filter(function (s) { return s.id !== stepId; });
  }
  function setTopicGoal(state, id, value) {
    var t = findTopic(state, id);
    if (t && t.type !== 'count') t.goal = cleanGoal(value);
  }

  /* ---------- metas da semana ---------- */
  /* a semana vai de domingo a sábado, como o calendário; devolve a data do domingo */
  function weekStart(key) {
    var p = key.split('-').map(Number);
    return addDays(key, -new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay());
  }
  function weekGoals(state, week) { return state.weeks[week] || []; }
  function weekSummary(state, week, today) {
    var list = weekGoals(state, week), done = list.filter(function (g) { return g.done; }).length;
    var end = addDays(week, 6), cur = weekStart(today) === week;
    return {
      start: week, end: end, total: list.length, done: done,
      pct: list.length ? Math.round(done / list.length * 100) : 0,
      complete: list.length > 0 && done === list.length,
      current: cur, past: end < today, future: week > today,
      daysLeft: cur ? daysBetween(today, end) : null
    };
  }
  function addWeekGoal(state, week, text) {
    var t = String(text || '').trim();
    if (!t) return null;
    var g = { id: uid('w'), text: t, done: false };
    week = weekStart(week);
    (state.weeks[week] = state.weeks[week] || []).push(g);
    return g;
  }
  function toggleWeekGoal(state, week, id) {
    weekGoals(state, week).forEach(function (g) { if (g.id === id) g.done = !g.done; });
  }
  function renameWeekGoal(state, week, id, text) {
    var t = String(text || '').trim();
    if (t) weekGoals(state, week).forEach(function (g) { if (g.id === id) g.text = t; });
  }
  function deleteWeekGoal(state, week, id) {
    if (!state.weeks[week]) return;
    state.weeks[week] = state.weeks[week].filter(function (g) { return g.id !== id; });
    if (!state.weeks[week].length) delete state.weeks[week];
  }
  /* leva o que ficou sem fazer em uma semana para outra; devolve quantas metas mudaram de semana */
  function moveWeekPending(state, from, to) {
    var list = weekGoals(state, from), pend = list.filter(function (g) { return !g.done; });
    if (!pend.length || from === to) return 0;
    state.weeks[to] = (state.weeks[to] || []).concat(pend);
    state.weeks[from] = list.filter(function (g) { return g.done; });
    if (!state.weeks[from].length) delete state.weeks[from];
    return pend.length;
  }

  function daySummary(state, key) {
    var d = state.days[key];
    if (!d) return { done: 0, total: 0, topicIds: [] };
    return {
      done: d.tasks.filter(function (t) { return t.done; }).length,
      total: d.tasks.length,
      topicIds: state.topics.filter(function (tp) { return isFilled(state, tp.id, key); }).map(function (tp) { return tp.id; })
    };
  }
  function groupByCategory(topics, showArchived) {
    var groups = [], index = {};
    topics.forEach(function (tp) {
      if (tp.archived && !showArchived) return;
      var cat = tp.category || '';
      if (!(cat in index)) { index[cat] = groups.length; groups.push({ category: cat, topics: [] }); }
      groups[index[cat]].topics.push(tp);
    });
    return groups;
  }

  // ---------- mutações ----------
  function toggleMark(state, topicId, key) {
    var d = getDay(state, key), i = d.marks.indexOf(topicId);
    if (i === -1) d.marks.push(topicId); else d.marks.splice(i, 1);
    pruneDay(state, key);
  }
  function addTopic(state, data, today) {
    var t = {
      id: uid('t'),
      name: String(data.name || '').trim(),
      emoji: String(data.emoji || '').trim(),
      color: safeColor(data.color),
      category: String(data.category || '').trim(),
      type: data.type === 'count' ? 'count' : 'habit',
      archived: false,
      createdAt: today || todayKey()
    };
    if (t.type === 'count') {
      t.target = Math.max(1, parseInt(data.target, 10) || 1);
      t.manualCount = 0;
    } else {
      t.goal = cleanGoal(data.goal);
    }
    state.topics.push(t);
    return t;
  }
  function updateTopic(state, id, data) {
    var t = findTopic(state, id);
    if (!t) return;
    if ('name' in data) t.name = String(data.name || '').trim();
    if ('emoji' in data) t.emoji = String(data.emoji || '').trim();
    if ('color' in data) t.color = safeColor(data.color);
    if ('category' in data) t.category = String(data.category || '').trim();
    if ('archived' in data) t.archived = !!data.archived;
    if (t.type === 'count' && 'target' in data) t.target = Math.max(1, parseInt(data.target, 10) || 1);
  }
  function deleteTopic(state, id) {
    state.topics = state.topics.filter(function (t) { return t.id !== id; });
    Object.keys(state.days).forEach(function (key) {
      var d = state.days[key];
      d.marks = d.marks.filter(function (m) { return m !== id; });
      d.tasks.forEach(function (t) { if (t.topicId === id) t.topicId = null; });
      pruneDay(state, key);
    });
  }
  function adjustCount(state, id, delta) {
    var t = findTopic(state, id);
    if (t && t.type === 'count') t.manualCount = Math.max(0, (t.manualCount || 0) + delta);
  }
  function addTask(state, key, html) {
    var task = { id: uid('k'), html: html, done: false, topicId: null };
    getDay(state, key).tasks.push(task);
    return task;
  }
  function deleteTask(state, key, taskId) {
    var d = state.days[key];
    if (!d) return;
    d.tasks = d.tasks.filter(function (t) { return t.id !== taskId; });
    pruneDay(state, key);
  }
  function setNotes(state, key, html) {
    getDay(state, key).notesHtml = html || '';
    pruneDay(state, key);
  }

  T.model = {
    dateKey: dateKey, todayKey: todayKey, daysInMonth: daysInMonth, monthKeys: monthKeys, addDays: addDays,
    esc: esc, safeColor: safeColor,
    emptyState: emptyState, validate: validate, normalize: normalize,
    findTopic: findTopic, findTask: findTask,
    isMarked: isMarked, isFilledByTask: isFilledByTask, isFilled: isFilled,
    monthTotal: monthTotal, streak: streak, countProgress: countProgress,
    daySummary: daySummary, groupByCategory: groupByCategory,
    toggleMark: toggleMark, addTopic: addTopic, updateTopic: updateTopic, deleteTopic: deleteTopic,
    adjustCount: adjustCount, addTask: addTask, deleteTask: deleteTask, setNotes: setNotes,
    bestRun: bestRun, goalStatus: goalStatus, monthSummary: monthSummary, goalProgress: goalProgress, daysBetween: daysBetween,
    findGoal: findGoal, addGoal: addGoal, updateGoal: updateGoal, deleteGoal: deleteGoal,
    addGoalStep: addGoalStep, toggleGoalStep: toggleGoalStep, deleteGoalStep: deleteGoalStep, setTopicGoal: setTopicGoal,
    weekStart: weekStart, weekGoals: weekGoals, weekSummary: weekSummary, addWeekGoal: addWeekGoal, toggleWeekGoal: toggleWeekGoal,
    renameWeekGoal: renameWeekGoal, deleteWeekGoal: deleteWeekGoal, moveWeekPending: moveWeekPending
  };
})();
