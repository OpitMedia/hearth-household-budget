// The budget: one limit per category, what has been spent against it, and whether that is ahead
// of the month's pace. Limits are editable in place and save as soon as you leave the field.

import { budgetRows, budgetTotals, summarize, variableDailyRate } from '../calc.js';
import { money, moneySigned, pct } from '../money.js';
import { setBudget } from '../store.js';
import { esc } from '../ui.js';

export const meta = {
  eyebrow: 'Plan',
  title: 'Budget',
  sub: 'Fourteen envelopes, one household, and a pace that says whether you are early or late.',
};

export function render(state, today, key) {
  const rows = budgetRows(state, key);
  const totals = budgetTotals(rows);
  const summary = summarize(state, key);
  const daysTotal = new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0).getDate();
  const isCurrent = key === `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const elapsed = isCurrent ? today.getDate() : daysTotal;
  const daysLeft = daysTotal - elapsed;
  const rate = variableDailyRate(state, today);
  const projected = summary.expenses + rate * (isCurrent ? daysLeft : 0);
  const over = rows.filter((row) => row.ratio > 1);
  const untouched = rows.filter((row) => row.spent === 0);

  return `
    <section class="budget-totals">
      <article class="card kpi">
        <span class="kpi-accent"></span>
        <p class="label">Planned</p>
        <p class="figure">${money(totals.budgeted)}</p>
        <div class="kpi-foot"><span class="delta flat">${state.categories.length} categories</span></div>
      </article>
      <article class="card kpi">
        <span class="kpi-accent"></span>
        <p class="label">Spent</p>
        <p class="figure">${money(totals.spent)}</p>
        <div class="kpi-foot"><span class="delta ${totals.ratio > elapsed / daysTotal ? 'down' : 'up'}">${pct(totals.ratio, 0)} of plan · ${pct(elapsed / daysTotal, 0)} of month gone</span></div>
      </article>
      <article class="card kpi">
        <span class="kpi-accent"></span>
        <p class="label">Unspent</p>
        <p class="figure">${money(totals.remaining)}</p>
        <div class="kpi-foot"><span class="delta ${daysLeft > 0 ? 'up' : 'flat'}">${daysLeft} day${daysLeft === 1 ? '' : 's'} left</span></div>
      </article>
      <article class="card kpi">
        <span class="kpi-accent"></span>
        <p class="label">Heading for</p>
        <p class="figure">${money(projected)}</p>
        <div class="kpi-foot"><span class="delta ${projected > totals.budgeted ? 'down' : 'up'}">${projected > totals.budgeted ? `${money(projected - totals.budgeted)} over plan` : `${money(totals.budgeted - projected)} under plan`}</span></div>
      </article>
    </section>

    <section class="grid-2">
      <article class="card card-pad">
        <div class="card-head">
          <div>
            <h2>Envelopes</h2>
            <p class="card-sub">Change a limit and every figure follows. The tick is where the month's pace expects you.</p>
          </div>
        </div>
        <div class="budget-list">
          ${rows
            .map((row) => {
              const expected = row.budget * (elapsed / daysTotal);
              const width = Math.min(100, row.ratio * 100);
              const paceWidth = Math.min(100, row.budget > 0 ? (expected / row.budget) * 100 : 0);
              return `<div class="budget-row" data-row="${esc(row.category.id)}">
                <div class="cat"><span class="cat-name"><i class="cat-dot" style="background:${row.category.color}"></i> ${esc(row.category.name)}</span>
                  <span class="meta">${row.remaining >= 0 ? `${money(row.remaining)} left` : `${money(-row.remaining)} over`}${row.ratio > 0.85 && row.ratio <= 1 ? ' · tight' : ''}</span>
                </div>
                <div class="bar-col">
                  <div class="bar ${row.status === 'over' ? 'over' : row.status === 'tight' ? 'amber' : ''}" style="position:relative">
                    <span style="width:${width}%"></span>
                    <i style="position:absolute;left:${paceWidth}%;top:-3px;bottom:-3px;width:1px;background:var(--ink);opacity:0.35"></i>
                  </div>
                </div>
                <div class="budget-nums"><b>${money(row.spent)}</b> of ${money(row.budget)}</div>
                <label class="budget-input" title="Monthly limit for ${esc(row.category.name)}">
                  <span class="cur">$</span>
                  <input type="number" min="0" step="10" value="${row.budget}" data-budget="${esc(row.category.id)}" aria-label="${esc(row.category.name)} monthly limit">
                </label>
              </div>`;
            })
            .join('')}
        </div>
      </article>

      <div class="stack">
        <article class="card card-pad">
          <div class="card-head"><div><h2>How the plan splits</h2><p class="card-sub">Share of the ${money(totals.budgeted)} monthly plan.</p></div></div>
          <div class="allocation-bar">
            ${rows
              .filter((row) => row.budget > 0)
              .map((row) => `<span style="width:${(row.budget / totals.budgeted) * 100}%;background:${row.category.color}" title="${esc(row.category.name)} ${money(row.budget)}"></span>`)
              .join('')}
          </div>
          <ul class="rows" style="margin-top:8px">
            ${rows
              .filter((row) => row.budget > 0)
              .slice(0, 5)
              .map(
                (row) => `<li>
                  <i class="cat-dot" style="background:${row.category.color}"></i>
                  <span class="grow"><span class="name">${esc(row.category.name)}</span><span class="meta">${pct(row.budget / totals.budgeted, 0)} of the plan</span></span>
                  <span class="right amount num small">${money(row.budget)}</span>
                </li>`,
              )
              .join('')}
            <li class="tiny muted" style="border:0;padding-top:6px">+ ${rows.filter((row) => row.budget > 0).length - 5} smaller categories</li>
          </ul>
        </article>

        <article class="card card-pad">
          <div class="card-head"><div><h2>Reading the month</h2></div></div>
          ${over.length > 0
            ? `<div class="callout bad" style="margin-bottom:10px">${over.length} envelope${over.length === 1 ? '' : 's'} over: ${over.map((row) => esc(row.category.name)).join(', ')}. Move money from a quiet category, or let it ride and reset on the 1st.</div>`
            : `<div class="callout" style="margin-bottom:10px">Every envelope is inside its limit with ${daysLeft} day${daysLeft === 1 ? '' : 's'} to run.</div>`}
          <ul class="rows">
            <li><span class="grow"><span class="name">Everyday spending rate</span><span class="meta">From the last two months, without bills</span></span><span class="right amount num small">${money(rate)}/day</span></li>
            <li><span class="grow"><span class="name">Fixed bills this month</span><span class="meta">${state.bills.length} recurring payments</span></span><span class="right amount num small">${money(state.bills.reduce((sum, bill) => sum + bill.amount, 0))}</span></li>
            <li><span class="grow"><span class="name">Still at zero</span><span class="meta">${untouched.length === 0 ? 'All envelopes used at least once' : untouched.map((row) => row.category.name).join(', ')}</span></span><span class="right amount num small">${untouched.length}</span></li>
            <li><span class="grow"><span class="name">Saved so far</span><span class="meta">Income minus spending</span></span><span class="right amount num small">${moneySigned(summary.net)}</span></li>
          </ul>
        </article>
      </div>
    </section>`;
}

export function mount(root) {
  root.querySelectorAll('[data-budget]').forEach((input) => {
    const commitValue = () => {
      const value = Number(input.value);
      const id = input.dataset.budget;
      if (Number.isFinite(value) && value >= 0) setBudget(id, value);
    };
    input.addEventListener('change', commitValue);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        input.blur();
      }
    });
  });
}
