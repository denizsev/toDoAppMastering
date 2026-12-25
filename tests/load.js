'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Minimal stand-in for the DOM so the browser script runs unchanged in Node.
function element(extra = {}) {
  const classes = new Set();
  const listeners = {};
  const el = {
    children: [], dataset: {}, textContent: '', innerHTML: '', value: '', disabled: false,
    style: { setProperty(name, value) { this[name] = value; } },
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
    },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    emit(type, event = {}) { (listeners[type] || []).forEach((fn) => fn(event)); },
    appendChild(child) { this.children.push(...(child.isFragment ? child.children : [child])); return child; },
    replaceChildren(...next) { this.children = next; },
    querySelectorAll() { return this.children; },
    querySelector() { return null; },
    setAttribute() {},
    getAttribute() { return null; },
    ...extra,
  };
  return el;
}

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*)<\/script>/)[1];
const EXPORTS = [
  'addMonths', 'diffDays', 'todayKey', 'addDays', 'midString', 'nextOccurrence', 'esc',
  'INBOX', 'S', 'newDraft', 'saveDraft', 'toggleDone', 'deleteTask', 'undoLast',
  'addList', 'deleteList', 'renameList', 'liveTasks', 'sortAgenda', 'writeNow',
];

// Runs the inline script of index.html; `stored` is what localStorage holds at start.
function load({ stored, language = 'en-US' } = {}) {
  const storage = new Map(stored ? [['gorevler-v2', JSON.stringify(stored)]] : []);
  const byId = {};
  const context = {
    console,
    navigator: { language },
    setTimeout: () => 0,
    clearTimeout: () => {},
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
    },
    window: element(),
    document: element({
      documentElement: element(),
      getElementById: (id) => (['screens', 'phone'].includes(id) ? (byId[id] ||= element()) : null),
    }),
  };
  vm.createContext(context);
  vm.runInContext(`${script}\n;globalThis.app = { ${EXPORTS.join(', ')} };`, context);
  return {
    ...context.app,
    saved() {
      context.app.writeNow();
      return JSON.parse(storage.get('gorevler-v2'));
    },
  };
}

module.exports = { load };
