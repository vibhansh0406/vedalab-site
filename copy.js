'use strict';
const button = document.querySelector('#copy-email');
const email = document.querySelector('.mail-address');
if (button && email) {
  button.hidden = false;
  let timer = 0;
  button.addEventListener('click', async () => {
    const output = document.querySelector('#confirmation');
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(email.textContent.trim());
      output.textContent = 'Email copied ✓';
      button.textContent = 'Copied';
      button.classList.add('is-copied');
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(email);
      selection.removeAllRanges();
      selection.addRange(range);
      output.textContent = 'Email selected. Press Copy.';
    }
    timer = window.setTimeout(() => {
      output.textContent = '';
      button.textContent = 'Copy email';
      button.classList.remove('is-copied');
    }, 2800);
  });
}
