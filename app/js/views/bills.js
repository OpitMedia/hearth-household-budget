// Recurring bills: what is due, what has already left the account this month, and one button that
// writes the payment into the ledger and rolls the bill to its next due date.

import { categoryById, upcomingBills } from '../calc.js';
import { miniBars } from '../charts.js';
import { dayLabel, money, monthKey, monthLabel, shortDate, toISO } from '../money.js';
import { billPaidIn } from '../seed.js';
import { payBill } from '../store.js';
import { esc, icon, payeeMark } from '../ui.js';

export const meta = {
  eyebrow: 'Fixed costs',
  title: 'Recurring bills',
  sub: 'The payments that arrive whether or not the month is ready for them.',
};

export function render(state, today) {
  const key = monthKey(today);
  const bills = upcomingBills(state, today, 60);
  const soon = bills.filter((bill) => bill.days <= 7);
  const later = bills.filter((bill) => bill.days > 7 && bill.days <= 31);
  const beyond = bills.filter((bill) => bill.days > 31);
  const paidThisMonth = state.bills.filter((bill) => billPaidIn(bill, key, state.transactions));
  const monthlyTotal = state.bills.reduce((sum, bill) => sum + bill.amount, 0);
  const stillDue = bills.filter((bill) => bill.days <= 31).reduce((sum, bill) => sum + bill.amount, 0);
  const paidTotal = paidThisMonth.reduce((sum, bill) => sum + bill.amount, 0);
  const next = bills[0];
  const dayMap = Array.from({ length: 31 }, () => 0);
  for (const bill of state.bills) dayMap[Math.min(30, bill.day - 1)] += bill.amount;

  const row = (bill) => {
    const category = categoryById(state, bill.category);
    const due = toISO(bill.due);
    return `<div class="bill-row ${bill.days <= 3 ? 'soon' : ''}">
      <div class="bill-date"><span class="d">${bill.due.getDate()}</span><span class="m">${shortDate(due).split(' ')[1]}</span></div>
      <div>
        <div class="name">${esc(bill.name)}</div>
        <div class="meta">${bill.days === 0 ? 'Due today' : bill.days === 1 ? 'Due tomorrow' : `Due in ${bill.days} days`} · ${esc(category.name)} · ${esc(bill.note)}</div>
      </div>
      <div class="bill-meta-col"><span class="chip" style="background:${category.color}14;border-color:${category.color}33;color:${category.color}">${esc(category.name)}</span></div>
      <div class="bill-meta-col tiny muted">${esc(bill.account === 'card' ? 'Larder card' : 'Checking')}</div>
      <div class="row" style="gap:10px;justify-content:flex-end">
        <span class="bill-amt">${money(bill.amount)}</span>
        <button class="btn btn-ghost btn-sm" type="button" data-pay="${esc(bill.id)}">${icon('check')} Mark paid</button>
      </div>
    </div>`;
  };

  return `
    <section class="budget-totals">
      <article class="card kpi">
        <span class="kpi-accent"></span>
        <p class="label">Fixed bills each month</p>
        <p class="figure">${money(monthlyTotal)}</p>
        <div class="kpi-foot"><span class="delta flat">${state.bills.length} recurring payments</span></div>
      </article>
      <article class="card kpi">
        <span class="kpi-accent"></span>
        <p class="label">Still to leave</p>
        <p class="figure">${money(stillDue)}</p>
        <div class="kpi-foot"><span class="delta flat">over the next 31 days</span></div>
      </article>
      <article class="card kpi">
        <span class="kpi-accent"></span>
        <p class="label">Paid in ${monthLabel(today, true)}</p>
        <p class="figure">${money(paidTotal)}</p>
        <div class="kpi-foot"><span class="delta up">${paidThisMonth.length} of ${state.bills.length} bills</span></div>
      </article>
      <article class="card kpi">
        <span class="kpi-accent"></span>
        <p class="label">Next out</p>
        <p class="figure">${next ? money(next.amount) : money(0)}</p>
        <div class="kpi-foot"><span class="delta flat">${next ? `${esc(next.name)} · ${next.days === 0 ? 'today' : `in ${next.days} days`}` : 'nothing scheduled'}</span></div>
      </article>
    </section>

    <section class="grid-2">
      <div>
        <div class="bill-group">
          <h3>Due in the next week</h3>
          ${soon.length === 0 ? `<div class="card empty" style="padding:22px"><b>Nothing due this week</b>All clear until ${bills[0] ? dayLabel(toISO(bills[0].due)) : 'next month'}.</div>` : soon.map(row).join('')}
        </div>
        <div class="bill-group">
          <h3>Later this month</h3>
          ${later.length === 0 ? `<p class="tiny muted" style="padding:2px 2px 8px">No further bills inside 31 days.</p>` : later.map(row).join('')}
        </div>
        ${beyond.length > 0 ? `<div class="bill-group"><h3>After that</h3>${beyond.slice(0, 3).map(row).join('')}</div>` : ''}
      </div>

      <div class="stack">
        <article class="card card-pad">
          <div class="card-head"><div><h2>The month's shape</h2><p class="card-sub">Bills by day of month; the tall bars are the mortgage and childcare.</p></div></div>
          ${miniBars(dayMap, '#8aa894')}
          <div class="spread tiny muted" style="margin-top:6px"><span>1st</span><span>15th</span><span>31st</span></div>
          <ul class="rows" style="margin-top:10px">
            <li><span class="grow"><span class="name">Paid already</span><span class="meta">${paidThisMonth.map((bill) => bill.name).slice(0, 3).join(', ')}${paidThisMonth.length > 3 ? '…' : ''}</span></span><span class="right amount num small">${money(paidTotal)}</span></li>
            <li><span class="grow"><span class="name">Still scheduled</span><span class="meta">${bills.length} payments in 60 days</span></span><span class="right amount num small">${money(bills.reduce((sum, bill) => sum + bill.amount, 0))}</span></li>
            <li><span class="grow"><span class="name">If nothing changes</span><span class="meta">Same bills, twelve months</span></span><span class="right amount num small">${money(monthlyTotal * 12)}</span></li>
          </ul>
        </article>

        <article class="card card-pad">
          <div class="card-head"><div><h2>Settled this month</h2><p class="card-sub">${paidThisMonth.length} payments written to the ledger.</p></div></div>
          ${paidThisMonth.length === 0
            ? `<p class="tiny muted">No bill payments recorded in ${monthLabel(today)} yet.</p>`
            : `<ul class="rows">
                ${paidThisMonth
                  .map((bill) => {
                    const tx = state.transactions.find((item) => item.bill === bill.id && item.date.slice(0, 7) === key);
                    return `<li>
                      ${payeeMark(bill.name, categoryById(state, bill.category).color)}
                      <span class="grow"><span class="name">${esc(bill.name)}</span><span class="meta">Paid ${tx ? dayLabel(tx.date) : 'this month'}</span></span>
                      <span class="right amount num small">${money(bill.amount)}</span>
                    </li>`;
                  })
                  .join('')}
              </ul>`}
        </article>

        <article class="card card-pad">
          <div class="callout">${icon('info')}<span>Marking a bill paid writes an expense on today's date, moves it to the next due date, and updates the budgets and the forecast at once.</span></div>
        </article>
      </div>
    </section>`;
}

export function mount(root) {
  root.querySelectorAll('[data-pay]').forEach((button) => {
    button.addEventListener('click', () => {
      button.disabled = true;
      payBill(button.dataset.pay);
    });
  });
}
