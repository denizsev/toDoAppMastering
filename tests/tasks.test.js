'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./load');

const titles = (tasks) => Array.from(tasks, (t) => t.title);

function addTask(app, fields) {
  app.S.draft = app.newDraft(fields);
  app.saveDraft();
  return app.S.tasks[app.S.tasks.length - 1];
}

test('adding a month clamps to the last day of a shorter month', () => {
  const { addMonths } = load();
  assert.strictEqual(addMonths('2027-01-31', 1), '2027-02-28');
  assert.strictEqual(addMonths('2028-01-31', 1), '2028-02-29');
});

test('day differences ignore daylight-saving changes', () => {
  assert.strictEqual(load().diffDays('2027-03-29', '2027-03-27'), 2);
});

test('order keys sort between their neighbours', () => {
  const { midString } = load();
  const a = midString('', '');
  const b = midString(a, '');
  const between = midString(a, b);
  assert.ok(a < between && between < b);
});

test('a repeating task moves forward by its interval', () => {
  const app = load();
  const due = app.addDays(app.todayKey(), 10);
  assert.strictEqual(app.nextOccurrence({ repeat: 'daily', due }), app.addDays(due, 1));
  assert.strictEqual(app.nextOccurrence({ repeat: 'weekly', due }), app.addDays(due, 7));
  assert.strictEqual(app.nextOccurrence({ repeat: null, due }), null);
});

test('first start seeds three example tasks', () => {
  assert.strictEqual(load().liveTasks().length, 3);
});

test('saved tasks are restored from localStorage', () => {
  const stored = { tasks: [{ id: '1', title: 'kept', list: 'Gelen Kutusu' }], lists: ['Gelen Kutusu'], theme: 'dark' };
  const app = load({ stored });
  assert.deepStrictEqual(titles(app.liveTasks()), ['kept']);
  assert.strictEqual(app.S.theme, 'dark');
});

test('a new task is trimmed and persisted; an empty title is ignored', () => {
  const app = load();
  addTask(app, { title: '   ' });
  assert.strictEqual(app.S.tasks.length, 3);
  addTask(app, { title: '  buy milk  ' });
  assert.strictEqual(app.saved().tasks[3].title, 'buy milk');
});

test('a deleted task is hidden and undo brings it back', () => {
  const app = load();
  const { id } = addTask(app, { title: 'temporary' });
  app.deleteTask(id);
  assert.ok(!titles(app.liveTasks()).includes('temporary'));
  app.undoLast();
  assert.ok(titles(app.liveTasks()).includes('temporary'));
});

test('completing a repeating task creates the next one', () => {
  const app = load();
  const task = addTask(app, { title: 'water plants', repeat: 'daily', due: app.todayKey() });
  app.toggleDone(task.id);
  const copies = app.liveTasks().filter((t) => t.title === 'water plants');
  assert.deepStrictEqual(Array.from(copies, (t) => t.done), [true, false]);
  assert.strictEqual(copies[1].due, app.addDays(app.todayKey(), 1));
});

test('renaming and deleting a list keeps its tasks', () => {
  const app = load();
  app.addList('School');
  const task = addTask(app, { title: 'essay', list: 'School' });
  app.renameList('School', 'Uni');
  assert.strictEqual(task.list, 'Uni');
  app.deleteList('Uni');
  assert.strictEqual(task.list, app.INBOX);
  assert.deepStrictEqual(Array.from(app.S.lists), [app.INBOX]);
});

test('open tasks sort flagged first, then by time, then done', () => {
  const app = load();
  const sorted = app.sortAgenda([
    { title: 'done', done: true, order: 'a' },
    { title: 'late', time: '18:00', order: 'b' },
    { title: 'early', time: '09:00', order: 'c' },
    { title: 'flagged', flag: true, order: 'd' },
  ]);
  assert.deepStrictEqual(titles(sorted), ['flagged', 'early', 'late', 'done']);
});

test('user text is escaped before it is put into HTML', () => {
  assert.strictEqual(load().esc('<img src="x">'), '&lt;img src=&quot;x&quot;&gt;');
});
