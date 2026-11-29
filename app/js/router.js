// The hash router. A route is the part of the hash after "#/": overview, transactions, budget,
// goals, bills or forecast. Unknown routes fall back to the overview.

export const ROUTES = ['overview', 'transactions', 'budget', 'goals', 'bills', 'forecast'];

export function currentRoute() {
  const hash = window.location.hash.replace(/^#\/?/, '');
  const route = hash.split('?')[0];
  return ROUTES.includes(route) ? route : 'overview';
}

export function navigate(route) {
  if (window.location.hash === `#/${route}`) return;
  window.location.hash = `#/${route}`;
}

export function onRouteChange(handler) {
  window.addEventListener('hashchange', () => handler(currentRoute()));
}
