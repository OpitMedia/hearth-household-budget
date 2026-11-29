// The household's data and the only functions that change it. Everything is kept in this
// browser's localStorage; a reload restores the same ledger, budgets and goals.

import { createSeed, demoToday } from './seed.js';
import { monthKey, toISO } from './money.js';
import { toast } from './ui.js';

const STORAGE_KEY = 'hearth.household.v1';

let state = load();
const listeners = new Set();
// Write the sample household on the very first visit, so a reload shows the same three months even
// before the household changes anything.
persist();

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 1 && Array.isArray(parsed.transactions)) return normalize(parsed);
    }
  } catch {
    // A corrupt store is replaced with fresh sample data rather than breaking the page.
  }
  return createSeed(demoToday());
}

function normalize(parsed) {
  const seed = createSeed(demoToday());
  const categories = seed.categories.map((category) => {
    const saved = parsed.categories?.find((item) => item.id === category.id);
    return saved ? { ...category, budget: Number(saved.budget) || 0 } : category;
  });
  const today = new Date();
  const demo = demoToday(today);
  return {
    ...seed,
    ...parsed,
    categories,
    today: parsed.today ?? toISO(demo),
    month: parsed.month ?? monthKey(demo),
  };
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private browsing with storage disabled: the session still works in memory.
  }
}

function emit() {
  for (const listener of listeners) listener(state);
}

export function getState() {
  return state;
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function commit(mutator, message) {
  mutator(state);
  persist();
  emit();
  if (message) toast(message);
}

export function today() {
  const date = new Date(state.today);
  return Number.isNaN(date.getTime()) ? demoToday() : date;
}

export function currentMonthKey() {
  return monthKey(today());
}

function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function addTransaction(input) {
  const tx = {
    id: newId('tx'),
    date: input.date,
    type: input.type,
    category: input.type === 'income' ? 'income' : input.type === 'transfer' ? 'savings' : input.category,
    payee: input.payee.trim(),
    amount: Math.round(Number(input.amount) * 100) / 100,
    account: input.account,
    note: input.note?.trim() ?? '',
    bill: null,
  };
  commit((draft) => {
    draft.transactions.push(tx);
    draft.transactions.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, `${tx.type === 'income' ? 'Income' : 'Transaction'} added`);
  return tx;
}

export function updateTransaction(id, input) {
  commit((draft) => {
    const tx = draft.transactions.find((item) => item.id === id);
    if (!tx) return;
    tx.date = input.date;
    tx.type = input.type;
    tx.category = input.type === 'income' ? 'income' : input.type === 'transfer' ? 'savings' : input.category;
    tx.payee = input.payee.trim();
    tx.amount = Math.round(Number(input.amount) * 100) / 100;
    tx.account = input.account;
    tx.note = input.note?.trim() ?? '';
    draft.transactions.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, 'Transaction updated');
}

export function deleteTransaction(id) {
  commit((draft) => {
    draft.transactions = draft.transactions.filter((item) => item.id !== id);
  }, 'Transaction deleted');
}

export function setBudget(categoryId, amount) {
  const value = Math.max(0, Math.round(Number(amount) || 0));
  commit((draft) => {
    const category = draft.categories.find((item) => item.id === categoryId);
    if (category) category.budget = value;
  }, 'Budget updated');
}

export function payBill(billId) {
  const bill = state.bills.find((item) => item.id === billId);
  if (!bill) return;
  const tx = {
    id: newId('tx'),
    date: toISO(today()),
    type: 'expense',
    category: bill.category,
    payee: bill.name,
    amount: bill.amount,
    account: bill.account,
    note: `Paid from the bills list`,
    bill: bill.id,
  };
  commit((draft) => {
    draft.transactions.push(tx);
    draft.transactions.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, `${bill.name} marked paid`);
}

export function contributeToGoal(goalId, amount) {
  const value = Math.round(Number(amount) * 100) / 100;
  if (!(value > 0)) return;
  const goal = state.goals.find((item) => item.id === goalId);
  commit((draft) => {
    const target = draft.goals.find((item) => item.id === goalId);
    target.saved = Math.min(target.target, Math.round((target.saved + value) * 100) / 100);
    draft.transactions.push({
      id: newId('tx'),
      date: toISO(today()),
      type: 'transfer',
      category: 'savings',
      payee: `Transfer to ${target.name}`,
      amount: value,
      account: target.id === 'emergency' ? 'emergency' : 'savings',
      note: 'Savings goal contribution',
      bill: null,
    });
    draft.transactions.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, `${goal.name} is ${Math.round((goal.saved + value) / goal.target * 100)}% funded`);
}

export function addGoal(input) {
  commit((draft) => {
    draft.goals.push({
      id: newId('goal'),
      name: input.name.trim(),
      target: Math.round(Number(input.target) * 100) / 100,
      saved: Math.round(Number(input.saved || 0) * 100) / 100,
      date: input.date,
      color: input.color,
      note: input.note?.trim() ?? '',
    });
  }, 'Goal added');
}

export function setViewMonth(key) {
  if (!/^\d{4}-\d{2}$/.test(key)) return;
  state.viewMonth = key;
  persist();
  emit();
}

export function resetToSample() {
  state = createSeed(demoToday());
  persist();
  emit();
  toast('Sample household restored');
}
