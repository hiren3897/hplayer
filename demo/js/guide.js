for (const button of document.querySelectorAll('[data-copy-target]')) {
  button.addEventListener('click', async() => {
    const code = document.getElementById(button.dataset.copyTarget);
    try {
      if (!navigator.clipboard) throw new Error('Clipboard access is unavailable in this browser.');
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = 'Copied';
    } catch (error) {
      console.error('Unable to copy the code:', error);
      button.textContent = 'Copy unavailable — select code manually';
    }
  });
}
