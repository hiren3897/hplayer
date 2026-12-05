/**
 * Creates an element, and cast the type from Element to HTMLElement.
 *
 * @param {string} tagName
 * @return {!HTMLElement}
 */
export const createHTMLElement = (tagName) => {
  /** @type {!HTMLElement} */
  return document.createElement(tagName);
};

/**
 * Create a "button" element with the correct type.
 * @return {!HTMLButtonElement}
 */
export const createButton = () => {
  /** @type {!HTMLButtonElement} */
  return document.createElement('button');
};

/**
 * Remove all of the child nodes of an element.
 * @param {!Element} element
 * @export
 */
export const removeAllChildren = (element) => {
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
};

/**
 * Returns all child elements.
 * @param tagName
 * @return {NodeListOf<Element>}
 */
export const getAllChildElements = (tagName) => {
  return document.querySelectorAll(`${tagName}`);
};

export const createNextVideoPopupDialog = (containerConfig) => {
  const card = createHTMLElement('div');
  card.classList.add('redirect-video-card');
  if (containerConfig?.thumbnail) {
    card.style.backgroundImage = `url(${JSON.stringify(containerConfig.thumbnail)})`;
  }
  const message = createHTMLElement('p');
  message.classList.add('h_player-redirect-message');
  message.textContent = 'Playing next video in ...';
  const title = createHTMLElement('div');
  title.classList.add('redirect-video-card-title');
  title.textContent = containerConfig?.title ?? '';
  const clock = createHTMLElement('div');
  clock.id = 'h_player-redirect-clock';
  const seconds = createHTMLElement('span');
  seconds.id = 'h_player-redirect-seconds';
  seconds.textContent = String(containerConfig?.auto_second ?? '');
  const spinner = createHTMLElement('div');
  spinner.classList.add('pie', 'spinner');
  clock.appendChild(seconds);
  clock.appendChild(spinner);
  card.appendChild(message);
  card.appendChild(title);
  card.appendChild(clock);
  return card;
};

export const createPlayAndStopButtons = () => {
  const playButtonElement = createButton();
  playButtonElement.classList.add('redirect-play-button');
  playButtonElement.textContent = 'Play';
  playButtonElement.style.cursor = 'pointer';

  const stopButtonElement = createButton();
  stopButtonElement.classList.add('redirect-stop-button');
  stopButtonElement.textContent = 'Stop';
  stopButtonElement.style.cursor = 'pointer';

  return {
    playButtonElement,
    stopButtonElement
  };
};
