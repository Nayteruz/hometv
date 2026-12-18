import './plyrTapZones.css';
import type Plyr from 'plyr';

export const PLAYER_SEEK_SECONDS = 10;

const SINGLE_CLICK_DELAY_MS = 220;
const PRESS_TTL_MS = 700;
const ZONES_CLASS = 'player-tap-zones';
const HIDE_CONTROLS_CLASS = 'plyr--hide-controls';

// Plyr прячет панель управления классом plyr--hide-controls.
const controlsVisible = (plyr: Plyr) =>
  Boolean(
    plyr.elements.controls &&
      !plyr.elements.container?.classList.contains(HIDE_CONTROLS_CLASS),
  );

// Клик по левой/правой части видео — перемотка, по центру — play/pause.
// Срабатывает только когда контролы Plyr видны. Скрытые контролы первый
// клик/тап просто показывает.
//
// Видимость запоминаем на первом событии нажатия в фазе capture — до того,
// как Plyr на touchstart/mousemove успеет снять plyr--hide-controls. На
// мобильных порядок pointerdown/touchstart различается, поэтому годится
// любое из них, а повторные события того же жеста значение не перетирают.
const bindZoneAction = (
  button: HTMLButtonElement,
  plyr: Plyr,
  action: () => void,
) => {
  let clickTimer: ReturnType<typeof setTimeout> | undefined;
  let visibleOnPress: boolean | null = null;
  let pressedAt = 0;

  const capturePress = () => {
    const now = Date.now();
    if (visibleOnPress !== null && now - pressedAt < PRESS_TTL_MS) return;
    visibleOnPress = controlsVisible(plyr);
    pressedAt = now;
  };

  const resetPress = () => {
    visibleOnPress = null;
  };

  button.addEventListener('pointerdown', capturePress, true);
  button.addEventListener('touchstart', capturePress, {
    capture: true,
    passive: true,
  });
  button.addEventListener('pointercancel', resetPress);
  button.addEventListener('touchcancel', resetPress, { passive: true });

  const shouldRun = () => {
    const wasVisible = visibleOnPress ?? controlsVisible(plyr);
    return wasVisible && controlsVisible(plyr);
  };

  button.addEventListener('click', (event) => {
    event.stopPropagation();
    if (clickTimer) clearTimeout(clickTimer);

    if (!shouldRun()) {
      resetPress();
      plyr.toggleControls(true);
      return;
    }

    clickTimer = setTimeout(() => {
      clickTimer = undefined;
      resetPress();
      if (controlsVisible(plyr)) action();
    }, SINGLE_CLICK_DELAY_MS);
  });

  button.addEventListener('dblclick', (event) => {
    event.stopPropagation();
    event.preventDefault();
    if (clickTimer) {
      clearTimeout(clickTimer);
      clickTimer = undefined;
    }
    if (!shouldRun()) {
      resetPress();
      return;
    }
    resetPress();
    action();
  });
};

const createZone = (
  part: 'back' | 'center' | 'forward',
  label: string,
): HTMLButtonElement => {
  const button = document.createElement('button');
  button.type = 'button';
  button.tabIndex = -1;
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

  bindZoneAction(back, plyr, () => plyr.rewind(PLAYER_SEEK_SECONDS));
  bindZoneAction(center, plyr, () => plyr.togglePlay());
  bindZoneAction(forward, plyr, () => plyr.forward(PLAYER_SEEK_SECONDS));

  const zones = document.createElement('div');
  zones.className = ZONES_CLASS;
  zones.append(back, center, forward);
  wrapper.appendChild(zones);
};
