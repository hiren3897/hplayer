import shaka from 'shaka-player/dist/shaka-player.ui';
import { createButton, createHTMLElement } from '../util/domUtils';
import HPlayer from '../hPlayer';

/**
 * Captures the current video frame and downloads it as a PNG.
 * @type {ScreenShot}
 * @extends shaka.ui.Element
 */
const ScreenShot = class extends shaka.ui.Element {
  /**
     *
     * @param {!HTMLElement} parent
     * @param {!shaka.ui.Controls} controls
     */
  constructor(parent, controls) {
    super(parent, controls);

    // The actual snapshot button that will be displayed
    this.snapButton_ = createButton();
    this.snapButton_.classList.add('snapshot-button');
    this.snapButton_.classList.add('shaka-tooltip');
    const snapIcon = document.createElement('span');
    snapIcon.classList.add('h_player-player-icons');
    snapIcon.textContent = 'photo_camera';
    this.snapButton_.appendChild(snapIcon);
    this.parent.appendChild(this.snapButton_);

    const localVideo = this.controls.getLocalVideo();
    if (!localVideo.hasAttribute('crossorigin')) {
      localVideo.setAttribute('crossorigin', 'anonymous');
    }

    this.canvas_ = createHTMLElement('canvas');
    this.canvas_.classList.add('snapshot');
    this.context = this.canvas_.getContext('2d');

    // Tooltip
    this.snapButton_.setAttribute('data-i18n-aria-label-key', 'screenshot-btn-title');

    this.eventManager.listen(this.snapButton_, 'click', () => {
      try {
        if (this.controls.getCastProxy().isCasting() || this.player.isRemotePlayback()) {
          throw new Error('Screenshots are unavailable during remote playback.');
        }
        this.snap(this.controls.getLocalVideo());
      } catch (error) {
        console.error('Unable to capture video screenshot:', error);
        const event = new Event(HPlayer.H_PLAYER_ERROR);
        event.message = 'Unable to capture video screenshot.';
        event.object = error;
        this.controls.dispatchEvent(event);
      }
    });
  }

  /**
   * @function
   * @memberOf ScreenShot
   * @description - It captures the current video screen and Draw the image on HTMLCanvasElement using canvas context.
   * @param {!HTMLVideoElement} video takes the latest screen on video
   */
  snap(video) {
    if (!this.context || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      throw new Error('A decoded video frame is required to capture a screenshot.');
    }
    this.canvas_.width = video.videoWidth;
    this.canvas_.height = video.videoHeight;
    this.context.drawImage(video, 0, 0, this.canvas_.width, this.canvas_.height);
    this.directDownload();
  }

  directDownload() {
    const link = document.createElement('a');
    link.download = 'download.png';
    link.href = this.canvas_.toDataURL();
    link.click();
  }
};

/**
 * @method
 * @description - Factory that will create a button at run time. After creating a button you need to register it in {shaka.ui.Controls.registerElement}
 * @type {ScreenShot.Factory}
 * @implements {shaka.extern.IUIElement.Factory}
 */

ScreenShot.Factory = class {
  create(rootElement, controls) {
    return new ScreenShot(rootElement, controls);
  }
};

// Register our factory with the controls, so controls can create button instances.
shaka.ui.Controls.registerElement(
  /* This name will serve as a reference to the button in the UI configuration object */ 'snapshot',
  new ScreenShot.Factory());
