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

const exampleCode = document.querySelector('[data-example-source]');
if (exampleCode) {
  const copyButton = document.querySelector('[data-copy-target="example-code"]');
  fetch(exampleCode.dataset.exampleSource).then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.text();
  }).then((source) => {
    exampleCode.textContent = source;
    copyButton.disabled = false;
  }).catch((error) => {
    console.error('Unable to load example configuration:', error);
    exampleCode.textContent = 'Unable to load this example configuration. See the repository for the source.';
  });
}
