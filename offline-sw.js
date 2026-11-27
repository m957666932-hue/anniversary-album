/* The service worker caches the public program only, never any personal photos. */
const VERSION = '20261017-1';
const PREFIX = 'our-rings-public-shell-';
const CACHE = `${PREFIX}${VERSION}`;
const FILES = [
  'index.html', 'public-config.js', 'manifest.webmanifest',
  'atlas.css', 'styles.css', 'anniversary.css', 'heartbeat.css', 'opening.css', 'offline.css', 'tablet-transfer.css',
  'app.js', 'gallery.js', 'heart-layout.js', 'anniversary.js', 'heartbeat.js',
  'opening.js', 'ring-reveal.js', 'starlight.js', 'bubble-hearts.js', 'photo-dates.js',
  'folder-album.js', 'portable-album.js', 'tablet-transfer.js', 'offline.js',
  'assets/bundled-album/manifest.js',
  'assets/app-icons/icon.svg', 'assets/app-icons/icon-192.png', 'assets/app-icons/icon-512.png',
  'assets/app-icons/apple-touch-icon.png',
  ...Array.from({length:24}, (_, i) => `assets/placeholders/image-${String(i + 1).padStart(2, '0')}.svg`)
];
const base = new URL('./', self.location.href);
const urls = FILES.map(file => new URL(file, base).href);
const allowed = new Set(urls);
const configURL = new URL('public-config.js', base).href;
const emptyManifestURL = new URL('assets/bundled-album/manifest.js', base).href;
const indexURL = new URL('index.html', base).href;

async function isPublicResponse(url, response) {
  if (!response.ok || response.type === 'opaque' || (response.url && new URL(response.url).origin !== base.origin)) return false;
  const type = response.headers.get('Content-Type') || '';
  const expected = url.endsWith('.js') ? /(?:java|ecma)script/i : url.endsWith('.css') ? /text\/css/i : url.endsWith('.html') ? /text\/html/i : url.endsWith('.png') ? /image\/png/i : url.endsWith('.svg') ? /image\/svg\+xml/i : /(?:manifest\+)?json/i;
  if (!expected.test(type)) return false;
  // Defense in depth: a mistaken deployment must never turn the bundled
  // private folder catalog into publicly persisted CacheStorage data.
  if (url === configURL) return /^\s*export\s+const\s+PUBLIC_SHELL\s*=\s*true\s*;?\s*$/.test(await response.clone().text());
  if (url === emptyManifestURL) return /^\s*export\s+const\s+folderAlbum\s*=\s*null\s*;?\s*$/.test(await response.clone().text());
  return true;
}
async function complete(cache) {
  for (const url of urls) {
    const response = await cache.match(url);
    if (!response || !await isPublicResponse(url, response)) return false;
  }
  return true;
}
async function prepareCache() {
  const config = await fetch(configURL, {cache:'no-store', credentials:'same-origin'});
  if (!await isPublicResponse(configURL, config)) throw new Error('Offline installation is allowed only for the photo-free public program.');
  const cache = await caches.open(CACHE);
  // Validate every response before writing. Interrupted preparation never
  // replaces an existing program with a half-downloaded network response.
  const downloaded = [];
  for (const url of urls) {
    const response = url === configURL ? config : await fetch(url, {cache:'reload', credentials:'same-origin'});
    if (!await isPublicResponse(url, response)) throw new Error(`Incomplete or non-public program file: ${new URL(url).pathname}`);
    // Drain each body before requesting the next file: retaining unread fetch
    // streams exhausts Safari/Chromium's per-origin HTTP connection pool.
    downloaded.push([url, new Response(await response.arrayBuffer(), {status:response.status, headers:response.headers})]);
  }
  for (const [url, response] of downloaded) await cache.put(url, response);
  if (!await complete(cache)) throw new Error('Incomplete offline program.');
}
self.addEventListener('install', event => event.waitUntil(prepareCache()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  if (!await complete(cache)) throw new Error('Incomplete offline program cannot activate.');
  for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('message', event => {
  if (event.data?.type === 'OUR_RINGS_ACTIVATE') { self.skipWaiting(); return; }
  if (event.data?.type === 'OUR_RINGS_PREPARE') event.waitUntil((async () => {
    try {await prepareCache();event.ports[0]?.postMessage({ready:true});}
    catch(error) {event.ports[0]?.postMessage({ready:false,error:error.message});}
  })());
  if (event.data?.type === 'OUR_RINGS_OFFLINE_STATUS') event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    event.ports[0]?.postMessage({type:'OUR_RINGS_OFFLINE_STATUS', ready:await complete(cache), version:VERSION, count:urls.length});
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== base.origin) return;
  // Deliberately ignore arbitrary requests: local photo blobs, original files,
  // backup packages and private-transfer endpoints never enter these caches.
  const canonical = new URL(url.pathname, base.origin).href;
  const isHome = url.pathname === base.pathname || canonical === indexURL;
  if (!isHome && !allowed.has(canonical)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(isHome ? indexURL : canonical);
    if (cached) return cached;
    // No runtime caching: only an explicitly validated, complete installation
    // is eligible to claim that the program is ready for disconnected use.
    return fetch(event.request);
  })());
});
