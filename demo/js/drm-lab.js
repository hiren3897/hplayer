{
  const form = document.querySelector('#drm-form');
  const system = document.querySelector('#drm-system');
  const source = document.querySelector('#drm-source');
  const license = document.querySelector('#drm-license');
  const certificate = document.querySelector('#drm-certificate');
  const certificateField = document.querySelector('#drm-certificate-field');
  const container = document.querySelector('#drm-player');
  const status = document.querySelector('#drm-status');
  const code = document.querySelector('#drm-code');
  const copy = document.querySelector('[data-copy-target="drm-code"]');
  const load = document.querySelector('#drm-load');
  let player;

  system.addEventListener('change', () => {
    const fairPlay = system.value.startsWith('com.apple.fps');
    certificateField.hidden = !fairPlay;
    certificate.required = fairPlay;
  });
  document.querySelector('#drm-example').addEventListener('click', () => {
    system.value = 'com.widevine.alpha';
    system.dispatchEvent(new Event('change'));
    source.value = 'https://storage.googleapis.com/shaka-demo-assets/sintel-widevine/dash.mpd';
    license.value = 'https://cwip-shaka-proxy.appspot.com/no_auth';
    status.textContent = 'Public Widevine sample selected. Load it to contact the external services.';
  });

  function safeUrl(value) {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password) {
      throw new Error('Use HTTPS URLs without embedded credentials.');
    }
    return url.href;
  }

  form.addEventListener('submit', async(event) => {
    event.preventDefault();
    let options;
    try {
      const drm = { servers: { [system.value]: safeUrl(license.value) } };
      if (!certificateField.hidden) {
        drm.advanced = { [system.value]: { serverCertificateUri: safeUrl(certificate.value) } };
      }
      options = { basic: { source: safeUrl(source.value) }, player_configurations: { drm } };
    } catch (error) {
      status.textContent = 'Enter valid HTTPS URLs without embedded credentials.';
      return;
    }

    load.disabled = true;
    status.textContent = 'Loading protected stream…';
    const config = JSON.stringify(options, null, 2).replace(/</g, '\\u003c');
    code.textContent = `const options = ${config};
const player = new HPlayer(video, container, options);
await player.init_();
// When removing the player: await player.destroy();`;
    copy.disabled = false;
    try {
      if (player) {
        await player.destroy();
        player = undefined;
      }
      container.replaceChildren();
      const video = document.createElement('video');
      video.setAttribute('playsinline', '');
      video.setAttribute('aria-label', 'DRM preview video');
      container.append(video);
      player = new HPlayer(video, container, options);
      player.controls_.addEventListener(HPlayer.ASSET_LOADED, () => {
        status.textContent = 'Stream loaded. Press play to check decryption and playback.';
      });
      player.controls_.addEventListener(HPlayer.H_PLAYER_ERROR, (error) => {
        status.textContent = `Playback error${error.code ? ` (${error.code})` : ''}. Check your browser, stream, license, certificate, and CORS.`;
      });
      await player.init_();
    } catch (error) {
      console.error('Unable to initialize the protected stream:', error);
      status.textContent = 'Unable to initialize the protected stream. Check the browser console for details.';
    } finally {
      load.disabled = false;
    }
  });
}
