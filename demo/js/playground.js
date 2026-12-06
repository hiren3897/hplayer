{
  const form = document.querySelector('#playground-form');
  const preset = document.querySelector('#source-preset');
  const customField = document.querySelector('#custom-source-field');
  const custom = document.querySelector('#custom-source');
  const status = document.querySelector('#playground-status');
  const code = document.querySelector('#playground-code');
  const loadButton = document.querySelector('#load-source');
  const player = new HPlayer(
    document.querySelector('#playground-video'),
    document.querySelector('#playground-player'),
    { basic: { source: 'assets/demo.mp4' }, ui_configuration: { addBigPlayButton: true } }
  );

  function showSnippet(source) {
    code.textContent = `const player = new HPlayer(video, container, {
  basic: { source: ${JSON.stringify(source)} },
  ui_configuration: { addBigPlayButton: true }
});
await player.init_();
// When removing the player: await player.destroy();`;
  }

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

  async function loadSource(source) {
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
  }

  form.addEventListener('submit', (event) => {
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
    loadSource(source);
  });
  loadButton.disabled = true;
  player.init_().then(() => {
    loadButton.disabled = false;
  }).catch((error) => {
    console.error('Unable to initialize the playground:', error);
    status.textContent = `Unable to initialize the player: ${error.message}`;
  });
}
