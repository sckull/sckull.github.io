document.querySelectorAll('.share-copy').forEach(button => {
  let reset;
  button.addEventListener('click', async () => {
    const status = button.parentElement.querySelector('.share-copy-status');
    const fallback = button.parentElement.querySelector('.share-copy-fallback');
    try {
      await window.copyText(button.dataset.copyUrl);
      fallback.hidden = true;
      button.textContent = 'Copied';
      status.textContent = 'Link copied to clipboard';
      clearTimeout(reset);
      reset = setTimeout(() => { button.textContent = 'Copy link'; }, 1800);
    } catch {
      fallback.hidden = false;
      fallback.value = button.dataset.copyUrl;
      fallback.focus();
      fallback.select();
      status.textContent = 'Select and copy this link';
    }
  });
});
