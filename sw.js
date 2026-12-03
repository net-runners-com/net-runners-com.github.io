// キャッシュ。HTML は最新を取りにいき、取れなければ控えを出す。画像・スクリプト・フォントは控えを先に使う。
const VERSION = 'nr-v6';
const CORE = ['./', './index.html', './assets/site.css', './assets/hero-particles.js', './assets/me-sample.js', './assets/wind.js', './assets/motion.js', './assets/cursor.js', './assets/me-hero.webp', './assets/logo.png'];
const CDN = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
	e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
	e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
	const req = e.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);
	const isHTML = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
	if (isHTML) {
		e.respondWith(fetch(req).then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); return res; }).catch(() => caches.match(req)));
		return;
	}
	if (url.origin === location.origin || CDN.includes(url.hostname)) {
		e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
			if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
			return res;
		})));
	}
});
