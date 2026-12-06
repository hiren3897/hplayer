import shaka from 'shaka-player/dist/shaka-player.ui';
import { createHTMLElement } from '../util/domUtils';
import { ChapterService } from './services/chapterService';
import HPlayer from '../hPlayer';

const Tags = class extends shaka.ui.Element {
  constructor(parent, controls) {
    super(parent, controls);
    this.loadSequence_ = 0;
    this.tagContainer_ = createHTMLElement('div');
    this.tagContainer_.classList.add('h_player-tags-container', 'shaka-tooltips-on');
    this.tagsService_ = new ChapterService([], this.player, this.controls);

    this.eventManager.listen(this.player, 'loaded', () => {
      this.loadSequence_++;
      const range = this.controls.getControlsContainer().querySelector('.shaka-seek-bar-container');
      range.style.zIndex = '2';
      this.controls.getVideoContainer().style.overflow = 'hidden';
      range.insertBefore(this.tagContainer_, range.firstChild);
      this.tagContainer_.replaceChildren();
    });

    this.eventManager.listen(this.controls, HPlayer.ASSET_LOADED, async() => {
      const sequence = ++this.loadSequence_;
      this.tagContainer_.replaceChildren();
      try {
        const config = this.controls.getPlayer().tags;
        const tags = await this.getTagsData(config.tagWebVtt);
        if (sequence !== this.loadSequence_) return;
        this.tagsService_.chapters_ = tags;
        this.tagsService_.markChaptersOnTimeline('h_player-tags-container', 'tags');
      } catch (error) {
        if (sequence !== this.loadSequence_) return;
        console.error('Unable to load timeline tags:', error);
        const event = new Event(HPlayer.H_PLAYER_ERROR);
        event.message = 'Unable to load timeline tags.';
        event.object = error;
        this.controls.dispatchEvent(event);
      }
    });
  }

  async getTagsData(url) {
    if (!url) throw new Error('A tags WebVTT URL is required.');
    const request = shaka.net.NetworkingEngine.makeRequest(
      [url], this.player.getConfiguration().streaming.retryParameters
    );
    const response = await this.player.getNetworkingEngine()
      .request(shaka.net.NetworkingEngine.RequestType.TEXT, request).promise;
    const parser = new shaka.text.VttTextParser();
    const range = this.player.seekRange();
    const cues = parser.parseMedia(new Uint8Array(response.data), {
      periodStart: 0, segmentStart: 0, segmentEnd: range.end,
      vttOffset: 0, isMpegTs: false
    }, url, []);
    return cues.map((cue) => {
      const flatten = (item) => item.nestedCues.length
        ? item.nestedCues.flatMap(flatten) : [item];
      const parts = flatten(cue);
      const title = parts.map((item) => item.payload).join('');
      const color = parts.find((item) => item.color)?.color || 'white';
      return { startTime: cue.startTime, endTime: Math.min(cue.endTime, range.end), title, color };
    });
  }

  release() {
    this.loadSequence_++;
    this.tagsService_.release();
    super.release();
  }
};

Tags.Factory = class {
  create(rootElement, controls) {
    return new Tags(rootElement, controls);
  }
};

shaka.ui.Controls.registerElement('tags', new Tags.Factory());
