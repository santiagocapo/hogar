// Guarda la app en el móvil para que abra al instante y también sin cobertura.
// Los archivos de la app se sirven desde lo guardado y, a la vez, se pide la última versión
// a la red para la próxima apertura: al subir un index.html nuevo, se ve la segunda vez que
// se abre la app. Solo hay que subir la versión de CACHE cuando se añada un archivo a SHELL.
const CACHE = "compra-v4";
const SHELL = ["./", "./index.html", "./config.js", "../config.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];
const FB = "https://www.gstatic.com/firebasejs/11.0.2/";
const LIBS = ["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"].map(f => FB + f);

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(SHELL.map(u => new Request(u, { cache: "no-cache" })));
    await c.addAll(LIBS).catch(() => {}); // si fallan, se guardan al usarlas
  }));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  // Solo se borran las copias antiguas de esta app.
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith("compra-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Nunca se guarda una respuesta de error (por ejemplo, un 404 mientras GitHub publica).
async function pedir(req, opciones){
  const res = await fetch(req, opciones);
  if (res.ok || res.type === "opaque") {
    const copia = res.clone();
    await caches.open(CACHE).then(c => c.put(req, copia)).catch(() => {});
  }
  return res;
}

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);

  if (url.origin === location.origin) {
    const red = pedir(e.request, { cache: "no-cache" });
    e.waitUntil(red.catch(() => {})); // termina de actualizar aunque ya se haya respondido
    e.respondWith(caches.open(CACHE).then(c => c.match(e.request)).then(r => r || red.catch(async err => {
      const inicio = e.request.mode === "navigate" && await caches.match("./index.html");
      if (inicio) return inicio;
      throw err;
    })));
  } else if ((url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/")) ||
             url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    // Librerías y tipografía: no cambian, así que basta con lo guardado.
    e.respondWith(caches.match(e.request).then(r => r || pedir(e.request)));
  }
});
