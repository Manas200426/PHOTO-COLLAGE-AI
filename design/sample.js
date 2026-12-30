// Switches between the two directions and prints each token's current value.
function show(direction) {
  document.documentElement.dataset.direction = direction;
  for (const button of document.querySelectorAll('[data-pick]')) {
    button.setAttribute('aria-pressed', String(button.dataset.pick === direction));
  }
  const style = getComputedStyle(document.documentElement);
  for (const el of document.querySelectorAll('[data-token]')) {
    el.textContent = style.getPropertyValue(el.dataset.token).trim();
  }
}

for (const button of document.querySelectorAll('[data-pick]')) {
  button.addEventListener('click', () => show(button.dataset.pick));
}
document.getElementById('open').addEventListener('click', () => document.getElementById('dialog').showModal());
show(location.hash === '#bluehour' ? 'bluehour' : 'safelight');
for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => button.closest('dialog').close());
}
