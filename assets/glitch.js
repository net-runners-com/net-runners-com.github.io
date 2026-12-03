// ヒーローの写真に、ときどき一瞬だけテレビのノイズを走らせる。
// 発動はランダム（2.5〜7 秒おき）。0.2〜0.4 秒だけ、横に流れる砂嵐の筋と、写真の横ずれ（帯ごと）を重ねる。
// 発動していないあいだは何も描かない。
(function () {
	if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	const photo = document.getElementById('hero-photo');
	if (!photo) return;
	const box = photo.parentElement;

	// 横ずれ用の写真の帯（同じ画像を重ね、clip-path で帯だけ見せる）
	const SLICES = 4;
	const slices = [];
	for (let i = 0; i < SLICES; i++) {
		const s = photo.cloneNode();
		s.removeAttribute('id');
		s.setAttribute('aria-hidden', 'true');
		s.style.visibility = 'hidden';
		s.style.pointerEvents = 'none';
		box.insertBefore(s, photo.nextSibling);
		slices.push(s);
	}

	// 砂嵐。小さいキャンバスに描いて引き伸ばす（横方向になめらかに伸びて、筋に見える）
	const noise = document.createElement('canvas');
	noise.width = 240; noise.height = 300;
	noise.setAttribute('aria-hidden', 'true');
	noise.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;display:none';
	box.insertBefore(noise, slices[SLICES - 1].nextSibling);
	const nctx = noise.getContext('2d');
	const img = nctx.createImageData(noise.width, noise.height);

	// 暗い砂嵐。黒〜濃いグレーの細かい粒で全体を覆い、ところどころに横長の筋を入れる
	function drawNoise(intensity) {
		const d = img.data, w = noise.width, h = noise.height;
		let y = 0;
		while (y < h) {
			const band = 1 + ((Math.random() * 3) | 0); // 1〜3 行の帯
			const streak = Math.random() < 0.18 * intensity; // 少しだけ明るい横筋
			const dark = Math.random() < 0.25; // 真っ黒に近い帯
			for (let r = y; r < Math.min(h, y + band); r++) {
				let x = 0;
				while (x < w) {
					const run = 1 + ((Math.random() * (streak ? 14 : 5)) | 0); // 粒は短く、筋は長く
					let v;
					if (streak) v = 70 + Math.random() * 60;
					else if (dark) v = Math.random() * 18;
					else v = Math.random() * Math.random() * 75; // 暗い側に寄せた粒
					const a = dark ? 245 : 200 + Math.random() * 55;
					for (let c = x; c < Math.min(w, x + run); c++) { const o = (r * w + c) * 4; d[o] = d[o + 1] = d[o + 2] = v; d[o + 3] = a; }
					x += run;
				}
			}
			y += band;
		}
		nctx.putImageData(img, 0, 0);
	}

	function setSlices(on) {
		for (const s of slices) {
			if (!on) { s.style.visibility = 'hidden'; continue; }
			const top = Math.random() * 90, hgt = 2 + Math.random() * 14;
			s.style.clipPath = `inset(${top.toFixed(1)}% 0 ${Math.max(0, 100 - top - hgt).toFixed(1)}% 0)`;
			s.style.translate = `${((Math.random() - 0.5) * 60).toFixed(0)}px 0`;
			s.style.visibility = 'visible';
		}
	}

	let busy = false;
	function burst() {
		if (busy || document.hidden) return schedule();
		const heroRect = box.getBoundingClientRect();
		if (heroRect.bottom < 0) return schedule(); // ヒーローが見えていなければ出さない
		busy = true;
		noise.style.display = 'block';
		const dur = 200 + Math.random() * 200, t0 = performance.now();
		(function frame(now) {
			const p = (now - t0) / dur;
			if (p >= 1) {
				noise.style.display = 'none';
				setSlices(false);
				photo.style.translate = '';
				busy = false;
				return schedule();
			}
			const k = Math.sin(p * Math.PI); // 出だしと終わりは弱く
			drawNoise(0.6 + 0.4 * k);
			noise.style.opacity = (0.55 + 0.4 * k + Math.random() * 0.05).toFixed(2);
			setSlices(Math.random() < 0.85);
			photo.style.translate = `${((Math.random() - 0.5) * 8 * k).toFixed(1)}px 0`;
			setTimeout(() => requestAnimationFrame(frame), 40); // 25fps くらいのガタつき
		})(t0);
	}
	function schedule() { setTimeout(burst, 2500 + Math.random() * 4500); }
	setTimeout(burst, 1200 + Math.random() * 1500);
})();
