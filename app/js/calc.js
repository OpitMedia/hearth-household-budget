// The arithmetic: month summaries, budget health, spending pace, upcoming bills, the 90-day
// forecast and the written insights. Views hold no formulas of their own.

import { addDays, addMonths, daysInMonth, money, monthKey, parseISO, pct, toISO } from './money.js';
import { nextDueFor } from './seed.js';

export function transactionsIn(state, key) {
  return state.transactions.filter((tx) => tx.date.slice(0, 7) === key);
}

export function summarize(state, key) {
  const txs = transactionsIn(state, key);
  let income = 0;
  let expenses = 0;
  let transfers = 0;
  const byCategory = {};
  for (const tx of txs) {
    if (tx.type === 'income') income += tx.amount;
    else if (tx.type === 'transfer') transfers += tx.amount;
    else {
      expenses += tx.amount;
      byCategory[tx.category] = (byCategory[tx.category] ?? 0) + tx.amount;
    }
  }
  const net = income - expenses;
  return {
    key,
    txs,
    count: txs.length,
    income,
    expenses,
    transfers,
    net,
    savingsRate: income > 0 ? net / income : 0,
    byCategory,
  };
}

export function categoryById(state, id) {
  return state.categories.find((category) => category.id === id) ?? { id, name: 'Other', color: '#9a9384', budget: 0 };
}

export function budgetRows(state, key) {
  const summary = summarize(state, key);
  return state.categories
    .map((category) => {
      const spent = summary.byCategory[category.id] ?? 0;
      const ratio = category.budget > 0 ? spent / category.budget : 0;
      return {
        category,
        spent,
        budget: category.budget,
        remaining: category.budget - spent,
        ratio,
        status: ratio > 1 ? 'over' : ratio > 0.85 && ratio < 0.999 ? 'tight' : 'ok',
      };
    })
    .sort((a, b) => b.spent - a.spent);
}

export function budgetTotals(rows) {
  const budgeted = rows.reduce((sum, row) => sum + row.budget, 0);
  const spent = rows.reduce((sum, row) => sum + row.spent, 0);
  return { budgeted, spent, remaining: budgeted - spent, ratio: budgeted > 0 ? spent / budgeted : 0 };
}

export function spendingPace(state, key, today) {
  const summary = summarize(state, key);
  const start = parseISO(`${key}-01`);
  const total = daysInMonth(start);
  const isCurrent = key === monthKey(today);
  const lastDay = isCurrent ? Math.min(today.getDate(), total) : total;
  const rows = budgetRows(state, key);
  const budgeted = budgetTotals(rows).budgeted;
  const perDay = Array.from({ length: total }, () => 0);
  for (const tx of summary.txs) {
    if (tx.type !== 'expense') continue;
    const day = Number(tx.date.slice(8, 10));
    perDay[day - 1] += tx.amount;
  }
  const points = [];
  let running = 0;
  for (let day = 1; day <= total; day += 1) {
    running += perDay[day - 1];
    points.push({
      day,
      spent: day <= lastDay ? Math.round(running) : null,
      plan: Math.round((budgeted * day) / total),
    });
  }
  return { points, budgeted, total, lastDay, daysLeft: total - lastDay };
}

export function upcomingBills(state, today, horizon = 45) {
  const out = [];
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  for (const bill of state.bills) {
    let due = nextDueFor(bill, today, state.transactions);
    let guard = 0;
    while (due < base && guard < 3) {
      const next = addMonths(due, 1);
      due = new Date(next.getFullYear(), next.getMonth(), Math.min(bill.day, daysInMonth(next)));
      guard += 1;
    }
    const days = Math.round((due - base) / 86400000);
    if (days <= horizon) {
      const paidThisMonth = state.transactions.some((tx) => tx.bill === bill.id && tx.date.slice(0, 7) === monthKey(due));
      out.push({ ...bill, due, days, paidThisMonth });
    }
  }
  return out.sort((a, b) => a.due - b.due);
}

export function accountsTotal(state) {
  return state.accounts.reduce((sum, account) => sum + account.balance, 0);
}

export function safeToSpend(state, today) {
  const checking = state.accounts.find((account) => account.id === 'checking')?.balance ?? 0;
  const soon = upcomingBills(state, today, 14).reduce((sum, bill) => sum + bill.amount, 0);
  return { value: checking - soon - 300, checking, soon };
}

export function monthTrend(state, categoryId, today) {
  const out = [];
  for (let back = 2; back >= 0; back -= 1) {
    const key = monthKey(addMonths(today, -back));
    const summary = summarize(state, key);
    out.push(categoryId === 'total' ? summary.expenses : summary.byCategory[categoryId] ?? 0);
  }
  return out;
}

export function topCategories(state, key, limit = 5) {
  const summary = summarize(state, key);
  const rows = Object.entries(summary.byCategory)
    .map(([id, amount]) => ({ category: categoryById(state, id), amount }))
    .sort((a, b) => b.amount - a.amount);
  const head = rows.slice(0, limit);
  const rest = rows.slice(limit).reduce((sum, row) => sum + row.amount, 0);
  if (rest > 0) head.push({ category: { id: 'other', name: 'Everything else', color: '#c9bfa9' }, amount: rest });
  return { rows: head, total: summary.expenses };
}

// Average daily variable spend (everything but recurring bills), from the last two full months.
export function variableDailyRate(state, today) {
  let total = 0;
  let days = 0;
  for (let back = 1; back <= 2; back += 1) {
    const month = addMonths(today, -back);
    const key = monthKey(month);
    const summary = summarize(state, key);
    for (const tx of summary.txs) {
      if (tx.type === 'expense' && !tx.bill) total += tx.amount;
    }
    days += daysInMonth(month);
  }
  return days > 0 ? total / days : 0;
}

export function forecast(state, today, horizon = 90) {
  const points = [];
  const markers = [];
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const checking = state.accounts.find((account) => account.id === 'checking')?.balance ?? 0;
  const variable = variableDailyRate(state, today);
  const billDays = new Set();
  const billsTotal = { value: 0 };
  const incomeTotal = { value: 0 };

  // Upcoming bill occurrences across the horizon.
  const occurrences = [];
  for (const bill of state.bills) {
    let due = nextDueFor(bill, today, state.transactions);
    for (let i = 0; i < 4; i += 1) {
      if (due >= base && due <= addDays(base, horizon)) {
        occurrences.push({ date: toISO(due), amount: bill.amount, name: bill.name, kind: 'bill' });
      }
      const next = addMonths(due, 1);
      due = new Date(next.getFullYear(), next.getMonth(), Math.min(bill.day, daysInMonth(next)));
    }
  }
  const byDate = {};
  for (const item of occurrences) {
    (byDate[item.date] ??= []).push(item);
    billsTotal.value += item.amount;
    billDays.add(item.date);
  }

  let balance = checking;
  for (let i = 0; i <= horizon; i += 1) {
    const date = addDays(base, i);
    const iso = toISO(date);
    const dayOfMonth = date.getDate();

    for (const source of state.income) {
      if (source.day === dayOfMonth) {
        balance += source.amount;
        incomeTotal.value += source.amount;
        markers.push({ date: iso, label: source.name, amount: source.amount, kind: 'income' });
      }
    }
    for (const bill of byDate[iso] ?? []) {
      balance -= bill.amount;
      markers.push({ date: iso, label: bill.name, amount: -bill.amount, kind: bill.kind });
    }
    if (dayOfMonth === 1) balance -= 600;
    if (dayOfMonth === 15) balance -= 300;
    if (i > 0) balance -= variable;

    points.push({ date: iso, balance: Math.round(balance) });
  }

  const low = points.reduce((min, point) => (point.balance < min.balance ? point : min), points[0]);
  return {
    points,
    start: checking,
    end: points[points.length - 1].balance,
    low,
    markers,
    billsTotal: billsTotal.value,
    incomeTotal: incomeTotal.value,
    variableDaily: variable,
    horizon,
  };
}

export function goalPace(goal, today) {
  const target = parseISO(goal.date);
  const months = Math.max(1, (target.getFullYear() - today.getFullYear()) * 12 + (target.getMonth() - today.getMonth()));
  const left = Math.max(0, goal.target - goal.saved);
  return { monthsLeft: months, monthly: left / months, progress: goal.saved / goal.target };
}

export function insightsFor(state, today) {
  const key = monthKey(today);
  const summary = summarize(state, key);
  const previousKey = monthKey(addMonths(today, -1));
  const previous = summarize(state, previousKey);
  const rows = budgetRows(state, key);
  const pace = spendingPace(state, key, today);
  const over = rows.filter((row) => row.status === 'over');
  const tight = rows.filter((row) => row.status === 'tight');
  const bills = upcomingBills(state, today, 10);
  const plan = forecast(state, today, 60);
  const subscriptions = state.transactions.filter((tx) => tx.category === 'subscriptions' && tx.date.slice(0, 7) === key);
  const subsTotal = subscriptions.reduce((sum, tx) => sum + tx.amount, 0);
  const out = [];

  const delta = summary.savingsRate - previous.savingsRate;
  out.push({
    tag: 'Savings',
    tone: summary.savingsRate >= 0.15 ? 'good' : 'warn',
    title: `${pct(summary.savingsRate, 0)} of income kept this month`,
    body: `${money(summary.net)} left after spending${previous.income > 0 ? `, ${delta >= 0 ? 'up' : 'down'} ${pct(Math.abs(delta), 1)} on ${previousKey.slice(5)}'s rate` : ''}.`,
  });

  if (over.length > 0) {
    const worst = over.sort((a, b) => b.spent - b.budget - (a.spent - a.budget))[0];
    out.push({
      tag: 'Budget',
      tone: 'bad',
      title: `${worst.category.name} is ${money(worst.spent - worst.budget)} over`,
      body: `Spent ${money(worst.spent)} of ${money(worst.budget)}. ${pace.daysLeft > 0 ? `${pace.daysLeft} days left to hold the rest steady.` : 'The month is closed; set a fresh limit for next month.'}`,
    });
  } else if (tight.length > 0) {
    const closest = tight.sort((a, b) => b.ratio - a.ratio)[0];
    out.push({
      tag: 'Budget',
      tone: 'warn',
      title: `${closest.category.name} has ${money(closest.remaining)} left`,
      body: `${pct(closest.ratio, 0)} of the ${money(closest.budget)} limit is used${pace.daysLeft > 0 ? `, with ${pace.daysLeft} days to go` : ''}.`,
    });
  } else {
    out.push({
      tag: 'Budget',
      tone: 'good',
      title: 'Every category is inside its limit',
      body: `${money(budgetTotals(rows).remaining)} of the ${money(pace.budgeted)} plan is unspent.`,
    });
  }

  if (bills.length > 0) {
    const next = bills[0];
    out.push({
      tag: 'Bills',
      tone: next.days <= 3 ? 'warn' : 'good',
      title: `${next.name} is due ${next.days === 0 ? 'today' : next.days === 1 ? 'tomorrow' : `in ${next.days} days`}`,
      body: `${money(next.amount)} leaves checking. ${bills.length} bill${bills.length === 1 ? '' : 's'} in the next ten days, ${money(bills.reduce((sum, bill) => sum + bill.amount, 0))} in all.`,
    });
  }

  out.push({
    tag: 'Forecast',
    tone: plan.low.balance < 1500 ? 'warn' : 'good',
    title: `Balance bottoms at ${money(plan.low.balance)}`,
    body: `On ${plan.low.date.slice(8)} ${plan.low.date.slice(5, 7) === key.slice(5) ? 'this month' : 'next month'}, before the next payday. It ends the 60 days near ${money(plan.end)}.`,
  });

  out.push({
    tag: 'Subscriptions',
    tone: 'good',
    title: `${money(subsTotal)} across ${subscriptions.length} app charges`,
    body: `That is ${pct(summary.expenses > 0 ? subsTotal / summary.expenses : 0, 1)} of this month's spending. Reelhouse, Sonata, Cloudbox and Fieldnotes renew together on the 23rd.`,
  });

  return out.slice(0, 5);
}
