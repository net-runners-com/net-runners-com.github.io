// ヒーローの写真を粒子で描く。読み込みで集まり、マウスを避け、スクロールで散る。
(function () {
	const holder = document.getElementById('hero-particles');
	const fallback = document.getElementById('hero-photo');
	if (!holder || !window.THREE || !window.ME_SAMPLE) return;

	let renderer;
	try {
		renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
	} catch (e) {
		return; // WebGL が無ければ写真のまま
	}
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	holder.appendChild(renderer.domElement);

	const scene = new THREE.Scene();
	const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);

	const uniforms = {
		uTime: { value: 0 },
		uProgress: { value: 0 },
		uScatter: { value: 0 },
		uMouse: { value: new THREE.Vector2(9999, 9999) },
		uSize: { value: 3 },
		uRadius: { value: 90 }
	};

	const material = new THREE.ShaderMaterial({
		uniforms,
		transparent: true,
		depthWrite: false,
		vertexShader: `
			attribute vec3 aStart;
			attribute float aLum;
			attribute float aSeed;
			uniform float uTime, uProgress, uScatter, uSize, uRadius;
			uniform vec2 uMouse;
			varying float vLum;
			varying float vAlpha;
			float ease(float t) { return t < 0.5 ? 4.0*t*t*t : 1.0 - pow(-2.0*t + 2.0, 3.0) / 2.0; }
			void main() {
				float p = ease(clamp(uProgress * 1.4 - aSeed * 0.4, 0.0, 1.0));
				// 写真は 1×1 の座標で持っている。動きはピクセル単位で足したいので、画面の座標に直してから動かす
				vec3 target = (modelMatrix * vec4(position, 1.0)).xyz;
				vec3 start = (modelMatrix * vec4(aStart, 1.0)).xyz;
				vec3 pos = mix(start, target, p);
				// ゆらぎ
				pos.x += sin(uTime * 0.9 + target.y * 0.008 + aSeed * 0.6) * 1.2;
				pos.y += cos(uTime * 0.7 + target.x * 0.008 + aSeed * 0.6) * 1.2;
				// マウスから逃げる
				vec2 d = pos.xy - uMouse;
				float dist = length(d);
				float push = 1.0 - smoothstep(0.0, uRadius, dist);
				pos.xy += normalize(d + 0.0001) * push * 45.0;
				// スクロールで散る
				pos.xy += (start.xy - target.xy) * uScatter * (0.4 + aSeed);
				pos.z += uScatter * aSeed * 200.0;
				vLum = aLum;
				vAlpha = p * (1.0 - uScatter * 0.8);
				gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
				// 明るいところほど大きく。隣の粒とほぼ触れる大きさにして、写真として読めるようにする
				gl_PointSize = uSize * (0.35 + aLum * 0.85) * (1.0 + push * 0.6);
			}
		`,
		fragmentShader: `
			varying float vLum;
			varying float vAlpha;
			void main() {
				vec2 c = gl_PointCoord - 0.5;
				if (dot(c, c) > 0.25) discard;
				gl_FragColor = vec4(vec3(vLum), vAlpha);
			}
		`
	});

	let points;
	let size = { w: 1, h: 1 };

	function build(img) {
		const N = 110; // 縦横の格子の数。少なくして粒を大きくする
		const cv = document.createElement('canvas');
		cv.width = N;
		cv.height = N;
		const ctx = cv.getContext('2d');
		ctx.drawImage(img, 0, 0, N, N);
		const data = ctx.getImageData(0, 0, N, N).data;

		const pos = [], start = [], lum = [], seed = [];
		for (let y = 0; y < N; y++) {
			for (let x = 0; x < N; x++) {
				const i = (y * N + x) * 4;
				const l = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
				// 写真の縁ほど暗くして、黒い背景に溶かす
				const ex = Math.abs(x / (N - 1) - 0.5) * 2, ey = Math.max(0, 0.5 - y / (N - 1)) * 2;
				const dist = Math.hypot(ex * 0.95, ey * 1.05);
				const edge = Math.min(1, Math.max(0, (1.1 - dist) / 0.45)); // 中心から外へ、なめらかに暗く
				const lv = Math.min(1, Math.pow(l, 0.65) * 1.35) * edge;
				if (lv < 0.03) continue; // 黒い背景では見えない粒は作らない
				const u = x / (N - 1) - 0.5;
				const v = 0.5 - y / (N - 1);
				pos.push(u, v, 0);
				const a = Math.random() * Math.PI * 2;
				const r = 0.6 + Math.random() * 0.9;
				start.push(Math.cos(a) * r, Math.sin(a) * r, (Math.random() - 0.5) * 2);
				// 白黒。明るいところは白、暗いところは消える
				lum.push(lv);
				seed.push(Math.random());
			}
		}
		const geo = new THREE.BufferGeometry();
		geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
		geo.setAttribute('aStart', new THREE.Float32BufferAttribute(start, 3));
		geo.setAttribute('aLum', new THREE.Float32BufferAttribute(lum, 1));
		geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
		points = new THREE.Points(geo, material);
		scene.add(points);
		resize();
		if (fallback) fallback.style.opacity = '0';
	}

	function resize() {
		const r = holder.getBoundingClientRect();
		size = { w: r.width, h: r.height };
		renderer.setSize(r.width, r.height, false);
		renderer.domElement.style.width = '100%';
		renderer.domElement.style.height = '100%';
		camera.left = -r.width / 2;
		camera.right = r.width / 2;
		camera.top = r.height / 2;
		camera.bottom = -r.height / 2;
		camera.updateProjectionMatrix();
		if (points) {
			// 正方形の写真を、枠の高さに合わせて置く
			const s = Math.min(r.height * 1.02, r.width * 0.95);
			points.scale.set(s, s, s);
			points.position.y = -r.height / 2 + s / 2;
			uniforms.uSize.value = (s / 110) * renderer.getPixelRatio();
		}
	}

	window.addEventListener('resize', resize);
	window.addEventListener('pointermove', (e) => {
		const r = holder.getBoundingClientRect();
		uniforms.uMouse.value.set(e.clientX - r.left - r.width / 2, r.height / 2 - (e.clientY - r.top));
	});
	holder.addEventListener('pointerleave', () => uniforms.uMouse.value.set(9999, 9999));

	const img = new Image();
	img.onload = () => build(img);
	img.src = window.ME_SAMPLE;

	const clock = new THREE.Clock();
	let builtAt = null;
	// #still で、集まりきった状態をすぐ出す（確認用）
	const still = location.hash === '#still';
	if (still && fallback) fallback.style.transition = 'none';
	(function tick() {
		const t = clock.getElapsedTime();
		uniforms.uTime.value = t;
		// 集まる速さはフレーム数でなく時間で決める（画面の更新が遅い端末でも 2.8 秒で揃う）
		if (points && builtAt === null) builtAt = t;
		uniforms.uProgress.value = builtAt === null ? 0 : still ? 1 : Math.min(1, (t - builtAt) / 2.8);
		const hero = holder.closest('section');
		const sc = hero ? Math.min(1, Math.max(0, window.scrollY / (hero.offsetHeight * 0.9))) : 0;
		uniforms.uScatter.value += (sc - uniforms.uScatter.value) * 0.08;
		renderer.render(scene, camera);
		requestAnimationFrame(tick);
	})();
})();

// 見出しや段落をスクロールで浮かび上がらせる
(function () {
	const els = document.querySelectorAll('[data-reveal]');
	if (location.hash === '#still') { els.forEach((el) => { el.style.transition = 'none'; el.classList.add('is-in'); }); return; }
	const io = new IntersectionObserver((entries) => {
		for (const e of entries) {
			if (e.isIntersecting) {
				e.target.classList.add('is-in');
				io.unobserve(e.target);
			}
		}
	}, { threshold: 0.15 });
	els.forEach((el) => io.observe(el));
})();

// 暗いセクションの背景にただよう粒
(function () {
	const holder = document.getElementById('dust');
	if (!holder || !window.THREE) return;
	let renderer;
	try {
		renderer = new THREE.WebGLRenderer({ alpha: true });
	} catch (e) {
		return;
	}
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	holder.appendChild(renderer.domElement);
	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(60, 1, 1, 2000);
	camera.position.z = 600;

	const COUNT = 900;
	const p = new Float32Array(COUNT * 3);
	for (let i = 0; i < COUNT; i++) {
		p[i * 3] = (Math.random() - 0.5) * 1600;
		p[i * 3 + 1] = (Math.random() - 0.5) * 1600;
		p[i * 3 + 2] = (Math.random() - 0.5) * 800;
	}
	const geo = new THREE.BufferGeometry();
	geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
	const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 2, transparent: true, opacity: 0.35, sizeAttenuation: true });
	const pts = new THREE.Points(geo, mat);
	scene.add(pts);

	function resize() {
		const w = window.innerWidth, h = window.innerHeight;
		renderer.setSize(w, h);
		camera.aspect = w / h;
		camera.updateProjectionMatrix();
	}
	resize();
	window.addEventListener('resize', resize);

	let mx = 0, my = 0;
	window.addEventListener('pointermove', (e) => {
		mx = (e.clientX / window.innerWidth - 0.5) * 2;
		my = (e.clientY / window.innerHeight - 0.5) * 2;
	});
	(function tick() {
		pts.rotation.y += 0.0006;
		pts.rotation.x += 0.0002;
		camera.position.x += (mx * 60 - camera.position.x) * 0.03;
		camera.position.y += (-my * 60 - camera.position.y) * 0.03;
		pts.position.y = window.scrollY * 0.15;
		camera.lookAt(scene.position);
		renderer.render(scene, camera);
		requestAnimationFrame(tick);
	})();
})();
