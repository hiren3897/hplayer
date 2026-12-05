import shaka from 'shaka-player/dist/shaka-player.ui';
import { createButton, createHTMLElement, createPopupListRow } from '../util/domUtils';
/**
 * This feature will be used to add a players list to the UI with all the information configured or provided by the clients.
 * @type {PopUpListPlayerDialog}
 * @extends {shaka.ui.Element} shaka.ui.Element
 */
const PopUpListPlayerDialog = class extends shaka.ui.Element {
  /**
     *
     * @param {!HTMLElement} parent
     * @param {!shaka.ui.Controls} controls
     */
  constructor(parent, controls) {
    super(parent, controls);

    // Players Pop-up list data
    this.playerPopUpListConfig_ = this.controls.getPlayer().popup_list;

    // The actual popup button that will be displayed
    this.buttonPopUp_ = createButton();
    this.buttonPopUp_.classList.add('player-popup-list-button');
    this.buttonPopUp_.classList.add('shaka-tooltip');

    const buttonIcon = createHTMLElement('span');
    buttonIcon.classList.add('icon-big');
    buttonIcon.classList.add('h_player-player-icons');
    buttonIcon.textContent = 'person';
    buttonIcon.style.color = '#2fdec3';
    this.buttonPopUp_.appendChild(buttonIcon);
    this.buttonPopUp_.setAttribute('data-i18n-aria-label-key', 'popup-btn-title');
    this.buttonPopUp_.setAttribute('aria-expanded', 'false');
    this.parent.appendChild(this.buttonPopUp_);

    // the container dialog to be displayed on click of icon
    this.popupContainer_ = createHTMLElement('div');
    this.popupContainer_.classList.add('popup-list-container');
    this.popupContainer_.classList.add('h_player-hidden');
    this.popupContainer_.hidden = true;

    // close button to close the dialog
    this.closeButton_ = createButton();
    this.closeButton_.classList.add('popup-list--close-button');
    this.closeButton_.classList.add('shaka-tooltip');
    this.closeButton_.textContent = '\u00d7';
    this.closeButton_.setAttribute('data-i18n-aria-label-key', 'popup-close-btn-title');
    this.popupContainer_.appendChild(this.closeButton_);
    this.controls.getVideoContainer().appendChild(this.popupContainer_);

    if (this.playerPopUpListConfig_?.list?.length) {
      this.populatePlayerListInsideContainer();
    } else {
      console.error('No player list provided');
    }

    // Listen for clicks on the popup button open the dialog container
    this.eventManager.listen(this.buttonPopUp_, 'click', () => {
      if (this.popupContainer_.hidden) this.openModal();
      else this.closeModal();
    });

    // Listen for clicks on the close button to close the dialog container
    this.eventManager.listen(this.closeButton_, 'click', () => {
      this.closeModal();
    });
    this.eventManager.listen(this.popupContainer_, 'keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.closeModal();
      }
    });
  }

  /**
   * @function
   * @description - to open the player popup list dialog container.
   */
  openModal() {
    this.popupContainer_.hidden = false;
    this.popupContainer_.classList.remove('h_player-hidden');
    this.popupContainer_.style.pointerEvents = 'all';
    this.buttonPopUp_.setAttribute('aria-expanded', 'true');
    this.closeButton_.focus();
  }

  /**
   * @function
   * @description - to open the player popup list dialog container.
   */
  closeModal() {
    if (this.popupContainer_.contains(document.activeElement)) this.buttonPopUp_.focus();
    this.popupContainer_.classList.add('h_player-hidden');
    this.popupContainer_.hidden = true;
    this.popupContainer_.style.pointerEvents = 'none';
    this.buttonPopUp_.setAttribute('aria-expanded', 'false');
  }

  release() {
    this.popupContainer_.remove();
    this.buttonPopUp_.remove();
    super.release();
  }

  /**
   * @function
   * @memberOf  PopUpListPlayerDialog
   * @description - Populates the players information from the json data inside the container.
   *  to append the html markup that includes grid list of players with specific information
   *  like names, team, icon, otherinfo || title etc.
   * @param data
   */
  populatePlayerListInsideContainer() {
    const heading = createHTMLElement('h2');
    heading.textContent = this.playerPopUpListConfig_.popup_title ?? '';
    const description = createHTMLElement('p');
    description.classList.add('popup-list--desc', 'ellipsis');
    description.textContent = this.playerPopUpListConfig_.popup_desc ?? '';
    this.popupContainer_.appendChild(heading);
    this.popupContainer_.appendChild(description);
    for (const [i, player] of this.playerPopUpListConfig_.list.entries()) {
      this.popupContainer_.appendChild(createPopupListRow(player, i));
    }
  }
};

/**
 * @method
 * @description - Factory that will create a button at run time. After creating a button you need to register it in {shaka.ui.Controls.registerElement}
 * @type {PopUpListPlayerDialog.Factory}
 * @implements {shaka.extern.IUIElement.Factory}
 */
PopUpListPlayerDialog.Factory = class {
  create(rootElement, controls) {
    return new PopUpListPlayerDialog(rootElement, controls);
  }
};

// Register our factory with the controls, so controls can create button instances.
shaka.ui.Controls.registerElement(
  /* This name will serve as a reference to the button in the UI configuration object */ 'popup_list',
  new PopUpListPlayerDialog.Factory());
