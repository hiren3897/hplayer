function setupSourceWorkbench(player, showSnippet) {
  const form = document.querySelector('#playground-form');
  const preset = document.querySelector('#source-preset');
  const customField = document.querySelector('#custom-source-field');
  const custom = document.querySelector('#custom-source');
  const status = document.querySelector('#playground-status');
  const loadButton = document.querySelector('#load-source');

  player.controls_.addEventListener(HPlayer.ASSET_LOADED, (event) => {
    status.textContent = 'Source loaded. Ready to play.';
    showSnippet(event.asset.source);
  });
  player.controls_.addEventListener(HPlayer.H_PLAYER_ERROR, (event) => {
    status.textContent = `Playback error${event.code ? ` (${event.code})` : ''}. Check the source and CORS settings.`;
  });
  preset.addEventListener('change', () => {
    customField.hidden = preset.value !== 'custom';
    custom.required = !customField.hidden;
    if (!customField.hidden) custom.focus();
  });
  form.addEventListener('submit', async(event) => {
    event.preventDefault();
    const source = preset.value === 'custom' ? custom.value.trim() : preset.value;
    if (preset.value === 'custom') {
      try {
        const url = new URL(source);
        if (url.protocol !== 'https:' || url.username || url.password) {
          throw new Error('Use an HTTPS URL without embedded credentials.');
        }
      } catch (error) {
        status.textContent = 'Enter a valid HTTPS URL without embedded credentials.';
        return;
      }
    }
    loadButton.disabled = true;
    status.textContent = 'Loading source…';
    try {
      await player.loadAssets_({ basic: { source } });
    } catch (error) {
      console.error('Unable to load the source:', error);
      status.textContent = `Unable to load the source: ${error.message}`;
    } finally {
      loadButton.disabled = false;
    }
  });
  player.init_().then(() => {
    loadButton.disabled = false;
  }).catch((error) => {
    console.error('Unable to initialize the player:', error);
    status.textContent = `Unable to initialize the player: ${error.message}`;
  });
}
