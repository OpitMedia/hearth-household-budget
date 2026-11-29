// Transaction history: every entry in the month, searchable and filterable, with edit and delete
// on each row. Totals follow whatever is filtered, so the strip is always about what you see.

import { categoryById, summarize, transactionsIn } from '../calc.js';
import { dayLabel, money } from '../money.js';
import { deleteTransaction } from '../store.js';
import { esc, icon, payeeMark, confirmModal } from '../ui.js';

export const meta = {
  eyebrow: 'Ledger',
  title: 'Transactions',
  sub: 'Every dollar that moved, with the note that explains it.',
};

let filters = { search: '', type: 'all', category: 'all', account: 'all' };
let limit = 14;

const ACCOUNT_NAMES = { checking: 'Checking', savings: 'Savings', emergency: 'Emergency', card: 'Larder card' };

function matches(state, tx) {
  if (filters.type !== 'all' && tx.type !== filters.type) return false;
  if (filters.category !== 'all' && tx.category !== filters.category) return false;
  if (filters.account !== 'all' && tx.account !== filters.account) return false;
  if (filters.search) {
    const haystack = `${tx.payee} ${tx.note} ${categoryById(state, tx.category).name}`.toLowerCase();
    if (!haystack.includes(filters.search.toLowerCase())) return false;
  }
  return true;
}

function rowsHtml(state, list) {
  if (list.length === 0) {
    return `<tr><td colspan="6"><div class="empty"><b>Nothing here yet</b>No entry matches these filters. Clear the search, or add a transaction above.</div></td></tr>`;
  }
  return list
    .map((tx) => {
      const category = categoryById(state, tx.category);
      const label = tx.type === 'income' ? 'Income' : tx.type === 'transfer' ? 'Transfer' : category.name;
      const sign = tx.type === 'expense' ? '−' : '+';
      return `<tr>
        <td class="muted" style="white-space:nowrap">${dayLabel(tx.date)}</td>
        <td><div class="payee">${payeeMark(tx.payee, category.color)}<div style="min-width:0"><div class="payee-name">${esc(tx.payee)}</div>${tx.note ? `<div class="payee-note">${esc(tx.note)}</div>` : ''}</div></div></td>
        <td class="hide-sm"><span class="cat"><i class="cat-dot" style="background:${tx.type === 'income' ? '#1d6a4c' : category.color}"></i>${esc(label)}</span></td>
        <td class="hide-sm muted">${esc(ACCOUNT_NAMES[tx.account] ?? tx.account)}</td>
        <td class="right amount ${tx.type === 'expense' ? 'out' : 'in'}">${sign}${money(tx.amount, true)}</td>
        <td class="right">
          <div class="row-actions">
            <button class="mini-btn" type="button" data-edit="${esc(tx.id)}" aria-label="Edit ${esc(tx.payee)}">${icon('edit')}</button>
            <button class="mini-btn" type="button" data-delete="${esc(tx.id)}" aria-label="Delete ${esc(tx.payee)}">${icon('trash')}</button>
          </div>
        </td>
      </tr>`;
    })
    .join('');
}

function summaryHtml(list) {
  const income = list.filter((tx) => tx.type === 'income').reduce((sum, tx) => sum + tx.amount, 0);
  const expenses = list.filter((tx) => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0);
  const transfers = list.filter((tx) => tx.type === 'transfer').reduce((sum, tx) => sum + tx.amount, 0);
  return `
    <div><p class="label">Entries</p><p class="amt">${list.length}</p></div>
    <div><p class="label">Money in</p><p class="amt" style="color:var(--positive)">${money(income)}</p></div>
    <div><p class="label">Money out</p><p class="amt">${money(expenses)}</p></div>
    <div><p class="label">To savings</p><p class="amt">${money(transfers)}</p></div>`;
}

export function render(state, today, monthKeyValue) {
  filters = { search: '', type: 'all', category: 'all', account: 'all' };
  limit = 14;
  const monthTx = transactionsIn(state, monthKeyValue);
  const summary = summarize(state, monthKeyValue);
  const categories = state.categories;

  return `
    <div class="toolbar">
      <div class="search">
        ${icon('search')}
        <input type="search" id="tx-search" placeholder="Search payee, note or category" aria-label="Search transactions" autocomplete="off">
      </div>
      <select id="filter-type" aria-label="Type">
        <option value="all">All types</option>
        <option value="expense">Expenses</option>
        <option value="income">Income</option>
        <option value="transfer">Transfers</option>
      </select>
      <select id="filter-category" aria-label="Category">
        <option value="all">All categories</option>
        ${categories.map((category) => `<option value="${esc(category.id)}">${esc(category.name)}</option>`).join('')}
      </select>
      <select id="filter-account" aria-label="Account">
        <option value="all">All accounts</option>
        ${state.accounts.map((account) => `<option value="${esc(account.id)}">${esc(account.name)}</option>`).join('')}
      </select>
    </div>

    <div class="summary-strip" id="tx-summary">${summaryHtml(monthTx)}</div>

    <article class="card">
      <div class="card-head" style="padding:16px 18px 0;margin-bottom:10px">
        <div>
          <h2>${monthTx.length} entries</h2>
          <p class="card-sub" id="tx-count">${money(summary.income)} in, ${money(summary.expenses)} out this month.</p>
        </div>
        <button class="btn btn-ghost btn-sm" type="button" id="tx-add">${icon('plus')} Add</button>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Date</th><th>Paid to</th><th class="hide-sm">Category</th><th class="hide-sm">Account</th><th class="right">Amount</th><th></th>
            </tr>
          </thead>
          <tbody id="tx-body">${rowsHtml(state, monthTx.slice(0, limit))}</tbody>
        </table>
      </div>
      <div class="load-more" id="tx-more">
        ${monthTx.length > limit ? `<button class="btn btn-ghost btn-sm" type="button" data-more>Show ${Math.min(14, monthTx.length - limit)} more of ${monthTx.length}</button>` : ''}
      </div>
    </article>`;
}

export function mount(root, state, today, monthKeyValue, openEditor) {
  const body = root.querySelector('#tx-body');
  const summary = root.querySelector('#tx-summary');
  const count = root.querySelector('#tx-count');
  const more = root.querySelector('#tx-more');
  const monthTx = transactionsIn(state, monthKeyValue);

  const apply = () => {
    const list = monthTx.filter((tx) => matches(state, tx));
    body.innerHTML = rowsHtml(state, list.slice(0, limit));
    summary.innerHTML = summaryHtml(list);
    const s = list.reduce(
      (acc, tx) => {
        if (tx.type === 'income') acc.income += tx.amount;
        if (tx.type === 'expense') acc.expenses += tx.amount;
        return acc;
      },
      { income: 0, expenses: 0 },
    );
    count.textContent = `${money(s.income)} in, ${money(s.expenses)} out · ${list.length} shown.`;
    more.innerHTML = list.length > limit ? `<button class="btn btn-ghost btn-sm" type="button" data-more>Show ${Math.min(14, list.length - limit)} more of ${list.length}</button>` : '';
  };

  root.querySelector('#tx-search').addEventListener('input', (event) => {
    filters.search = event.target.value.trim();
    limit = 14;
    apply();
  });
  root.querySelector('#filter-type').addEventListener('change', (event) => {
    filters.type = event.target.value;
    limit = 14;
    apply();
  });
  root.querySelector('#filter-category').addEventListener('change', (event) => {
    filters.category = event.target.value;
    limit = 14;
    apply();
  });
  root.querySelector('#filter-account').addEventListener('change', (event) => {
    filters.account = event.target.value;
    limit = 14;
    apply();
  });
  more.addEventListener('click', (event) => {
    if (!event.target.closest('[data-more]')) return;
    limit += 14;
    apply();
  });
  root.querySelector('#tx-add').addEventListener('click', () => openEditor(null));
  body.addEventListener('click', (event) => {
    const edit = event.target.closest('[data-edit]');
    if (edit) {
      openEditor(state.transactions.find((tx) => tx.id === edit.dataset.edit));
      return;
    }
    const remove = event.target.closest('[data-delete]');
    if (remove) {
      const tx = state.transactions.find((item) => item.id === remove.dataset.delete);
      if (!tx) return;
      confirmModal({
        title: `Delete ${tx.payee}?`,
        message: `${money(tx.amount, true)} on ${dayLabel(tx.date)} will be removed from the ledger and the budgets.`,
        confirmLabel: 'Delete entry',
        onConfirm: () => deleteTransaction(tx.id),
      });
    }
  });
  apply();
}
