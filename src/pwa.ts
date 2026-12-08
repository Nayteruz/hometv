import { registerSW } from 'virtual:pwa-register';

const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;
const UPDATE_CHECK_MIN_GAP_MS = 60 * 1000;

// Не перезагружаем вкладку во время просмотра: возврат из фона не должен
// обрывать видео. Проверка просто отложится до следующего раза.
const isVideoPlaying = (): boolean =>
  [...document.querySelectorAll('video')].some((video) => !video.paused);

export const registerPwa = (): void => {
  if (!('serviceWorker' in navigator)) {
    return;
  }

  registerSW({
    immediate: true,
    onRegisteredSW(_url, registration) {
      if (!registration) {
        return;
      }

      let lastCheck = Date.now();

      const checkForUpdate = (): void => {
        if (
          document.visibilityState !== 'visible' ||
          isVideoPlaying() ||
          Date.now() - lastCheck < UPDATE_CHECK_MIN_GAP_MS
        ) {
          return;
        }

        lastCheck = Date.now();
        void registration.update().catch(() => {});
      };

      document.addEventListener('visibilitychange', checkForUpdate);
      window.addEventListener('online', checkForUpdate);
      window.setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);
    },
    onRegisterError: (error) => {
      console.error('Service worker registration failed:', error);
    },
  });
};

// Аварийный сброс: снимает service worker и чистит все кэши, после чего
// страница загружается заново уже с сервера.
export const resetAppCache = async (): Promise<void> => {
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      registrations.map((registration) => registration.unregister())
    );
  }

  if ('caches' in window) {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.map((name) => caches.delete(name)));
  }

  window.location.reload();
};
