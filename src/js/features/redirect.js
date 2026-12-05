import shaka from 'shaka-player/dist/shaka-player.ui';
import {
  createHTMLElement,
  createPlayAndStopButtons,
  createNextVideoPopupDialog
} from '../util/domUtils';

/**
 * Redirect feature. it redirects to another video on another page url.
 * @type {Redirect}
 * @extends {shaka.ui.Element} shaka.ui.Element
 * @export
 */
const Redirect = class extends shaka.ui.Element {

  /**
   * Redirect Configuration
   * @private
   */
  redirectConfig_;

  /**
   * Redirect Container
   * @private
   */
  redirectContainer_

  /**
   * Stops the redirect
   */
  stopRedirect

  /**
   * Redirect Timer seconds HTML Element
   */
  redirectTimerSecondsElement

  /**
   * Redirect Time Clock HTML Element
   */
  redirectTimerClockElement

  /**
   * Redirect Container Play Button
   */
  redirectPlayButton

  /**
   * Redirect Container Stop Button
   */
  redirectStopButton

  /**
   * Play Button
   * @private
   */
  playButton_


  /**
     *
     * @param {!HTMLElement} parent
     * @param {!shaka.ui.Controls} controls
     */
  constructor(parent, controls) {
    super(parent, controls);

    // Redirect configuration data
    this.redirectConfig_ = this.controls.getPlayer().redirect;

    // Redirect container will hold the information about the next video or page.
    this.createRedirectContainer();

    // Populating the container
    if (this.redirectConfig_) {
      this.renderRedirectContainer();
    }

    // Create Play and stop button in redirect container
    if (this.redirectContainer_) {
      this.createRedirectStopAndPlayButton();
    }


    // variable to stop if redirect is stopped by the user
    this.stopRedirect = null;
    this.redirectTimerSecondsElement = this.redirectContainer_.querySelector('#h_player-redirect-seconds')
    this.redirectTimerClockElement = this.redirectContainer_.querySelector('#h_player-redirect-clock');

    // getting auto seconds for countdown
    this.seconds = this.backUpSeconds = this.redirectConfig_?.auto_second;
    this.stopTimer = null;

    // play button
    this.playButton_ = this.controls.getControlsContainer().querySelector('.shaka-small-play-button');

    this.eventManager.listen(this.player, 'unloading', () => this.closeRedirectContainer_());

    // listening the click event on share button to open and close the dialog
    this.eventManager.listen(this.video, 'ended', () => {
      const url = this.redirectConfig_?.url;
      if (this.redirectConfig_.auto_second > 0) {
        if (this.stopTimer) {
          clearInterval(this.stopTimer);
          this.stopTimer = null;
          this.seconds = this.backUpSeconds;
        }
        clearTimeout(this.stopRedirect);
        this.countDown();
        this.openRedirectContainer();
        this.redirectContainer_.style.pointerEvents = 'all';
        this.stopRedirect = setTimeout(() => {
          this.redirectToNextVideo(url);
        }, this.redirectConfig_?.auto_second * 1000);
      }

      if (this.redirectConfig_?.auto_second === 0) {
        this.redirectToNextVideo(url);
      }

      if (this.redirectConfig_?.auto_second === -1) {
        this.openRedirectContainer();
        this.redirectContainer_.style.pointerEvents = 'all';
        this.hideTimerContainer();
      }
    });

    this.eventManager.listen(this.redirectStopButton, 'click', () => {
      this.stopRedirectVideo();
    });

    this.eventManager.listen(this.redirectPlayButton, 'click', () => {
      clearTimeout(this.stopRedirect);
      this.resetCountdownTimerAndUI();
      const url = this.redirectConfig_?.url;
      this.redirectToNextVideo(url);
      this.closeRedirectContainer_();
    });

    if (this.playButton_) {
      this.playButton_.style.pointerEvents = 'all';
      this.eventManager.listen(this.playButton_, 'click', () => {
        const ariaLabel = this.playButton_.getAttribute('aria-label')
        if (ariaLabel && ariaLabel === 'Replay') {
          this.stopRedirectVideo()
          this.closeRedirectContainer_();
          this.video.currentTime = 0;
          this.video.play()
        }
      })
    }
  }

  createRedirectContainer() {
    this.redirectContainer_ = createHTMLElement('div');
    this.redirectContainer_.classList.add('redirect-container');
    this.redirectContainer_.classList.add('h_player-hidden');
    this.redirectContainer_.hidden = true;
    this.parent.appendChild(this.redirectContainer_);
  }

  createRedirectStopAndPlayButton() {
    const buttons = createPlayAndStopButtons()
    this.redirectPlayButton = buttons.playButtonElement;
    this.redirectStopButton = buttons.stopButtonElement;
    this.redirectContainer_.appendChild(this.redirectPlayButton)
    this.redirectContainer_.appendChild(this.redirectStopButton)
  }

  /**
     * Open Redirect container
     */
  openRedirectContainer() {
    this.redirectContainer_.hidden = false;
    this.redirectContainer_.classList.remove('h_player-hidden');
    this.redirectTimerClockElement.style.display = 'block';
    this.controls.getControlsContainer().style.pointerEvents = 'none'
  }

  closeRedirectContainer_() {
    this.clearTimers_();
    this.resetCountdownTimerAndUI();
    if (this.redirectContainer_.contains(document.activeElement)) {
      this.playButton_?.focus();
    }
    this.redirectContainer_.classList.add('h_player-hidden');
    this.redirectContainer_.hidden = true;
    this.redirectContainer_.style.pointerEvents = 'none';
    this.controls.getControlsContainer().style.pointerEvents = 'all';
  }

  /**
     * Render redirect container with the next video information
     */
  renderRedirectContainer() {
    const data = this.redirectConfig_;
    this.redirectContainer_.appendChild(createNextVideoPopupDialog(data));
  }

  /**
     * Countdown timer
     */
  countDown() {
    this.stopTimer = setInterval(() => {
      this.seconds--;
      this.redirectTimerSecondsElement.textContent = this.seconds;
      if (this.seconds <= 0) {
        clearInterval(this.stopTimer);
        this.stopTimer = null;
        this.seconds = this.backUpSeconds;
        this.redirectTimerSecondsElement.textContent = this.seconds;
      }
    }, 1000);
  }

  /**
     * Redirect to the video page
     * @param {string} url
     */
  redirectToNextVideo(url) {
    window.location.href = url;
  }

  /**
   * Stop the redirect video on user cancellation
   */
  stopRedirectVideo() {
    clearTimeout(this.stopRedirect);
    this.stopRedirect = null;
    this.resetCountdownTimerAndUI();
    this.hideTimerContainer();
  }

  /**
     * Reset the countdown if it has been interrupted or ended.
     */
  resetCountdownTimerAndUI() {
    this.seconds = this.backUpSeconds;
    this.redirectTimerSecondsElement.textContent = String(this.seconds);
    clearInterval(this.stopTimer);
    this.stopTimer = null;
  }

  hideTimerContainer() {
    this.redirectTimerClockElement.style.display = 'none';
  }

  release() {
    this.clearTimers_();
    this.controls.getControlsContainer().style.pointerEvents = 'all';
    super.release();
  }

  clearTimers_() {
    clearTimeout(this.stopRedirect);
    clearInterval(this.stopTimer);
    this.stopRedirect = null;
    this.stopTimer = null;
  }
};

/**
 * @method
 * @description - Factory that will create a button at run time. After creating a button you need to register it in {shaka.ui.Controls.registerElement}
 * @type {Redirect.Factory}
 * @implements {shaka.extern.IUIElement.Factory}
 */
Redirect.Factory = class {
  create(rootElement, controls) {
    return new Redirect(rootElement, controls);
  }
};

// Register our factory with the controls, so controls can create button instances.
shaka.ui.Controls.registerElement(
  /* This name will serve as a reference to the button in the UI configuration object */ 'redirect',
  new Redirect.Factory());
