// マウスの軌跡に、うすい風を描く。
//
// 粒はマウスの速度を受け取って生まれ、空気抵抗で減速しながら、ゆっくり渦を巻く流れ場（curl ノイズ）に
// 乗って流れる。前の位置から今の位置へ細い線を引き、寿命とともに薄くなる。粒がいないあいだは計算を止める。
(function () {
	if (!matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

	const canvas = document.createElement('canvas');
	canvas.setAttribute('aria-hidden', 'true');
	canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40;display:none';
	document.body.appendChild(canvas);
	const ctx = canvas.getContext('2d');

	// GPU で描けない環境では解像度を半分にして、塗る点の数を 1/4 にする
	const DPR = document.documentElement.classList.contains('lite') ? 0.5 : Math.min(window.devicePixelRatio || 1, 1.5);
	const MAX = 420; // 同時に存在できる粒の上限
	const DRAG = 0.955; // 1 フレームごとの減速（空気抵抗）
	const FLOW = 0.08; // 流れ場の強さ
	const INHERIT = 0.32; // マウスの速度をどれだけ受け継ぐか
	const LIFE = 90; // 寿命（フレーム）

	let W = 0, H = 0;
	function resize() {
		W = window.innerWidth; H = window.innerHeight;
		canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
		ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
	}
	resize();
	window.addEventListener('resize', resize);

	// 粒は配列をまとめて持つ（オブジェクトを作り続けない）
	const px = new Float32Array(MAX), py = new Float32Array(MAX);
	const vx = new Float32Array(MAX), vy = new Float32Array(MAX);
	const age = new Float32Array(MAX), alive = new Uint8Array(MAX);
	let cursor = 0, count = 0;

	// なめらかな疑似ノイズ（sin の重ね合わせ）。その回転（curl）を流れにすると、渦は巻くが発散しない
	function potential(x, y, t) {
		return Math.sin(x * 0.0063 + t * 0.6) * Math.cos(y * 0.0071 - t * 0.4)
			+ 0.5 * Math.sin((x + y) * 0.011 + t * 0.9);
	}
	function curl(x, y, t) {
		const e = 1.5;
		const dx = (potential(x, y + e, t) - potential(x, y - e, t)) / (2 * e);
		const dy = (potential(x + e, y, t) - potential(x - e, y, t)) / (2 * e);
		return [dx * 60, -dy * 60];
	}

	function spawn(x, y, mvx, mvy) {
		const i = cursor; cursor = (cursor + 1) % MAX;
		if (!alive[i]) count++;
		alive[i] = 1; age[i] = 0;
		px[i] = x + (Math.random() - 0.5) * 6; py[i] = y + (Math.random() - 0.5) * 6;
		const spread = 0.6;
		vx[i] = mvx * INHERIT + (Math.random() - 0.5) * spread;
		vy[i] = mvy * INHERIT + (Math.random() - 0.5) * spread;
	}

	let lastX = null, lastY = null, running = false;
	window.addEventListener('pointermove', (e) => {
		const x = e.clientX, y = e.clientY;
		if (lastX !== null) {
			const mvx = x - lastX, mvy = y - lastY;
			const speed = Math.hypot(mvx, mvy);
			// 速く動かすほど多く生む。止まっていれば生まない
			const n = Math.min(6, Math.floor(speed / 6));
			for (let k = 0; k < n; k++) {
				const f = k / Math.max(1, n);
				spawn(lastX + mvx * f, lastY + mvy * f, mvx, mvy);
			}
			// 風が出ているあいだだけキャンバスを置く（止まっているあいだは重ねない）
			if (n && !running) { running = true; canvas.style.display = 'block'; requestAnimationFrame(step); }
		}
		lastX = x; lastY = y;
	}, { passive: true });
	window.addEventListener('pointerleave', () => { lastX = lastY = null; });

	let t = 0, tail = 0;
	function step() {
		t += 0.016;
		// 前のフレームを少しずつ消して、線に尾を残す
		ctx.globalCompositeOperation = 'destination-out';
		ctx.fillStyle = 'rgba(0,0,0,0.14)';
		ctx.fillRect(0, 0, W, H);
		ctx.globalCompositeOperation = 'source-over';
		ctx.lineCap = 'round';
		for (let i = 0; i < MAX; i++) {
			if (!alive[i]) continue;
			const [fx, fy] = curl(px[i], py[i], t);
			vx[i] = (vx[i] + fx * FLOW) * DRAG;
			vy[i] = (vy[i] + fy * FLOW) * DRAG;
			const ox = px[i], oy = py[i];
			px[i] += vx[i]; py[i] += vy[i];
			age[i]++;
			const life = 1 - age[i] / LIFE;
			if (life <= 0) { alive[i] = 0; count--; continue; }
			// 生まれた直後はふわっと出て、最後は消えていく
			const a = Math.min(1, age[i] / 8) * life * life * 0.22;
			ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`;
			ctx.lineWidth = 0.6 + life * 0.9;
			ctx.beginPath();
			ctx.moveTo(ox, oy);
			ctx.lineTo(px[i], py[i]);
			ctx.stroke();
		}
		if (count > 0) { tail = 30; requestAnimationFrame(step); }
		else if (tail-- > 0) requestAnimationFrame(step); // 尾が消えきるまで少しだけ続ける
		else { running = false; ctx.clearRect(0, 0, W, H); canvas.style.display = 'none'; }
	}
})();
