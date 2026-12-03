// マウスの軌跡に、うすい風を描く。
//
// 粒はマウスの速度を受け取って生まれ、空気抵抗で減速しながら、ゆっくり渦を巻く流れ場（curl ノイズ）に
// 乗って流れる。尾は粒ごとに直前の位置を数個覚えて線でつなぐ。
// 軽くするため、毎フレーム消すのは前のフレームで描いた範囲だけ。粒がいなければ計算もキャンバスも止める。
(function () {
	if (!matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	const lite = document.documentElement.classList.contains('lite');

	const canvas = document.createElement('canvas');
	canvas.setAttribute('aria-hidden', 'true');
	canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40;display:none';
	document.body.appendChild(canvas);
	const ctx = canvas.getContext('2d');

	const DPR = lite ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
	const MAX = lite ? 140 : 320; // 同時に存在できる粒の上限
	const TAIL = 5; // 尾として覚える位置の数
	const DRAG = 0.955; // 1 フレームごとの減速（空気抵抗）
	const FLOW = 0.08; // 流れ場の強さ
	const INHERIT = 0.32; // マウスの速度をどれだけ受け継ぐか
	const LIFE = 80; // 寿命（フレーム）

	let W = 0, H = 0;
	function resize() {
		W = window.innerWidth; H = window.innerHeight;
		canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
		ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
	}
	resize();
	window.addEventListener('resize', resize);

	const px = new Float32Array(MAX), py = new Float32Array(MAX);
	const vx = new Float32Array(MAX), vy = new Float32Array(MAX);
	const age = new Float32Array(MAX), alive = new Uint8Array(MAX);
	const tx = new Float32Array(MAX * TAIL), ty = new Float32Array(MAX * TAIL);
	let cursor = 0, count = 0;

	// なめらかな疑似ノイズ（sin の重ね合わせ）。その回転（curl）を流れにすると、渦は巻くが発散しない
	function potential(x, y, t) {
		return Math.sin(x * 0.0063 + t * 0.6) * Math.cos(y * 0.0071 - t * 0.4) + 0.5 * Math.sin((x + y) * 0.011 + t * 0.9);
	}
	let fx = 0, fy = 0;
	function curl(x, y, t) {
		const e = 1.5;
		fx = ((potential(x, y + e, t) - potential(x, y - e, t)) / (2 * e)) * 60;
		fy = (-(potential(x + e, y, t) - potential(x - e, y, t)) / (2 * e)) * 60;
	}

	function spawn(x, y, mvx, mvy) {
		const i = cursor; cursor = (cursor + 1) % MAX;
		if (!alive[i]) count++;
		alive[i] = 1; age[i] = 0;
		px[i] = x + (Math.random() - 0.5) * 6; py[i] = y + (Math.random() - 0.5) * 6;
		for (let k = 0; k < TAIL; k++) { tx[i * TAIL + k] = px[i]; ty[i * TAIL + k] = py[i]; }
		vx[i] = mvx * INHERIT + (Math.random() - 0.5) * 0.6;
		vy[i] = mvy * INHERIT + (Math.random() - 0.5) * 0.6;
	}

	let lastX = null, lastY = null, running = false;
	window.addEventListener('pointermove', (e) => {
		const x = e.clientX, y = e.clientY;
		if (lastX !== null) {
			const mvx = x - lastX, mvy = y - lastY;
			const n = Math.min(lite ? 3 : 5, Math.floor(Math.hypot(mvx, mvy) / 7));
			for (let k = 0; k < n; k++) { const f = k / Math.max(1, n); spawn(lastX + mvx * f, lastY + mvy * f, mvx, mvy); }
			if (n && !running) { running = true; canvas.style.display = 'block'; requestAnimationFrame(step); }
		}
		lastX = x; lastY = y;
	}, { passive: true });
	window.addEventListener('pointerleave', () => { lastX = lastY = null; });

	// 前のフレームで描いた範囲（ここだけ消す）
	let dx0 = 0, dy0 = 0, dx1 = 0, dy1 = 0, t = 0;
	function step() {
		t += 0.016;
		if (dx1 > dx0) ctx.clearRect(dx0 - 4, dy0 - 4, dx1 - dx0 + 8, dy1 - dy0 + 8);
		let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
		ctx.lineCap = 'round';
		ctx.lineJoin = 'round';
		for (let i = 0; i < MAX; i++) {
			if (!alive[i]) continue;
			curl(px[i], py[i], t);
			vx[i] = (vx[i] + fx * FLOW) * DRAG;
			vy[i] = (vy[i] + fy * FLOW) * DRAG;
			px[i] += vx[i]; py[i] += vy[i];
			const b = i * TAIL;
			for (let k = TAIL - 1; k > 0; k--) { tx[b + k] = tx[b + k - 1]; ty[b + k] = ty[b + k - 1]; }
			tx[b] = px[i]; ty[b] = py[i];
			age[i]++;
			const life = 1 - age[i] / LIFE;
			if (life <= 0) { alive[i] = 0; count--; continue; }
			const a = Math.min(1, age[i] / 6) * life * life * 0.28;
			ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`;
			ctx.lineWidth = 0.6 + life;
			ctx.beginPath();
			ctx.moveTo(tx[b], ty[b]);
			for (let k = 1; k < TAIL; k++) ctx.lineTo(tx[b + k], ty[b + k]);
			ctx.stroke();
			for (let k = 0; k < TAIL; k++) {
				const X = tx[b + k], Y = ty[b + k];
				if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
			}
		}
		dx0 = x0; dy0 = y0; dx1 = x1; dy1 = y1;
		if (count > 0) requestAnimationFrame(step);
		else { running = false; ctx.clearRect(0, 0, W, H); dx0 = dx1 = 0; canvas.style.display = 'none'; }
	}
})();
