if (document.body.hasAttribute('data-showcase')) {
  const search = document.querySelector('#example-search');
  const library = document.querySelector('#example-library');
  const cards = [...library.querySelectorAll('.col')];
  const groups = [...library.children].filter((element) => element.classList.contains('bg-white'));
  const status = document.querySelector('#search-status');
  const noResults = document.querySelector('#no-results');
  const setupRequired = new Set([
    'vod-fully-featured.html', 'live-drm.html', 'live-fully-featured.html',
    'thumbnails-track.html', 'live-chapters.html', 'small-live-button.html',
    'big-live-button.html', 'dvr-mode-button.html', 'auto-disconnect.html',
    'custom-audio-languages.html', 'quality.html', 'drm-lab.html',
    'abr.html', 'player-restrictions.html', 'manage-alerts.html'
  ]);
  const investigating = new Set(['tags.html']);
  const deviceRequired = new Set(['iOS-fullscreen.html', 'chromecast.html', 'airplay.html']);

  cards.forEach((card) => {
    const link = card.querySelector('a');
    const title = card.querySelector('.card-title').childNodes[0].textContent.trim();
    const file = link.getAttribute('href').replace('./', '');
    if (setupRequired.has(file) || investigating.has(file) || deviceRequired.has(file)) {
      const notice = document.createElement('p');
      notice.className = 'example-status';
      notice.textContent = investigating.has(file)
        ? 'Under investigation'
        : deviceRequired.has(file) ? 'Compatible device required' : 'External setup or media required';
      card.querySelector('.card-body').appendChild(notice);
    }
    link.textContent = 'Explore example →';
    link.setAttribute('aria-label', `Explore ${title} example`);
  });

  search.addEventListener('input', () => {
    const query = search.value.trim().toLowerCase();
    let visible = 0;
    cards.forEach((card) => {
      const matches = card.textContent.toLowerCase().includes(query);
      card.hidden = !matches;
      if (matches) visible++;
    });
    groups.forEach((group) => {
      group.hidden = ![...group.querySelectorAll('.col')].some((card) => !card.hidden);
    });
    [...library.children].filter((element) => element.tagName === 'H2').forEach((heading) => {
      let next = heading.nextElementSibling;
      let hasResults = false;
      while (next && next.tagName !== 'H2') {
        if (next.classList.contains('bg-white') && !next.hidden) hasResults = true;
        next = next.nextElementSibling;
      }
      heading.hidden = !hasResults;
    });
    noResults.hidden = visible !== 0;
    status.textContent = query ? `${visible} ${visible === 1 ? 'example' : 'examples'} found` : '';
  });

  const video = document.querySelector('#showcase-video');
  const container = document.querySelector('#showcase-player');
  const playerStatus = document.querySelector('#player-status');
  const player = new HPlayer(video, container, {
    basic: { source: 'assets/demo.mp4', poster: 'assets/showcase-poster.svg' },
    ui_configuration: { addBigPlayButton: true }
  });
  player.controls_.addEventListener(HPlayer.H_PLAYER_ERROR, () => {
    playerStatus.textContent = 'The preview could not be loaded. Try the basic demo instead.';
  });
  player.controls_.addEventListener(HPlayer.ASSET_LOADED, () => {
    playerStatus.textContent = 'Ready to play.';
  });
  player.init_().catch((error) => {
    console.error('Unable to initialize the player preview:', error);
    playerStatus.textContent = 'The preview could not be loaded. Try the basic demo instead.';
  });
}
