// The dialogs that change the ledger: a transaction (new or edited), a goal contribution, a new
// savings goal and a confirmation before resetting the sample data.

import { addGoal, addTransaction, contributeToGoal, resetToSample, today, updateTransaction } from './store.js';
import { money, toISO } from './money.js';
import { esc, openModal, confirmModal } from './ui.js';

function options(items, selected, mapper = (item) => [item.id, item.name]) {
  return items
    .map((item) => {
      const [value, label] = mapper(item);
      return `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`;
    })
    .join('');
}

export function openTransactionModal(state, existing = null) {
  const accounts = state.accounts;
  const categories = state.categories;
  const initial = existing ?? {
    type: 'expense',
    amount: '',
    payee: '',
    date: toISO(today()),
    category: 'groceries',
    account: 'checking',
    note: '',
  };

  openModal({
    title: existing ? 'Edit transaction' : 'Add a transaction',
    subtitle: existing ? 'Change the details and the budgets update with it.' : 'Every figure on the site follows from what you record here.',
    submitLabel: existing ? 'Save changes' : 'Add transaction',
    body: `
      <div class="field">
        <label>Type</label>
        <input type="hidden" name="type" value="${esc(initial.type)}" data-type-input>
        <div class="seg" data-type-seg role="group" aria-label="Transaction type">
          <button type="button" data-type="expense" class="${initial.type === 'expense' ? 'on' : ''}">Expense</button>
          <button type="button" data-type="income" class="${initial.type === 'income' ? 'on' : ''}">Income</button>
          <button type="button" data-type="transfer" class="${initial.type === 'transfer' ? 'on' : ''}">Transfer</button>
        </div>
      </div>
      <div class="field-row">
        <div class="field">
          <label for="tx-amount">Amount</label>
          <input id="tx-amount" name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="0.00" value="${esc(initial.amount)}" required>
        </div>
        <div class="field">
          <label for="tx-date">Date</label>
          <input id="tx-date" name="date" type="date" value="${esc(initial.date)}" required>
        </div>
      </div>
      <div class="field">
        <label for="tx-payee">Paid to or from</label>
        <input id="tx-payee" name="payee" type="text" maxlength="60" placeholder="Greenmarket Grocer" value="${esc(initial.payee)}" required>
      </div>
      <div class="field-row">
        <div class="field" data-category-field>
          <label for="tx-category">Category</label>
          <select id="tx-category" name="category">
            ${options(categories, initial.category)}
          </select>
        </div>
        <div class="field">
          <label for="tx-account">Account</label>
          <select id="tx-account" name="account">
            ${options(accounts, initial.account)}
          </select>
        </div>
      </div>
      <div class="field">
        <label for="tx-note">Note <span style="text-transform:none;letter-spacing:0;font-weight:400">(optional)</span></label>
        <input id="tx-note" name="note" type="text" maxlength="80" placeholder="Weekly shop, split with Priya" value="${esc(initial.note ?? '')}">
      </div>
      <p class="hint">Transfers move money to savings goals and never count as spending.</p>`,
    onOpen: (form) => {
      form.querySelectorAll('[data-type]').forEach((button) => {
        button.addEventListener('click', () => {
          form.querySelector('[data-type-input]').value = button.dataset.type;
          form.querySelectorAll('[data-type]').forEach((other) => other.classList.toggle('on', other === button));
          const categoryField = form.querySelector('[data-category-field]');
          categoryField.style.display = button.dataset.type === 'expense' ? '' : 'none';
        });
      });
      const categoryField = form.querySelector('[data-category-field]');
      if (initial.type !== 'expense') categoryField.style.display = 'none';
    },
    onSubmit: (form, { fail }) => {
      const data = {
        type: form.querySelector('[data-type-input]').value,
        amount: Number(form.querySelector('[name="amount"]').value),
        date: form.querySelector('[name="date"]').value,
        payee: form.querySelector('[name="payee"]').value,
        category: form.querySelector('[name="category"]').value,
        account: form.querySelector('[name="account"]').value,
        note: form.querySelector('[name="note"]').value,
      };
      if (!(data.amount > 0)) {
        fail('Enter an amount greater than zero.');
        return false;
      }
      if (!data.payee.trim()) {
        fail('Say who was paid, so the ledger reads clearly.');
        return false;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) {
        fail('Pick a date.');
        return false;
      }
      if (existing) updateTransaction(existing.id, data);
      else addTransaction(data);
      return true;
    },
  });
}

export function openContributionModal(state, goal) {
  const left = Math.max(0, goal.target - goal.saved);
  openModal({
    title: `Put money toward ${goal.name}`,
    subtitle: `${money(goal.saved)} of ${money(goal.target)} saved · ${money(left)} to go`,
    submitLabel: 'Add to goal',
    body: `
      <div class="field">
        <label for="goal-amount">Amount to move from checking</label>
        <input id="goal-amount" name="amount" type="number" inputmode="decimal" min="1" step="1" value="${Math.min(100, Math.round(left))}" required>
      </div>
      <div class="goal-form" style="margin:-2px 0 12px">
        ${[50, 100, 250, 500]
          .map((value) => `<button type="button" class="btn btn-ghost btn-sm" data-quick="${value}">${money(value)}</button>`)
          .join('')}
      </div>
      <p class="hint">This records a transfer on today's date, so the ledger and the goal stay in step.</p>`,
    onOpen: (form) => {
      form.querySelectorAll('[data-quick]').forEach((button) => {
        button.addEventListener('click', () => {
          form.querySelector('[name="amount"]').value = button.dataset.quick;
        });
      });
    },
    onSubmit: (form, { fail }) => {
      const amount = Number(form.querySelector('[name="amount"]').value);
      if (!(amount > 0)) {
        fail('Enter an amount greater than zero.');
        return false;
      }
      contributeToGoal(goal.id, amount);
      return true;
    },
  });
}

export function openGoalModal(state) {
  openModal({
    title: 'New savings goal',
    subtitle: 'Give the money a job before the month spends it.',
    submitLabel: 'Create goal',
    body: `
      <div class="field">
        <label for="goal-name">What is it for?</label>
        <input id="goal-name" name="name" type="text" maxlength="50" placeholder="Roof repair fund" required>
      </div>
      <div class="field-row">
        <div class="field">
          <label for="goal-target">Target amount</label>
          <input id="goal-target" name="target" type="number" inputmode="decimal" min="1" step="1" placeholder="12000" required>
        </div>
        <div class="field">
          <label for="goal-saved">Already saved</label>
          <input id="goal-saved" name="saved" type="number" inputmode="decimal" min="0" step="1" placeholder="0">
        </div>
      </div>
      <div class="field-row">
        <div class="field">
          <label for="goal-date">Target date</label>
          <input id="goal-date" name="date" type="date" value="2027-12-31" required>
        </div>
        <div class="field">
          <label for="goal-color">Colour</label>
          <select id="goal-color" name="color">
            <option value="#1d5a43">Forest</option>
            <option value="#b97a33">Amber</option>
            <option value="#4a6c8c">Slate</option>
            <option value="#a85b78">Rose</option>
          </select>
        </div>
      </div>
      <div class="field">
        <label for="goal-note">Note <span style="text-transform:none;letter-spacing:0;font-weight:400">(optional)</span></label>
        <input id="goal-note" name="note" type="text" maxlength="60" placeholder="Save a little each payday">
      </div>`,
    onSubmit: (form, { fail }) => {
      const name = form.querySelector('[name="name"]').value.trim();
      const target = Number(form.querySelector('[name="target"]').value);
      const saved = Number(form.querySelector('[name="saved"]').value || 0);
      if (!name) {
        fail('Name the goal so it is easy to spot.');
        return false;
      }
      if (!(target > 0)) {
        fail('Enter a target greater than zero.');
        return false;
      }
      if (saved > target) {
        fail('Already saved cannot be more than the target.');
        return false;
      }
      addGoal({
        name,
        target,
        saved,
        date: form.querySelector('[name="date"]').value,
        color: form.querySelector('[name="color"]').value,
        note: form.querySelector('[name="note"]').value,
      });
      return true;
    },
  });
}

export function openResetModal() {
  confirmModal({
    title: 'Restore the sample household?',
    message: 'This replaces every transaction, budget change and goal on this device with the original sample. It cannot be undone.',
    confirmLabel: 'Restore sample',
    onConfirm: () => resetToSample(),
  });
}
