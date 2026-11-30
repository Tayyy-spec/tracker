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
  function emptyState() { return { version: 1, topics: [], days: {}, notes: '' }; }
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
      }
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
    adjustCount: adjustCount, addTask: addTask, deleteTask: deleteTask, setNotes: setNotes
  };
})();
