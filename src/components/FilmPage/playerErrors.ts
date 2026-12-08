/**
 * Человекочитаемые ошибки плеера. Причина чаще всего внешняя:
 * домен потока блокирует расширение (uBlock/AdGuard) или антивирус.
 */

const mediaHost = (url?: string): string => {
  if (!url) return '';

  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
};

export const networkStreamError = (
  url?: string,
  otherLabel = 'другой источник',
): string => {
  const host = mediaHost(url);

  if (!host) {
    return `Не удалось загрузить поток. Источник недоступен — выберите ${otherLabel}.`;
  }

  return (
    `Не удалось загрузить поток с ${host}. Возможно, домен блокируется ` +
    `расширением (uBlock, AdGuard) или антивирусом. Выберите ${otherLabel} ` +
    'или добавьте домен в исключения.'
  );
};

export const mediaElementError = (code?: number): string => {
  switch (code) {
    case 2:
      return 'Видео не загрузилось: сетевая ошибка. Выберите другой источник.';
    case 3:
      return 'Не удалось декодировать видео. Выберите другой источник.';
    case 4:
      return 'Формат видео не поддерживается или ссылка устарела. Выберите другой источник.';
    default:
      return 'Не удалось воспроизвести видео. Выберите другой источник.';
  }
};
