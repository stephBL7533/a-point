// Hors connexion. Change le numéro à chaque nouvelle version de l'appli.
const CACHE = "a-point-v2";
const FICHIERS = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FICHIERS.map(f => new Request(f, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

// N'efface que les anciennes versions de cette appli : « Mes points WW » partage la même adresse.
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(cles => Promise.all(cles.filter(c => c.startsWith("a-point-") && c !== CACHE).map(c => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord, pour recevoir les mises à jour. Sans réponse en 3 secondes, la copie du téléphone prend le relais.
self.addEventListener("fetch", event => {
  const demande = event.request;
  if (demande.method !== "GET" || new URL(demande.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const garde = async () => (await cache.match(demande, { ignoreSearch: true })) || (demande.mode === "navigate" ? cache.match("./index.html") : undefined);
    const reseau = fetch(demande).then(reponse => {
      if (reponse.status === 200) event.waitUntil(cache.put(demande, reponse.clone()));
      return reponse;
    });
    reseau.catch(() => {});
    try {
      return await Promise.race([reseau, new Promise((_, non) => setTimeout(() => non(new Error("lent")), 3000))]);
    } catch (e) {
      return (await garde()) || reseau;
    }
  })());
});
