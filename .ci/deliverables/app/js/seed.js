// The sample household: categories, accounts, recurring bills, savings goals, and three months of
// transactions. Everything the site shows is derived from this, and from what the household changes.

import { addMonths, daysInMonth, monthKey, toISO } from './money.js';

export const DEMO_DAY = 19;

export const CATEGORIES = [
  { id: 'housing', name: 'Housing', color: '#1d5a43', budget: 2150 },
  { id: 'groceries', name: 'Groceries', color: '#5f8a5a', budget: 950 },
  { id: 'dining', name: 'Dining out', color: '#c4893f', budget: 400 },
  { id: 'transport', name: 'Transport', color: '#4a6c8c', budget: 260 },
  { id: 'utilities', name: 'Utilities', color: '#7b6ea8', budget: 400 },
  { id: 'childcare', name: 'Childcare', color: '#b0603f', budget: 1180 },
  { id: 'insurance', name: 'Insurance', color: '#6f7f66', budget: 240 },
  { id: 'debt', name: 'Loan payment', color: '#8c6a4f', budget: 310 },
  { id: 'health', name: 'Health', color: '#a85b78', budget: 180 },
  { id: 'subscriptions', name: 'Subscriptions', color: '#4f8a8a', budget: 95 },
  { id: 'home', name: 'Home & garden', color: '#94794c', budget: 200 },
  { id: 'personal', name: 'Personal', color: '#6d6494', budget: 210 },
  { id: 'gifts', name: 'Gifts & giving', color: '#b06070', budget: 100 },
  { id: 'pet', name: 'Pet care', color: '#7f8a4a', budget: 110 },
];

export const INCOME_SOURCES = [
  { id: 'alex', name: 'Northline Design Co.', person: 'Alex', amount: 4750, day: 1 },
  { id: 'priya', name: 'Cedar Health', person: 'Priya', amount: 2980, day: 25 },
  { id: 'freelance', name: 'Ridgeway Studio', person: 'Alex', amount: 420, day: 14 },
];

export const ACCOUNTS = [
  { id: 'checking', name: 'Everyday checking', short: 'Checking', kind: 'checking', balance: 5940 },
  { id: 'savings', name: 'High-yield savings', short: 'Savings', kind: 'savings', balance: 12350 },
  { id: 'emergency', name: 'Emergency fund', short: 'Emergency', kind: 'savings', balance: 11750 },
  { id: 'card', name: 'Hearth card', short: 'Card', kind: 'credit', balance: -1180 },
];

export const BILLS = [
  { id: 'mortgage', name: 'Meadowgate Mortgage', amount: 2150, day: 1, category: 'housing', account: 'checking', note: 'Fixed 30-year, 4.1%' },
  { id: 'childcare', name: 'Bright Start Childcare', amount: 1180, day: 5, category: 'childcare', account: 'checking', note: 'Full-time, 1 child' },
  { id: 'carpayment', name: 'Riverton Auto Loan', amount: 415, day: 7, category: 'transport', account: 'checking', note: '14 payments left' },
  { id: 'insurance', name: 'Harbor Mutual', amount: 240, day: 8, category: 'insurance', account: 'checking', note: 'Home + auto bundle' },
  { id: 'student', name: 'Statewide Student Loan', amount: 310, day: 10, category: 'debt', account: 'checking', note: 'Income-driven plan' },
  { id: 'electric', name: 'Cedar Valley Power', amount: 124, day: 14, category: 'utilities', account: 'checking', note: 'Budget billing' },
  { id: 'water', name: 'Cedar Valley Water', amount: 46, day: 14, category: 'utilities', account: 'checking', note: 'Quarterly average' },
  { id: 'internet', name: 'Lumen Fiber', amount: 65, day: 18, category: 'utilities', account: 'checking', note: '500 Mbps' },
  { id: 'phone', name: 'Pine Mobile', amount: 84, day: 21, category: 'utilities', account: 'checking', note: 'Two lines' },
  { id: 'streaming', name: 'Reelhouse +3 apps', amount: 54, day: 23, category: 'subscriptions', account: 'card', note: 'Renews together' },
];

export const GOALS = [
  { id: 'emergency', name: 'Six months of essentials', target: 18000, saved: 11750, date: '2027-06-30', color: '#1d5a43', note: 'Peace of mind first' },
  { id: 'kitchen', name: 'Kitchen refresh', target: 14000, saved: 6400, date: '2027-09-01', color: '#b97a33', note: 'Cabinets, counter, range' },
  { id: 'japan', name: 'Japan, spring 2028', target: 6500, saved: 2900, date: '2028-04-01', color: '#4a6c8c', note: 'Flights and two weeks' },
];

// A stable pseudo-random stream so every month's sample data reads the same on every load.
function random(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const VARIABLE = [
  { category: 'groceries', payee: 'Greenmarket Grocer', account: 'checking', days: [3, 9, 16, 23, 28], min: 84, max: 168, notes: ['Weekly shop', 'Fruit, bread, pantry', 'Big shop before the weekend'] },
  { category: 'dining', payee: 'The Copper Spoon', account: 'card', days: [5, 18], min: 34, max: 58, notes: ['Dinner, two', 'Lunch with Priya'] },
  { category: 'dining', payee: 'Ridgeway Coffee', account: 'card', days: [4, 12, 21], min: 9, max: 16, notes: ['Coffee and a bun'] },
  { category: 'dining', payee: 'Little Fig Pizza', account: 'card', days: [11, 24], min: 28, max: 46, notes: ['Friday takeaway'] },
  { category: 'transport', payee: 'Northline Fuel', account: 'checking', days: [6, 20], min: 48, max: 61, notes: ['Tank fill'] },
  { category: 'transport', payee: 'City Transit', account: 'card', days: [10], min: 42, max: 42, notes: ['Monthly pass top-up'] },
  { category: 'health', payee: 'Willow Pharmacy', account: 'card', days: [17], min: 22, max: 39, notes: ['Prescriptions'] },
  { category: 'home', payee: 'Hardware Lane', account: 'card', days: [13], min: 28, max: 74, notes: ['Paint and shelf brackets'] },
  { category: 'personal', payee: 'Barber & Co.', account: 'card', days: [15], min: 32, max: 45, notes: ['Cut for Alex'] },
  { category: 'gifts', payee: 'Paper & Post', account: 'card', days: [22], min: 38, max: 66, notes: ['Birthday gift, Nana Jo'] },
  { category: 'pet', payee: 'Bramble Pet Supply', account: 'card', days: [8, 26], min: 34, max: 62, notes: ['Food and litter'] },
];

export function demoToday(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), Math.min(DEMO_DAY, daysInMonth(now)));
}

export function createSeed(today = demoToday()) {
  const transactions = [];
  let n = 0;
  const push = (date, type, category, payee, amount, account, note = '', bill = null) => {
    n += 1;
    transactions.push({
      id: `tx-${n}`,
      date: toISO(date),
      type,
      category,
      payee,
      amount: Math.round(amount * 100) / 100,
      account,
      note,
      bill,
    });
  };

  for (let back = 2; back >= 0; back -= 1) {
    const monthStart = addMonths(today, -back);
    const total = daysInMonth(monthStart);
    const lastDay = back === 0 ? today.getDate() : total;
    const rand = random(20260101 + monthStart.getMonth() * 97 + monthStart.getFullYear());
    const day = (d) => new Date(monthStart.getFullYear(), monthStart.getMonth(), Math.min(d, total));

    // Income lands whether or not the month is over: it is how the household plans.
    for (const source of INCOME_SOURCES) {
      if (source.day > lastDay) continue;
      const wobble = source.id === 'freelance' ? Math.round((rand() - 0.5) * 180) : 0;
      push(day(source.day), 'income', 'income', source.name, source.amount + wobble, 'checking', `${source.person} · ${back === 0 ? 'this month' : 'salary'}`);
    }

    for (const bill of BILLS) {
      if (bill.day > lastDay) continue;
      push(day(bill.day), 'expense', bill.category, bill.name, bill.amount, bill.account, bill.note, bill.id);
    }

    for (const group of VARIABLE) {
      for (const d of group.days) {
        if (d > lastDay) continue;
        const amount = group.min + rand() * (group.max - group.min);
        push(day(d), 'expense', group.category, group.payee, amount, group.account, group.notes[Math.floor(rand() * group.notes.length)]);
      }
    }

    // Transfers to savings on the 1st and the 15th: moving money is not spending it.
    if (lastDay >= 1) push(day(1), 'transfer', 'savings', 'Transfer to Emergency fund', 600, 'emergency', 'Monthly autopay');
    if (lastDay >= 15) push(day(15), 'transfer', 'savings', 'Transfer to High-yield savings', 300, 'savings', 'Japan fund');
  }

  transactions.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  return {
    version: 1,
    household: { name: 'Alcott household', people: ['Alex', 'Priya'], child: 'Nora' },
    today: toISO(today),
    month: monthKey(today),
    accounts: ACCOUNTS.map((account) => ({ ...account })),
    income: INCOME_SOURCES.map((source) => ({ ...source })),
    categories: CATEGORIES.map((category) => ({ ...category })),
    bills: BILLS.map((bill) => ({ ...bill })),
    goals: GOALS.map((goal) => ({ ...goal })),
    transactions,
  };
}

export function billPaidIn(bill, key, transactions) {
  return transactions.some((tx) => tx.bill === bill.id && tx.date.slice(0, 7) === key);
}

// The next date a bill falls due: this month if it is still ahead or unpaid, else next month.
export function nextDueFor(bill, today, transactions = []) {
  const year = today.getFullYear();
  const month = today.getMonth();
  const thisMonth = new Date(year, month, Math.min(bill.day, daysInMonth(new Date(year, month, 1))));
  const isPaid = billPaidIn(bill, monthKey(thisMonth), transactions);
  if (!isPaid && thisMonth >= new Date(year, month, today.getDate())) return thisMonth;
  const next = addMonths(thisMonth, 1);
  return new Date(next.getFullYear(), next.getMonth(), Math.min(bill.day, daysInMonth(next)));
}

export function dueDaysAhead(bill, today, transactions = []) {
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((nextDueFor(bill, today, transactions) - base) / 86400000);
}
