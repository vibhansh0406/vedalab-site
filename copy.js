'use strict';
const button = document.querySelector('#copy-email');
const email = document.querySelector('.mail-address');
if (button && email) {
  button.hidden = false;
  const output = document.querySelector('#confirmation');
  let revision = 0;
  let timer = 0;

  function reset() {
    output.textContent = '';
    button.textContent = 'Copy email';
  }

  button.addEventListener('click', async () => {
    const current = ++revision;
    clearTimeout(timer);
    reset();
    try {
      await navigator.clipboard.writeText(email.textContent.trim());
      if (current !== revision) return;
      output.textContent = 'Email copied ✓';
      button.textContent = 'Copied';
    } catch {
      if (current !== revision) return;
      const selection = window.getSelection();
      selection?.selectAllChildren(email);
      output.textContent = selection?.toString() === email.textContent.trim()
        ? 'Email selected. Press Copy.'
        : 'Select the email address and copy it.';
    }
    timer = window.setTimeout(reset, 2800);
  });
}
