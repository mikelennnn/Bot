// Service worker: permite instalar la página como app y mostrar el aviso de "tu sticker ya se publicó".
// No guarda la página en caché: así siempre se ve la versión más nueva.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = e.notification.data?.url || '/'
  e.waitUntil(self.clients.openWindow(url))
})
