import shaka from 'shaka-player/dist/shaka-player.ui';
import { createHTMLElement } from '../util/domUtils';
import Hplayer from '../hPlayer';

/**
 * This is a Switch Channel feature that is used to switch live streaming channel's. This feature is mainly designed for Live player.
 * @type {SwitchChannel}
 * @extends {shaka.ui.Element} shaka.ui.Element
 */
const SwitchChannel = class extends shaka.ui.Element {
  /**
   *
   * @param {!HTMLElement} parent
   * @param {!shaka.ui.Controls} controls
   */
  constructor(parent, controls) {
    super(parent, controls);

    // The switch channel config
    this.switchChannelConfig_ = this.controls.getPlayer().switch_channels;

    // The zapping container that holds all channel logo's
    this.switchChannelContainer_ = createHTMLElement('div');
    this.switchChannelContainer_.classList.add('switch-channel-container');

    // the main switch channel icon appearance
    this.channelIcon_ = createHTMLElement('div');
    this.channelIcon_.classList.add('switch-channel-dropdown');
    this.channelIcon_.classList.add('shaka-tooltip');
    this.channelIcon_.classList.add('channel-top-left');
    this.channelIcon_.style.background = 'rgba(243,33,106,0.85)';
    this.channelIcon_.setAttribute('data-i18n-aria-label-key', 'switch-channel-btn-title');

    // span element a child element of {this.channelIcon_}
    const spanIcon_ = createHTMLElement('span');
    spanIcon_.classList.add('h_player-player-icons');
    spanIcon_.classList.add('md-30');
    spanIcon_.textContent = 'switch_video';
    this.channelIcon_.appendChild(spanIcon_);
    this.switchChannelContainer_.appendChild(this.channelIcon_);

    // List of channels container that appears on hover.
    this.channelList_ = createHTMLElement('div');
    this.channelList_.classList.add('channel-dropdown_menu-to-right');
    this.channelList_.classList.add('h_player-dropdown_menu-1');
    this.switchChannelContainer_.appendChild(this.channelList_);
    this.parent.appendChild(this.switchChannelContainer_);

    // populate the switch channel container with the preferred UI
    if (this.switchChannelConfig_.ui === 'circle') {
      this.renderChannelList(this.switchChannelConfig_.channels);
    } else {
      this.renderDropDownLayout2(this.switchChannelConfig_.channels);
    }

    // A click event bind on each channel to play the contents on select
    const channelsList = this.channelList_.children;
    for (const channel of channelsList) {
      this.eventManager.listen(channel, 'click', async(e) => {
        const attribute = (name) => {
          const value = channel.getAttribute(name);
          return value === null || value === 'undefined' ? undefined : value;
        };
        const livePlugin = attribute('data-livePlugin');
        const drmProtected = attribute('data-drmProtected');
        const availableFormats = attribute('data-availableFormats');
        const asset = {
          source: attribute('data-source'),
          livePlugin: livePlugin === undefined ? undefined : livePlugin === 'true',
          drmProtected: drmProtected === undefined ? undefined : drmProtected === 'true',
          availableFormats: availableFormats?.split(','),
          drm_licence: attribute('data-drmLicence'),
          serverCertificate: attribute('data-serverCertificate'),
        };
        if (this.switchChannelConfig_.ui === 'circle') {
          document.querySelectorAll('.h_player-dropdown_menu-1 > *')?.forEach(e => e.classList.remove('switch-channel-active-circle'));
          e?.target.classList.add('switch-channel-active-circle');
        } else {
          document.querySelectorAll('.h_player-dropdown-items')?.forEach(e => e.classList.remove('h_player-channel-active-highlight'));
          e?.target.classList.add('h_player-channel-active-highlight');
        }
        this.channelList_.classList.remove('h_player-show-dropdown-content');
        this.loadSource(asset);
      });
    }

    this.eventManager.listen(this.channelIcon_, 'click', () => {
      this.channelList_.classList.toggle('h_player-show-dropdown-content');
    });
  }

  /**
   * @function
   * @memberOf SwitchChannel
   * @description - Render the channel list in the zapping container
   * @param {!Object<JSON>} channelLists - includes the list of video channels url, thumbnails, time and other relevant information's.
   */
  renderChannelList(channelLists) {
    for (const [i, data] of channelLists.entries()) {
      const channel = this.createChannel_(data);
      channel.classList.add(`right-${i + 1}`);
      if (data.name != null) channel.setAttribute('aria-label', data.name);
      if (data.logo) channel.style.backgroundImage = `url(${JSON.stringify(data.logo)})`;
      this.channelList_.appendChild(channel);
    }
  }

  createChannel_(data) {
    const channel = createHTMLElement('div');
    const attributes = {
      'data-channel-id': data.name,
      'data-source': data.source,
      'data-livePlugin': data.livePlugin,
      'data-drmProtected': data.drmProtected,
      'data-availableFormats': data.availableFormats,
      'data-drmLicence': data.drm_licence,
      'data-serverCertificate': data.serverCertificate,
      title: data.name
    };
    for (const [name, value] of Object.entries(attributes)) {
      if (value != null) channel.setAttribute(name, String(value));
    }
    return channel;
  }

  renderDropDownLayout2(channels) {
    this.switchChannelContainer_.removeAttribute('class');
    this.channelIcon_.removeAttribute('class');
    this.channelList_.removeAttribute('class');

    this.switchChannelContainer_.classList.add('h_player-dropdown-layout-container');
    this.channelIcon_.classList.add('h_player-dropdown-layout-button');
    this.channelIcon_.textContent = 'Channels';

    this.channelList_.classList.add('h_player-dropdown-content');
    this.channelList_.id = 'h_player-dropdown-content';

    for (const data of channels) {
      const channel = this.createChannel_(data);
      channel.classList.add('h_player-dropdown-items');
      channel.textContent = data.name ?? '';
      this.channelList_.appendChild(channel);
    }
  }

  loadSource(asset) {
    const loadSourceEvent = new Event(Hplayer.LOAD_ASSET);
    loadSourceEvent.asset = asset;
    this.controls.dispatchEvent(loadSourceEvent);
  }
};

/**
 * @method
 * @description - Factory that will create a button at run time. After creating a button you need to register it in {shaka.ui.Controls.registerElement}
 * @type {SwitchChannel.Factory}
 * @implements {shaka.extern.IUIElement.Factory}
 */
SwitchChannel.Factory = class {
  create(rootElement, controls) {
    return new SwitchChannel(rootElement, controls);
  }
};

// Register our factory with the controls, so controls can create button instances.
shaka.ui.Controls.registerElement(
  /* This name will serve as a reference to the button in the UI configuration object */ 'switch_channels',
  new SwitchChannel.Factory());

/**
 * @function
 * @memberOf SwitchChannel
 * @description - Render the channel list in the zapping container for Big UI or more that 6 channels
 * @param {!Object<JSON>} data - includes the list of video channels url, thumbnails, time and other relevant information's.
 */
const renderChannelListForBigUI = (data) => {

};
