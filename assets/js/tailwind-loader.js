/**
 * Load local Tailwind bundle first so zero third-party CDN requests fire on initial load;
 * fall back to CDN only if the local asset is missing.
 */
(function () {
	function applyConfig() {
		if (window.tailwind && window.tailwind.config) {
			window.tailwind.config = {
				darkMode: 'class',
				theme: {
					extend: {
						colors: {
							primary: 'var(--color-primary, #6366f1)',
							accent: 'var(--color-accent, #818cf8)',
						},
					},
				},
			};
		}
	}
	function getLocalTailwindSrc() {
		try {
			var cur = document.currentScript || document.querySelector('script[src*="tailwind-loader.js"]');
			if (cur && cur.src) {
				return cur.src.replace(/\/assets\/js\/tailwind-loader\.js(\?.*)?$/, '/assets/vendor/tailwind.min.js');
			}
		} catch (e) {}
		return (typeof location !== 'undefined' && location.pathname.indexOf('/pages/') !== -1)
			? '../assets/vendor/tailwind.min.js'
			: './assets/vendor/tailwind.min.js';
	}
	function loadCdnFallback() {
		var t = document.createElement('script');
		t.src = 'https://cdn.tailwindcss.com';
		t.onload = applyConfig;
		document.head.appendChild(t);
	}
	var s = document.createElement('script');
	s.src = getLocalTailwindSrc();
	s.onload = applyConfig;
	s.onerror = loadCdnFallback;
	document.head.appendChild(s);
})();
