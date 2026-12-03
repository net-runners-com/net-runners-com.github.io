// WebGL が使えない環境のヒーロー。写真を網点の粒で Canvas 2D に描く。
// 読み込みで四方から集まり、マウスを近づけると粒が逃げる。動いていないあいだは描き直さない。
(function () {
	if (!document.documentElement.classList.contains('lite')) return;
	const holder = document.getElementById('hero-particles');
	const fallback = document.getElementById('hero-photo');
	if (!holder || !window.ME_SAMPLE) return;

	const canvas = document.createElement('canvas');
	canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
	holder.appendChild(canvas);
	const ctx = canvas.getContext('2d', { alpha: true });

	const N = 110; // 縦横の格子の数
	const LEVELS = 12; // 明るさを何段に分けて塗るか（段ごとにまとめて塗るので速い）
	const RADIUS = 90, PUSH = 40; // マウスから逃げる範囲と強さ（px）
	let ux, uy, lum, sx, sy, seed, ox, oy, level, count = 0;
	let W = 0, H = 0, S = 1, CX = 0, CY = 0;

	const img = new Image();
	img.onload = () => { build(); resize(); intro(); };
	img.src = window.ME_SAMPLE;

	function build() {
		const cv = document.createElement('canvas'); cv.width = N; cv.height = N;
		const c = cv.getContext('2d'); c.drawImage(img, 0, 0, N, N);
		const d = c.getImageData(0, 0, N, N).data;
		const U = [], V = [], L = [];
		for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
			const i = (y * N + x) * 4;
			const l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
			const ex = Math.abs(x / (N - 1) - 0.5) * 2, ey = Math.max(0, 0.5 - y / (N - 1)) * 2;
			const edge = Math.min(1, Math.max(0, (1.1 - Math.hypot(ex * 0.95, ey * 1.05)) / 0.45));
			const lv = Math.min(1, Math.pow(l, 0.65) * 1.35) * edge;
			if (lv < 0.06) continue;
			U.push(x / (N - 1) - 0.5); V.push(y / (N - 1) - 0.5); L.push(lv);
		}
		count = U.length;
		ux = Float32Array.from(U); uy = Float32Array.from(V); lum = Float32Array.from(L);
		sx = new Float32Array(count); sy = new Float32Array(count); seed = new Float32Array(count);
		ox = new Float32Array(count); oy = new Float32Array(count); level = new Uint8Array(count);
		for (let i = 0; i < count; i++) {
			const a = Math.random() * Math.PI * 2, r = 0.6 + Math.random() * 0.9;
			sx[i] = Math.cos(a) * r; sy[i] = Math.sin(a) * r; seed[i] = Math.random();
			level[i] = Math.min(LEVELS - 1, Math.floor(lum[i] * LEVELS));
		}
	}

	function resize() {
		const r = holder.getBoundingClientRect();
		W = r.width; H = r.height;
		canvas.width = Math.round(W); canvas.height = Math.round(H);
		S = Math.min(H * 1.02, W * 0.95); CX = W / 2; CY = H - S / 2;
		draw(1);
	}
	window.addEventListener('resize', () => { if (count) resize(); });

	const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
	function draw(progress) {
		ctx.clearRect(0, 0, W, H);
		const cell = S / N;
		for (let lv = 0; lv < LEVELS; lv++) {
			const g = Math.round(((lv + 0.5) / LEVELS) * 255);
			ctx.fillStyle = `rgb(${g},${g},${g})`;
			const rad = cell * (0.35 + ((lv + 0.5) / LEVELS) * 0.85) * 0.5;
			ctx.beginPath();
			for (let i = 0; i < count; i++) {
				if (level[i] !== lv) continue;
				const p = progress >= 1 ? 1 : ease(Math.min(1, Math.max(0, progress * 1.4 - seed[i] * 0.4)));
				if (p <= 0) continue;
				const x = CX + (sx[i] + (ux[i] - sx[i]) * p) * S + ox[i];
				const y = CY + (sy[i] + (uy[i] - sy[i]) * p) * S + oy[i];
				ctx.moveTo(x + rad, y);
				ctx.arc(x, y, rad, 0, 6.2832);
			}
			ctx.fill();
		}
	}

	function intro() {
		if (fallback) { fallback.style.transition = 'opacity .8s'; fallback.style.opacity = '0'; }
		if (location.hash === '#still') { draw(1); return; }
		const t0 = performance.now();
		(function f(now) {
			const p = Math.min(1, (now - t0) / 2600);
			draw(p);
			if (p < 1) requestAnimationFrame(f);
		})(t0);
	}

	// マウスから逃げる。押しのけた分はばねで戻す。動きが収まったら止める
	let mx = -1e4, my = -1e4, loop = false;
	const hero = holder.closest('section');
	hero.addEventListener('pointermove', (e) => {
		const r = holder.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top;
		if (!loop) { loop = true; requestAnimationFrame(tick); }
	}, { passive: true });
	hero.addEventListener('pointerleave', () => { mx = my = -1e4; if (!loop) { loop = true; requestAnimationFrame(tick); } });
	function tick() {
		let moving = 0;
		for (let i = 0; i < count; i++) {
			const bx = CX + ux[i] * S, by = CY + uy[i] * S;
			const dx = bx - mx, dy = by - my, dist = Math.hypot(dx, dy);
			let tx = 0, ty = 0;
			if (dist < RADIUS) { const k = (1 - dist / RADIUS) * PUSH / (dist || 1); tx = dx * k; ty = dy * k; }
			ox[i] += (tx - ox[i]) * 0.18; oy[i] += (ty - oy[i]) * 0.18;
			moving += Math.abs(tx - ox[i]) + Math.abs(ty - oy[i]);
		}
		draw(1);
		if (moving > 0.5) requestAnimationFrame(tick);
		else loop = false;
	}
})();
