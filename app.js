'use strict';

const STORAGE_KEY = 'todo-app-v1';

let todos = [];
let currentFilter = 'all';

// ---- Storage ----

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    todos = raw ? JSON.parse(raw) : [];
  } catch {
    todos = [];
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
}

// ---- CRUD ----

function addTodo(text) {
  const trimmed = text.trim();
  if (!trimmed) return;
  todos.unshift({ id: Date.now().toString(), text: trimmed, completed: false });
  save();
  render();
}

function deleteTodo(id) {
  todos = todos.filter(t => t.id !== id);
  save();
  render();
}

function toggleTodo(id) {
  todos = todos.map(t => t.id === id ? { ...t, completed: !t.completed } : t);
  save();
  render();
}

function updateTodo(id, text) {
  const trimmed = text.trim();
  if (!trimmed) { deleteTodo(id); return; }
  todos = todos.map(t => t.id === id ? { ...t, text: trimmed } : t);
  save();
  render();
}

function clearCompleted() {
  todos = todos.filter(t => !t.completed);
  save();
  render();
}

// ---- Filter ----

function filtered() {
  if (currentFilter === 'active')    return todos.filter(t => !t.completed);
  if (currentFilter === 'completed') return todos.filter(t =>  t.completed);
  return todos;
}

// ---- XSS protection ----

function escape(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---- Render ----

function render() {
  const list      = document.getElementById('todo-list');
  const empty     = document.getElementById('empty-state');
  const countEl   = document.getElementById('item-count');
  const clearBtn  = document.getElementById('clear-btn');

  const visible      = filtered();
  const activeCount  = todos.filter(t => !t.completed).length;
  const hasCompleted = todos.some(t => t.completed);

  countEl.textContent = `${activeCount} 件の未完了タスク`;
  clearBtn.classList.toggle('hidden', !hasCompleted);

  if (visible.length === 0) {
    list.innerHTML = '';
    empty.classList.add('visible');
  } else {
    empty.classList.remove('visible');
    list.innerHTML = visible.map(todo => `
      <li class="todo-item${todo.completed ? ' completed' : ''}" data-id="${todo.id}">
        <div class="checkbox" data-action="toggle" data-id="${todo.id}" role="checkbox"
             aria-checked="${todo.completed}" aria-label="完了にする" tabindex="0">
          <span class="checkbox-check">&#10003;</span>
        </div>
        <span class="todo-text">${escape(todo.text)}</span>
        <button class="delete-btn" data-action="delete" data-id="${todo.id}"
                aria-label="削除" title="削除">&#215;</button>
      </li>
    `).join('');
  }
}

// ---- Inline edit ----

function startEdit(id) {
  const todo = todos.find(t => t.id === id);
  if (!todo) return;

  const item   = document.querySelector(`.todo-item[data-id="${id}"]`);
  const textEl = item && item.querySelector('.todo-text');
  if (!textEl) return;

  const input = document.createElement('input');
  input.type      = 'text';
  input.className = 'edit-input';
  input.value     = todo.text;
  input.setAttribute('aria-label', 'タスクを編集');

  textEl.replaceWith(input);
  input.focus();
  input.select();

  let committed = false;

  function commit() {
    if (committed) return;
    committed = true;
    updateTodo(id, input.value);
  }

  function cancel() {
    if (committed) return;
    committed = true;
    render();
  }

  input.addEventListener('blur',    commit);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter')  { input.removeEventListener('blur', commit); commit(); }
    if (e.key === 'Escape') { input.removeEventListener('blur', commit); cancel(); }
  });
}

// ---- Events ----

document.addEventListener('DOMContentLoaded', () => {
  load();
  render();

  const input  = document.getElementById('todo-input');
  const addBtn = document.getElementById('add-btn');

  function handleAdd() {
    addTodo(input.value);
    input.value = '';
    input.focus();
  }

  addBtn.addEventListener('click', handleAdd);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') handleAdd(); });

  // Filter tabs
  document.querySelectorAll('.filter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      currentFilter = tab.dataset.filter;
      document.querySelectorAll('.filter-tab').forEach(t => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
      });
      render();
    });
  });

  // Clear completed
  document.getElementById('clear-btn').addEventListener('click', clearCompleted);

  // Delegated: toggle & delete
  document.getElementById('todo-list').addEventListener('click', e => {
    const target = e.target.closest('[data-action]');
    if (!target) return;
    const { action, id } = target.dataset;
    if (action === 'toggle') toggleTodo(id);
    if (action === 'delete') deleteTodo(id);
  });

  // Keyboard toggle for checkbox
  document.getElementById('todo-list').addEventListener('keydown', e => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    const target = e.target.closest('[data-action="toggle"]');
    if (!target) return;
    e.preventDefault();
    toggleTodo(target.dataset.id);
  });

  // Inline edit on double-click
  document.getElementById('todo-list').addEventListener('dblclick', e => {
    const item = e.target.closest('.todo-item');
    if (!item) return;
    if (e.target.closest('[data-action]')) return; // ignore checkbox/delete
    startEdit(item.dataset.id);
  });
});
