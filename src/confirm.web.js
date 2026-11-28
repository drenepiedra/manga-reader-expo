export function confirmAction(title, message = '') {
  if (typeof window === 'undefined') return Promise.resolve(false);
  return Promise.resolve(window.confirm(message ? `${title}\n\n${message}` : title));
}

export function notify(title, message = '') {
  if (typeof window === 'undefined') return;
  window.alert(message ? `${title}\n\n${message}` : title);
}
