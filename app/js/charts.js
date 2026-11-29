// Charts drawn as SVG from the household's own numbers: no chart library, no canvas, and a
// tooltip for the point under the pointer. Each function paints one <div class="chart">.

import { money, monthShort, parseISO } from './money.js';

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

function moneyCompact(value) {
  return value === 0 ? '$0' : `$${compact.format(value)}`;
}

function scale(values, min, max) {
  return values.map((value) => (value - min) / (max - min || 1));
}

function smoothPath(points) {
  if (points.length === 0) return '';
  if (points.length < 3) return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  let d = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

function tooltip(host) {
  let tip = host.querySelector('.chart-tip');
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'chart-tip';
    host.appendChild(tip);
  }
  return tip;
}

function bindHover(host, overlay, samples, render) {
  const tip = tooltip(host);
  const clear = () => {
    tip.classList.remove('show');
    const cursor = host.querySelector('.chart-cursor');
    if (cursor) cursor.setAttribute('opacity', '0');
  };
  overlay.addEventListener('pointerleave', clear);
  overlay.addEventListener('pointermove', (event) => {
    const box = overlay.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    const index = Math.round(ratio * (samples.length - 1));
    const sample = samples[index];
    if (!sample) return;
    tip.innerHTML = render(sample);
    tip.style.left = `${(sample.x / samples.width) * host.clientWidth}px`;
    tip.style.top = `${(sample.y / samples.height) * host.clientHeight}px`;
    tip.classList.add('show');
    const cursor = host.querySelector('.chart-cursor');
    if (cursor) {
      cursor.setAttribute('x1', sample.x);
      cursor.setAttribute('x2', sample.x);
      cursor.setAttribute('opacity', '1');
    }
  });
}

/** Cumulative spending against the month's plan. */
export function paceChart(host, pace) {
  const width = 660;
  const height = 214;
  const pad = { l: 44, r: 12, t: 12, b: 24 };
  const max = Math.max(pace.budgeted * 1.05, ...pace.points.map((p) => p.plan), ...pace.points.map((p) => p.spent ?? 0));
  const xs = (day) => pad.l + ((day - 1) / (pace.total - 1)) * (width - pad.l - pad.r);
  const ys = (value) => pad.t + (1 - value / max) * (height - pad.t - pad.b);

  const spentPoints = pace.points.filter((p) => p.spent != null).map((p) => ({ x: xs(p.day), y: ys(p.spent) }));
  const planPoints = pace.points.map((p) => ({ x: xs(p.day), y: ys(p.plan) }));
  const area = `${smoothPath(spentPoints)} L${spentPoints[spentPoints.length - 1].x.toFixed(1)},${(height - pad.b).toFixed(1)} L${spentPoints[0].x.toFixed(1)},${(height - pad.b).toFixed(1)} Z`;

  const gridLines = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const value = max * f;
      const y = ys(value);
      return `<line x1="${pad.l}" x2="${width - pad.r}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"/>
        <text x="${pad.l - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="chart-axis">${moneyCompact(value)}</text>`;
    })
    .join('');

  const ticks = [1, 5, 10, 15, 20, 25, pace.total]
    .filter((d, i, arr) => arr.indexOf(d) === i)
    .map((day) => `<text x="${xs(day).toFixed(1)}" y="${height - 5}" text-anchor="middle" class="chart-axis">${day}</text>`)
    .join('');

  const todayDot = spentPoints[spentPoints.length - 1];
  const lastSpent = pace.points.filter((p) => p.spent != null).at(-1)?.spent ?? 0;

  host.classList.add('chart');
  host.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Cumulative spending this month against the plan">
      <defs>
        <linearGradient id="paceFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1d5a43" stop-opacity="0.24"/>
          <stop offset="100%" stop-color="#1d5a43" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      <g class="chart-grid">${gridLines}</g>
      <path d="${area}" fill="url(#paceFill)"/>
      <path d="${smoothPath(planPoints)}" fill="none" stroke="#b97a33" stroke-width="1.4" stroke-dasharray="4 4" opacity="0.8"/>
      <path d="${smoothPath(spentPoints)}" fill="none" stroke="#1d5a43" stroke-width="2.2" stroke-linecap="round"/>
      <line class="chart-cursor" x1="0" x2="0" y1="${pad.t}" y2="${height - pad.b}" stroke="#182420" stroke-width="1" opacity="0" stroke-dasharray="3 3"/>
      <circle cx="${todayDot.x.toFixed(1)}" cy="${todayDot.y.toFixed(1)}" r="4" fill="#fffdf8" stroke="#1d5a43" stroke-width="2.4"/>
      <g>${ticks}</g>
      <rect x="${pad.l}" y="${pad.t}" width="${width - pad.l - pad.r}" height="${height - pad.t - pad.b}" class="chart-hit"/>
    </svg>
    <div class="chart-key">
      <span><i class="key-line solid"></i>Spent so far, ${money(lastSpent)}</span>
      <span><i class="key-line dashed"></i>Plan, ${money(pace.budgeted)}</span>
      <span class="key-note">${pace.daysLeft} day${pace.daysLeft === 1 ? '' : 's'} left</span>
    </div>`;

  const samples = pace.points.map((p) => ({
    x: xs(p.day),
    y: ys(p.spent ?? p.plan),
    width,
    height,
    day: p.day,
    spent: p.spent,
    plan: p.plan,
  }));
  const overlay = host.querySelector('.chart-hit').parentElement;
  overlay.style.pointerEvents = 'none';
  const hit = host.querySelector('.chart-hit');
  hit.style.pointerEvents = 'all';
  bindHover(host, hit, samples, (sample) => {
    const left = pace.total - sample.day;
    return `<b>${sample.day} of ${pace.total}</b><span>${sample.spent != null ? `${money(sample.spent)} spent` : 'not reached'}</span><span>${money(sample.plan)} planned</span><span>${left} day${left === 1 ? '' : 's'} left</span>`;
  });
}

/** Projected checking balance, with paydays and bill days marked. */
export function forecastChart(host, plan) {
  const width = 720;
  const height = 250;
  const pad = { l: 48, r: 16, t: 16, b: 26 };
  const values = plan.points.map((p) => p.balance);
  const max = Math.max(...values) * 1.04;
  const min = Math.min(0, Math.min(...values) * 1.25);
  const xs = (i) => pad.l + (i / (plan.points.length - 1)) * (width - pad.l - pad.r);
  const ys = (value) => pad.t + (1 - (value - min) / (max - min || 1)) * (height - pad.t - pad.b);

  const samples = plan.points.map((p, i) => ({ x: xs(i), y: ys(p.balance), width, height, ...p }));
  const path = smoothPath(samples);
  const area = `${path} L${xs(plan.points.length - 1).toFixed(1)},${(height - pad.b).toFixed(1)} L${pad.l},${(height - pad.b).toFixed(1)} Z`;

  const gridLines = [0, 0.33, 0.66, 1]
    .map((f) => {
      const value = min + (max - min) * f;
      const y = ys(value);
      return `<line x1="${pad.l}" x2="${width - pad.r}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"/>
        <text x="${pad.l - 9}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="chart-axis">${moneyCompact(value)}</text>`;
    })
    .join('');

  const months = [];
  plan.points.forEach((point, i) => {
    const date = parseISO(point.date);
    if (date.getDate() === 1) months.push({ i, label: monthShort(date.getMonth()) });
  });

  const dots = plan.markers
    .map((marker) => {
      const index = plan.points.findIndex((point) => point.date === marker.date);
      if (index === -1) return '';
      const x = xs(index);
      const point = plan.points[index];
      if (marker.kind === 'income') {
        return `<circle cx="${x.toFixed(1)}" cy="${ys(point.balance).toFixed(1)}" r="3" fill="#1d5a43"/>`;
      }
      return `<circle cx="${x.toFixed(1)}" cy="${ys(point.balance).toFixed(1)}" r="2.6" fill="#fffdf8" stroke="#b0603f" stroke-width="1.4"/>`;
    })
    .join('');

  const lowIndex = plan.points.findIndex((point) => point.date === plan.low.date);

  host.classList.add('chart');
  host.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Projected checking balance over the next ${plan.horizon} days">
      <defs>
        <linearGradient id="forecastFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4a6c8c" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#4a6c8c" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      <g class="chart-grid">${gridLines}</g>
      <path d="${area}" fill="url(#forecastFill)"/>
      <path d="${path}" fill="none" stroke="#4a6c8c" stroke-width="2.2" stroke-linecap="round"/>
      <line class="chart-cursor" x1="0" x2="0" y1="${pad.t}" y2="${height - pad.b}" stroke="#182420" stroke-width="1" opacity="0" stroke-dasharray="3 3"/>
      ${dots}
      <circle cx="${xs(lowIndex).toFixed(1)}" cy="${ys(plan.low.balance).toFixed(1)}" r="4.5" fill="#b0603f" opacity="0.14"/>
      <circle cx="${xs(0).toFixed(1)}" cy="${ys(plan.start).toFixed(1)}" r="3.6" fill="#182420"/>
      <g>${months.map((m) => `<text x="${xs(m.i).toFixed(1)}" y="${height - 6}" text-anchor="middle" class="chart-axis">${m.label}</text>`).join('')}</g>
      <rect x="${pad.l}" y="${pad.t}" width="${width - pad.l - pad.r}" height="${height - pad.t - pad.b}" class="chart-hit"/>
    </svg>
    <div class="chart-key">
      <span><i class="dot-key in"></i>Payday</span>
      <span><i class="dot-key out"></i>Bill</span>
      <span class="key-note">Solid line: balance in checking after bills, transfers and everyday spending</span>
    </div>`;

  const hit = host.querySelector('.chart-hit');
  hit.style.pointerEvents = 'all';
  bindHover(host, hit, samples, (sample) => {
    const date = parseISO(sample.date);
    return `<b>${date.getDate()} ${monthShort(date.getMonth())}</b><span>${money(sample.balance)} in checking</span>`;
  });
}

/** Spending by category, as a ring with a legend. */
export function donutChart(host, rows, total) {
  const size = 150;
  const radius = 60;
  const stroke = 17;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const segments = rows
    .map((row) => {
      const share = total > 0 ? row.amount / total : 0;
      const length = share * circumference;
      const segment = `<circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="${row.category.color}" stroke-width="${stroke}" stroke-dasharray="${(length - 2).toFixed(2)} ${(circumference - length + 2).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" stroke-linecap="butt"/>`;
      offset += length;
      return segment;
    })
    .join('');

  host.classList.add('donut-wrap');
  host.innerHTML = `
    <div class="chart" style="width:${size}px;flex:none">
      <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="Spending by category">
        <circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="#ece6da" stroke-width="${stroke}"/>
        <g transform="rotate(-90 ${size / 2} ${size / 2})">${segments}</g>
      </svg>
      <div class="donut-center" style="position:absolute;inset:0;display:grid;place-content:center;text-align:center">
        <span class="label" style="font-size:9px">Spent</span>
        <span style="font-size:18px;font-weight:600;letter-spacing:-0.02em;font-variant-numeric:tabular-nums">${money(total)}</span>
      </div>
    </div>
    <ul class="legend">
      ${rows
        .map(
          (row) => `<li class="legend-item">
            <i class="dot" style="background:${row.category.color}"></i>
            <span class="name">${row.category.name}</span>
            <span class="val">${money(row.amount)}</span>
          </li>`,
        )
        .join('')}
    </ul>`;
}

/** A tiny line for a KPI card. */
export function sparkline(values, color = '#1d5a43') {
  const width = 74;
  const height = 24;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const points = values.map((value, i) => ({
    x: (i / Math.max(1, values.length - 1)) * (width - 3) + 1.5,
    y: 2 + (1 - (value - min) / (max - min || 1)) * (height - 5),
  }));
  return `<svg class="kpi-spark" viewBox="0 0 ${width} ${height}" aria-hidden="true"><path d="${smoothPath(points)}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/></svg>`;
}

/** Goal progress ring. */
export function goalRing(progress, color) {
  const size = 56;
  const radius = 23;
  const circumference = 2 * Math.PI * radius;
  const length = Math.min(1, Math.max(0, progress)) * circumference;
  return `<div class="goal-ring">
    <svg viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle cx="28" cy="28" r="${radius}" fill="none" stroke="#ece6da" stroke-width="6"/>
      <circle cx="28" cy="28" r="${radius}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${length.toFixed(1)} ${circumference.toFixed(1)}"/>
    </svg>
    <span class="pct">${Math.round(progress * 100)}%</span>
  </div>`;
}

/** A week-by-week bar strip for the month, used on the bills page header. */
export function miniBars(values, color = '#8aa894') {
  const max = Math.max(...values, 1);
  return `<div class="bill-calendar">${values
    .map((value) => `<span class="${value > 0 ? 'has' : ''}" style="height:${Math.max(4, (value / max) * 34)}px${value > 0 ? `;background:${color}` : ''}"></span>`)
    .join('')}</div>`;
}

/** Converting scale helper kept for views that need the same smoothing. */
export { smoothPath, scale };
