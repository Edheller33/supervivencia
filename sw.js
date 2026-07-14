/* ==========================================================
   PROTOCOLO DE SUPERVIVENCIA — Service Worker
   Estrategia: Cache-First con relleno de caché en tiempo real
   Corrección de auditoría PASEF (P0):
   Antes este SW se intentaba registrar como data: URL, lo que
   la mayoría de navegadores modernos rechaza (scriptURL debe
   ser same-origin http/https). Ahora es un archivo real
   servido junto al resto de la app, lo que permite:
   - Instalación offline verdadera (criterio de instalabilidad).
   - Cacheo del app-shell + de cualquier recurso (incluida la
     fuente Google Fonts) la primera vez que se solicita.
   ========================================================== */

const SW_VERSION = 'protocolo-v3.0';
const CACHE = SW_VERSION;

// App shell: se precachea en la instalación.
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(APP_SHELL).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache-First: sirve desde caché; si no existe, va a red y cachea
// la respuesta para la próxima vez (esto incluye CSS/fuentes externas
// que se soliciten en tiempo de ejecución, sin necesidad de listarlas
// a mano en APP_SHELL).
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;

  e.respondWith(
    caches.match(e.request).then((cached) => {
      if (cached) return cached;

      return fetch(e.request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE).then((cache) => cache.put(e.request, clone));
          }
          return response;
        })
        .catch(() => {
          if (e.request.destination === 'document') {
            return caches.match('./index.html') || new Response(
              '<html><body style="background:#0f1923;color:#f0b929;font-family:monospace;padding:2rem;"><h1>OFFLINE</h1><p>Protocolo operacional en modo autónomo. Recarga cuando tengas red para verificar actualizaciones.</p></body></html>',
              { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
            );
          }
        });
    })
  );
});
