/// <reference lib="webworker" />
/*
 * Service worker de la PWA (se publica como /sw.js):
 *  - precachea el "app shell" (HTML, JS, CSS, íconos) para que la app abra rápido y sin conexión;
 *  - Web Push: avisos del navegador aunque la plataforma esté cerrada.
 * La API, el socket y los archivos subidos NUNCA se cachean: siempre van a la red.
 */
import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

declare const self: ServiceWorkerGlobalScope;

// Actualización automática: la versión nueva toma el control sin esperar a que se cierren las pestañas.
void self.skipWaiting();
clientsClaim();

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// En desarrollo solo "/" sale de la caché, para que Vite siga sirviendo el resto.
const allowlist = import.meta.env.DEV ? [/^\/$/] : undefined;

registerRoute(
  new NavigationRoute(createHandlerBoundToURL('index.html'), {
    allowlist,
    denylist: [/^\/api\//, /^\/socket\.io\//, /^\/uploads\//, /^\/public\/files\//, /^\/build-info\.txt$/],
  }),
);

self.addEventListener('push', (event) => {
  let data: { title?: string; body?: string; tag?: string; url?: string } = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'Notificación', body: event.data ? event.data.text() : '' };
  }

  event.waitUntil(
    (async () => {
      // Con una pestaña de la plataforma visible y con foco, el aviso ya aparece dentro de la página.
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (windows.some((w) => w.focused && w.visibilityState === 'visible')) return;

      // `renotify` existe en los navegadores aunque no esté en los tipos de TypeScript.
      const options: NotificationOptions & { renotify?: boolean } = {
        body: data.body || '',
        icon: '/pwa-192x192.png',
        tag: data.tag || undefined,
        renotify: Boolean(data.tag),
        data: { url: data.url || '/admin/dashboard' },
      };
      await self.registration.showNotification(data.title || 'Bryan Realstate', options);
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/admin/dashboard', self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const w of windows) {
        if (new URL(w.url).origin === self.location.origin && 'focus' in w) {
          await w.focus();
          if ('navigate' in w) await w.navigate(url);
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
