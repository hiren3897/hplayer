import shaka from 'shaka-player/dist/shaka-player.ui';
import { NativeThumbnailTrack } from './services/nativeThumbnailTrack';

class ThumbnailTrackVodFactory {
  create(parent, controls) {
    return new NativeThumbnailTrack(parent, controls, controls.getPlayer().thumbnail_track_vod);
  }
}

shaka.ui.Controls.registerElement('thumbnail_track_vod', new ThumbnailTrackVodFactory());
