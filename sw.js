/* ==========================================
   NUTRIBLITZ PRO
   SERVICE WORKER V2
   Cache sécurisé pour application PWA
========================================== */

"use strict";

const CACHE_NAME = "nutriblitz-v2";

const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json"
];

/* ==========================================
   INSTALLATION
========================================== */

self.addEventListener("install", (event) => {

  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {

        await Promise.allSettled(
          APP_SHELL.map((url) => cache.add(url))
        );

      })
      .then(() => self.skipWaiting())
  );

});

/* ==========================================
   ACTIVATION
========================================== */

self.addEventListener("activate", (event) => {

  event.waitUntil(
    (async () => {

      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );

      await self.clients.claim();

    })()
  );

});

/* ==========================================
   IDENTIFICATION DES REQUÊTES PRIVÉES
========================================== */

function isPrivateRequest(request) {

  const url = new URL(request.url);

  const privateDomains = [
    "supabase.co",
    "stripe.com",
    "onrender.com"
  ];

  if (
    privateDomains.some((domain) =>
      url.hostname === domain ||
      url.hostname.endsWith("." + domain)
    )
  ) {
    return true;
  }

  if (
    request.headers.has("Authorization") ||
    request.headers.has("Cookie")
  ) {
    return true;
  }

  return false;

}

/* ==========================================
   GESTION DU CACHE
========================================== */

self.addEventListener("fetch", (event) => {

  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  if (
    url.protocol !== "https:" &&
    url.protocol !== "http:"
  ) {
    return;
  }

  // Ne jamais intercepter les appels privés.
  if (isPrivateRequest(request)) {
    return;
  }

  // Ne pas intercepter les autres domaines.
  if (url.origin !== self.location.origin) {
    return;
  }

  // Ne pas mettre en cache le dashboard payant.
  if (
    url.pathname.endsWith("/dashboard.html")
  ) {
    return;
  }

  // Les navigations utilisent le réseau en priorité.
  if (request.mode === "navigate") {

    event.respondWith(
      (async () => {

        try {

          const response = await fetch(request);

          if (
            response.ok &&
            url.pathname.endsWith("/index.html")
          ) {

            const cache = await caches.open(CACHE_NAME);

            await cache.put(
              request,
              response.clone()
            );

          }

          return response;

        } catch (error) {

          const cached = await caches.match(request);

          if (cached) {
            return cached;
          }

          const fallback = await caches.match(
            "./index.html"
          );

          if (fallback) {
            return fallback;
          }

          return Response.error();

        }

      })()
    );

    return;

  }

  // Cache uniquement les ressources publiques.
  event.respondWith(
    (async () => {

      const cached = await caches.match(request);

      if (cached) {
        return cached;
      }

      try {

        const response = await fetch(request);

        if (
          response.ok &&
          response.type === "basic" &&
          !response.headers.has("Set-Cookie") &&
          !response.headers.get("Cache-Control")
            ?.includes("no-store")
        ) {

          const cache = await caches.open(CACHE_NAME);

          await cache.put(
            request,
            response.clone()
          );

        }

        return response;

      } catch (error) {

        return Response.error();

      }

    })()
  );

});

/* ==========================================
   MESSAGES
========================================== */

self.addEventListener("message", (event) => {

  if (event.data?.type === "SKIP_WAITING") {

    self.skipWaiting();

  }

  if (event.data?.type === "CLEAR_CACHE") {

    event.waitUntil(
      caches.delete(CACHE_NAME)
    );

  }

});
