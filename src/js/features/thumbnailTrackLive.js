import shaka from 'shaka-player/dist/shaka-player.ui';
import { NativeThumbnailTrack } from './services/nativeThumbnailTrack';

class ThumbnailTrackLiveFactory {
  create(parent, controls) {
    return new NativeThumbnailTrack(parent, controls);
  }
}

shaka.ui.Controls.registerElement('thumbnail_track_live', new ThumbnailTrackLiveFactory());
