import shaka from 'shaka-player/dist/shaka-player.ui';
import Hplayer from '../hPlayer';
import {
  createButton,
  createHTMLElement,
  createPlayAndStopButtons,
  createNextVideoPopupDialog
} from "../util/domUtils";

/**
 *
 * Playlist feature is used to play the next video after X seconds of interval when the video ends.
 * @type {PlaylistFeature}
 * @extends shaka.ui.Element
 * @export
 */
const PlaylistFeature = class extends shaka.ui.Element {

  /**
   * Selected video index
   */
  selectedVideoIndex;

  /**
   * Playlist configuration data
   * @private
   */
  playlistConfig_;

  /**
   * Playlist Container
   * @private
   */
  playListDialogContainer_;

  /**
   * Next Video popup container
   * @private
   */
  nextVideoPopUpContainer_

  /**
   * Playlist Button
   * @private
   */
  playlistButton_;

  /**
   * Next Video Popup dialog video card Element
   */
  nextVideoCardElement_

  /**
   * Next Video Popup dialog video card title Element
   */
  nextVideoCardTitleElement_

  /**
   * Redirect Timer seconds HTML Element
   */
  nextVideoPopupTimerSecondsElement

  /**
   * Redirect Time Clock HTML Element
   */
  nextVideoPopupTimerClockElement

  /**
   * Next Video popup dialog play button
   */
  nextVideoPopupPlayButton

  /**
   * Next Video popup dialog stop button
   */
  nextVideoPopupStopButton

  /**
   * PlayButton
   */
  playButton_

  /**
   *
   * @param {!HTMLElement} parent
   * @param {!shaka.ui.Controls} controls
   */
  constructor(parent, controls) {
    super(parent, controls);

    this.selectedVideoIndex = 0;
    this.clearPopUpDialogInterval = null
    this.playlistConfig_ = this.controls.getPlayer().playlist;
    this.backUpSeconds = this.playlistConfig_?.auto_second;
    this.seconds = this.backUpSeconds;
    this.stopTimer = null;

    // videos container where we will append all the video child elements in playlist container.
    if (this.playlistConfig_.withPlaylist) {
      this.createPlaylistContainer();
      // button to open and close the dialog of video playlist.
      this.createPlaylistButton();
      this.renderVideosPlaylist();
    }

    // Create next video popup container
    if (this.playlistConfig_.withNextVideoPopup) {
      this.createNextVideoPopupContainer();
      this.renderNextVideoPopupDialog();
      this.createNextVideoPopupButtons();
      this.nextVideoCardElement_ = this.nextVideoPopUpContainer_.querySelector('.redirect-video-card')
      this.nextVideoCardTitleElement_ = this.nextVideoPopUpContainer_.querySelector('.redirect-video-card-title')
      this.nextVideoPopupTimerSecondsElement = this.nextVideoPopUpContainer_.querySelector('#h_player-redirect-seconds')
      this.nextVideoPopupTimerClockElement = this.nextVideoPopUpContainer_.querySelector('#h_player-redirect-clock');
      this.playButton_ = this.controls.getControlsContainer().querySelector('.shaka-small-play-button');
    }

    if (this.playlistConfig_?.videos?.length) {
      this.updateHighlightedVideo()
    } else {
      console.error('No video playlist provided');
    }

    this.eventManager.listen(this.player, 'unloading', () => this.closeNextVideoPopup_());
    this.eventManager.listen(this.video, 'ended', () => {
      const nextIndex = this.nextVideoIndex_();
      if (nextIndex === null) {
        return;
      }
      if (this.playlistConfig_.withNextVideoPopup) {
        this.closeNextVideoPopup_();
        this.updateNextVideoPopupDialog();
        this.openNextVideoPopUpContainer();
        this.clearPopUpDialogInterval = setTimeout(() => {
          this.closeNextVideoPopup_();
          this.selectedVideoIndex = nextIndex;
          this.loadVideo();
        }, this.playlistConfig_?.auto_second * 1000)
      } else {
        this.selectedVideoIndex = nextIndex;
        this.loadVideo();
      }
    });

    const playlists = this.playListDialogContainer_?.children;
    if (playlists) {
      for (const [index, videoCard] of Object.entries(playlists)) {
        const selectVideo = () => {
          this.closeNextVideoPopup_();
          this.selectedVideoIndex = Number(index);
          this.updateHighlightedVideo();
          this.loadAsset(this.getVideoFromPlaylist(this.selectedVideoIndex));
          if (this.playlistConfig_.withNextVideoPopup) {
            this.updateNextVideoPopupDialog();
          }
        };
        this.eventManager.listen(videoCard, 'click', selectVideo);
        this.eventManager.listen(videoCard, 'keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            selectVideo();
          }
        });
      }
    }

    // Play gif on hover of video card
    this.playListDialogContainer_?.querySelectorAll('div.playlist-video-card').forEach((videoCard, index) => {
      if (videoCard) {
        this.eventManager.listen(videoCard, 'mouseenter', () => {
          if (this.playlistConfig_.videos[index]?.thumbnailOnHover) {
            videoCard.style.backgroundImage = `url(${JSON.stringify(this.playlistConfig_.videos[index].thumbnailOnHover)})`;
          }
        });

        this.eventManager.listen(videoCard, 'mouseleave', () => {
          if (this.playlistConfig_.videos[index]?.thumbnail) {
            videoCard.style.backgroundImage = `url(${JSON.stringify(this.playlistConfig_.videos[index].thumbnail)})`;
          }
        });
      }
    });

    if (this.playlistButton_) {
      this.eventManager.listen(this.playlistButton_, 'click', () => {
        this.openModal();
        this.scrollToActiveVideo();
      });
      this.eventManager.listen(this.playListDialogContainer_, 'keydown', (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          this.openModal();
          this.playlistButton_.focus();
        }
      });
    }

    if (this.nextVideoPopUpContainer_) {
      this.eventManager.listen(this.nextVideoPopupStopButton, 'click', () => {
        this.clearTimers_();
        this.resetCountdownTimerAndUI();
        this.nextVideoPopupTimerClockElement.style.display = 'none';
      });

      this.eventManager.listen(this.nextVideoPopupPlayButton, 'click', () => {
        const nextIndex = this.nextVideoIndex_();
        if (nextIndex !== null) {
          this.closeNextVideoPopup_();
          this.selectedVideoIndex = nextIndex;
          this.loadVideo();
          this.updateNextVideoPopupDialog();
        }
      });
    }

    if (this.playButton_) {
      this.playButton_.style.pointerEvents = 'all';
      this.eventManager.listen(this.playButton_, 'click', () => {
        const ariaLabel = this.playButton_.getAttribute('aria-label')
        if (ariaLabel && ariaLabel === 'Replay') {
          this.closeNextVideoPopup_();
          this.video.currentTime = 0;
          this.video.play()
        }
      })
    }
  }

  /**
   * Create a playlist container
   */
  createPlaylistContainer() {
    this.playListDialogContainer_ = createHTMLElement('div')
    this.playListDialogContainer_.classList.add('playlist-dialog-container');
    this.playListDialogContainer_.classList.add('h_player-hidden');
    this.playListDialogContainer_.hidden = true;
    this.playListDialogContainer_.style.pointerEvents = 'none';
    this.controls.getVideoContainer().appendChild(this.playListDialogContainer_);
  }

  /**
   * Create a playlist container
   */
  createNextVideoPopupContainer() {
    this.nextVideoPopUpContainer_ = createHTMLElement('div')
    this.nextVideoPopUpContainer_.classList.add('redirect-container');
    this.nextVideoPopUpContainer_.classList.add('h_player-hidden');
    this.nextVideoPopUpContainer_.hidden = true;
    this.parent.appendChild(this.nextVideoPopUpContainer_);
  }

  /**
   * Create a playlist button.
   */
  createPlaylistButton() {
    this.playlistButton_ = createButton()
    this.playlistButton_.classList.add('player-notification-button');
    this.playlistButton_.classList.add('shaka-tooltip');
    const icon_ = document.createElement('span');
    icon_.classList.add('h_player-player-icons');
    icon_.classList.add('md-25');
    icon_.textContent = 'info';
    this.playlistButton_.appendChild(icon_);

    // tooltip
    this.playlistButton_.setAttribute('data-i18n-aria-label-key', 'playlist-btn-title');
    this.playlistButton_.setAttribute('aria-expanded', 'false');
    this.parent.appendChild(this.playlistButton_);
  }

  createNextVideoPopupButtons() {
    const buttons = createPlayAndStopButtons()
    this.nextVideoPopupPlayButton = buttons.playButtonElement;
    this.nextVideoPopupStopButton = buttons.stopButtonElement;
    this.nextVideoPopUpContainer_.appendChild(this.nextVideoPopupPlayButton)
    this.nextVideoPopUpContainer_.appendChild(this.nextVideoPopupStopButton)
  }

  /**
   * @description - to open the notification dialog container.
   */
  openModal() {
    this.playListDialogContainer_.classList.toggle('h_player-hidden');
    const hidden = this.playListDialogContainer_.classList.contains('h_player-hidden');
    this.playListDialogContainer_.hidden = hidden;
    this.playlistButton_.setAttribute('aria-expanded', String(!hidden));
    for (const row of this.playListDialogContainer_.children) {
      row.setAttribute('tabindex', hidden ? '-1' : '0');
    }
    if (hidden) {
      this.playListDialogContainer_.style.pointerEvents = 'none';
    } else {
      this.playListDialogContainer_.style.pointerEvents = 'all';
    }
  }

  /**
   * Get the video from the playlist
   * @param videoIndex
   * @return {{source: undefined, drmUrl: undefined, poster: undefined}}
   */
  getVideoFromPlaylist(videoIndex) {
    return {
      source: this.playlistConfig_.videos[videoIndex]?.source ?? undefined,
      drmUrl: this.playlistConfig_.videos[videoIndex]?.drmUrl ?? undefined,
      poster: this.playlistConfig_.videos[videoIndex]?.poster ?? undefined,
      chaptersData: this.playlistConfig_.videos[videoIndex]?.chaptersData ?? undefined,
    };
  }

  loadVideo() {
    const data = this.getVideoFromPlaylist(this.selectedVideoIndex);
    this.updateHighlightedVideo();
    this.loadAsset(data);
  }

  /**
   * Highlight Current Video
   */
  updateHighlightedVideo() {
    this.removeAllPlaylistHighlights();
    this.playListDialogContainer_?.children[this.selectedVideoIndex]?.classList.add('h_player-highlight-current-video');
    this.playListDialogContainer_?.children[this.selectedVideoIndex]?.setAttribute('aria-current', 'true');
  }

  loadAsset(asset) {
    const loadAssetEvent = new Event(Hplayer.LOAD_ASSET);
    loadAssetEvent.asset = asset;
    this.controls.dispatchEvent(loadAssetEvent);
  }

  /**
   * Remove all highlight marks from the playlist
   */
  removeAllPlaylistHighlights() {
    this.playListDialogContainer_?.querySelectorAll('div.playlist-video-row').forEach((element) => {
      element.classList.remove('h_player-highlight-current-video');
      element.removeAttribute('aria-current');
    });
  }

  /**
   * On open playlist modal scroll to current video
   */
  scrollToActiveVideo() {
    if (this.playListDialogContainer_.children.length) {
      const currentVideoPlaying = this.playListDialogContainer_.children[this.selectedVideoIndex];
      this.playListDialogContainer_.scrollTo(0, currentVideoPlaying.offsetTop);
    }
  }

  /**
   * Populate playlist
   */
  renderVideosPlaylist() {
    for (const data of this.playlistConfig_?.videos) {
      const row = createHTMLElement('div');
      row.classList.add('playlist-video-row');
      row.setAttribute('role', 'button');
      row.setAttribute('tabindex', '-1');
      const card = createHTMLElement('div');
      card.classList.add('playlist-video-card');
      if (data.thumbnail) {
        card.style.backgroundImage = `url(${JSON.stringify(data.thumbnail)})`;
      }
      const title = createHTMLElement('div');
      title.classList.add('playlist-video-title');
      title.textContent = data.title ?? '';
      const description = createHTMLElement('div');
      description.classList.add('playlist-video-desc');
      description.textContent = data.description ?? '';
      title.appendChild(description);
      row.appendChild(card);
      row.appendChild(title);
      this.playListDialogContainer_.appendChild(row);
    }
  }

  renderNextVideoPopupDialog() {
    const containerConfig = {
      title: this.playlistConfig_?.videos[this.selectedVideoIndex + 1]?.title,
      thumbnail: this.playlistConfig_?.videos[this.selectedVideoIndex + 1]?.thumbnail,
      auto_second: this.playlistConfig_?.auto_second,
    }
    this.nextVideoPopUpContainer_.appendChild(createNextVideoPopupDialog(containerConfig));
  }

  updateNextVideoPopupDialog() {
    const nextVideo = this.playlistConfig_.videos[this.nextVideoIndex_()];
    this.nextVideoCardElement_.style.backgroundImage = nextVideo?.thumbnail ? `url(${JSON.stringify(nextVideo.thumbnail)})` : '';
    this.nextVideoCardTitleElement_.textContent = nextVideo?.title ?? '';
  }

  nextVideoIndex_() {
    const length = this.playlistConfig_?.videos?.length || 0;
    if (!length) return null;
    if (this.selectedVideoIndex + 1 < length) return this.selectedVideoIndex + 1;
    return this.playlistConfig_.loop ? 0 : null;
  }

  startNextVideoPopupCountDown() {
    this.stopTimer = setInterval(() => {
      this.seconds--;
      this.nextVideoPopupTimerSecondsElement.textContent = this.seconds;
      if (this.seconds <= 0) {
        clearInterval(this.stopTimer);
        this.stopTimer = null;
      }
    }, 1000);
  }

  openNextVideoPopUpContainer() {
    this.nextVideoPopUpContainer_.hidden = false;
    this.nextVideoPopUpContainer_.classList.remove('h_player-hidden')
    this.nextVideoPopUpContainer_.style.pointerEvents = 'all';
    this.nextVideoPopupTimerClockElement.style.display = 'block';
    this.controls.getControlsContainer().style.pointerEvents = 'none'
    this.startNextVideoPopupCountDown();
  }

  resetCountdownTimerAndUI() {
    this.seconds = this.backUpSeconds;
    if (this.nextVideoPopupTimerSecondsElement) {
      this.nextVideoPopupTimerSecondsElement.textContent = String(this.seconds);
    }
  }

  clearTimers_() {
    clearTimeout(this.clearPopUpDialogInterval);
    clearInterval(this.stopTimer);
    this.clearPopUpDialogInterval = null;
    this.stopTimer = null;
  }

  closeNextVideoPopup_() {
    this.clearTimers_();
    this.resetCountdownTimerAndUI();
    if (this.nextVideoPopUpContainer_) {
      if (this.nextVideoPopUpContainer_.contains(document.activeElement)) {
        (this.playlistButton_ || this.playButton_)?.focus();
      }
      this.nextVideoPopUpContainer_.classList.add('h_player-hidden');
      this.nextVideoPopUpContainer_.hidden = true;
      this.nextVideoPopUpContainer_.style.pointerEvents = 'none';
      this.controls.getControlsContainer().style.pointerEvents = 'all';
    }
  }

  release() {
    this.closeNextVideoPopup_();
    this.playListDialogContainer_?.remove();
    this.nextVideoPopUpContainer_?.remove();
    this.playlistButton_?.remove();
    super.release();
  }
};

/**
 * @method
 * @description - Factory that will create a button at run time. After creating a button you need to register it in {shaka.ui.Controls.registerElement}
 * @type {PlaylistFeature.Factory}
 * @implements {shaka.extern.IUIElement.Factory}
 */
PlaylistFeature.Factory = class {
  create(rootElement, controls) {
    return new PlaylistFeature(rootElement, controls);
  }
};

/**
 * Register our factory with the controls, so controls can create button instances.
 */
shaka.ui.Controls.registerElement(
  /* This name will serve as a reference to the button in the UI configuration object */ 'playlist',
  new PlaylistFeature.Factory());
