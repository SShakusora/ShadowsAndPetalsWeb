const CACHE_NAME = 'sap-assets-__SAP_CACHE_VERSION__'
const CACHE_FIRST_PREFIXES = ['/assets/', '/mc/generated/', '/mc/fonts/default/', '/mc/assets/']

function getBasePath() {
  const scope = new URL(self.registration.scope)
  return scope.pathname.endsWith('/') ? scope.pathname : `${scope.pathname}/`
}

function isCacheFirstPath(pathname) {
  const base = getBasePath()
  const rel = pathname.startsWith(base) ? `/${pathname.slice(base.length)}` : pathname
  return CACHE_FIRST_PREFIXES.some(prefix => rel.startsWith(prefix))
}

self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))),
    ).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', event => {
  const {request} = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate' || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {})
          }
          return response
        })
        .catch(() => caches.match(request)),
    )
    return
  }

  if (isCacheFirstPath(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async cache => {
        const cached = await cache.match(request)
        if (cached) return cached
        const response = await fetch(request)
        if (response.ok) {
          cache.put(request, response.clone()).catch(() => {})
        }
        return response
      }),
    )
  }
})
