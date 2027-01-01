// Permite abrir MusicHome y escuchar lo descargado sin internet.
// La página decide qué se guarda (lib/useDescargas.ts); aquí solo se sirve.
const APP = "musichome-app";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

async function audio(req) {
  const guardado = await caches.match(new URL(req.url).pathname);
  if (!guardado) return new Response(null, { status: 404 });
  const blob = await guardado.blob();
  const tipo = guardado.headers.get("content-type") || "audio/mpeg";
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
  if (!m || (!m[1] && !m[2])) {
    return new Response(blob, { headers: { "Content-Type": tipo, "Content-Length": blob.size, "Accept-Ranges": "bytes" } });
  }
  const desde = m[1] ? Number(m[1]) : Math.max(0, blob.size - Number(m[2]));
  const hasta = m[1] && m[2] ? Math.min(Number(m[2]), blob.size - 1) : blob.size - 1;
  if (desde > hasta) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${blob.size}` } });
  return new Response(blob.slice(desde, hasta + 1, tipo), {
    status: 206,
    headers: {
      "Content-Type": tipo,
      "Content-Length": hasta - desde + 1,
      "Content-Range": `bytes ${desde}-${hasta}/${blob.size}`,
      "Accept-Ranges": "bytes",
    },
  });
}

self.addEventListener("fetch", (e) => {
  const { request: req } = e;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const propio = url.origin === location.origin;
  if (propio && url.pathname.startsWith("/offline/")) e.respondWith(audio(req));
  else if (propio && req.mode === "navigate" && url.pathname === "/")
    e.respondWith(fetch(req).catch(async () => (await caches.match("/", { cacheName: APP })) || Response.error()));
  else if ((propio && (url.pathname.startsWith("/_next/static/") || url.pathname === "/icono.svg")) || req.destination === "image")
    e.respondWith(caches.match(req.url).then((r) => r || fetch(req)));
});
