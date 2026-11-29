// Savings goals: what the household is setting money aside for, how far along each one is, and the
// monthly amount that closes the gap by its date.

import { goalPace } from '../calc.js';
import { goalRing } from '../charts.js';
import { money, monthLabel, parseISO, pct } from '../money.js';
import { esc, icon } from '../ui.js';

export const meta = {
  eyebrow: 'Set aside',
  title: 'Savings goals',
  sub: 'Money with a purpose, moving a little each payday.',
};

export function render(state, today) {
  const saved = state.goals.reduce((sum, goal) => sum + goal.saved, 0);
  const target = state.goals.reduce((sum, goal) => sum + goal.target, 0);
  const monthly = state.goals.reduce((sum, goal) => sum + goalPace(goal, today).monthly, 0);
  const funded = state.goals.filter((goal) => goal.saved >= goal.target).length;

  return `
    <section class="budget-totals">
      <article class="card kpi">
        <span class="kpi-accent"></span>
        <p class="label">Set aside</p>
        <p class="figure">${money(saved)}</p>
        <div class="kpi-foot"><span class="delta up">${pct(target > 0 ? saved / target : 0, 0)} of every goal</span></div>
      </article>
      <article class="card kpi">
        <span class="kpi-accent"></span>
        <p class="label">Still to save</p>
        <p class="figure">${money(Math.max(0, target - saved))}</p>
        <div class="kpi-foot"><span class="delta flat">across ${state.goals.length} goals</span></div>
      </article>
      <article class="card kpi">
        <span class="kpi-accent"></span>
        <p class="label">Needed each month</p>
        <p class="figure">${money(monthly)}</p>
        <div class="kpi-foot"><span class="delta flat">to hit every target date</span></div>
      </article>
      <article class="card kpi">
        <span class="kpi-accent"></span>
        <p class="label">Goals reached</p>
        <p class="figure">${funded} of ${state.goals.length}</p>
        <div class="kpi-foot"><span class="delta ${funded > 0 ? 'up' : 'flat'}">${funded === 0 ? 'first one is closest' : 'keep the transfers going'}</span></div>
      </article>
    </section>

    <div class="section-title">
      <div>
        <h2>Every goal</h2>
        <p>Transfers are recorded on the ledger, so savings never look like spending.</p>
      </div>
      <button class="btn btn-ghost btn-sm" type="button" id="goal-add">${icon('plus')} New goal</button>
    </div>

    ${state.goals.length === 0
      ? `<div class="card goal-grid-empty">No goals yet. Add one and the monthly amount it needs appears here.</div>`
      : `<section class="goal-grid">
        ${state.goals
          .map((goal) => {
            const pace = goalPace(goal, today);
            const left = Math.max(0, goal.target - goal.saved);
            const done = goal.saved >= goal.target;
            return `<article class="card goal-card" data-goal="${esc(goal.id)}">
              <div class="goal-top">
                <div>
                  <h3>${esc(goal.name)}</h3>
                  <p class="goal-meta">${esc(goal.note)}</p>
                </div>
                ${goalRing(pace.progress, goal.color)}
              </div>
              <div>
                <p class="goal-amount">${money(goal.saved)} <span>of ${money(goal.target)}</span></p>
                <div class="bar" style="margin-top:8px"><span style="width:${Math.min(100, pace.progress * 100)}%;background:${goal.color}"></span></div>
              </div>
              <div class="row" style="justify-content:space-between;gap:8px">
                <span class="tiny muted">${done ? 'Fully funded' : `${money(left)} to go`}</span>
                <span class="tiny muted">${esc(monthLabel(parseISO(goal.date), true))} · ${pace.monthsLeft} mo</span>
              </div>
              <div class="goal-foot">
                <span class="tiny muted">${done ? 'Ready to spend when you are' : `${money(pace.monthly)}/month needed`}</span>
                <button class="btn btn-ghost btn-sm" type="button" data-contribute="${esc(goal.id)}"${done ? ' disabled' : ''}>Add money</button>
              </div>
            </article>`;
          })
          .join('')}
      </section>`}

    <section class="grid-2" style="margin-top:14px">
      <article class="card card-pad">
        <div class="card-head"><div><h2>How the goals fit together</h2><p class="card-sub">Each bar is that goal's share of everything set aside.</p></div></div>
        <div class="allocation-bar" style="height:12px">
          ${state.goals
            .map((goal) => `<span style="width:${saved > 0 ? (goal.saved / saved) * 100 : 0}%;background:${goal.color}" title="${esc(goal.name)} ${money(goal.saved)}"></span>`)
            .join('')}
        </div>
        <ul class="rows" style="margin-top:10px">
          ${state.goals
            .map(
              (goal) => `<li>
                <i class="cat-dot" style="background:${goal.color}"></i>
                <span class="grow"><span class="name">${esc(goal.name)}</span><span class="meta">${Math.round((goal.saved / goal.target) * 100)}% funded · ${money(goal.target - goal.saved)} left</span></span>
                <span class="right amount num small">${money(goal.saved)}</span>
              </li>`,
            )
            .join('')}
        </ul>
      </article>

      <article class="card card-pad">
        <div class="card-head"><div><h2>Why this order</h2></div></div>
        <div class="callout" style="margin-bottom:12px">
          The emergency fund comes first: six months of essentials at ${money(3910)} a month. Everything else is a want, and wants can wait a payday.
        </div>
        <ul class="rows">
          <li><span class="grow"><span class="name">Essentials each month</span><span class="meta">Housing, food, childcare, transport, insurance, loans</span></span><span class="right amount num small">${money(3910)}</span></li>
          <li><span class="grow"><span class="name">Emergency cover now</span><span class="meta">${(state.goals.find((goal) => goal.id === 'emergency')?.saved ?? 0) / 3910 < 1 ? 'Under one month' : `About ${((state.goals.find((goal) => goal.id === 'emergency')?.saved ?? 0) / 3910).toFixed(1)} months`}</span></span><span class="right amount num small">${money(state.goals.find((goal) => goal.id === 'emergency')?.saved ?? 0)}</span></li>
          <li><span class="grow"><span class="name">Automatic transfers</span><span class="meta">$600 on the 1st, $300 on the 15th</span></span><span class="right amount num small">${money(900)}/mo</span></li>
        </ul>
      </article>
    </section>`;
}

export function mount(root, state, today, handlers) {
  root.querySelector('#goal-add')?.addEventListener('click', () => handlers.newGoal());
  root.querySelectorAll('[data-contribute]').forEach((button) => {
    button.addEventListener('click', () => {
      const goal = state.goals.find((item) => item.id === button.dataset.contribute);
      if (goal) handlers.contribute(goal);
    });
  });
}
