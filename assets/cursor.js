// 緑に光るリングのカーソル。中心の点はマウスにぴったり、リングは少し遅れて追う。リングの上を光が回る。
(function () {
	if (!matchMedia('(pointer: fine)').matches) return;
	const css = `
	html.nr-cursor, html.nr-cursor * { cursor: none !important; }
	.nr-c { position: fixed; left: 0; top: 0; pointer-events: none; z-index: 70; }
	.nr-ring { width: 38px; height: 38px; margin: -19px 0 0 -19px; transition: width .25s ease, height .25s ease, margin .25s ease, opacity .2s; }
	.nr-ring::before { content: ''; position: absolute; inset: 0; border-radius: 50%;
		border: 2.4px solid #e4ffc2;
		box-shadow: 0 0 2px #e4ffc2, 0 0 8px rgba(179,236,91,1), 0 0 20px rgba(179,236,91,.75), 0 0 42px rgba(179,236,91,.4),
			inset 0 0 3px #e4ffc2, inset 0 0 10px rgba(179,236,91,.7); }
	.nr-arc { position: absolute; inset: -4px; border-radius: 50%;
		background: conic-gradient(from 0deg, rgba(179,236,91,0) 0 55%, rgba(179,236,91,.25) 68%, #fff 85%, rgba(179,236,91,0) 91% 100%);
		-webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 3.2px), #000 calc(100% - 3px));
		mask: radial-gradient(farthest-side, transparent calc(100% - 3.2px), #000 calc(100% - 3px));
		animation: nr-spin 1.4s linear infinite; filter: drop-shadow(0 0 3px #fff) drop-shadow(0 0 8px rgba(179,236,91,1)); }
	.nr-ring.is-hover { width: 54px; height: 54px; margin: -27px 0 0 -27px; }
	.nr-ring.is-hover .nr-arc { animation-duration: .6s; }
	.nr-ring.is-down { width: 26px; height: 26px; margin: -13px 0 0 -13px; }
	.nr-dot { width: 5px; height: 5px; margin: -2.5px 0 0 -2.5px; border-radius: 50%; background: #d8ffa8; box-shadow: 0 0 8px rgba(179,236,91,1); }
	.nr-hidden { opacity: 0; }
	@keyframes nr-spin { to { transform: rotate(360deg); } }
	@media (prefers-reduced-motion: reduce) { .nr-arc { animation: none; } }
	/* GPU のない環境: 回る筋のぼかしを外し、光を 2 段にして毎フレームの描き直しを軽くする */
	html.lite .nr-arc { filter: none; }
	html.lite .nr-ring::before { box-shadow: 0 0 6px rgba(179,236,91,1), 0 0 16px rgba(179,236,91,.5), inset 0 0 6px rgba(179,236,91,.6); }
	.nr-c { will-change: transform; contain: layout paint style; }`;
	const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);

	const ring = document.createElement('div'); ring.className = 'nr-c nr-ring nr-hidden';
	const arc = document.createElement('div'); arc.className = 'nr-arc'; ring.appendChild(arc);
	const dot = document.createElement('div'); dot.className = 'nr-c nr-dot nr-hidden';
	document.body.append(ring, dot);
	document.documentElement.classList.add('nr-cursor');

	let mx = -100, my = -100, rx = -100, ry = -100, moving = false;
	window.addEventListener('pointermove', (e) => {
		mx = e.clientX; my = e.clientY;
		dot.style.transform = `translate3d(${mx}px,${my}px,0)`;
		ring.classList.remove('nr-hidden'); dot.classList.remove('nr-hidden');
		if (!moving) { moving = true; requestAnimationFrame(follow); }
	}, { passive: true });
	document.addEventListener('pointerleave', () => { ring.classList.add('nr-hidden'); dot.classList.add('nr-hidden'); });
	window.addEventListener('pointerdown', () => ring.classList.add('is-down'));
	window.addEventListener('pointerup', () => ring.classList.remove('is-down'));
	document.addEventListener('pointerover', (e) => {
		ring.classList.toggle('is-hover', !!e.target.closest('a, button, [role="button"]'));
	});

	// リングはばねのように遅れて追う。追いついたら止める
	function follow() {
		rx += (mx - rx) * 0.22; ry += (my - ry) * 0.22;
		ring.style.transform = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0)`;
		if (Math.abs(mx - rx) + Math.abs(my - ry) > 0.3) requestAnimationFrame(follow);
		else moving = false;
	}
})();
