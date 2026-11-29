// The overview: the month at a glance. Four figures, the spending pace, where the money went,
// the latest entries, the bills that are close, and what the numbers are saying.

import {
  accountsTotal,
  budgetRows,
  budgetTotals,
  categoryById,
  goalPace,
  insightsFor,
  monthTrend,
  safeToSpend,
  spendingPace,
  summarize,
  topCategories,
  upcomingBills,
  variableDailyRate,
} from '../calc.js';
import { donutChart, paceChart, sparkline } from '../charts.js';
import { dayLabel, money, monthKey, monthLabel, pct, shortDate, toISO } from '../money.js';
import { esc, payeeMark } from '../ui.js';

export const meta = {
  eyebrow: 'Household',
  title: 'Overview',
  sub: 'A calm look at where the household money went, and what is coming.',
};

export function render(state, today) {
  const key = monthKey(today);
  const summary = summarize(state, key);
  const previousKey = monthKey(new Date(today.getFullYear(), today.getMonth() - 1, 1));
  const previous = summarize(state, previousKey);
  const pace = spendingPace(state, key, today);
  const totals = budgetTotals(budgetRows(state, key));
  const safe = safeToSpend(state, today);
  const bills = upcomingBills(state, today, 21);
  const donut = topCategories(state, key, 5);
  const insights = insightsFor(state, today).slice(0, 3);
  const accounts = state.accounts;
  const recent = state.transactions.slice(0, 6);
  const goals = state.goals.slice(0, 3);
  const spentDelta = previous.expenses > 0 ? (summary.expenses - previous.expenses) / previous.expenses : 0;
  const savedTrend = monthTrend(state, 'total', today).map((expense, index) => {
    const income = summarize(state, monthKey(new Date(today.getFullYear(), today.getMonth() - 2 + index, 1))).income;
    return Math.max(0, income - expense);
  });
  const dailyRate = variableDailyRate(state, today);

  return `
    <div class="overview-grid">
      <section class="hero-strip" aria-label="Month status">
        <span>
          <b>${monthLabel(today)}</b> · ${pace.daysLeft} day${pace.daysLeft === 1 ? '' : 's'} left ·
          ${money(totals.remaining)} of the ${money(totals.budgeted)} plan still unspent.
        </span>
        <span class="chip ${totals.ratio > 1 ? 'chip-bad' : totals.ratio > pace.lastDay / pace.total ? 'chip-warn' : 'chip-good'}">
          <i class="dot" style="background:currentColor"></i>
          ${totals.ratio > pace.lastDay / pace.total ? 'Spending ahead of plan' : 'On or under plan'}
        </span>
      </section>

      <section class="kpi-grid" aria-label="Key figures">
        <article class="card kpi">
          <span class="kpi-accent"></span>
          <p class="label">Spent this month</p>
          <p class="figure">${money(summary.expenses)}</p>
          <div class="kpi-foot">
            <span class="delta ${spentDelta > 0.02 ? 'down' : 'up'}">${spentDelta > 0 ? '▲' : '▼'} ${pct(Math.abs(spentDelta), 0)} vs ${monthLabel(new Date(today.getFullYear(), today.getMonth() - 1, 1), true).slice(0, 3)}</span>
            ${sparkline(monthTrend(state, 'total', today), '#1d5a43')}
          </div>
        </article>
        <article class="card kpi">
          <span class="kpi-accent"></span>
          <p class="label">Income</p>
          <p class="figure">${money(summary.income)}</p>
          <div class="kpi-foot">
            <span class="delta flat">${state.income.length} sources · ${money(state.income.reduce((sum, source) => sum + source.amount, 0))} expected</span>
          </div>
        </article>
        <article class="card kpi">
          <span class="kpi-accent"></span>
          <p class="label">Kept after spending</p>
          <p class="figure">${money(summary.net)}</p>
          <div class="kpi-foot">
            <span class="delta ${summary.net >= 0 ? 'up' : 'down'}">${pct(summary.savingsRate, 0)} savings rate</span>
            ${sparkline(savedTrend, '#b97a33')}
          </div>
        </article>
        <article class="card kpi">
          <span class="kpi-accent"></span>
          <p class="label">Safe to spend</p>
          <p class="figure">${money(safe.value)}</p>
          <div class="kpi-foot">
            <span class="delta flat">after ${money(safe.soon)} of bills in 14 days</span>
          </div>
        </article>
      </section>

      <section class="grid-2">
        <article class="card card-pad">
          <div class="card-head">
            <div>
              <h2>Spending pace</h2>
              <p class="card-sub">Cumulative spending against a even share of the ${money(totals.budgeted)} plan.</p>
            </div>
            <a class="card-link" href="#/budget">Open budget</a>
          </div>
          <div id="pace-chart"></div>
        </article>
        <article class="card card-pad">
          <div class="card-head">
            <div>
              <h2>Where it went</h2>
              <p class="card-sub">${summary.count} entries this month.</p>
            </div>
          </div>
          <div id="donut-chart"></div>
          <a class="card-link" href="#/transactions" style="display:inline-block;margin-top:12px">See every transaction →</a>
        </article>
      </section>

      <section class="grid-2">
        <article class="card card-pad">
          <div class="card-head">
            <div>
              <h2>Latest activity</h2>
              <p class="card-sub">Recent entries across every account.</p>
            </div>
            <a class="card-link" href="#/transactions">All transactions</a>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Paid to</th><th class="hide-sm">Category</th><th class="hide-sm">Date</th><th class="right">Amount</th></tr></thead>
              <tbody>
                ${recent
                  .map((tx) => {
                    const category = categoryById(state, tx.category);
                    return `<tr data-edit-tx="${esc(tx.id)}" style="cursor:pointer">
                      <td><div class="payee">${payeeMark(tx.payee, category.color)}<div><div class="payee-name">${esc(tx.payee)}</div><div class="payee-note">${esc(tx.account === 'card' ? 'Larder card' : tx.account === 'checking' ? 'Checking' : 'Savings')}</div></div></div></td>
                      <td class="hide-sm"><span class="cat"><i class="cat-dot" style="background:${category.color}"></i>${esc(tx.type === 'income' ? 'Income' : tx.type === 'transfer' ? 'Transfer' : category.name)}</span></td>
                      <td class="hide-sm muted">${dayLabel(tx.date)}</td>
                      <td class="right amount ${tx.type === 'expense' ? 'out' : 'in'}">${tx.type === 'expense' ? '−' : '+'}${money(tx.amount, true)}</td>
                    </tr>`;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </article>

        <div class="stack">
          <article class="card card-pad">
            <div class="card-head">
              <div>
                <h2>Bills coming up</h2>
                <p class="card-sub">${bills.length} in the next three weeks.</p>
              </div>
              <a class="card-link" href="#/bills">Manage</a>
            </div>
            <ul class="rows">
              ${bills
                .slice(0, 4)
                .map(
                  (bill) => `<li>
                    <span class="bill-date"><span class="d">${shortDate(toISO(bill.due)).split(' ')[0]}</span><span class="m">${shortDate(toISO(bill.due)).split(' ')[1]}</span></span>
                    <span class="grow"><span class="name">${esc(bill.name)}</span><span class="meta">${bill.days === 0 ? 'Due today' : bill.days === 1 ? 'Due tomorrow' : `In ${bill.days} days`} · ${esc(categoryById(state, bill.category).name)}</span></span>
                    <span class="right"><span class="amount num">${money(bill.amount)}</span></span>
                  </li>`,
                )
                .join('')}
            </ul>
          </article>

          <article class="card card-pad">
            <div class="card-head">
              <div>
                <h2>Goals</h2>
                <p class="card-sub">${money(state.goals.reduce((sum, goal) => sum + goal.saved, 0))} set aside of ${money(state.goals.reduce((sum, goal) => sum + goal.target, 0))}.</p>
              </div>
              <a class="card-link" href="#/goals">Open</a>
            </div>
            <ul class="rows">
              ${goals
                .map((goal) => {
                  const pace = goalPace(goal, today);
                  return `<li>
                    <span class="cat-dot" style="width:8px;height:8px;border-radius:50%;background:${goal.color}"></span>
                    <span class="grow"><span class="name">${esc(goal.name)}</span><span class="meta">${money(goal.saved)} of ${money(goal.target)} · ${Math.round(pace.progress * 100)}%</span></span>
                    <span class="right"><span class="amount num small">${money(pace.monthly)}/mo</span></span>
                  </li>`;
                })
                .join('')}
            </ul>
          </article>

          <article class="card card-pad">
            <div class="card-head">
              <div>
                <h2>Accounts</h2>
                <p class="card-sub">Net worth ${money(accountsTotal(state))}.</p>
              </div>
            </div>
            <div class="mini-accounts">
              ${accounts
                .map(
                  (account) => `<div class="mini-account">
                    <p class="label">${esc(account.short)}</p>
                    <p class="amt">${money(account.balance)}</p>
                  </div>`,
                )
                .join('')}
            </div>
            <p class="tiny muted" style="margin-top:9px">Balances are this month's snapshot · everyday spending averages ${money(dailyRate)} a day.</p>
          </article>
        </div>
      </section>

      <section>
        <div class="section-title">
          <h2>What the numbers say</h2>
          <p>Written from this month's ledger, not typed in advance.</p>
        </div>
        <div class="insights">
          ${insights
            .map(
              (insight) => `<article class="insight">
                <p class="label"><span>${esc(insight.tag)}</span><span class="tag">${insight.tone === 'bad' ? 'needs a look' : insight.tone === 'warn' ? 'watch' : 'on track'}</span></p>
                <h3>${esc(insight.title)}</h3>
                <p>${esc(insight.body)}</p>
              </article>`,
            )
            .join('')}
          <article class="insight" style="display:flex;flex-direction:column;justify-content:space-between">
            <p class="label"><span>Next</span><span class="tag">forecast</span></p>
            <h3>See the next 90 days</h3>
            <p>Paydays, bills and everyday spending projected forward, so a thin week never surprises you.</p>
            <a class="card-link" href="#/forecast" style="margin-top:10px;align-self:flex-start">Open the forecast →</a>
          </article>
        </div>
      </section>
    </div>`;
}

export function mount(root, state, today) {
  const key = monthKey(today);
  paceChart(root.querySelector('#pace-chart'), spendingPace(state, key, today));
  donutChart(root.querySelector('#donut-chart'), topCategories(state, key, 5).rows, summarize(state, key).expenses);
}
