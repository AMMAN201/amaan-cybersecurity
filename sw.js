const CACHE_NAME = "amaan-cybersecurity-v10";

const STATIC_ASSETS = [
  "/amaan-cybersecurity/",
  "/amaan-cybersecurity/index.html",
  "/amaan-cybersecurity/module1/index.html",
  "/amaan-cybersecurity/module2/index.html",
  "/amaan-cybersecurity/module3/index.html",
  "/amaan-cybersecurity/module4/index.html",
  "/amaan-cybersecurity/resources/index.html",
  "/amaan-cybersecurity/contact/index.html",
  "/amaan-cybersecurity/css/style.css",
  "/amaan-cybersecurity/js/main.js",
  "/amaan-cybersecurity/manifest.json",
  "/amaan-cybersecurity/assets/icons/favicon.svg",
  "/amaan-cybersecurity/assets/icons/icon-192.svg",
  "/amaan-cybersecurity/assets/icons/icon-512.svg",
  "/amaan-cybersecurity/assets/icons/password.svg",
  "/amaan-cybersecurity/assets/icons/privacy.svg",
  "/amaan-cybersecurity/assets/icons/recovery.svg",
  "/amaan-cybersecurity/assets/icons/resources.svg",
  "/amaan-cybersecurity/assets/icons/social.svg",
  "/amaan-cybersecurity/assets/images/og-card.svg",
  "/amaan-cybersecurity/assets/images/security-dashboard.svg",
  "/amaan-cybersecurity/assets/guides/privacy-field-guide.pdf",
  "/amaan-cybersecurity/assets/guides/password-field-guide.pdf",
  "/amaan-cybersecurity/assets/guides/social-safety-field-guide.pdf",
  "/amaan-cybersecurity/assets/guides/recovery-field-guide.pdf"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      caches.match(request)
        .then((cached) => cached || fetchAndCache(request))
        .catch(() => caches.match("/amaan-cybersecurity/index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(request)
      .then((cached) => cached || fetchAndCache(request))
  );
});

function fetchAndCache(request) {
  return fetch(request).then((response) => {
    if (!response || !response.ok) return response;
    const copy = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
    return response;
  });
}
