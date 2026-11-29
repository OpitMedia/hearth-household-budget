// Hearth's entry point: it picks the view for the current hash, paints the page frame, and wires
// the controls that every view shares (month, add transaction, edit from a row).

import { monthKey, monthLabel } from './money.js';
import { currentMonthKey, getState, setViewMonth, subscribe, today } from './store.js';
import { currentRoute, navigate, onRouteChange } from './router.js';
import { openContributionModal, openGoalModal, openResetModal, openTransactionModal } from './forms.js';
import { openModal } from './ui.js';
import * as overview from './views/overview.js';
import * as transactions from './views/transactions.js';
import * as budget from './views/budget.js';
import * as goals from './views/goals.js';
import * as bills from './views/bills.js';
import * as forecast from './views/forecast.js';

const views = { overview, transactions, budget, goals, bills, forecast };
const view = document.getElementById('view');
const titleNode = document.getElementById('page-title');
const eyebrowNode = document.getElementById('page-eyebrow');
const subNode = document.getElementById('page-sub');
const monthNode = document.getElementById('month-label');
const prevButton = document.getElementById('month-prev');
const nextButton = document.getElementById('month-next');

function activeMonth() {
  const state = getState();
  const key = state.viewMonth ?? currentMonthKey();
  return /^\d{4}-\d{2}$/.test(key) ? key : currentMonthKey();
}

function monthDate(key) {
  return new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, 1);
}

function render({ keepScroll = false } = {}) {
  const state = getState();
  const route = currentRoute();
  const meta = views[route].meta;
  const now = today();
  const key = activeMonth();

  titleNode.textContent = meta.title;
  eyebrowNode.textContent = meta.eyebrow;
  subNode.textContent = meta.sub;
  document.title = `${meta.title} · Hearth`;

  const date = monthDate(key);
  monthNode.textContent = monthLabel(date);
  prevButton.disabled = false;
  nextButton.disabled = key >= currentMonthKey();

  document.querySelectorAll('[data-route]').forEach((link) => {
    link.classList.toggle('active', link.dataset.route === route);
    if (link.dataset.route === route) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  const scroll = keepScroll ? window.scrollY : 0;
  view.innerHTML = views[route].render(state, now, key);

  const handlers = {
    rerender: () => render({ keepScroll: true }),
    newGoal: () => openGoalModal(state),
    contribute: (goal) => openContributionModal(state, goal),
  };

  if (route === 'overview') overview.mount(view, state, now);
  if (route === 'transactions') transactions.mount(view, state, now, key, (tx) => openTransactionModal(state, tx));
  if (route === 'budget') budget.mount(view, state, now, key);
  if (route === 'goals') goals.mount(view, state, now, handlers);
  if (route === 'bills') bills.mount(view, state, now);
  if (route === 'forecast') forecast.mount(view, state, now, handlers);

  if (!keepScroll) window.scrollTo({ top: scroll });
}

function changeMonth(delta) {
  const key = activeMonth();
  const date = monthDate(key);
  const next = new Date(date.getFullYear(), date.getMonth() + delta, 1);
  const candidate = monthKey(next);
  if (candidate > currentMonthKey()) return;
  setViewMonth(candidate);
}

prevButton.addEventListener('click', () => changeMonth(-1));
nextButton.addEventListener('click', () => changeMonth(1));

document.getElementById('add-tx').addEventListener('click', () => openTransactionModal(getState()));

view.addEventListener('click', (event) => {
  const row = event.target.closest('[data-edit-tx]');
  if (row) {
    const tx = getState().transactions.find((item) => item.id === row.dataset.editTx);
    if (tx) openTransactionModal(getState(), tx);
  }
});

// A small "about the data" note lives behind the household name, so the sample is never mistaken
// for a connected bank account.
document.querySelector('.household-card').addEventListener('click', () => {
  const state = getState();
  openModal({
    title: 'About this household',
    subtitle: 'Everything here is sample data, kept on this device.',
    submitLabel: 'Close',
    body: `
      <p style="font-size:13px;line-height:1.6;color:var(--ink-2);margin-bottom:10px">
        Hearth runs entirely from its own files. The ledger, budgets and goals are stored in this
        browser's local storage and never leave the device; there is no account, no sync and no request
        to any server.
      </p>
      <ul class="rows" style="margin-bottom:6px">
        <li><span class="grow"><span class="name">Household</span><span class="meta">${state.household.people.join(' and ')}${state.household.child ? `, with ${state.household.child}` : ''}</span></span></li>
        <li><span class="grow"><span class="name">Transactions</span><span class="meta">${state.transactions.length} entries across three months</span></span></li>
        <li><span class="grow"><span class="name">Sample date</span><span class="meta">${state.today}</span></span></li>
      </ul>
      <button type="button" class="btn btn-danger btn-sm" id="reset-data" style="padding-left:0">Restore the sample household</button>`,
    onSubmit: () => true,
    onOpen: (form) => {
      form.querySelector('#reset-data').addEventListener('click', () => {
        document.getElementById('modal-root').innerHTML = '';
        document.body.style.overflow = '';
        openResetModal();
      });
    },
  });
});

onRouteChange(() => render());
subscribe(() => render({ keepScroll: true }));

render();
