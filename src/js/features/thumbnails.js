import shaka from 'shaka-player/dist/shaka-player.ui';
import { createHTMLElement } from '../util/domUtils';
import Hplayer from '../hPlayer';

/**
 * This the Thumbnails feature.
 * It take snapshot from a hidden videoPlayer to generate thumbnails when user hover mouse on seekbar.
 *
 * @type {Thumbnails}
 * @extends shaka.ui.Element
 */
const Thumbnails = class extends shaka.ui.Element {
  /**
   *
   * @param {!HTMLElement} parent
   * @param {!shaka.ui.Controls} controls
   */
  constructor(parent, controls) {
    super(parent, controls);

    // Thumbnails Container
    this.thumbnailsContainer_ = createHTMLElement('div');
    this.thumbnailsContainer_.classList.add('thumbnails-container');

    this.controls.getVideoContainer().appendChild(this.thumbnailsContainer_);

    this.canvas_ = createCanvas();
    this.thumbnailsContainer_.appendChild(this.canvas_);

    // SeekTime Element
    this.seekTimeLabel_ = createHTMLElement('p');
    this.thumbnailsContainer_.appendChild(this.seekTimeLabel_);

    // Throttle the drawing of thumbnails, for performance and network
    this.debouncedDelay = this.controls.getPlayer().thumbnails[0].debounce_delay;
    this.timeoutNextDrawing = null;

    this.eventManager.listen(this.controls, Hplayer.ASSET_LOADED, e => {
      this.createDuplicatePlayer(e.asset);
    });
    this.eventManager.listen(this.player, 'unloading', () => this.clearDuplicatePlayer_());

    this.shakaSeekbar_ = this.controls.getControlsContainer().querySelector('.shaka-seek-bar');
    if (!this.shakaSeekbar_) {
      console.error('Unable to find the seek bar for thumbnail capture.');
      return;
    }
    this.eventManager.listen(this.shakaSeekbar_, 'mousemove', (e) => {
      if (!this.videoPlayer || !this.duplicateReady_) return;
      const cursorPosition = Math.round(this.getCurrentPosition(e));
      const showHour = this.video.duration >= 3600;
      this.seekTimeLabel_.textContent = this.buildTimeString(cursorPosition, showHour);
      this.thumbnailsContainer_.style.display = 'block';
      clearTimeout(this.timeoutNextDrawing);
      this.timeoutNextDrawing = setTimeout(() => {
        this.drawThumbnail(this.videoPlayer, this.canvas_, cursorPosition);
        this.timeoutNextDrawing = null;
      }, this.debouncedDelay);
    });
    this.eventManager.listen(this.shakaSeekbar_, 'mouseleave', () => {
      clearTimeout(this.timeoutNextDrawing);
      this.timeoutNextDrawing = null;
      this.thumbnailsContainer_.style.display = 'none';
    });
  }

  /**
   * Create a separate player for seeking without affecting playback.
   */
  createDuplicatePlayer(asset) {
    this.clearDuplicatePlayer_();
    this.videoContainer = createHTMLElement('div');
    this.videoPlayer = createHTMLElement('video');
    this.videoContainer.classList.add('thumbnail-capture-container');
    this.videoContainer.setAttribute('aria-hidden', 'true');
    this.videoContainer.appendChild(this.videoPlayer);
    this.controls.getVideoContainer().appendChild(this.videoContainer);
    this.videoPlayer.muted = true;
    const player = this.duplicatedPlayer = new shaka.Player();
    const video = this.videoPlayer;
    this.onDuplicateSeeked_ = () => {
      if (this.duplicatedPlayer !== player || !this.pendingThumbnail_) return;
      this.pendingThumbnail_ = false;
      const context = this.canvas_.getContext('2d');
      context.drawImage(video, 0, 0, this.canvas_.width, this.canvas_.height);
    };
    video.addEventListener('seeked', this.onDuplicateSeeked_);
    const reportError = (error) => {
      if (this.duplicatedPlayer !== player) return;
      console.error('Unable to load thumbnail capture video:', error);
      const event = new Event(Hplayer.H_PLAYER_ERROR);
      event.code = error?.code;
      event.message = error?.message ?? String(error);
      event.object = error;
      this.controls.dispatchEvent(event);
    };
    Promise.resolve().then(() => {
      if (this.duplicatedPlayer !== player) return;
      const configuration = this.player.getConfiguration();
      // The main UI's text displayer is bound to its own video container.
      delete configuration.textDisplayFactory;
      if (!player.configure(configuration)) {
        throw new Error('Unable to configure the thumbnail capture player.');
      }
      return player.attach(video, false);
    }).then(() => {
      if (this.duplicatedPlayer !== player) return;
      return player.load(asset.source);
    }).then(() => {
      if (this.duplicatedPlayer === player) this.duplicateReady_ = true;
    }).catch(reportError);
  }

  clearDuplicatePlayer_() {
    clearTimeout(this.timeoutNextDrawing);
    this.timeoutNextDrawing = null;
    this.duplicateReady_ = false;
    this.thumbnailsContainer_.style.display = 'none';
    this.canvas_.getContext('2d').clearRect(0, 0, this.canvas_.width, this.canvas_.height);
    const player = this.duplicatedPlayer;
    const container = this.videoContainer;
    if (this.videoPlayer && this.onDuplicateSeeked_) {
      this.videoPlayer.removeEventListener('seeked', this.onDuplicateSeeked_);
    }
    this.onDuplicateSeeked_ = null;
    this.pendingThumbnail_ = false;
    this.duplicatedPlayer = null;
    this.videoPlayer = null;
    this.videoContainer = null;
    if (player) {
      player.destroy().catch((error) => {
        console.error('Unable to destroy thumbnail capture player:', error);
      }).finally(() => {
        container.remove();
      });
    } else if (container) {
      container.remove();
    }
  }

  release() {
    this.clearDuplicatePlayer_();
    this.thumbnailsContainer_.remove();
    super.release();
  }

  /**
   * Video time from cursor hovering the timeline
   * @param e
   * @return {number}
   */
  getCurrentPosition(e) {
    const seekBarRect = this.shakaSeekbar_.getBoundingClientRect();
    const min = parseFloat(this.shakaSeekbar_.min);
    const max = parseFloat(this.shakaSeekbar_.max);

    const position = e.clientX - seekBarRect.left;
    const scale = (max - min) / seekBarRect.width;

    let realPosition = (min + scale * position);
    if (realPosition < min) {
      realPosition = min;
    } else if (realPosition > max) {
      realPosition = max;
    }

    return realPosition;
  }

  /**
   * Builds a time string, e.g., 01:04:23, from |displayTime|.
   *
   * @param {number} displayTime (in seconds)
   * @param {boolean} showHour
   * @return {string}
   */
  buildTimeString(displayTime, showHour) {
    const h = Math.floor(displayTime / 3600);
    const m = Math.floor((displayTime / 60) % 60);
    let s = Math.floor(displayTime % 60);
    if (s < 10) {
      s = '0' + s;
    }
    let text = m + ':' + s;
    if (showHour) {
      if (m < 10) {
        text = '0' + text;
      }
      text = h + ':' + text;
    }
    return text;
  }

  /**
   * @function
   * @memberOf Thumbnails
   * @description - It captures the current video screen and Draw the image on HTMLCanvasElement using canvas context.
   * @param {!HTMLVideoElement} video takes the latest screen on video
   * @param {!HTMLCanvasElement} canvas it is HTMLCanvasElement.getContext() object
   * @param {number} cursorPosition
   */
  drawThumbnail(video, canvas, cursorPosition) {
    if (video.currentTime === cursorPosition && video.readyState >= 2) {
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    } else {
      this.pendingThumbnail_ = true;
      video.currentTime = cursorPosition;
    }
  }
};

/**
 * @method
 * @description - Factory that will create a button at run time. After creating a button you need to register it in {shaka.ui.Controls.registerElement}
 * @type {ScreenShot.Factory}
 * @implements {shaka.extern.IUIElement.Factory}
 */

Thumbnails.Factory = class {
  create(rootElement, controls) {
    return new Thumbnails(rootElement, controls);
  }
};

// Register our factory with the controls, so controls can create button instances.
shaka.ui.Controls.registerElement(
  /* This name will serve as a reference to the button in the UI configuration object */ 'thumbnails',
  new Thumbnails.Factory());

function createCanvas() {
  const canvas_ = document.createElement('canvas');
  canvas_.classList.add('thumbnail');

  canvas_.width = 160;
  canvas_.height = 90;

  return canvas_;
}
