/* eslint-env serviceworker, browser */

const CACHE_NAME = 'blockerino-v4';

// Install event: cache initial assets if any
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // Prefetch critical assets
      return cache.addAll([
        './',
        './index.html',
        './manifest.json',
        './favicon.png',
        './icon.png'
      ]).catch((error) => {
        console.warn('Failed to pre-cache some assets during install:', error);
      });
    })
  );
  self.skipWaiting();
});

// Activate event: clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            console.log('Service Worker: clearing old cache', cache);
            return caches.delete(cache);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch event: Network-first for documents/scripts, Cache-first/Stale-while-revalidate for assets
self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') {
    return;
  }

  const url = new URL(event.request.url);

  // Only the game's own files. The server API (also proxied under /supabase for Discord), the songs and every
  // other host are never cached here: an old answer from them would be worse than an error.
  if (url.origin !== self.location.origin || url.pathname.startsWith('/supabase/') || url.pathname.startsWith('/music/')) {
    return;
  }

  // For navigate requests (HTML pages) or JS/manifest files, use Network-First
  if (event.request.mode === 'navigate' || 
      url.pathname.endsWith('.js') || 
      url.pathname.endsWith('.json')) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          // Open cache and save the updated version
          const responseCopy = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseCopy);
          });
          return response;
        })
        .catch(() => {
          // Fallback to cache if network is down
          return caches.match(event.request).then((response) => {
            if (response) {
              return response;
            }
            // If even cache fails for navigation, return the offline index
            if (event.request.mode === 'navigate') {
              // the same page with another query (a room link, a callback) opens the saved one
              return caches.match(event.request, { ignoreSearch: true }).then((page) => page || caches.match('./index.html'));
            }
          });
        })
    );
  } else {
    // For other assets (images, fonts, css), use Cache-First / Stale-While-Revalidate
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          // Fetch update in background
          fetch(event.request).then((networkResponse) => {
            if (networkResponse.status === 200) {
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(event.request, networkResponse);
              });
            }
          }).catch(() => {/* Ignore network errors for background fetches */});
          
          return cachedResponse;
        }

        return fetch(event.request).then((networkResponse) => {
          if (networkResponse.status === 200) {
            const responseCopy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseCopy);
            });
          }
          return networkResponse;
        });
      })
    );
  }
});

/** The other script files a saved script names, in the folder it came from itself. */
async function screenFiles(cache, url) {
  if (!/\/_expo\/static\/js\/web\/[^/]+\.js$/.test(url)) return [];
  const script = await cache.match(url);
  const text = script ? await script.text() : '';
  return [...text.matchAll(/_expo\/static\/js\/web\/[\w.@-]+\.js/g)].map(([name]) => url.replace(/_expo\/static\/js\/web\/[^/]+\.js$/, name));
}

// The page tells the worker what it loaded (scripts, fonts, images), so a first visit is complete offline too.
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'cache-urls' || !Array.isArray(data.urls)) return;
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      const keep = (url) => cache.match(url).then((hit) => hit || cache.add(url).catch(() => undefined));
      await Promise.all(data.urls.map(keep));
      // The screens that open on demand are files of their own, named inside the main script. Without them a player who
      // went offline after the first visit could open the menu and nothing else.
      if (data.everything === false) return;
      const skip = Array.isArray(data.skip) ? data.skip : [];
      const known = new Set(data.urls);
      const queue = [...data.urls];
      // a screen names files of its own (the chess engine), so every new file is looked into as well
      while (queue.length > 0) {
        for (const url of await screenFiles(cache, queue.shift())) {
          if (known.has(url) || skip.some((name) => url.includes(`/${name}`))) continue;
          known.add(url);
          await keep(url);
          queue.push(url);
        }
      }
    })
  );
});
