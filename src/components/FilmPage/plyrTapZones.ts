import './plyrTapZones.css';
import type Plyr from 'plyr';

export const PLAYER_SEEK_SECONDS = 10;

const SINGLE_CLICK_DELAY_MS = 220;
const ZONES_CLASS = 'player-tap-zones';

// Клик по левой/правой части видео — перемотка, по центру — play/pause.
// Одиночный клик ждём, чтобы отличать его от двойного (двойной не должен
// уходить в полноэкранный режим Plyr).
const bindZoneAction = (button: HTMLButtonElement, action: () => void) => {
  let clickTimer: ReturnType<typeof setTimeout> | undefined;

  button.addEventListener('click', (event) => {
    event.stopPropagation();
    if (clickTimer) clearTimeout(clickTimer);
    clickTimer = setTimeout(() => {
      action();
      clickTimer = undefined;
    }, SINGLE_CLICK_DELAY_MS);
  });

  button.addEventListener('dblclick', (event) => {
    event.stopPropagation();
    event.preventDefault();
    if (clickTimer) {
      clearTimeout(clickTimer);
      clickTimer = undefined;
    }
    action();
  });
};

const createZone = (
  part: 'back' | 'center' | 'forward',
  label: string,
): HTMLButtonElement => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `player-tap-zone player-tap-zone--${part}`;
  button.setAttribute('aria-label', label);
  return button;
};

export const mountTapZones = (plyr: Plyr) => {
  const wrapper = plyr.elements.container?.querySelector(
    '.plyr__video-wrapper',
  );
  if (!wrapper || wrapper.querySelector(`.${ZONES_CLASS}`)) return;

  // Двойной клик по видео в Plyr включает фулскрин — оставляем только зоны.
  const stopFullscreenDblClick = (event: Event) => {
    event.stopPropagation();
    event.preventDefault();
  };

  wrapper.addEventListener('dblclick', stopFullscreenDblClick, true);
  plyr.media.addEventListener('dblclick', stopFullscreenDblClick, true);

  const back = createZone('back', `Назад ${PLAYER_SEEK_SECONDS} сек`);
  const center = createZone('center', 'Пауза');
  const forward = createZone('forward', `Вперёд ${PLAYER_SEEK_SECONDS} сек`);

  bindZoneAction(back, () => plyr.rewind(PLAYER_SEEK_SECONDS));
  bindZoneAction(center, () => plyr.togglePlay());
  bindZoneAction(forward, () => plyr.forward(PLAYER_SEEK_SECONDS));

  const zones = document.createElement('div');
  zones.className = ZONES_CLASS;
  zones.append(back, center, forward);
  wrapper.appendChild(zones);
};
