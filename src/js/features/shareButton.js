import shaka from 'shaka-player/dist/shaka-player.ui';
import '../../../node_modules/ilyabirman-likely/release/likely.css';
import likely from '../../../node_modules/ilyabirman-likely/release/likely';

const shareParameters = {
  facebook: ['url', 'hashtag', 'quote'],
  linkedin: ['url'],
  twitter: ['url', 'title', 'via', 'hashtags'],
  pinterest: ['url', 'title', 'media'],
  reddit: ['url', 'title'],
  telegram: ['url', 'title'],
  whatsapp: ['url', 'title'],
  vkontakte: ['url', 'title', 'image', 'comment']
};

const ShareButton = class extends shaka.ui.Element {
  constructor(parent, controls) {
    super(parent, controls);
    this.shareConfig_ = this.controls.getPlayer().share;

    this.shareButton_ = document.createElement('button');
    this.shareButton_.type = 'button';
    this.shareButton_.classList.add('share-button', 'shaka-tooltip');
    this.shareButton_.setAttribute('data-i18n-aria-label-key', 'share-btn-title');
    this.shareButton_.setAttribute('aria-expanded', 'false');
    const icon = document.createElement('span');
    icon.classList.add('h_player-player-icons', 'md-22');
    icon.textContent = 'share';
    this.shareButton_.appendChild(icon);
    this.parent.appendChild(this.shareButton_);

    this.shareContainer_ = document.createElement('div');
    this.shareContainer_.classList.add('share-container', 'h_player-hidden');
    this.shareContainer_.hidden = true;
    this.parent.appendChild(this.shareContainer_);

    this.mediaContainer_ = document.createElement('div');
    this.mediaContainer_.classList.add('likely');
    this.shareContainer_.appendChild(this.mediaContainer_);
    this.renderSocialMediaButtons();
    likely.initiate(this.mediaContainer_);

    this.eventManager.listen(this.shareButton_, 'click', () => {
      this.setOpen_(this.shareContainer_.hidden);
    });
    this.eventManager.listen(this.parent, 'keydown', (event) => {
      if (event.key === 'Escape' && !this.shareContainer_.hidden) {
        event.preventDefault();
        event.stopPropagation();
        this.setOpen_(false);
        this.shareButton_.focus();
      }
    });
  }

  setOpen_(open) {
    this.shareContainer_.hidden = !open;
    this.shareContainer_.classList.toggle('h_player-hidden', !open);
    this.shareContainer_.style.pointerEvents = open ? 'all' : 'none';
    this.shareButton_.setAttribute('aria-expanded', String(open));
  }

  renderSocialMediaButtons() {
    for (const media of this.shareConfig_.medias) {
      if (!Object.prototype.hasOwnProperty.call(shareParameters, media.name)) {
        const wrapper = document.createElement('div');
        wrapper.classList.add('likely__widget');
        const link = document.createElement('a');
        link.classList.add('likely__button');
        link.style.color = 'black';
        link.href = window.location.href;
        link.textContent = 'Share';
        wrapper.appendChild(link);
        this.mediaContainer_.prepend(wrapper);
        continue;
      }
      const widget = document.createElement('div');
      widget.classList.add(media.name);
      widget.setAttribute('role', 'button');
      widget.setAttribute('aria-label', `Share on ${media.name}`);
      widget.tabIndex = 0;
      const contents = media.contents || {};
      for (const key of shareParameters[media.name]) {
        if (key === 'url') widget.dataset.url = contents.url || window.location.href;
        else if (contents[key] != null) widget.dataset[key] = contents[key];
      }
      this.eventManager.listen(widget, 'keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          widget.click();
        }
      });
      this.mediaContainer_.prepend(widget);
    }
  }

  release() {
    this.shareContainer_.remove();
    this.shareButton_.remove();
    super.release();
  }
};

ShareButton.Factory = class {
  create(rootElement, controls) {
    return new ShareButton(rootElement, controls);
  }
};

shaka.ui.Controls.registerElement('share', new ShareButton.Factory());
