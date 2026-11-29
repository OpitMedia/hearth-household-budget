// Small UI toolkit: escaping, inline icons, the modal dialog and the toast. Nothing here knows
// about money; it only paints what the views hand it.

import { initials } from './money.js';

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ICONS = {
  plus: '<path d="M10 4.5v11M4.5 10h11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  edit: '<path d="M4 16.2V13l8.4-8.4 3 3L7 16.2H4Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M11.4 5.4l3 3" stroke="currentColor" stroke-width="1.4"/>',
  trash: '<path d="M4.5 6.5h11M8 4h4M6.5 6.5 7 16h6l.5-9.5M8.7 9v4.4M11.3 9v4.4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  search: '<circle cx="9" cy="9" r="4.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m12.6 12.6 3.4 3.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  check: '<path d="M4.5 10.5l3.6 3.6L15.5 6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  arrowUp: '<path d="M10 15V5M6 9l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  arrowDown: '<path d="M10 5v10M6 11l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  close: '<path d="M5 5l10 10M15 5 5 15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  spark: '<path d="M10 3.5l1.8 4.7 4.7 1.8-4.7 1.8L10 16.5 8.2 11.8 3.5 10l4.7-1.8L10 3.5Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  info: '<circle cx="10" cy="10" r="6.6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10 9v4.2M10 6.8v.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  arrowRight: '<path d="M4 10h11M11 6l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
};

export function icon(name) {
  return `<svg viewBox="0 0 20 20" aria-hidden="true">${ICONS[name] ?? ''}</svg>`;
}

export function payeeMark(name, color) {
  return `<span class="payee-mark" style="${color ? `color:${color};border-color:${color}33;background:${color}12` : ''}">${esc(initials(name))}</span>`;
}

let toastTimer;
export function toast(message) {
  const node = document.getElementById('toast');
  if (!node) return;
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('show'), 2600);
}

let onClose = null;

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML = '';
  document.body.style.overflow = '';
  if (onClose) {
    const fn = onClose;
    onClose = null;
    fn();
  }
}

/**
 * Open a dialog with a form. `fields` is HTML for the form body; `onSubmit` gets the form and a
 * `fail(message)` helper. Returning false, or calling fail, keeps the dialog open.
 */
export function openModal({ title, subtitle = '', body, submitLabel = 'Save', cancelLabel = 'Cancel', danger = false, onSubmit, onOpen }) {
  const root = document.getElementById('modal-root');
  closeModal();
  root.innerHTML = `
    <div class="modal" role="presentation">
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal-head">
          <div>
            <h2 id="modal-title">${esc(title)}</h2>
            ${subtitle ? `<p>${esc(subtitle)}</p>` : ''}
          </div>
          <button type="button" class="icon-btn" data-close aria-label="Close">${icon('close')}</button>
        </div>
        <form class="modal-form" novalidate>
          <div class="modal-body">
            ${body}
            <p class="error" data-error role="alert"></p>
          </div>
          <div class="modal-foot">
            <button type="button" class="btn btn-ghost" data-close>${esc(cancelLabel)}</button>
            <button type="submit" class="btn ${danger ? 'btn-primary' : 'btn-primary'}">${esc(submitLabel)}</button>
          </div>
        </form>
      </div>
    </div>`;
  document.body.style.overflow = 'hidden';

  const modal = root.querySelector('.modal');
  const form = root.querySelector('form');
  const errorNode = root.querySelector('[data-error]');

  const fail = (message) => {
    errorNode.textContent = message;
  };

  modal.addEventListener('mousedown', (event) => {
    if (event.target === modal) closeModal();
  });
  root.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', closeModal));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    errorNode.textContent = '';
    const result = onSubmit?.(form, { fail, close: closeModal });
    if (result !== false) closeModal();
  });
  document.addEventListener('keydown', function onKey(event) {
    if (event.key === 'Escape') {
      closeModal();
      document.removeEventListener('keydown', onKey);
    }
  });
  const first = form.querySelector('input, select, textarea');
  if (first) setTimeout(() => first.focus(), 30);
  onOpen?.(form);
}

export function confirmModal({ title, message, confirmLabel = 'Delete', onConfirm }) {
  openModal({
    title,
    subtitle: '',
    body: `<p style="font-size:13.5px;line-height:1.55;color:var(--ink-2);margin-bottom:6px">${esc(message)}</p>`,
    submitLabel: confirmLabel,
    danger: true,
    onSubmit: () => {
      onConfirm?.();
    },
  });
}

export function emptyState(title, detail) {
  return `<div class="empty"><b>${esc(title)}</b>${esc(detail)}</div>`;
}
