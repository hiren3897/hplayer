import shaka from 'shaka-player/dist/shaka-player.ui';

export class NativeThumbnailTrack extends shaka.ui.Element {
  constructor(parent, controls, configuration) {
    super(parent, controls);

    if (configuration?.withWebVtt) {
      this.eventManager.listen(this.player, 'loaded', () => {
        if (!configuration.webVttInfo?.url) {
          console.error('Unable to load the thumbnail track: webVttInfo.url is required.');
          return;
        }
        const { url, mimeType } = configuration.webVttInfo;
        this.player.addThumbnailsTrack(url, mimeType).catch((error) => {
          console.error('Unable to load the thumbnail track:', error);
        });
      });
    }
  }
}
