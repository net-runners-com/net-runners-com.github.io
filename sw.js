// キャッシュ。HTML は毎回最新を取りにいく。同じサイトのファイルは URL に版（?v=）が付くので、URL が同じなら中身も同じ。
// 入れるときはブラウザの控えを使わず、必ずサーバーから取り直す。
const VERSION = 'nr-v10';
const CDN = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
	e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
	const req = e.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);
	const isHTML = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
	if (isHTML) {
		e.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); return res; }).catch(() => caches.match(req)));
		return;
	}
	const sameOrigin = url.origin === location.origin;
	// 版の付いていない同じサイトのファイルはキャッシュしない（古いものを出さないため）
	if ((sameOrigin && url.searchParams.has('v')) || CDN.includes(url.hostname)) {
		e.respondWith(caches.match(req).then((hit) => hit || fetch(new Request(req, { cache: 'reload' })).then((res) => {
			if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
			return res;
		})));
	}
});
