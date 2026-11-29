// The forecast: checking balance day by day, with paydays and bills placed on the line, plus the
// assumptions behind it so the household can argue with the model rather than guess at it.

import { forecast, upcomingBills, variableDailyRate } from '../calc.js';
import { forecastChart } from '../charts.js';
import { dayLabel, money, monthLabel, parseISO, shortDate, toISO } from '../money.js';
import { esc, icon } from '../ui.js';

export const meta = {
  eyebrow: 'Ahead',
  title: 'Cash-flow forecast',
  sub: 'What checking looks like over the next three months if the routine holds.',
};

let horizon = 90;

export function render(state, today) {
  const plan = forecast(state, today, horizon);
  const bills = upcomingBills(state, today, 30);
  const upcoming = plan.markers
    .filter((marker) => marker.date >= toISO(today))
    .slice(0, 8)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const lowMonth = monthLabel(parseISO(plan.low.date), true);

  return `
    <section class="budget-totals">
      <article class="card kpi">
        <span class="kpi-accent"></span>
        <p class="label">Checking today</p>
        <p class="figure">${money(plan.start)}</p>
        <div class="kpi-foot"><span class="delta flat">starting point</span></div>
      </article>
      <article class="card kpi">
        <span class="kpi-accent"></span>
        <p class="label">In ${horizon} days</p>
        <p class="figure">${money(plan.end)}</p>
        <div class="kpi-foot"><span class="delta ${plan.end >= plan.start ? 'up' : 'down'}">${plan.end >= plan.start ? '▲' : '▼'} ${money(Math.abs(plan.end - plan.start))} net</span></div>
      </article>
      <article class="card kpi">
        <span class="kpi-accent"></span>
        <p class="label">Lowest point</p>
        <p class="figure">${money(plan.low.balance)}</p>
        <div class="kpi-foot"><span class="delta flat">${shortDate(plan.low.date)} · ${lowMonth}</span></div>
      </article>
      <article class="card kpi">
        <span class="kpi-accent"></span>
        <p class="label">Everyday spending</p>
        <p class="figure">${money(plan.variableDaily)}</p>
        <div class="kpi-foot"><span class="delta flat">per day, outside bills</span></div>
      </article>
    </section>

    <section class="forecast-top">
      <article class="card card-pad">
        <div class="card-head">
          <div>
            <h2>Projected checking balance</h2>
            <p class="card-sub">Paydays, bills and ${money(variableDailyRate(state, today))} a day of everyday spending.</p>
          </div>
          <div class="seg" role="group" aria-label="Forecast horizon">
            ${[30, 60, 90].map((value) => `<button type="button" data-horizon="${value}" class="${value === horizon ? 'on' : ''}">${value} days</button>`).join('')}
          </div>
        </div>
        <div id="forecast-chart" class="forecast-chart"></div>
      </article>

      <div class="forecast-side">
        <div class="forecast-stat">
          <p class="label">Income in the window</p>
          <p class="amt">${money(plan.incomeTotal)}</p>
          <p class="tiny muted" style="margin-top:3px">${state.income.map((source) => `${source.person}'s pay`).join(', ')}</p>
        </div>
        <div class="forecast-stat">
          <p class="label">Bills in the window</p>
          <p class="amt">${money(plan.billsTotal)}</p>
          <p class="tiny muted" style="margin-top:3px">${bills.length} payments in the first 30 days</p>
        </div>
        <div class="forecast-stat">
          <p class="label">Transfers to savings</p>
          <p class="amt">${money(900)}/mo</p>
          <p class="tiny muted" style="margin-top:3px">Fixed, before the month can spend it</p>
        </div>
        <div class="callout ${plan.low.balance < 1000 ? 'warn' : ''}">
          ${icon('info')}
          <span>Balance ${plan.low.balance < 1000 ? 'gets thin' : 'stays comfortable'} around ${shortDate(plan.low.date)}. Moving one non-urgent bill a week later would lift the low point by about ${money(240)}.</span>
        </div>
      </div>
    </section>

    <section class="grid-2">
      <article class="card card-pad">
        <div class="card-head"><div><h2>Next payments</h2><p class="card-sub">The dates that move the line.</p></div><a class="card-link" href="#/bills">All bills</a></div>
        <ul class="rows">
          ${upcoming
            .map(
              (marker) => `<li>
                <span class="bill-date"><span class="d">${parseISO(marker.date).getDate()}</span><span class="m">${shortDate(marker.date).split(' ')[1]}</span></span>
                <span class="grow"><span class="name">${esc(marker.label)}</span><span class="meta">${marker.kind === 'income' ? 'Payday' : 'Bill'} · ${dayLabel(marker.date)}</span></span>
                <span class="right amount num small" style="color:${marker.amount > 0 ? 'var(--positive)' : 'var(--ink)'}">${marker.amount > 0 ? '+' : '−'}${money(Math.abs(marker.amount))}</span>
              </li>`,
            )
            .join('')}
        </ul>
      </article>

      <article class="card card-pad">
        <div class="card-head"><div><h2>What the model assumes</h2><p class="card-sub">Change any of these in the ledger and the line moves.</p></div></div>
        <ul class="rows">
          ${state.income
            .map(
              (source) => `<li><span class="grow"><span class="name">${esc(source.name)}</span><span class="meta">Every ${source.day}${source.day === 1 ? 'st' : source.day === 2 ? 'nd' : source.day === 3 ? 'rd' : 'th'} · ${esc(source.person)}</span></span><span class="right amount num small">+${money(source.amount)}</span></li>`,
            )
            .join('')}
          <li><span class="grow"><span class="name">Fixed bills</span><span class="meta">${state.bills.length} recurring payments, unchanged</span></span><span class="right amount num small">−${money(state.bills.reduce((sum, bill) => sum + bill.amount, 0))}</span></li>
          <li><span class="grow"><span class="name">Everyday spending</span><span class="meta">Groceries, dining, fuel, home: the last two months' average</span></span><span class="right amount num small">−${money(plan.variableDaily * 30)}/mo</span></li>
          <li><span class="grow"><span class="name">Savings transfers</span><span class="meta">On the 1st and the 15th</span></span><span class="right amount num small">−${money(900)}/mo</span></li>
        </ul>
        <p class="tiny muted" style="margin-top:10px">Nothing here leaves the browser: the projection is arithmetic on this ledger, not a bank connection.</p>
      </article>
    </section>`;
}

export function mount(root, state, today, handlers) {
  forecastChart(root.querySelector('#forecast-chart'), forecast(state, today, horizon));
  root.querySelectorAll('[data-horizon]').forEach((button) => {
    button.addEventListener('click', () => {
      horizon = Number(button.dataset.horizon);
      handlers.rerender();
    });
  });
}
