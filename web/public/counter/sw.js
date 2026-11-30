/* Tazella Counter service worker.
 *
 * It exists so the counter page is installable, and for one job only: when the
 * tablet has no connection, say so instead of failing with the browser's own
 * error page.
 *
 * It deliberately caches nothing. A gift-card balance is money, so a cached
 * response would show a stale balance and invite a second redemption. Every
 * request goes to the network; only a failed navigation gets a stand-in page.
 */

const OFFLINE_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>No connection · Tazella Counter</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 24px;
        background: #fff8ec;
        color: #1c1c1c;
        font-family: system-ui, -apple-system, sans-serif;
        text-align: center;
      }
      h1 { font-size: 1.4rem; margin: 0 0 8px; }
      p { margin: 0; color: #4b4b4b; }
    </style>
  </head>
  <body>
    <div>
      <h1>No connection</h1>
      <p>Reconnect this device to redeem a gift card. Nothing was charged.</p>
    </div>
  </body>
</html>`;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  event.respondWith(
    fetch(request).catch(() => {
      if (request.mode === 'navigate') {
        return new Response(OFFLINE_HTML, {
          status: 503,
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
        });
      }
      return Response.error();
    }),
  );
});
