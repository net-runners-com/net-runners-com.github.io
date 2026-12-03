// Lenis のなめらかなスクロールと、それに乗せる動き。
//
// data-speed="0.15"  … スクロールとずれて動く（パララックス）。正なら遅れて、負なら先に動く
// data-skew          … 速くスクロールすると少し傾く
// data-drift         … カードの中の画像がゆっくり動く（親が overflow:hidden）
// 上端に、読んだ位置を示す細い線を出す。
(function () {
	if (!window.Lenis || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	const lite = document.documentElement.classList.contains('lite');
	const lenis = new Lenis({ lerp: lite ? 0.12 : 0.08, wheelMultiplier: 1, smoothWheel: true });
	window.lenis = lenis;

	// ページ内リンクも Lenis で動かす
	document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
		const id = a.getAttribute('href');
		if (id === '#') { e.preventDefault(); lenis.scrollTo(0); return; }
		const el = document.querySelector(id);
		if (el) { e.preventDefault(); lenis.scrollTo(el, { offset: -20, duration: 1.4 }); }
	}));

	// 読んだ位置の線
	const bar = document.createElement('div');
	bar.setAttribute('aria-hidden', 'true');
	bar.style.cssText = 'position:fixed;left:0;top:0;height:2px;width:100%;background:#b3ec5b;transform-origin:0 50%;transform:scaleX(0);z-index:50;pointer-events:none';
	document.body.appendChild(bar);

	// 位置は読み込み時とリサイズ時だけ測る（毎フレーム測らない）
	let items = [];
	function measure() {
		const y = window.scrollY;
		items = [...document.querySelectorAll('[data-speed],[data-skew],[data-drift]')].map((el) => {
			const prev = el.style.transform; el.style.transform = 'none';
			const r = el.getBoundingClientRect();
			el.style.transform = prev;
			return { el, top: r.top + y, h: r.height, speed: parseFloat(el.dataset.speed || '0'), skew: el.hasAttribute('data-skew'), drift: el.hasAttribute('data-drift') };
		});
	}
	measure();
	window.addEventListener('resize', measure);
	window.addEventListener('load', measure);

	let skew = 0;
	lenis.on('scroll', ({ scroll, limit, velocity }) => {
		bar.style.transform = `scaleX(${limit > 0 ? scroll / limit : 0})`;
		const vh = window.innerHeight;
		skew += (Math.max(-5, Math.min(5, velocity * 0.12)) - skew) * 0.2;
		for (const it of items) {
			const center = it.top + it.h / 2 - scroll - vh / 2; // 画面の中心からのずれ
			if (Math.abs(center) > vh * 1.5) continue; // 遠いものは触らない
			let t = '';
			if (it.speed) t += `translate3d(0,${(center * it.speed).toFixed(1)}px,0) `;
			if (it.drift) t += `translate3d(0,${(center * -0.08).toFixed(1)}px,0) scale(1.12) `;
			if (it.skew) t += `skewY(${skew.toFixed(2)}deg)`;
			it.el.style.transform = t;
		}
	});

	(function raf(time) { lenis.raf(time); requestAnimationFrame(raf); })(performance.now());
})();
